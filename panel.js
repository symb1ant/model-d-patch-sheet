/* Draws the panel sections as SVG and turns stored values into readable settings. */
const Panel = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const TOP = 24, HEIGHT = 596;  // drawing units shown from each section
  const controls = {};
  for (const s of SECTIONS) for (const c of s.controls) controls[c.id] = c;

  const zeroOf = c => c.type === 'knob' ? SCALES[c.scale].zero : 0;
  const limits = c => c.type === 'knob' ? SCALES[c.scale] : { min: 0, max: c.options.length - 1, step: 1 };
  const clean = (c, v) => {
    const { min, max, step } = limits(c);
    return +(Math.round(Math.min(max, Math.max(min, v)) / step) * step).toFixed(2) + 0;
  };

  /* ---------- Reading a value ---------- */

  function timeText(travel, { times }) {
    const show = ms => ms < 1000 ? `${Math.round(ms / 10) * 10} ms` : `${+(ms / 1000).toFixed(1)} s`;
    if (travel === 0) return 'Minimum';
    if (travel < times[0][0]) return 'Under 10 ms';
    for (let i = 0; i < times.length; i++) {
      const [p, ms] = times[i];
      if (travel === p) return show(ms);
      const next = times[i + 1];
      if (next && travel < next[0]) return 'About ' + show(ms + (next[1] - ms) * (travel - p) / (next[0] - p));
    }
    return travel === 100 ? 'Maximum' : 'Over 10 s';
  }
  function read(c, v) {
    if (c.type !== 'knob') return c.options[v];
    const s = SCALES[c.scale];
    if (s.times) return timeText(v, s);
    const n = v.toFixed(s.step < 0.1 ? 2 : 1);
    return s.min < 0 && v > 0 ? '+' + n : n;
  }

  /* ---------- Geometry ---------- */

  const at = (deg, r) => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; };
  const angleOf = (c, v) => {
    if (c.type === 'pick') return -75 + 30 * v;
    const s = SCALES[c.scale];
    return -s.sweep + 2 * s.sweep * (v - s.min) / (s.max - s.min);
  };
  const valueAt = (c, deg) => {
    if (c.type === 'pick') return clean(c, (deg + 75) / 30);
    const s = SCALES[c.scale];
    return clean(c, s.min + (deg + s.sweep) / (2 * s.sweep) * (s.max - s.min));
  };

  /* ---------- Drawing ---------- */

  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    parent?.append(e);
    return e;
  }

  const WAVE_PATHS = {
    'Triangle': 'M-8 5L0 -6L8 5',
    'Triangle-saw': 'M-8 5L2 -6L5 5',
    'Reverse saw': 'M-6 5V-6L7 5',
    'Sawtooth': 'M-7 5L6 -6V5',
    'Square': 'M-8 5V-6H0V5H8',
    'Medium pulse': 'M-8 5V-6H-3V5H8',
    'Narrow pulse': 'M-8 5V-6H-6V5H8'
  };

  function tick(g, deg) {
    const [x1, y1] = at(deg, 29), [x2, y2] = at(deg, 34);
    el('line', { class: 'tick', x1, y1, x2, y2 }, g);
  }
  function drawRotary(view) {
    const { c, g } = view;
    if (c.type === 'knob') {
      const s = SCALES[c.scale];
      const degs = s.times ? Object.keys(s.marks).map(v => angleOf(c, +v))
        : Array.from({ length: s.ticks + 1 }, (_, i) => -s.sweep + 2 * s.sweep * i / s.ticks);
      degs.forEach(d => tick(g, d));
      for (const v in s.marks) {
        if (c.ends && (+v === s.min || +v === s.max)) continue;
        const [x, y] = at(angleOf(c, +v), 44);
        el('text', { class: 'num', x, y: y + 5 }, g, s.marks[v]);
      }
      c.ends?.forEach((lines, i) => lines.forEach((t, row) => el('text', { class: 'num', x: i ? 27 : -27, y: 48 + row * 14 }, g, t)));
    } else {
      view.marks = c.options.map((name, i) => {
        const deg = angleOf(c, i), [x, y] = at(deg, 45);
        tick(g, deg);
        return WAVE_PATHS[name]
          ? el('path', { class: 'wave', d: WAVE_PATHS[name], transform: `translate(${x} ${y})` }, g)
          : el('text', { class: 'num', x, y: y + 5 }, g, name);
      });
    }
    el('circle', { class: 'ring', r: 38 }, g);
    if (c.type === 'knob') view.arc = el('path', { class: 'arc' }, g);
    el('circle', { class: 'body', r: 21 }, g);
    view.hand = el('line', { class: 'hand', x1: 0, y1: -6, x2: 0, y2: -17 }, g);
    if (c.label) el('text', { class: 'name', x: 0, y: -60 }, g, c.label);
    el('circle', { class: 'hit', r: 52 }, g);
  }
  function drawFlip(view) {
    const { c, g } = view;
    const [w, h] = c.upright ? [28, 54] : [54, 28];
    el('rect', { class: 'ring', x: -w / 2 - 6, y: -h / 2 - 6, width: w + 12, height: h + 12, rx: 8 }, g);
    el('rect', { class: 'slot', x: -w / 2, y: -h / 2, width: w, height: h, rx: 4 }, g);
    view.thumb = el('rect', { class: 'thumb', x: -11, y: -11, width: 22, height: 22, rx: 3 }, g);
    if (c.upright) {
      const ys = c.upright === 'down' ? [-34, 45] : [45, -34];
      view.marks = c.options.map((t, i) => el('text', { class: 'opt', x: 0, y: ys[i] }, g, t));
      if (c.label) el('text', { x: 0, y: -56 }, g, c.label);
    } else {
      view.marks = c.options.map((t, i) => el('text', { class: 'opt', x: i ? 23 : -23, y: 31 }, g, t));
      if (c.label) el('text', { x: 0, y: -23 }, g, c.label);
    }
    el('rect', { class: 'hit', x: -42, y: c.upright ? -48 : -38, width: 84, height: c.upright ? 98 : 74 }, g);
  }

  /* One section as SVG, plus a view per control for show().
     With `readouts`, each knob also has its setting written underneath.
     With `ticks`, each control carries a tick mark for the recreate view. */
  function section(s, { readouts = false, ticks = false } = {}) {
    const svg = el('svg', { viewBox: `0 ${TOP} ${s.width} ${HEIGHT}`, role: 'group', 'aria-label': s.title });
    s.titles.forEach(([t, x, y]) => el('text', { class: 'group', x, y }, svg, t));
    const views = s.controls.map(c => {
      const view = { c, g: el('g', { class: `ctl ${c.type}`, transform: `translate(${c.x} ${c.y})`, 'data-id': c.id }, svg) };
      c.type === 'flip' ? drawFlip(view) : drawRotary(view);
      if (readouts && c.type !== 'flip') view.readout = el('text', { class: 'readout', x: 0, y: c.ends ? 80 : 66 }, view.g);
      if (ticks) el('path', { class: 'check', d: 'M-13 1L-4 10L14 -10' }, view.g);
      return view;
    });
    return { svg, views };
  }

  function arcPath(c, v) {
    const a = angleOf(c, zeroOf(c)), b = angleOf(c, v);
    if (a === b) return 'M0 0';
    const [x1, y1] = at(Math.min(a, b), 26), [x2, y2] = at(Math.max(a, b), 26);
    return `M${x1} ${y1}A26 26 0 ${Math.abs(b - a) > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  }
  function show(view, v) {
    const { c, g } = view;
    g.classList.toggle('moved', v !== zeroOf(c));
    if (c.type === 'flip') {
      const d = v ? 13 : -13;
      view.thumb.setAttribute('transform', c.upright ? `translate(0 ${c.upright === 'down' ? d : -d})` : `translate(${d} 0)`);
    } else {
      view.hand.setAttribute('transform', `rotate(${angleOf(c, v)})`);
      view.arc?.setAttribute('d', arcPath(c, v));
      if (view.readout) view.readout.textContent = read(c, v);
    }
    view.marks?.forEach((m, i) => m.classList.toggle('now', i === v));
  }

  return { TOP, HEIGHT, controls, zeroOf, limits, clean, read, valueAt, section, show };
})();
