/* ND CUSTOM FX FORGE 2.0 · my builds
 * Saved builds live in this browser's localStorage only. They are not synced anywhere:
 * the backup file (export) is how a build moves to another device or browser.
 * Uploaded WAVs are not stored in a build (they can be large); library sounds are, by link.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge-core.js'));
  else root.NDLibrary = factory(root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';
  const KEY = 'nd-forge-builds-v1';
  const CATS = ['vocals', 'witch house', 'industrial', 'house', 'ambient', 'dub', 'experimental', 'personal favorites'];
  const store = {
    read() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && Array.isArray(j.builds) ? j : { v: 1, builds: [] }; } catch (_) { return { v: 1, builds: [] }; } },
    write(j) { try { localStorage.setItem(KEY, JSON.stringify(j)); return true; } catch (_) { return false; } }
  };
  const id = () => 'nd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // keep everything except the bytes of uploaded sounds
  function portable(pack) {
    const p = F.clone(pack); let left = 0;
    p.samples = p.samples.map(x => { if (!x) return null; if (x.src === 'library') return x; left++; return Object.assign({}, x, { missing: true }); });
    return { pack: p, uploadsLeftOut: left };
  }
  function list(cat) { const b = store.read().builds.slice().sort((a, b) => b.updated - a.updated); return cat ? b.filter(x => x.category === cat) : b; }
  function get(bid) { return store.read().builds.find(b => b.id === bid) || null; }
  function save(pack, o) {
    const j = store.read(), now = Date.now(), { pack: p, uploadsLeftOut } = portable(pack);
    let b = o.id && j.builds.find(x => x.id === o.id);
    if (b) Object.assign(b, { pack: p, uploadsLeftOut, updated: now, name: o.name || b.name, category: o.category || b.category });
    else { b = { id: id(), name: o.name || pack.name || 'untitled build', category: CATS.includes(o.category) ? o.category : 'personal favorites', created: now, updated: now, pack: p, uploadsLeftOut }; j.builds.push(b); }
    return store.write(j) ? b : null;
  }
  function patch(bid, fields) { const j = store.read(), b = j.builds.find(x => x.id === bid); if (!b) return null; Object.assign(b, fields, { updated: Date.now() }); return store.write(j) ? b : null; }
  function duplicate(bid) { const j = store.read(), b = j.builds.find(x => x.id === bid); if (!b) return null; const c = Object.assign(F.clone(b), { id: id(), name: (b.name + ' copy').slice(0, 40), created: Date.now(), updated: Date.now() }); j.builds.push(c); return store.write(j) ? c : null; }
  function remove(bid) { const j = store.read(); j.builds = j.builds.filter(x => x.id !== bid); return store.write(j); }
  // backup files: one build, or all of them
  function exportBuilds(ids) {
    const all = store.read().builds, sel = ids ? all.filter(b => ids.includes(b.id)) : all;
    return JSON.stringify({ ndforge: 2, kind: 'builds', exported: new Date().toISOString(), note: 'ND Custom FX Forge backup. Uploaded WAVs are not included.', builds: sel }, null, 2);
  }
  function importBuilds(text) {
    const j = JSON.parse(text);
    const incoming = j && j.ndforge && Array.isArray(j.builds) ? j.builds : j && j.ndforge && j.pack ? [{ name: j.title || j.pack.name, category: 'personal favorites', pack: j.pack }] : null;
    if (!incoming) return null;
    const lib = store.read(), added = [];
    for (const b of incoming) {
      if (!b || !b.pack || !Array.isArray(b.pack.slots) || b.pack.slots.length !== 4) continue;
      const n = { id: id(), name: String(b.name || 'imported build').slice(0, 40), category: CATS.includes(b.category) ? b.category : 'personal favorites', created: Date.now(), updated: Date.now(), pack: b.pack, uploadsLeftOut: b.uploadsLeftOut || 0 };
      lib.builds.push(n); added.push(n);
    }
    return store.write(lib) ? added : null;
  }
  return { CATS, list, get, save, patch, duplicate, remove, exportBuilds, importBuilds, portable };
});
