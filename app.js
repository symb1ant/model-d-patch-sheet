{
  const STORE = 'model-d-patch-sheet';
  const AUTHOR = 'model-d-patch-author';
  const $ = id => document.getElementById(id);
  const { controls, limits, clean, read, valueAt } = Panel;
  const views = {};

  /* ---------- The patch on the panel ---------- */

  // The panel keeps the id it will be saved under, so undo and save always agree on which patch it is.
  const panelFrom = raw => ({ id: raw?.id || Library.newId(), example: raw?.example === true, ...Library.settings(raw) });

  function load() {
    try { const s = localStorage.getItem(STORE); if (s) return panelFrom(JSON.parse(s)); } catch { /* storage unavailable or unreadable */ }
    return panelFrom({ ...EXAMPLE, example: true });
  }
  function store() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* the panel still works without storage */ }
  }

  let state = load();
  let current = 'cutoff';
  let pending = null;  // the jack tapped first while adding a cable: { side, id }
  let message = null;
  let job = null;  // the recreate checklist while that view is open: { settings, done }
  const past = [];

  const copy = () => JSON.stringify(state);
  function remember(before) {
    if (before === copy()) return;
    past.push(before);
    if (past.length > 100) past.shift();
    if (JSON.parse(before).id === state.id) state.example = false;
    message = null;
    store();
    drawHeader();
  }
  function change(fn) { const before = copy(); fn(); remember(before); }

  // Swap the whole panel for another patch. Undo brings the old one back.
  function replacePanel(raw, text) {
    change(() => { state = panelFrom(raw); });
    pending = null;
    drawAll();
    say(text);
  }

  /* ---------- Drawing ---------- */

  function draw(id) {
    const view = views[id], { c, g } = view, v = state.values[id], text = read(c, v);
    Panel.show(view, v);
    g.classList.toggle('picked', id === current);
    g.setAttribute('role', job ? 'checkbox' : c.type === 'flip' ? 'button' : 'slider');
    g.classList.toggle('done', !!job?.done.has(id));
    if (job) g.setAttribute('aria-checked', job.done.has(id)); else g.removeAttribute('aria-checked');
    if (job || c.type === 'flip') {
      g.setAttribute('aria-label', `${c.name}: ${text}`);
      for (const k of ['valuemin', 'valuemax', 'valuenow', 'valuetext']) g.removeAttribute('aria-' + k);
    } else {
      const { min, max } = limits(c);
      for (const [k, x] of [['label', c.name], ['valuemin', min], ['valuemax', max], ['valuenow', v], ['valuetext', text]]) g.setAttribute('aria-' + k, x);
    }
    if (id === current) drawBar();
  }
  function drawBar() {
    if (job) { drawJobBar(); return; }
    const c = controls[current], v = state.values[current], { min, max } = limits(c);
    $('bar-name').textContent = c.name;
    $('bar-value').textContent = read(c, v);
    $('less').disabled = v <= min;
    $('more').disabled = v >= max;
  }
  function drawHeader() {
    const saved = Library.get(state.id);
    const status = state.example ? 'Tap New to start your own.'
      : !saved ? 'Not saved yet' : Library.sameSettings(saved, state) ? 'Saved' : 'Changes not saved';
    $('title').textContent = saved?.title ?? (state.example ? 'Example patch' : 'Untitled patch');
    $('note').textContent = job ? `${job.done.size} of ${items().length} set` : message ?? status;
    $('undo').disabled = !past.length;
  }
  function drawAll() {
    document.body.classList.toggle('recreate', !!job);
    Object.keys(views).forEach(draw);
    drawHeader(); drawCables();
  }

  // Short feedback, shown in the patch list when that is open and under the title otherwise.
  function say(text, undo) {
    if (!$('library').open) { message = text; drawHeader(); return; }
    $('library-note').replaceChildren(text);
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Undo';
      b.addEventListener('click', undo);
      $('library-note').append(b);
    }
  }

  /* ---------- Turning and flipping ---------- */

  function choose(id) {
    const old = current;
    current = id;
    if (views[old]) draw(old);
    if (views[id]) draw(id); else drawBar();
  }
  function set(c, v) {
    v = clean(c, v);
    if (v === state.values[c.id]) return;
    state.values[c.id] = v;
    draw(c.id);
  }
  const nudge = (c, steps) => change(() => set(c, state.values[c.id] + steps * limits(c).step));

  function listen({ c, g }) {
    g.setAttribute('tabindex', 0);
    g.addEventListener('focus', () => { if (current !== c.id) choose(c.id); });
    if (c.type === 'flip') {
      const toggle = () => { if (job) { tick(c.id); return; } choose(c.id); change(() => set(c, state.values[c.id] ? 0 : 1)); };
      g.addEventListener('click', toggle);
      g.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
      return;
    }

    // Drag up or right to turn up. A tap on the scale points the knob there.
    let drag = null;
    g.addEventListener('touchstart', e => { if (!job) e.preventDefault(); }, { passive: false });
    g.addEventListener('pointerdown', e => {
      if (drag || e.button) return;
      if (!job) choose(c.id);
      g.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: state.values[c.id], before: copy(), moved: false };
    });
    g.addEventListener('pointermove', e => {
      if (e.pointerId !== drag?.id || job) return;
      const d = e.clientX - drag.x - (e.clientY - drag.y);
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      const { min, max } = limits(c);
      set(c, drag.start + d / (c.type === 'pick' ? 150 : 220) * (max - min));
    });
    const finish = tap => e => {
      if (e.pointerId !== drag?.id) return;
      const d = drag;
      drag = null;
      if (job) { if (tap && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) tick(c.id); return; }
      if (tap && !d.moved) {
        const m = g.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
        if (Math.hypot(p.x, p.y) > 21) {
          const deg = Math.atan2(p.x, -p.y) * 180 / Math.PI;
          if (Math.abs(deg) <= (c.type === 'pick' ? 95 : 165)) set(c, valueAt(c, deg));
        }
      }
      remember(d.before);
    };
    g.addEventListener('pointerup', finish(true));
    g.addEventListener('pointercancel', finish(false));
    g.addEventListener('keydown', e => {
      if (job) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tick(c.id); } return; }
      const big = c.type === 'pick' ? 1 : 10, { min, max } = limits(c);
      const steps = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: big, PageDown: -big }[e.key];
      if (steps) nudge(c, steps);
      else if (e.key === 'Home') change(() => set(c, min));
      else if (e.key === 'End') change(() => set(c, max));
      else return;
      e.preventDefault();
    });
  }

  /* ---------- Patch cables ---------- */

  const nameIn = (list, id) => list.find(j => j[0] === id)[1];
  const cableText = c => `${nameIn(OUTPUTS, c[0])} to ${nameIn(INPUTS, c[1])}`;

  function button(text, onClick, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }
  const colourOf = c => CABLE_COLOURS.find(x => x[0] === c[2]);

  // A numbered plug in the cable's colour. The same number is at both ends and in the list.
  function plug(i) {
    const e = document.createElement('span');
    e.className = 'plug';
    e.textContent = i + 1;
    e.dataset.cable = i;
    e.style.background = colourOf(state.cables[i])[2];
    return e;
  }

  function drawCables() {
    const { cables } = state;
    [['outs', OUTPUTS], ['ins', INPUTS]].forEach(([box, list], side) => {
      $(box).replaceChildren(...list.map(([id, name]) => {
        const b = button('', () => tapJack(side, id)), label = document.createElement('span'), socket = document.createElement('span');
        const here = cables.flatMap((c, i) => c[side] === id ? [i] : []);
        b.dataset.jack = id;
        label.textContent = name;
        socket.className = 'socket';
        socket.append(...here.map(plug));
        b.append(label, socket);
        b.setAttribute('aria-label', `${side ? 'To' : 'From'} ${name}${here.length ? `, cable ${here.map(i => i + 1).join(' and ')}` : ', empty'}`);
        b.setAttribute('aria-pressed', pending?.side === side && pending.id === id);
        b.classList.toggle('target', !!pending && pending.side !== side);
        b.disabled = !!job;
        return b;
      }));
    });
    drawWires();
    drawTabs();
    if (job) { drawJobCables(); return; }

    $('cable-help').textContent = pending ? (pending.side ? `Now tap where the cable into ${nameIn(INPUTS, pending.id)} comes from.` : `Now tap where ${nameIn(OUTPUTS, pending.id)} goes.`)
      : cables.length ? 'Tap a jack on each side to add another cable.' : 'No cables. Tap a jack on each side to connect them.';
    $('cable-list').replaceChildren(...cables.map((c, i) => {
      const li = document.createElement('li'), t = document.createElement('span');
      t.className = 'cable-name';
      t.textContent = cableText(c);
      li.append(plug(i), t,
        button('Colour', () => {
          const n = CABLE_COLOURS.indexOf(colourOf(c));
          change(() => { state.cables[i][2] = CABLE_COLOURS[(n + 1) % CABLE_COLOURS.length][0]; });
          drawCables();
          $('cable-list').children[i].querySelector('button').focus();
        }, `Change colour of ${cableText(c)}, now ${colourOf(c)[1]}`),
        button('Remove', () => { change(() => state.cables.splice(i, 1)); drawCables(); }, `Remove ${cableText(c)}`));
      return li;
    }));
  }

  // Hang a coloured cable between each pair of plugs.
  function drawWires() {
    const svg = $('wires'), box = svg.getBoundingClientRect();
    svg.replaceChildren();
    if (!box.width) return;
    const end = (side, i) => {
      const r = $(side).querySelector(`[data-cable="${i}"]`).getBoundingClientRect();
      return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
    };
    state.cables.forEach((c, i) => {
      const [x1, y1] = end('outs', i), [x2, y2] = end('ins', i), reach = (x2 - x1) * .45, sag = 14;
      const d = `M${x1} ${y1}C${x1 + reach} ${y1 + sag} ${x2 - reach} ${y2 + sag} ${x2} ${y2}`;
      // The dark edge keeps cables apart where they cross.
      for (const [name, stroke] of [['edge', ''], ['wire', colourOf(c)[2]]]) {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        p.setAttribute('class', name);
        if (stroke) p.style.stroke = stroke;
        if (job) p.classList.toggle('faded', job.done.has(`cable:${i}`));
        svg.append(p);
      }
    });
  }

  // Either end can be tapped first.
  function tapJack(side, id) {
    if (pending && pending.side !== side) connect(...(side ? [pending.id, id] : [id, pending.id]));
    else {
      pending = pending?.id === id ? null : { side, id };
      drawCables();
    }
    $(side ? 'ins' : 'outs').querySelector(`[data-jack=${id}]`).focus();
  }
  function connect(from, to) {
    pending = null;
    change(() => {
      if (state.cables.some(c => c[0] === from && c[1] === to)) return;
      // A socket on the synth holds one plug, so a new cable replaces the old one. "Other gear" can take many.
      state.cables = state.cables.filter(c => to === 'otherIn' || c[1] !== to);
      state.cables.push([from, to, Library.freeColour(state.cables)]);
    });
    drawCables();
  }

  /* ---------- Recreating a patch on the synth ---------- */

  const JOB = 'model-d-patch-recreate';
  const settingsText = () => JSON.stringify([state.values, state.cables]);
  // Everything to set, in panel order: each control's id, then cable:0, cable:1 and so on.
  const items = () => [...Object.keys(controls), ...state.cables.map((_, i) => `cable:${i}`)];
  const isCable = id => id.startsWith('cable:');
  const tabOf = id => isCable(id) ? 'cables' : SECTIONS.find(s => s.controls.includes(controls[id])).id;

  function storeJob() {
    try { localStorage.setItem(JOB, JSON.stringify({ settings: job.settings, done: [...job.done] })); } catch { /* ticks last until the page closes */ }
  }
  // Ticks are kept, so a locked phone or a reload doesn't lose your place in the same patch.
  function startJob() {
    let done = [];
    try {
      const saved = JSON.parse(localStorage.getItem(JOB));
      if (saved?.settings === settingsText() && Array.isArray(saved.done)) done = saved.done.filter(id => items().includes(id));
    } catch { /* start with nothing ticked */ }
    if (done.length === items().length) done = [];
    pending = null;
    message = null;
    job = { settings: settingsText(), done: new Set(done) };
    storeJob();
    goTo(items().find(id => !job.done.has(id)));
    drawAll();
    scrollTo(0, 0);
  }
  function endJob() {
    job = null;
    if (!views[current]) current = SECTIONS[0].controls[0].id;
    drawAll();
  }
  function goTo(id) {
    choose(id);
    openTab(tabOf(id));
    const target = views[id]?.g ?? $('cables');
    if (target.getClientRects().length) target.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function afterTick(id) {
    storeJob();
    if (views[id]) draw(id); else drawCables();
    drawHeader(); drawTabs(); drawBar();
  }
  // Tapping a control ticks it, or unticks it if it was tapped by mistake.
  function tick(id) {
    job.done.has(id) ? job.done.delete(id) : job.done.add(id);
    choose(id);
    afterTick(id);
  }
  // Tick the highlighted control and move to the next one still to set, wrapping round to any that were skipped.
  function next() {
    job.done.add(current);
    afterTick(current);
    const list = items(), i = list.indexOf(current);
    const left = [...list.slice(i + 1), ...list.slice(0, i)].find(id => !job.done.has(id));
    if (left) goTo(left);
  }
  function drawJobBar() {
    const finished = job.done.size === items().length;
    $('next').disabled = finished;
    $('next').textContent = job.done.has(current) ? 'Next' : 'Done, next';
    if (finished) { $('bar-name').textContent = 'Everything is set'; $('bar-value').textContent = 'Ready to play'; return; }
    $('bar-name').textContent = isCable(current) ? `Cable ${+current.slice(6) + 1}, ${colourOf(state.cables[+current.slice(6)])[1]}` : controls[current].name;
    $('bar-value').textContent = isCable(current) ? cableText(state.cables[+current.slice(6)]) : read(controls[current], state.values[current]);
  }
  function drawJobCables() {
    $('cable-help').textContent = state.cables.length ? 'Tap each cable when it’s plugged in.' : 'This patch has no cables.';
    $('cable-list').replaceChildren(...state.cables.map((c, i) => {
      const li = document.createElement('li'), b = button('', () => {
        tick(`cable:${i}`);
        $('cable-list').children[i].firstChild.focus();
      });
      b.className = 'cable-tick';
      b.append(plug(i), cableText(c));
      b.setAttribute('role', 'checkbox');
      b.setAttribute('aria-checked', job.done.has(`cable:${i}`));
      li.append(b);
      return li;
    }));
  }
  // On a phone, each tab shows how many of its controls are left.
  function drawTabs() {
    document.querySelectorAll('#tabs button').forEach(b => {
      const left = job ? items().filter(id => tabOf(id) === b.dataset.for && !job.done.has(id)).length : 0;
      const n = job ? left : b.dataset.for === 'cables' ? state.cables.length : 0;
      b.textContent = n ? `${b.dataset.name} ${n}` : b.dataset.name;
      b.classList.toggle('finished', !!job && !left);
    });
  }

  /* ---------- Saving ---------- */

  const REFUSED = 'This browser wouldn’t save the patch. Check that private browsing is off and there is free space.';
  const FIELDS = ['title', 'number', 'date', 'author', 'notes'];
  let editing = null;

  function today() {
    const d = new Date(), two = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  }
  function lastAuthor() { try { return localStorage.getItem(AUTHOR) ?? ''; } catch { return ''; } }

  // Details for the panel's patch when no id is given, or for any saved patch.
  function editDetails(id = state.id) {
    editing = id;
    const p = Library.get(id) ?? { title: '', number: '', date: today(), author: lastAuthor(), notes: '' };
    FIELDS.forEach(k => { $('d-' + k).value = p[k]; });
    $('details-note').textContent = '';
    $('details').showModal();
    $('d-title').focus();
  }
  function saveDetails() {
    const title = $('d-title').value.trim();
    if (!title) { $('details-note').textContent = 'Give the patch a title.'; return; }
    const saved = Library.get(editing);
    const values = Object.fromEntries(FIELDS.map(k => [k, $('d-' + k).value]));
    // A patch edited from the list keeps its saved settings. The one on the panel is saved from the panel the first time.
    const ok = Library.put({ ...(saved ?? state), ...values, title, id: editing });
    if (!ok) { $('details-note').textContent = REFUSED; return; }
    try { localStorage.setItem(AUTHOR, values.author); } catch { /* only a convenience */ }
    $('details').close();
    if (editing === state.id && !saved) { state.example = false; store(); }
    message = null;
    drawHeader();
    drawLibrary();
    if ($('library').open) say(`Saved “${title}”.`);
  }
  function save() {
    const saved = Library.get(state.id);
    if (!saved) { editDetails(); return; }
    const ok = Library.put({ ...saved, values: state.values, cables: state.cables });
    message = ok ? null : REFUSED;
    drawHeader();
  }

  /* ---------- Files ---------- */

  // Inside a claude.ai preview, files go through its own download prompt.
  const preview = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;

  // Returns false when the person backs out.
  async function give(blob, filename) {
    if (preview) {
      const downloads = await preview;
      if (!downloads) throw new Error('This preview can’t save files.');
      await downloads.save({ filename, data: blob });
      return true;
    }
    const file = new File([blob], filename, { type: blob.type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; /* otherwise download it instead */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return true;
  }
  const fileName = title => title.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 60) || 'patch';
  const longDate = date => date ? new Date(date + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const facts = p => [p.number && `Patch ${p.number}`, longDate(p.date), p.author && `by ${p.author}`].filter(Boolean).join(', ');

  async function offer(makeBlob, name, done) {
    try { if (await give(await makeBlob(), name)) say(done); }
    catch (e) { say(`The file wasn’t saved. ${e?.message ?? ''}`.trim()); }
  }
  const json = patches => new Blob([Library.toFile(patches)], { type: 'application/json' });
  const exportPatch = p => offer(() => json([p]), fileName(p.title) + '.json', `Exported “${p.title}”.`);
  const exportAll = () => {
    const list = Library.all();
    offer(() => json(list), `model-d-patches-${today()}.json`, `Backed up ${count(list.length)}.`);
  };
  const savePicture = p => offer(() => Picture.make(p, facts(p), p.cables.map(c => ({ from: nameIn(OUTPUTS, c[0]), to: nameIn(INPUTS, c[1]), colour: colourOf(c)[3] }))), fileName(p.title) + '.png', `Made a picture of “${p.title}”.`);

  async function importFiles(files) {
    let added = 0, skipped = 0;
    const problems = [];
    for (const f of files) {
      try {
        const r = Library.addFrom(await f.text());
        added += r.added; skipped += r.skipped;
      } catch (e) { problems.push(`${f.name}: ${e.message}`); }
    }
    drawLibrary();
    drawHeader();
    const parts = [];
    if (added || !problems.length) parts.push(`Added ${count(added)}.`);
    if (skipped) parts.push(`${skipped} already here.`);
    say([...parts, ...problems].join(' '));
  }

  /* ---------- The patch list ---------- */

  const count = n => n === 1 ? '1 patch' : `${n} patches`;
  let expanded = null;

  function drawLibrary() {
    const list = Library.all().sort((a, b) => b.updated - a.updated);
    const words = $('search').value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = list.filter(p => {
      const text = [p.title, p.number, p.author, p.notes, p.date, longDate(p.date)].join(' ').toLowerCase();
      return words.every(w => text.includes(w));
    });
    $('export-all').disabled = !list.length;
    $('patches').replaceChildren(...found.map(patchRow));
    if (!found.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = list.length ? 'No patches match that search.' : 'No saved patches yet. Set the panel to match your synth, then tap Save. You can also import patches from a file.';
      $('patches').append(li);
    }
  }
  function patchRow(p) {
    const li = document.createElement('li');
    const open = button('', () => {
      $('library').close();
      if (p.id === state.id && Library.sameSettings(p, state)) return;
      replacePanel(p, `Opened “${p.title}”.`);
    });
    open.className = 'open-patch';
    const title = document.createElement('strong'), meta = document.createElement('span');
    title.textContent = p.title;
    meta.textContent = [p.id === state.id && 'On the panel now', facts(p)].filter(Boolean).join('. ');
    open.append(title, meta);
    const more = button('More', () => { expanded = expanded === p.id ? null : p.id; drawLibrary(); document.querySelector(`[data-more="${CSS.escape(p.id)}"]`)?.focus(); }, `More for ${p.title}`);
    more.dataset.more = p.id;
    more.setAttribute('aria-expanded', expanded === p.id);
    li.append(open, more);
    if (expanded === p.id) {
      const acts = document.createElement('div');
      acts.className = 'acts';
      if (p.notes) { const n = document.createElement('p'); n.textContent = p.notes; acts.append(n); }
      acts.append(
        button('Export', () => exportPatch(p)),
        button('Picture', () => savePicture(p)),
        button('Edit details', () => editDetails(p.id)),
        button('Duplicate', () => {
          const ok = Library.put({ ...p, id: Library.newId(), title: `${p.title.slice(0, 75)} copy` });
          drawLibrary();
          say(ok ? `Duplicated “${p.title}”.` : REFUSED);
        }),
        button('Delete', () => {
          if (!Library.remove(p.id)) { say(REFUSED); return; }
          drawLibrary(); drawHeader();
          say(`Deleted “${p.title}”.`, () => { Library.restore(p); drawLibrary(); drawHeader(); say(`Brought back “${p.title}”.`); });
        }));
      li.append(acts);
    }
    return li;
  }
  function openLibrary() {
    $('search').value = '';
    expanded = null;
    $('library-note').textContent = '';
    drawLibrary();
    $('library').showModal();
  }

  /* ---------- Page ---------- */

  function openTab(id) {
    document.querySelectorAll('.sec').forEach(s => s.classList.toggle('open', s.id === id));
    document.querySelectorAll('#tabs button').forEach(b => {
      const on = b.dataset.for === id;
      b.setAttribute('aria-current', on);
      if (on) $('tabs').scrollTo({ left: b.offsetLeft - ($('tabs').clientWidth - b.offsetWidth) / 2 });
    });
  }

  for (const s of SECTIONS) {
    const sec = document.createElement('section'), h = document.createElement('h2'), drawn = Panel.section(s, { readouts: true, ticks: true });
    sec.id = s.id; sec.className = 'sec';
    h.textContent = s.title;
    drawn.svg.style.maxWidth = s.width * 1.15 + 'px';
    drawn.views.forEach(v => { views[v.c.id] = v; listen(v); });
    sec.append(h, drawn.svg);
    $('panel').insertBefore(sec, $('cables'));
  }
  for (const s of [...SECTIONS, { id: 'cables', title: 'Cables' }]) {
    const b = button(s.tab ?? s.title, () => { openTab(s.id); if (s.controls && !job) choose(s.controls[0].id); });
    b.dataset.for = s.id;
    b.dataset.name = b.textContent;
    $('tabs').append(b);
  }

  $('less').addEventListener('click', () => nudge(controls[current], -1));
  $('more').addEventListener('click', () => nudge(controls[current], 1));
  $('undo').addEventListener('click', () => { state = JSON.parse(past.pop()); pending = null; message = null; store(); drawAll(); });
  $('new').addEventListener('click', () => replacePanel({}, 'New patch. Undo brings the last one back.'));
  $('save').addEventListener('click', save);
  $('recreate').addEventListener('click', startJob);
  $('leave').addEventListener('click', endJob);
  $('restart').addEventListener('click', () => { job.done.clear(); storeJob(); goTo(items()[0]); drawAll(); });
  $('next').addEventListener('click', next);
  $('show-library').addEventListener('click', openLibrary);
  $('close-library').addEventListener('click', () => $('library').close());
  $('search').addEventListener('input', drawLibrary);
  $('export-all').addEventListener('click', exportAll);
  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async e => { const files = [...e.target.files]; e.target.value = ''; await importFiles(files); });
  $('details-form').addEventListener('submit', e => { e.preventDefault(); saveDetails(); });
  $('cancel-details').addEventListener('click', () => $('details').close());
  // Another tab saved or deleted something.
  addEventListener('storage', () => { drawHeader(); if ($('library').open) drawLibrary(); });

  new ResizeObserver(drawWires).observe($('bay'));
  document.fonts.ready.then(drawWires);
  openTab('controllers');
  drawAll();

  if (!preview && location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => { /* works online only */ });
}
