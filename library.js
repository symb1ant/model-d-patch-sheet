/* Saved patches: storage on this device, plus the file format for export and import. */
const Library = (() => {
  const KEY = 'model-d-patch-library';
  const FORMAT = 'model-d-patches';
  const LIMITS = { title: 80, number: 20, date: 10, author: 80, notes: 2000 };

  const newId = () => globalThis.crypto?.randomUUID?.() ??
    Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

  // The first colour no cable is using yet, or the least used once they all are.
  function freeColour(cables) {
    const uses = id => cables.filter(c => c[2] === id).length;
    return CABLE_COLOURS.map(c => c[0]).reduce((best, id) => uses(id) < uses(best) ? id : best);
  }

  // Complete, valid panel settings from whatever was stored or imported.
  function settings(raw) {
    const values = {};
    for (const id in Panel.controls) {
      const c = Panel.controls[id], v = raw?.values?.[id];
      values[id] = Number.isFinite(v) ? Panel.clean(c, v) : Panel.zeroOf(c);
    }
    const known = (list, id) => list.some(j => j[0] === id);
    const cables = (Array.isArray(raw?.cables) ? raw.cables : [])
      .filter(c => Array.isArray(c) && known(OUTPUTS, c[0]) && known(INPUTS, c[1]))
      .map(c => [c[0], c[1], known(CABLE_COLOURS, c[2]) ? c[2] : null]);
    // Patches saved before cables had colours get one per cable.
    for (const c of cables) c[2] ??= freeColour(cables);
    return { values, cables };
  }
  function patch(raw) {
    const p = { id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 64) : newId() };
    for (const k in LIMITS) p[k] = (typeof raw[k] === 'string' ? raw[k] : '').slice(0, LIMITS[k]);
    p.title = p.title.trim() || 'Untitled patch';
    if (!/^\d{4}-\d\d-\d\d$/.test(p.date)) p.date = '';
    p.updated = Number.isFinite(raw.updated) ? raw.updated : 0;
    return { ...p, ...settings(raw) };
  }

  const sameSettings = (a, b) => JSON.stringify([a.values, a.cables]) === JSON.stringify([b.values, b.cables]);
  const samePatch = (a, b) => sameSettings(a, b) && Object.keys(LIMITS).every(k => a[k] === b[k]);

  function all() {
    try {
      const list = JSON.parse(localStorage.getItem(KEY))?.patches;
      return Array.isArray(list) ? list.filter(p => p && typeof p === 'object').map(patch) : [];
    } catch { return []; }
  }
  // False when the browser refuses to store it.
  function write(patches) {
    try { localStorage.setItem(KEY, JSON.stringify({ version: 1, patches })); return true; } catch { return false; }
  }
  const get = id => all().find(p => p.id === id);
  function put(raw) {
    const p = patch({ ...raw, updated: Date.now() }), list = all(), i = list.findIndex(x => x.id === p.id);
    if (i < 0) list.push(p); else list[i] = p;
    // Ask the browser not to clear saved patches when space runs low.
    navigator.storage?.persist?.().catch(() => {});
    return write(list);
  }
  // Put a deleted patch back exactly as it was.
  const restore = p => write([...all().filter(x => x.id !== p.id), p]);
  const remove = id => write(all().filter(p => p.id !== id));

  const toFile = patches => JSON.stringify({ format: FORMAT, version: 1, patches }, null, 2);

  /* Add patches from a file's text. Nothing already saved is replaced: a patch that is
     identical is skipped, and a different version of a saved patch is added beside it. */
  function addFrom(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('That file isn’t a patch file.'); }
    if (data?.format !== FORMAT || !Array.isArray(data.patches)) throw new Error('That file isn’t a patch file.');
    if (data.version > 1) throw new Error('That file comes from a newer version of this app. Update the app, then import it again.');
    const list = all();
    let added = 0, skipped = 0;
    for (const raw of data.patches) {
      if (!raw || typeof raw !== 'object') continue;
      const p = patch(raw);
      if (list.some(x => samePatch(x, p))) { skipped++; continue; }
      if (list.some(x => x.id === p.id)) p.id = newId();
      list.push(p);
      added++;
    }
    if (added && !write(list)) throw new Error('This browser has no room to save those patches.');
    return { added, skipped };
  }

  return { newId, freeColour, settings, sameSettings, all, get, put, restore, remove, toFile, addFrom };
})();
