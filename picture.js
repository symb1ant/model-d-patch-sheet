/* Draws a filled-in patch sheet as a PNG, by painting the panel's SVG onto a canvas. */
const Picture = (() => {
  const MARGIN = 40, SCALE = 2;
  const FONT = 'Inter, system-ui, sans-serif', TITLE_FONT = '"Space Grotesk", sans-serif';
  const INK = '#0e0f11', FIELD = '#ff7a1a';

  function outline(e) {
    const n = k => +e.getAttribute(k) || 0, p = new Path2D();
    if (e.tagName === 'path') return new Path2D(e.getAttribute('d'));
    if (e.tagName === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, 7);
    if (e.tagName === 'line') { p.moveTo(n('x1'), n('y1')); p.lineTo(n('x2'), n('y2')); }
    if (e.tagName === 'rect') p.roundRect ? p.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx')) : p.rect(n('x'), n('y'), n('width'), n('height'));
    return p;
  }
  function paint(ctx, e) {
    if (e.classList.contains('hit') || e.classList.contains('ring')) return;
    ctx.save();
    const m = e.tagName === 'svg' ? null : e.transform.baseVal.consolidate()?.matrix;
    if (m) ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    if (e.children.length || e.tagName === 'svg') for (const k of e.children) paint(ctx, k);
    else if (e.tagName !== 'g') {
      const s = getComputedStyle(e);
      ctx.fillStyle = s.fill;
      if (e.tagName === 'text') {
        ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
        ctx.textAlign = 'center';
        ctx.fillText(e.textContent, +e.getAttribute('x'), +e.getAttribute('y'));
      } else {
        const p = outline(e);
        if (s.fill !== 'none' && e.tagName !== 'line') ctx.fill(p);
        if (s.stroke !== 'none') {
          ctx.strokeStyle = s.stroke; ctx.lineWidth = parseFloat(s.strokeWidth);
          ctx.lineCap = s.strokeLinecap; ctx.lineJoin = s.strokeLinejoin;
          ctx.stroke(p);
        }
      }
    }
    ctx.restore();
  }

  function wrap(ctx, text, width) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (let word of para.split(' ')) {
        const joined = line ? line + ' ' + word : word;
        if (ctx.measureText(joined).width <= width) { line = joined; continue; }
        if (line) lines.push(line);
        // Break a single word that is wider than the sheet.
        while (ctx.measureText(word).width > width) {
          let n = word.length;
          while (n > 1 && ctx.measureText(word.slice(0, n)).width > width) n--;
          lines.push(word.slice(0, n));
          word = word.slice(n);
        }
        line = word;
      }
      lines.push(line);
    }
    return lines;
  }

  async function make(patch, facts, cables) {
    await Promise.all([FONT, TITLE_FONT].map(f => document.fonts.load(`600 16px ${f}`))).catch(() => {});
    const panelWidth = SECTIONS.reduce((n, s) => n + s.width, 0), width = panelWidth + 2 * MARGIN;
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');

    ctx.font = `400 18px ${FONT}`;
    const notes = patch.notes ? wrap(ctx, patch.notes, panelWidth) : [];
    const perRow = 3, cableRows = Math.ceil(cables.length / perRow), rowHeight = 36;
    const head = 100, factsHeight = facts ? 40 : 0;
    const panelTop = head + 24 + factsHeight + notes.length * 27 + (notes.length ? 14 : 0);
    const boxHeight = 40 + Panel.HEIGHT;
    const height = panelTop + boxHeight + (cableRows ? 56 + cableRows * rowHeight : 0) + MARGIN;
    canvas.width = width * SCALE;
    canvas.height = height * SCALE;
    ctx.scale(SCALE, SCALE);

    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = FIELD; ctx.fillRect(0, 0, width, head);
    ctx.fillStyle = INK;
    ctx.font = `700 42px ${TITLE_FONT}`;
    ctx.fillText(patch.title, MARGIN, 65, panelWidth);
    ctx.font = `600 20px ${FONT}`;
    if (facts) ctx.fillText(facts, MARGIN, head + 42, panelWidth);
    ctx.font = `400 18px ${FONT}`;
    notes.forEach((t, i) => ctx.fillText(t, MARGIN, head + 24 + factsHeight + 20 + i * 27));

    // The sections are drawn in light colours whatever the device's theme. They need to be in the page to pick up its styles.
    const stage = document.createElement('div');
    stage.style.cssText = 'display:none;color-scheme:light';
    document.body.append(stage);
    try {
      let x = MARGIN;
      SECTIONS.forEach((s, i) => {
        const { svg, views } = Panel.section(s, { readouts: true });
        stage.append(svg);
        views.forEach(v => Panel.show(v, patch.values[v.c.id]));
        if (i) { ctx.fillStyle = INK; ctx.fillRect(x - 1, panelTop, 2, boxHeight); }
        ctx.fillStyle = INK; ctx.font = `700 21px ${TITLE_FONT}`; ctx.textAlign = 'center';
        ctx.fillText(s.title, x + s.width / 2, panelTop + 28);
        ctx.save();
        ctx.translate(x, panelTop + 40 - Panel.TOP);
        paint(ctx, svg);
        ctx.restore();
        x += s.width;
      });
    } finally { stage.remove(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.strokeRect(MARGIN, panelTop, panelWidth, boxHeight);

    // Each cable is a coloured line with its number at both ends, between the names of its jacks.
    if (cables.length) {
      const top = panelTop + boxHeight, column = panelWidth / perRow, nameWidth = 170, lineWidth = 90;
      ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = `700 21px ${TITLE_FONT}`;
      ctx.fillText('Patch cables', MARGIN, top + 40);
      cables.forEach((c, i) => {
        const x = MARGIN + (i % perRow) * column + nameWidth, y = top + 74 + Math.floor(i / perRow) * rowHeight;
        ctx.strokeStyle = c.colour; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lineWidth, y); ctx.stroke();
        ctx.textAlign = 'center'; ctx.font = `700 14px ${FONT}`;
        for (const end of [x, x + lineWidth]) {
          ctx.fillStyle = c.colour; ctx.beginPath(); ctx.arc(end, y, 12, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.fillText(i + 1, end, y + 5);
        }
        ctx.fillStyle = INK; ctx.font = `600 18px ${FONT}`;
        ctx.textAlign = 'right'; ctx.fillText(c.from, x - 20, y + 6, nameWidth - 20);
        ctx.textAlign = 'left'; ctx.fillText(c.to, x + lineWidth + 20, y + 6, 180);
      });
    }
    return new Promise((done, fail) => canvas.toBlob(b => b ? done(b) : fail(new Error('The picture could not be made.')), 'image/png'));
  }
  return { make };
})();
