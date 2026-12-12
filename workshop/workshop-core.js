/* MY WORKSHOP · core
 * One data model and one store for everything a person makes on the hub: Forge configurations,
 * signal chains, modified presets, collections, sample assignments, character combinations and
 * performance setups. Every tool saves through this file (hub/workshop-save.js), so there is one
 * saving system, not one per tool.
 *
 * Storage: IndexedDB "nd-workshop" in this browser, on this device. No account, no server, no sync.
 * Backups are .ndworkshop.json files the person exports and imports themselves.
 * Every configuration is checked by the FX Stability Guard (forge/stability-guard.js) when it is
 * saved, imported or restored; a creation can be stored as a draft while blocked, but it can only be
 * marked finished, exported, shared or installed after it passes the guard's gate.
 *
 * Loaded by workshop.html, by every tool that has "save to my workshop", and by tests/workshop.test.js
 * (which runs it on an in-memory store).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(() => require('../forge/stability-guard.js'), () => require('../forge/forge-core.js'));
  else root.NDWorkshop = factory(() => root.NDGuard, () => root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (guardRef, forgeRef) {
  'use strict';

  const FORMAT = 'nd-workshop', SCHEMA = 1, DB = 'nd-workshop', DB_VERSION = 1;
  const LIM = { name: 60, description: 500, category: 32, tag: 24, tags: 12, note: 200, label: 40, versions: 40, unnamed: 15, file: 60 * 1024 * 1024, record: 8 * 1024 * 1024, items: 2000, members: 64, notes: 300 };
  const KINDS = {
    'fx-config':   { label: 'fx configuration', glyph: '⬢', editor: 'forge', config: true, blurb: 'a four-slot pack: config.json, with the Forge build when it came from the Forge' },
    'signal-chain':{ label: 'signal chain', glyph: '⟿', editor: 'chain', config: true, blurb: 'one chain from the Signal Chain Designer' },
    'preset':      { label: 'modified preset', glyph: '◈', editor: 'workshop', config: true, blurb: 'a single effect, often a duplicate of a Nola Drift preset' },
    'collection':  { label: 'fx collection', glyph: '❖', editor: 'workshop', config: false, blurb: 'your own collection of presets, creations and sounds' },
    'samples':     { label: 'sample assignment', glyph: '◉', editor: 'sample-forge', config: false, blurb: 'four sounds for the white button, with their play modes' },
    'character':   { label: 'character combination', glyph: '☾', editor: 'characters', config: true, blurb: 'a vocal character: four presets around one identity' },
    'performance': { label: 'performance configuration', glyph: '✦', editor: 'workshop', config: true, blurb: 'a pack plus how you perform it: per-slot notes and a set note' }
  };
  const CATEGORIES = ['witch house', 'dark ambient', 'gothic', 'industrial', 'dream', 'lo-fi', 'house & techno', 'dj tools', 'hip-hop', 'drum & bass', 'experimental', 'vocal character', 'live performance', 'other'];
  const FAV_TYPES = { preset: 'fx preset', character: 'vocal character', collection: 'collection', chain: 'signal chain', sound: 'sound', creation: 'creation' };
  const PLAYMODES = ['oneshot', 'hold', 'startstop'];

  // ------------------------------------------------------------------ helpers
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const clone = o => o == null ? o : (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
  const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max);
  const iso = t => new Date(t == null ? Date.now() : t).toISOString();
  const validIso = v => typeof v === 'string' && !isNaN(Date.parse(v));
  let seq = 0;
  const newId = (p) => (p || 'w') + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 7);
  const isBytes = v => v instanceof Uint8Array;
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); };
  const unb64 = s => { const bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const sizeOf = rec => { let n = 0; const walk = v => { if (isBytes(v)) n += v.length; else if (Array.isArray(v)) v.forEach(walk); else if (isObj(v)) for (const k in v) { n += k.length; walk(v[k]); } else if (typeof v === 'string') n += v.length; else n += 8; }; walk(rec); return n; };

  // ------------------------------------------------------------------ configuration of a creation
  // The config.json a creation would install, when it has one (null otherwise).
  function configOf(c) {
    const p = c && c.payload; if (!p) return null;
    const G = guardRef ? safe(guardRef) : null;
    switch (c.kind) {
      case 'fx-config': case 'performance': return isObj(p.config) ? p.config : null;
      case 'preset': return isObj(p.preset) ? (G ? G.wrapPreset(p.preset, str(c.name, 32).toUpperCase() || 'MY PRESET') : null) : null;
      case 'signal-chain': return p.chain && isObj(p.chain.ep2350Preset) ? (G ? G.wrapPreset(p.chain.ep2350Preset, str(c.name, 32).toUpperCase() || 'SIGNAL CHAIN') : null) : null;
      // the same as the Vocal Character Library's own config(): plain names, comment, list, modulation, trigger on the SAMPLE row
      case 'character': return p.character && Array.isArray(p.character.presets) ? { name: str(c.name, 32).toUpperCase().replace(/[^\x20-\x7E]/g, '').trim() || 'VOCAL CHARACTER', presets: p.character.presets.map((x, i) => characterPreset(x, i)) } : null;
      default: return null;
    }
  }
  function safe(f) { try { return f(); } catch (_) { return null; } }
  // character presets carry library-only fields (role…); the config keeps what the guide describes
  function characterPreset(p, i) {
    const asc = (v, n) => String(v == null ? '' : v).replace(/[^\x20-\x7E]/g, '').replace(/"/g, "'").slice(0, n).trim();
    const o = { pos: i, name: asc(p && p.name, 24) || 'SLOT 0' + (i + 1) };
    const cm = asc(p && p.comment, 200); if (cm) o.comment = cm;
    o.list = clone(p && Array.isArray(p.list) ? p.list : []);
    for (const k of ['handle', 'shake', 'lfo']) if (p && p[k]) o[k] = clone(p[k]);
    const s = o.list.findIndex(b => b && b.effect === 'SAMPLE'); if (s >= 0) o.trigger = { row: s };
    return o;
  }
  function slotsOf(c) {
    const cfg = configOf(c);
    if (cfg && Array.isArray(cfg.presets)) return cfg.presets.map(p => (p && p.name) || '?');
    if (c.kind === 'samples' && c.payload && Array.isArray(c.payload.sounds)) return c.payload.sounds.map(s => (s && s.name) || 'empty');
    if (c.kind === 'collection' && c.payload && Array.isArray(c.payload.members)) return c.payload.members.map(m => m.name || m.ref);
    return [];
  }

  // Compatibility block stored with every creation. Recomputed on save, import and restore: never trusted from a file.
  function compat(c, opts) {
    opts = opts || {};
    const G = safe(guardRef), cfg = configOf(c), out = { checkedAt: iso(), hardwareTested: false, slots: slotsOf(c) };
    if (KINDS[c.kind] && KINDS[c.kind].config) {
      if (!cfg) return Object.assign(out, { outcome: 'blocked', label: 'Blocked', summary: 'no configuration found in this creation', rules: G ? G.VERSION : null });
      if (!G) return Object.assign(out, { outcome: 'unchecked', label: 'Not checked', summary: 'the FX Stability Guard isn\'t loaded', rules: null });
      const rep = G.check(cfg);
      return Object.assign(out, { outcome: rep.outcome, label: rep.label, summary: rep.summary, minProfile: rep.minProfile, rules: rep.rulesVersion, effects: (cfg.presets || []).map(p => (p.list || []).map(x => x && x.effect)), samples: 'samples' in cfg ? 'custom' : 'built-in', issues: rep.issues.filter(i => i.severity !== 'note').slice(0, 12).map(i => ({ id: i.id, severity: i.severity, msg: i.msg })) });
    }
    if (c.kind === 'samples') {
      const v = checkSounds(c.payload && c.payload.sounds);
      return Object.assign(out, { outcome: v.ok ? 'pass' : 'blocked', label: v.ok ? 'Stable' : 'Blocked', summary: v.ok ? 'four sounds, every one a WAV the mic reads, and they fit in ~1 MB.' : v.problems[0], samples: 'custom', issues: v.problems.map(m => ({ id: 'SM-FILES', severity: 'block', msg: m })) });
    }
    if (c.kind === 'collection') {
      const broken = opts.resolve ? (c.payload.members || []).filter(m => !opts.resolve(m)) : [];
      return Object.assign(out, { outcome: broken.length ? 'blocked' : 'pass', label: broken.length ? 'Blocked' : 'Stable', summary: broken.length ? `${broken.length} member${broken.length > 1 ? 's' : ''} can't be found: ${broken.map(m => m.name || m.ref).slice(0, 3).join(', ')}` : 'every member can be found. each preset is checked again when you build a pack.', issues: broken.map(m => ({ id: 'WS-REF', severity: 'block', msg: `"${m.name || m.ref}" isn't available any more` })) });
    }
    return Object.assign(out, { outcome: 'pass', label: 'Stable', summary: '' });
  }
  function checkSounds(sounds) {
    const F = safe(forgeRef), problems = [];
    if (!Array.isArray(sounds) || sounds.length !== 4) return { ok: false, problems: ['a sample assignment needs exactly four sounds (1.wav–4.wav)'] };
    const sizes = [];
    sounds.forEach((s, i) => {
      if (!isObj(s)) return problems.push(`sound ${i + 1} is missing`);
      if (!PLAYMODES.includes(s.mode)) problems.push(`sound ${i + 1}: play mode must be oneshot, hold or startstop`);
      if (isBytes(s.bytes)) {
        const info = F ? F.parseWav(s.bytes) : { ok: true };
        if (!info.ok) problems.push(`sound ${i + 1} (${s.name || '?'}): ${info.err}`);
        sizes.push(s.bytes.length);
      } else if (typeof s.url === 'string' && /^\/[\w\-./%]+\.wav$/i.test(s.url)) sizes.push(+s.size || 0);
      else problems.push(`sound ${i + 1} (${s.name || '?'}) has no audio: its file is missing`);
    });
    if (F && sizes.length === 4) { const st = F.storage(4096, sizes); if (st.free < 0) problems.push(`the four sounds are ${Math.ceil(-st.free / 1024)} kb bigger than the mic can hold (~1 MB)`); }
    return { ok: !problems.length, problems };
  }

  // ------------------------------------------------------------------ validation
  // Throws a readable Error for anything that can't be stored. Returns a clean copy.
  function normalize(input, opts) {
    opts = opts || {};
    if (!isObj(input)) throw new Error('not a creation');
    const kind = input.kind;
    if (!KINDS[kind]) throw new Error(`unknown kind "${str(kind, 30)}"`);
    const name = str(input.name, LIM.name);
    if (!name) throw new Error('a creation needs a name');
    const c = {
      schema: SCHEMA, id: typeof input.id === 'string' && /^[\w-]{4,64}$/.test(input.id) ? input.id : newId(),
      kind, name, description: str(input.description, LIM.description), category: str(input.category, LIM.category) || 'other',
      tags: Array.isArray(input.tags) ? [...new Set(input.tags.map(t => str(t, LIM.tag).toLowerCase()).filter(Boolean))].slice(0, LIM.tags) : [],
      created: validIso(input.created) ? input.created : iso(), modified: validIso(input.modified) ? input.modified : iso(),
      status: input.status === 'finished' ? 'finished' : 'draft', favorite: !!input.favorite,
      source: normSource(input.source), payload: normPayload(kind, input.payload),
      versions: [], reviewed: input.reviewed && typeof input.reviewed === 'object' ? { mode: str(input.reviewed.mode, 16), at: validIso(input.reviewed.at) ? input.reviewed.at : iso(), rules: str(input.reviewed.rules, 16) } : null
    };
    if (Array.isArray(input.versions)) for (const v of input.versions.slice(-LIM.versions)) { try { c.versions.push(normVersion(kind, v)); } catch (_) {} }
    c.compat = compat(c, opts);
    // a creation marked finished must still pass: one that fails the guard now goes back to draft, and says why
    if (c.status === 'finished' && (c.compat.outcome === 'blocked' || (c.compat.outcome === 'warning' && !c.reviewed))) { c.status = 'draft'; c.demoted = c.compat.summary; }
    if (sizeOf(c) > LIM.record) throw new Error(`"${name}" is too large to store (max ${LIM.record / 1024 / 1024} MB per creation)`);
    return c;
  }
  function normSource(s) {
    if (!isObj(s)) return { kind: 'workshop' };
    const o = { kind: ['nola-drift', 'tool', 'import', 'duplicate', 'workshop'].includes(s.kind) ? s.kind : 'workshop' };
    for (const k of ['tool', 'ref', 'title', 'collection', 'pack', 'note']) if (s[k] != null) o[k] = str(s[k], 120);
    if (isObj(s.original)) o.original = { id: str(s.original.id, 64), name: str(s.original.name, 80), collection: str(s.original.collection, 80), pack: str(s.original.pack, 80), kind: str(s.original.kind, 30) };
    return o;
  }
  function normPayload(kind, p) {
    if (!isObj(p)) throw new Error('the creation has no content');
    switch (kind) {
      case 'fx-config': case 'performance': {
        if (!isObj(p.config)) throw new Error('missing config.json content');
        const o = { config: clone(p.config) };
        if (isObj(p.forge)) o.forge = clone(p.forge);
        if (typeof p.fxmaker === 'string') o.fxmaker = p.fxmaker.slice(0, 2000);
        if (Array.isArray(p.sounds)) o.sounds = p.sounds.slice(0, 4).map(normSound);
        if (kind === 'performance') { o.notes = Array.isArray(p.notes) ? [0, 1, 2, 3].map(i => str(p.notes[i], LIM.notes)) : ['', '', '', '']; o.set = str(p.set, LIM.description); }
        return o;
      }
      case 'preset': if (!isObj(p.preset) || !Array.isArray(p.preset.list)) throw new Error('missing preset'); return { preset: clone(p.preset) };
      case 'signal-chain': if (!isObj(p.chain) || !Array.isArray(p.chain.modules)) throw new Error('missing signal chain'); return { chain: clone(p.chain) };
      case 'character': if (!isObj(p.character) || !Array.isArray(p.character.presets)) throw new Error('missing character'); return { character: clone(p.character) };
      case 'samples': if (!Array.isArray(p.sounds)) throw new Error('missing sounds'); return { sounds: p.sounds.slice(0, 4).map(normSound) };
      case 'collection': {
        const m = Array.isArray(p.members) ? p.members : [];
        if (m.length > LIM.members) throw new Error(`a collection holds up to ${LIM.members} members`);
        return { members: m.filter(isObj).map(x => ({ type: ['creation', 'preset', 'sound', 'character', 'chain'].includes(x.type) ? x.type : 'preset', ref: str(x.ref, 80), name: str(x.name, 80) })).filter(x => x.ref) };
      }
    }
    throw new Error('unknown kind');
  }
  function normSound(s) {
    if (!isObj(s)) return null;
    const o = { name: str(s.name, 60) || 'sound', mode: PLAYMODES.includes(s.mode) ? s.mode : 'oneshot' };
    if (isBytes(s.bytes)) o.bytes = s.bytes;
    else if (typeof s.bytes === 'string' && s.bytes.length < 3e6) { try { o.bytes = unb64(s.bytes); } catch (_) {} }
    if (typeof s.url === 'string' && /^\/[\w\-./%]+\.wav$/i.test(s.url)) o.url = s.url;
    if (s.ref) o.ref = str(s.ref, 64);
    if (Number.isFinite(+s.size)) o.size = +s.size;
    return o;
  }
  function normVersion(kind, v) {
    if (!isObj(v)) throw new Error('bad version');
    return { id: typeof v.id === 'string' ? str(v.id, 64) : newId('v'), at: validIso(v.at) ? v.at : iso(), label: v.label ? str(v.label, LIM.label) : null, note: str(v.note, LIM.note), name: str(v.name, LIM.name), description: str(v.description, LIM.description), payload: lightPayload(kind, normPayload(kind, v.payload)) };
  }
  // versions of a sample assignment keep names and play modes, not the audio (storage stays small)
  function lightPayload(kind, p) {
    if (kind !== 'samples' && !(p.sounds)) return p;
    const q = Object.assign({}, p);
    if (Array.isArray(q.sounds)) q.sounds = q.sounds.map(s => s && Object.assign({}, s, { bytes: undefined, versionedWithoutAudio: isBytes(s.bytes) || undefined }));
    return q;
  }

  // ------------------------------------------------------------------ store adapters
  function idbAdapter() {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((ok, no) => {
      try {
        const r = indexedDB.open(DB, DB_VERSION);
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' }); if (!d.objectStoreNames.contains('favs')) d.createObjectStore('favs', { keyPath: 'key' }); if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' }); };
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error || new Error('IndexedDB is unavailable')); r.onblocked = () => no(new Error('the workshop database is open in an older tab: close it and reload'));
      } catch (e) { no(e); }
    }));
    const run = async (store, mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(store, mode), s = t.objectStore(store); let res; const q = fn(s); if (q) q.onsuccess = () => { res = q.result; }; t.oncomplete = () => ok(res); t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('storage write was aborted (the browser may be out of space)')); }); };
    return {
      persistent: true, name: 'IndexedDB',
      all: store => run(store, 'readonly', s => s.getAll()),
      get: (store, key) => run(store, 'readonly', s => s.get(key)),
      put: (store, rec) => run(store, 'readwrite', s => s.put(rec)),
      del: (store, key) => run(store, 'readwrite', s => s.delete(key)),
      replace: async (store, recs) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(store, 'readwrite'), s = t.objectStore(store); s.clear(); for (const r of recs) s.put(r); t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('restore was aborted: nothing changed')); }); },
      probe: async () => { await open(); return true; }
    };
  }
  function memoryAdapter() {
    const m = { items: new Map(), favs: new Map(), meta: new Map() }, key = { items: 'id', favs: 'key', meta: 'key' };
    return {
      persistent: false, name: 'memory',
      all: async s => [...m[s].values()].map(clone), get: async (s, k) => clone(m[s].get(k)),
      put: async (s, r) => { m[s].set(r[key[s]], clone(r)); }, del: async (s, k) => { m[s].delete(k); },
      replace: async (s, recs) => { m[s].clear(); for (const r of recs) m[s].set(r[key[s]], clone(r)); }, probe: async () => true
    };
  }

  // ------------------------------------------------------------------ the store
  function createStore(adapter) {
    let A = adapter || null, ready = null;
    const listeners = new Set();
    const bc = (typeof BroadcastChannel === 'function' && typeof window !== 'undefined') ? safe(() => new BroadcastChannel('nd-workshop')) : null;  // other open tabs update too
    const emit = (what, detail) => {
      for (const f of listeners) safe(() => f(what, detail));
      if (bc) safe(() => bc.postMessage({ what, id: detail && detail.id }));
      if (typeof dispatchEvent === 'function' && typeof CustomEvent === 'function') safe(() => dispatchEvent(new CustomEvent('nd-workshop-change', { detail: { what, id: detail && detail.id } })));
    };
    if (bc) bc.onmessage = e => { for (const f of listeners) safe(() => f(e.data.what, e.data, true)); };
    async function init() {
      if (A) return A;
      if (typeof indexedDB !== 'undefined') { const a = idbAdapter(); try { await a.probe(); A = a; return A; } catch (_) {} }
      A = memoryAdapter(); return A;
    }
    const go = () => ready || (ready = init());

    async function list() { await go(); return (await A.all('items')).sort((a, b) => b.modified.localeCompare(a.modified)); }
    async function get(id) { await go(); return (await A.get('items', id)) || null; }
    async function recent(n) { return (await list()).slice(0, n || 10); }

    // save a new creation, or update one. opts.expect: the modified stamp the caller loaded
    // (refuses to overwrite a newer copy). opts.revision: label for this version. opts.asNew: new identity.
    async function save(input, opts) {
      opts = opts || {}; await go();
      const now = iso();
      const existing = input.id && !opts.asNew ? await A.get('items', input.id) : null;
      if (opts.asNew || (input.id && !existing && opts.mustExist)) input = Object.assign({}, input, { id: undefined });
      if (existing && opts.expect && existing.modified !== opts.expect) { const e = new Error(`"${existing.name}" was changed somewhere else (another tab?) after you opened it. reload it before saving, or save yours as a new creation.`); e.code = 'conflict'; throw e; }
      if (!existing && (await A.all('items')).length >= LIM.items) throw new Error(`the workshop holds up to ${LIM.items} creations. export and remove some first.`);
      const c = normalize(Object.assign({}, input, existing ? { id: existing.id, created: existing.created, versions: existing.versions } : { created: now }, { modified: now }), opts);
      if (existing) c.versions = addVersion(existing, c, opts.revision, opts.note);
      else if (opts.revision) c.versions = [{ id: newId('v'), at: now, label: str(opts.revision, LIM.label), note: str(opts.note, LIM.note), name: c.name, description: c.description, payload: lightPayload(c.kind, clone(c.payload)) }];
      await A.put('items', c);
      emit(existing ? 'update' : 'create', c);
      return c;
    }
    // keeps the previous state as a version: every named one (up to the cap), the newest unnamed ones
    function addVersion(prev, next, label, note) {
      const vs = (prev.versions || []).slice();
      const same = JSON.stringify(lightPayload(prev.kind, prev.payload)) === JSON.stringify(lightPayload(next.kind, next.payload)) && prev.name === next.name && prev.description === next.description;
      if (!same || label) vs.push({ id: newId('v'), at: prev.modified, label: label ? str(label, LIM.label) : null, note: str(note, LIM.note) || (same ? '' : 'before the change on ' + next.modified.slice(0, 16).replace('T', ' ')), name: prev.name, description: prev.description, payload: lightPayload(prev.kind, clone(prev.payload)) });
      return trim(vs);
    }
    function trim(vs) {
      const named = vs.filter(v => v.label), unnamed = vs.filter(v => !v.label).slice(-LIM.unnamed);
      return [...named.slice(-(LIM.versions - LIM.unnamed)), ...unnamed].sort((a, b) => a.at.localeCompare(b.at));
    }
    // a named snapshot of the current state, without changing it
    async function saveRevision(id, label, note) {
      const c = await get(id); if (!c) throw new Error('that creation no longer exists');
      c.versions = trim([...(c.versions || []), { id: newId('v'), at: iso(), label: str(label, LIM.label) || 'revision', note: str(note, LIM.note), name: c.name, description: c.description, payload: lightPayload(c.kind, clone(c.payload)) }]);
      await A.put('items', c); emit('update', c); return c;
    }
    async function renameVersion(id, vid, label) {
      const c = await get(id); const v = c && c.versions.find(x => x.id === vid); if (!v) throw new Error('that version no longer exists');
      v.label = str(label, LIM.label) || null; c.versions = trim(c.versions); await A.put('items', c); emit('update', c); return c;
    }
    // restore = a new save whose content is the old version's; the state it replaces becomes a version itself
    async function restoreVersion(id, vid) {
      const c = await get(id); const v = c && c.versions.find(x => x.id === vid); if (!v) throw new Error('that version no longer exists');
      let payload = clone(v.payload);
      if (c.kind === 'samples' || payload.sounds) payload.sounds = (payload.sounds || []).map((s, i) => { const cur = c.payload.sounds && c.payload.sounds[i]; return s && s.versionedWithoutAudio && cur && cur.bytes ? Object.assign({}, s, { bytes: cur.bytes, versionedWithoutAudio: undefined }) : s; });
      return save(Object.assign({}, c, { name: v.name || c.name, description: v.description != null ? v.description : c.description, payload, status: 'draft' }), { revision: null, note: `restored the version from ${v.at.slice(0, 16).replace('T', ' ')}${v.label ? ' (' + v.label + ')' : ''}` });
    }
    async function duplicate(id, name) {
      const c = await get(id); if (!c) throw new Error('that creation no longer exists');
      const copy = Object.assign({}, clone(c), { id: undefined, name: str(name || `${c.name} (copy)`, LIM.name), versions: [], status: 'draft', favorite: false, reviewed: null, source: { kind: 'duplicate', ref: c.id, title: c.name, original: c.source && c.source.original } });
      return save(copy);
    }
    // removal keeps one local snapshot first, so "undo" can bring it back
    async function remove(id) {
      const c = await get(id); if (!c) return null;
      await snapshot('before deleting "' + c.name + '"');
      await A.del('items', id);
      for (const f of await A.all('favs')) if (f.type === 'creation' && f.ref === id) await A.del('favs', f.key);
      emit('delete', { id }); return c;
    }
    async function setFavoriteCreation(id, on) { const c = await get(id); if (!c) return null; c.favorite = !!on; await A.put('items', c); emit('update', c); return c; }

    // ---------------------------------------------------------------- favourites of hub things
    const favKey = (type, ref) => type + ':' + ref;
    async function favorites() { await go(); return (await A.all('favs')).sort((a, b) => b.at.localeCompare(a.at)); }
    async function isFavorite(type, ref) { await go(); return !!(await A.get('favs', favKey(type, ref))); }
    async function toggleFavorite(type, ref, info) {
      await go();
      if (!FAV_TYPES[type]) throw new Error('can\'t favourite a ' + type);
      const k = favKey(type, str(ref, 80)), cur = await A.get('favs', k);
      if (cur) { await A.del('favs', k); emit('fav', { id: k }); return false; }
      info = info || {};
      await A.put('favs', { key: k, type, ref: str(ref, 80), name: str(info.name, 80) || str(ref, 80), meta: { collection: str(info.collection, 80), pack: str(info.pack, 80), family: str(info.family, 60), url: typeof info.url === 'string' && /^\/[\w\-./%]+\.wav$/i.test(info.url) ? info.url : undefined }, at: iso() });
      emit('fav', { id: k }); return true;
    }

    // ---------------------------------------------------------------- snapshot, export, import
    async function snapshot(why) {
      await go();
      const items = await A.all('items'), favs = await A.all('favs');
      await A.put('meta', { key: 'snapshot', at: iso(), why: str(why, 120), items, favs });
    }
    async function snapshotInfo() { await go(); const s = await A.get('meta', 'snapshot'); return s ? { at: s.at, why: s.why, count: s.items.length } : null; }
    async function restoreSnapshot() {
      await go(); const s = await A.get('meta', 'snapshot'); if (!s) throw new Error('there is no local backup to restore');
      const items = await A.all('items'), favs = await A.all('favs');
      await A.replace('items', s.items); await A.replace('favs', s.favs);
      await A.put('meta', { key: 'snapshot', at: iso(), why: 'before restoring the local backup', items, favs });
      emit('restore', {}); return s.items.length;
    }
    function forFile(c) {
      const o = clone(c);
      const enc = p => { if (p && Array.isArray(p.sounds)) p.sounds = p.sounds.map(s => s && isBytes(s.bytes) ? Object.assign({}, s, { bytes: b64(s.bytes), encoding: 'base64' }) : s); };
      enc(o.payload); (o.versions || []).forEach(v => enc(v.payload));
      return o;
    }
    async function exportText(ids, note) {
      await go();
      const all = await list(), pick = ids ? all.filter(c => ids.includes(c.id)) : all;
      const favs = ids ? [] : await favorites();
      return JSON.stringify({ format: FORMAT, schemaVersion: SCHEMA, app: 'Nola Drift FX hub · My Workshop', exported: iso(),
        note: note || 'My Workshop backup. Import it on any browser or device in My Workshop → backup & restore. It stays on your device unless you move it. Every configuration is checked again by the FX Stability Guard when it is imported.',
        guardRules: (safe(guardRef) || {}).VERSION || null, creations: pick.map(forFile), favorites: favs }, null, 1) + '\n';
    }
    // Reads a backup (or a single creation) without changing anything: a preview the page shows first.
    function readText(text, opts) {
      opts = opts || {};
      if (typeof text !== 'string') throw new Error('nothing to read');
      if (text.length > LIM.file) throw new Error(`that file is larger than ${LIM.file / 1024 / 1024} MB`);
      let j; try { j = JSON.parse(text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text); } catch (e) { throw new Error('this isn\'t valid JSON, so nothing was imported: ' + e.message); }
      const list = j && j.format === FORMAT ? j.creations : isObj(j) && KINDS[j.kind] ? [j] : null;
      if (!Array.isArray(list)) throw new Error('this isn\'t a My Workshop backup (.ndworkshop.json). configs, chains and characters can be opened in their own tools.');
      if (j.format === FORMAT && (j.schemaVersion | 0) > SCHEMA) throw new Error('this backup was made by a newer version of the hub. reload the page to get the newest one.');
      const ok = [], bad = [];
      list.forEach((c, n) => { try { ok.push(normalize(c, opts)); } catch (e) { bad.push({ n: n + 1, name: isObj(c) ? str(c.name, 60) || `item ${n + 1}` : `item ${n + 1}`, why: e.message }); } });
      const favs = j.format === FORMAT && Array.isArray(j.favorites) ? j.favorites.filter(f => isObj(f) && FAV_TYPES[f.type] && f.ref).map(f => ({ key: favKey(f.type, str(f.ref, 80)), type: f.type, ref: str(f.ref, 80), name: str(f.name, 80), meta: isObj(f.meta) ? { collection: str(f.meta.collection, 80), pack: str(f.meta.pack, 80), family: str(f.meta.family, 60) } : {}, at: validIso(f.at) ? f.at : iso() })) : [];
      return { creations: ok, rejected: bad, favorites: favs, exported: j.exported || null };
    }
    // mode: 'merge' (duplicates per opts.onDuplicate: 'copy' | 'replace' | 'skip') or 'replace' (the whole workshop)
    async function importParsed(parsed, opts) {
      opts = opts || {}; await go();
      await snapshot(opts.mode === 'replace' ? 'before restoring a backup file' : 'before an import');
      const out = { added: 0, replaced: 0, skipped: 0, copies: 0, demoted: parsed.creations.filter(c => c.demoted).map(c => c.name) };
      if (opts.mode === 'replace') {
        const seen = new Set(), recs = parsed.creations.map(c => { if (seen.has(c.id)) c = Object.assign({}, c, { id: newId() }); seen.add(c.id); return c; });
        await A.replace('items', recs); await A.replace('favs', parsed.favorites);
        out.added = recs.length; emit('restore', {}); return out;
      }
      const have = new Set((await A.all('items')).map(c => c.id));
      for (const c of parsed.creations) {
        if (have.has(c.id)) {
          const d = opts.onDuplicate || 'copy';
          if (d === 'skip') { out.skipped++; continue; }
          if (d === 'copy') { await A.put('items', Object.assign({}, c, { id: newId(), name: str(c.name + ' (imported)', LIM.name) })); out.copies++; continue; }
          await A.put('items', c); out.replaced++; continue;
        }
        await A.put('items', c); have.add(c.id); out.added++;
      }
      for (const f of parsed.favorites) if (!(await A.get('favs', f.key))) await A.put('favs', f);
      emit('import', {}); return out;
    }
    async function usage() {
      await go(); const items = await A.all('items');
      let bytes = 0; for (const c of items) bytes += sizeOf(c);
      let quota = null; try { if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) quota = await navigator.storage.estimate(); } catch (_) {}
      let persisted = null; try { if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persisted) persisted = await navigator.storage.persisted(); } catch (_) {}
      return { count: items.length, bytes, quota, persisted, persistent: A.persistent, engine: A.name };
    }
    return {
      ready: go, get adapter() { return A; }, on: f => { listeners.add(f); return () => listeners.delete(f); },
      list, get, recent, save, saveRevision, renameVersion, restoreVersion, duplicate, remove, setFavoriteCreation,
      favorites, isFavorite, toggleFavorite, snapshot, snapshotInfo, restoreSnapshot, exportText, readText, importParsed, usage
    };
  }

  // ------------------------------------------------------------------ comparing versions
  // Readable differences between two payloads ("slot 01 · DELAY echo: 0.4 → 0.5").
  function compare(kind, a, b) {
    const flat = (o, pre, out) => { out = out || {}; if (isBytes(o)) out[pre] = `(audio ${o.length} bytes)`; else if (Array.isArray(o)) o.forEach((v, i) => flat(v, pre + '[' + i + ']', out)); else if (isObj(o)) for (const [k, v] of Object.entries(o)) flat(v, pre ? pre + '.' + k : k, out); else if (o !== undefined) out[pre] = o; return out; };
    const A = flat(a || {}, ''), B = flat(b || {}, ''), cfgA = a && (a.config || a.preset), cfgB = b && (b.config || b.preset);
    const label = path => {
      let m = /^(?:config\.)?presets\[(\d)\]\.list\[(\d+)\]\.(.+)$/.exec(path);
      if (m) { const eff = ((cfgB && cfgB.presets && cfgB.presets[m[1]] && cfgB.presets[m[1]].list[m[2]]) || (cfgA && cfgA.presets && cfgA.presets[m[1]] && cfgA.presets[m[1]].list[m[2]]) || {}).effect || '?'; return `slot 0${+m[1] + 1} · row ${m[2]} (${eff}) ${m[3]}`; }
      m = /^(?:config\.)?presets\[(\d)\]\.(handle|shake|lfo|name|comment|trigger)\.?(.*)$/.exec(path);
      if (m) return `slot 0${+m[1] + 1} · ${m[2]}${m[3] ? ' ' + m[3] : ''}`;
      m = /^preset\.list\[(\d+)\]\.(.+)$/.exec(path);
      if (m) { const eff = ((cfgB && cfgB.list && cfgB.list[m[1]]) || (cfgA && cfgA.list && cfgA.list[m[1]]) || {}).effect || '?'; return `row ${m[1]} (${eff}) ${m[2]}`; }
      m = /^preset\.(handle|shake|lfo|name|comment)\.?(.*)$/.exec(path);
      if (m) return `${m[1]}${m[2] ? ' ' + m[2] : ''}`;
      return path.replace(/^config\./, '').replace(/\[(\d+)\]/g, ' $1').replace(/\./g, ' · ');
    };
    return [...new Set([...Object.keys(A), ...Object.keys(B)])].filter(k => A[k] !== B[k]).map(k => ({ path: k, what: label(k), before: A[k], after: B[k] }));
  }

  return { FORMAT, SCHEMA, LIM, KINDS, CATEGORIES, FAV_TYPES, PLAYMODES, normalize, configOf, slotsOf, compat, checkSounds, compare, createStore, memoryAdapter, idbAdapter, b64, unb64, newId,
    get store() { return this._store || (this._store = createStore()); } };
});
