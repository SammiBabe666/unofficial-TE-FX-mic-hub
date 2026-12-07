/* FX SHARE STUDIO · core
 * The portable recipe format ("nola-fx-share", schema 1), its validation and migration, and the
 * share-link encoding. No DOM here: share.html and the node tests both load this file.
 *
 * A recipe is an envelope AROUND a real EP-2350 config.json. The config is never invented here:
 *   · recipes from ND FX Maker are regenerated with the FX Maker's own generator (hub/fxmaker-core.js)
 *     from catalog ids, so they always match what the FX Maker would download;
 *   · any other config.json is carried as written and checked against the same EP-2350 rules.
 * Everything imported is treated as untrusted: text is cleaned, sizes are capped, nothing runs.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../hub/fxmaker-core.js'), require('./qr.js'));
  else root.NDShare = factory(root.NDFXMaker, root.NDQR);
})(typeof self !== 'undefined' ? self : this, function (MK, QR) {
  'use strict';
  const FORMAT = 'nola-fx-share', SCHEMA = 1, DEVICE = 'EP-2350', HASH_KEY = 'fxshare';
  const LIM = { title: 60, creator: 40, genre: 32, description: 400, control: 200, notes: 400, packName: 32, change: 160, changes: 30, lineage: 20, refs: 6, url: 300, jsonBytes: 512 * 1024, payloadChars: 12000, inflated: 64 * 1024 };
  // QR: the share URL is encoded as bytes. Version 25 (117×117 modules) is the largest code this
  // studio will draw: past that, phone cameras get unreliable, especially from print.
  const QRL = { maxVersion: 25, easy: 10, good: 18 };
  const LICENSES = {
    remix: { label: 'remix permitted with attribution', remixAllowed: true, rank: 0 },
    personal: { label: 'personal use only', remixAllowed: true, rank: 1 },
    'no-remix': { label: 'no remixing', remixAllowed: false, rank: 2 }
  };
  const GENRES = ['witch house', 'dark ambient', 'industrial', 'lo-fi', 'dream pop', 'house', 'techno', 'drum & bass', 'jungle', 'hip-hop', 'trap', 'eurodance', 'experimental', 'electronic', 'pop', 'rock', 'metal', 'folk', 'spoken word', 'other'];
  const PLAYMODES = ['oneshot', 'startstop', 'hold'];

  // ------------------------------------------------------------ text hygiene
  const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁠-⁩﻿]/g;
  function text(v, max, multi) {
    if (v == null) return '';
    let s = String(v).replace(/\r\n?/g, '\n').replace(CTRL, '');
    s = multi ? s.replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
    s = s.trim();
    const cp = Array.from(s); return cp.length > max ? cp.slice(0, max).join('').trim() : s;
  }
  const truncatedField = (v, max) => v != null && Array.from(String(v).trim()).length > max;
  function httpsUrl(u) {
    try { const x = new URL(String(u)); if (x.protocol !== 'https:' || x.username || x.password) return null; const h = x.href; return h.length <= LIM.url ? h : null; } catch (_) { return null; }
  }
  const ascii = (s, max) => String(s || '').replace(/[^\x20-\x7E]/g, '').replace(/ {2,}/g, ' ').trim().slice(0, max);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const clone = o => JSON.parse(JSON.stringify(o));

  function newId() {
    const a = new Uint8Array(8);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a); else for (let i = 0; i < 8; i++) a[i] = Math.random() * 256 | 0;
    return 'nfx-' + Array.from(a, b => b.toString(36).padStart(2, '0').slice(-2)).join('');
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32hex(str) { const u = new TextEncoder().encode(str); let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return ((c ^ 0xFFFFFFFF) >>> 0).toString(16).padStart(8, '0'); }
  // stable JSON (sorted keys) so a config's fingerprint doesn't depend on key order
  function stable(v) { if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']'; if (isObj(v)) return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}'; return JSON.stringify(v); }
  const fingerprint = cfg => crc32hex(stable(cfg));

  // ------------------------------------------------------------ catalog (ND FX Maker)
  function catalogIndex(CAT) {
    if (!CAT || CAT._ix) return CAT && CAT._ix;
    const ix = { C: Object.fromEntries(CAT.collections.map(c => [c.id, c])), FX: Object.fromEntries(CAT.fx.map(f => [f.id, f])), SN: Object.fromEntries(CAT.sounds.map(s => [s.id, s])) };
    Object.defineProperty(CAT, '_ix', { value: ix, enumerable: false }); return ix;
  }
  // the collection packs, as FX Maker starting points
  function collectionPacks(CAT) {
    const out = [];
    CAT.collections.forEach(c => {
      // same as FX Maker's starting points: a pack with no sounds of its own (the lands between) isn't a complete pack
      [...new Set(CAT.fx.filter(f => f.c === c.id).map(f => f.pack))].filter(p => CAT.sounds.some(x => x.c === c.id && x.pack === p)).forEach(p => {
        const fx = CAT.fx.filter(f => f.c === c.id && f.pack === p), s = CAT.sounds.filter(x => x.c === c.id && x.pack === p);
        out.push({ key: c.id + '/' + p, collection: c, pack: p, fx: fx.map(f => f.bad.length ? null : f.id), sounds: s.map(x => ({ id: x.id, mode: x.mode })), dropped: fx.filter(f => f.bad.length).map(f => f.name) });
      });
    });
    return out;
  }
  // FX Maker share link (build.html#n=…&fx=…&s=…) ⇄ source
  function fxmakerHash(src) {
    const h = new URLSearchParams(); if (src.name) h.set('n', src.name);
    h.set('fx', src.fx.map(x => x || '').join(',')); h.set('s', src.sounds.map(x => x ? x.id + ':' + x.mode : '').join(','));
    return h.toString();
  }
  function parseFxMakerLink(str) {
    let hash = String(str || '').trim(); const i = hash.indexOf('#'); if (i >= 0) hash = hash.slice(i + 1);
    const h = new URLSearchParams(hash); if (!h.has('fx')) return null;
    const fx = (h.get('fx') || '').split(',').slice(0, 4).map(x => text(x, 24) || null); while (fx.length < 4) fx.push(null);
    const sounds = (h.get('s') || '').split(',').slice(0, 4).map(x => { const k = x.lastIndexOf(':'), id = k > 0 ? x.slice(0, k) : x, m = k > 0 ? x.slice(k + 1) : ''; return id ? { id: text(id, 24), mode: PLAYMODES.includes(m) ? m : 'oneshot' } : null; }); while (sounds.length < 4) sounds.push(null);
    return { tool: 'fxmaker', name: ascii(h.get('n') || '', LIM.packName), fx, sounds };
  }
  // find catalog effects whose preset is exactly this one (pos and comment aside)
  function matchCatalog(cfg, CAT) {
    const ix = catalogIndex(CAT); if (!ix || !cfg || !Array.isArray(cfg.presets)) return null;
    const key = p => { const o = Object.assign({}, p); delete o.pos; delete o.comment; return stable(o); };
    const table = new Map(CAT.fx.filter(f => !f.bad.length).map(f => [key(f.preset), f.id]));
    return cfg.presets.slice(0, 4).map(p => (isObj(p) && table.get(key(p))) || null);
  }

  // ------------------------------------------------------------ EP-2350 config checks
  // structure (as the installation assistant and the mic read it) + the FX Maker's strict preset rules
  function configProblems(cfg, CAT) {
    const errors = [], warnings = [];
    if (!isObj(cfg)) return { errors: ['the configuration must be a JSON object'], warnings };
    for (const k of Object.keys(cfg)) if (!['name', 'samples', 'presets'].includes(k)) errors.push(`unknown top-level field "${k}"`);
    if (typeof cfg.name !== 'string' || !cfg.name.trim()) errors.push('the pack needs a name');
    else if (cfg.name.length > LIM.packName || /[^\x20-\x7E]/.test(cfg.name)) warnings.push(`the pack name is longer than ${LIM.packName} plain characters; ND FX Maker and the Forge would shorten it`);
    if ('samples' in cfg) {
      if (!Array.isArray(cfg.samples) || cfg.samples.length !== 4) errors.push('"samples" needs all four white-button slots (1.wav–4.wav)');
      else cfg.samples.forEach((s, i) => {
        if (!isObj(s)) return errors.push(`sound ${i + 1}: not a sample entry`);
        for (const k of Object.keys(s)) if (!['pos', 'file', 'playmode'].includes(k)) errors.push(`sound ${i + 1}: unknown field "${k}"`);
        if (s.pos !== i) errors.push(`sound ${i + 1}: pos should be ${i}`);
        if (s.file !== `${i + 1}.wav`) errors.push(`sound ${i + 1}: file must be ${i + 1}.wav`);
        if (!PLAYMODES.includes(s.playmode)) errors.push(`sound ${i + 1}: play mode must be oneshot, startstop or hold`);
      });
    }
    if (!Array.isArray(cfg.presets)) errors.push('the "presets" list is missing');
    else {
      if (cfg.presets.length !== 4) errors.push(`needs exactly 4 orange-button presets, found ${cfg.presets.length}`);
      cfg.presets.forEach((p, i) => {
        const w = `fx ${i + 1}`;
        if (!isObj(p)) return errors.push(`${w}: not a preset`);
        for (const k of Object.keys(p)) if (!['pos', 'name', 'comment', 'list', 'handle', 'shake', 'lfo', 'trigger'].includes(k)) errors.push(`${w}: unknown field "${k}"`);
        if (p.pos !== i) errors.push(`${w}: pos should be ${i}`);
        if (typeof p.name !== 'string' || !p.name) warnings.push(`${w}: has no name`);
        if (!Array.isArray(p.list)) return errors.push(`${w}: no effect chain`);
        if (p.list.some(x => !isObj(x))) return errors.push(`${w}: the chain has an entry that isn't an effect`);
        MK.presetErrors(CAT.rules, p).forEach(x => errors.push(`${w}: ${x}`));
        if (p.list[0] && p.list[0].effect !== 'SAMPLE' && p.list.some(x => x.effect === 'SAMPLE')) warnings.push(`${w}: samples skip part of the chain (the SAMPLE block isn't first)`);
      });
    }
    return { errors, warnings };
  }

  // ------------------------------------------------------------ envelope
  function blank() {
    return {
      format: FORMAT, schemaVersion: SCHEMA, id: newId(), version: 1,
      metadata: { title: '', creator: '', genre: '', description: '', device: DEVICE, createdAt: new Date().toISOString(), updatedAt: null, license: 'remix' },
      recipe: { configuration: null, source: { tool: 'config' }, effects: [], samples: [], controls: { handle: '', shake: '' }, references: { audio: [], notes: '' } },
      compatibility: { schemaValidated: false, hardwareTested: false, problems: [] },
      attribution: { originalCreator: '', sourceRecipe: null, lineage: [], remixAllowed: true, changes: [] },
      assets: { artwork: null, audio: [], samples: [] }
    };
  }

  // migrations: MIGRATE[n] turns schema n into schema n+1. Schema 1 is the first public one.
  // A recipe from a NEWER studio is refused with an explanation rather than guessed at.
  const MIGRATE = {
    // 0: drafts written before "schemaVersion" existed (a bare {metadata, recipe} object)
    0: o => Object.assign({}, o, { format: FORMAT, schemaVersion: 1 })
  };
  function migrate(o) {
    const notes = [];
    let v = o.schemaVersion === undefined && o.format === undefined && isObj(o.recipe) ? 0 : o.schemaVersion;
    if (!Number.isInteger(v) || v < 0) throw new Error('this file has no valid schema version');
    if (v > SCHEMA) throw new Error(`this recipe uses schema ${v}, made by a newer FX Share Studio. reload the page to get the newest studio, then try again.`);
    while (v < SCHEMA) { if (!MIGRATE[v]) throw new Error(`no upgrade path from schema ${v}`); o = MIGRATE[v](o); notes.push(`upgraded from schema ${v} to ${v + 1}`); v++; }
    return { obj: o, notes };
  }

  // The one way in for any recipe object: cleans, migrates, rebuilds derived data, validates.
  // Returns {env, config, errors, warnings, unsupported, notes, cleaned}. Never throws on bad data
  // except for JSON that isn't a recipe at all.
  function normalize(input, CAT) {
    if (!isObj(input)) throw new Error('this isn\'t a recipe (expected a JSON object)');
    if (input.format !== undefined && input.format !== FORMAT) {
      if (Array.isArray(input.presets)) throw new Error('NOT_ENVELOPE');
      throw new Error(`this isn't an FX Share recipe (format "${text(input.format, 40)}")`);
    }
    const { obj, notes } = migrate(input);
    const ix = catalogIndex(CAT);
    const env = blank(), errors = [], warnings = [], unsupported = [], cleaned = [];
    const m = isObj(obj.metadata) ? obj.metadata : {};
    const field = (o, k, max, multi, where) => { if (truncatedField(o[k], max)) cleaned.push(`${where} was longer than ${max} characters and was shortened`); return text(o[k], max, multi); };
    env.id = /^nfx-[a-z0-9]{6,24}$/.test(obj.id) ? obj.id : newId();
    if (obj.id && env.id !== obj.id) cleaned.push('the recipe id wasn\'t valid, so it got a new one');
    env.version = Number.isInteger(obj.version) && obj.version > 0 && obj.version < 10000 ? obj.version : 1;
    const md = env.metadata;
    md.title = field(m, 'title', LIM.title, false, 'title');
    md.creator = field(m, 'creator', LIM.creator, false, 'creator');
    md.genre = field(m, 'genre', LIM.genre, false, 'genre');
    md.description = field(m, 'description', LIM.description, true, 'description');
    md.createdAt = isoOr(m.createdAt, md.createdAt); md.updatedAt = m.updatedAt ? isoOr(m.updatedAt, null) : null;
    md.license = LICENSES[m.license] ? m.license : (m.license === 'creator-defined' || m.license == null ? 'remix' : 'personal');
    if (m.device !== undefined && m.device !== DEVICE) warnings.push(`made for "${text(m.device, 30)}", not the ${DEVICE}`);

    const r = isObj(obj.recipe) ? obj.recipe : {};
    const ctl = isObj(r.controls) ? r.controls : {};
    env.recipe.controls = { handle: field(ctl, 'handle', LIM.control, true, 'handle behaviour'), shake: field(ctl, 'shake', LIM.control, true, 'shake behaviour') };
    const refs = isObj(r.references) ? r.references : {};
    env.recipe.references.notes = field(refs, 'notes', LIM.notes, true, 'notes');
    (Array.isArray(refs.audio) ? refs.audio : []).slice(0, LIM.refs).forEach(a => {
      if (!isObj(a)) return; const url = a.url ? httpsUrl(a.url) : null, label = text(a.label, 80) || (a.file ? text(a.file, 80) : '');
      if (a.url && !url) cleaned.push('an audio reference link wasn\'t a plain https address and was removed');
      if (label || url) env.recipe.references.audio.push({ label, url });
    });

    // configuration
    const src = isObj(r.source) ? r.source : {};
    let cfg = isObj(r.configuration) ? clone(r.configuration) : null;
    if (src.tool === 'fxmaker') {
      const fx = (Array.isArray(src.fx) ? src.fx : []).slice(0, 4).map(x => typeof x === 'string' ? x.slice(0, 24) : null);
      const sounds = (Array.isArray(src.sounds) ? src.sounds : []).slice(0, 4).map(x => isObj(x) && typeof x.id === 'string' ? { id: x.id.slice(0, 24), mode: PLAYMODES.includes(x.mode) ? x.mode : null } : null);
      while (fx.length < 4) fx.push(null); while (sounds.length < 4) sounds.push(null);
      const name = ascii(src.name || (cfg && cfg.name) || md.title, LIM.packName).toUpperCase();
      env.recipe.source = { tool: 'fxmaker', name, fx, sounds };
      if (!ix) errors.push('the hub catalog didn\'t load, so this FX Maker recipe can\'t be rebuilt. reload the page.');
      else {
        fx.forEach((id, i) => { if (!id) unsupported.push(`fx ${i + 1}: empty`); else if (!ix.FX[id]) unsupported.push(`fx ${i + 1}: "${text(id, 24)}" isn't an effect on this hub`); else if (ix.FX[id].bad.length) unsupported.push(`fx ${i + 1}: ${ix.FX[id].name} breaks the mic's rules`); });
        sounds.forEach((x, i) => { if (!x) unsupported.push(`sound ${i + 1}: empty`); else if (!ix.SN[x.id]) unsupported.push(`sound ${i + 1}: "${text(x.id, 24)}" isn't a sound on this hub`); else if (!x.mode) { x.mode = ix.SN[x.id].mode; cleaned.push(`sound ${i + 1}: play mode missing, used the sound's default`); } });
        if (!unsupported.length) {
          const regen = MK.config(CAT, { name, fx, s: sounds });
          if (cfg && fingerprint(cfg) !== fingerprint(regen)) warnings.push('the configuration in this file differs from the hub\'s current copy of these effects. the file\'s version is kept; ND FX Maker will load the hub\'s current version.');
          else cfg = regen;
          if (src.cfgHash && src.cfgHash !== fingerprint(regen)) warnings.push('the hub\'s copy of these effects has changed since this recipe was shared. ND FX Maker will load the current version.');
        }
      }
    } else env.recipe.source = { tool: 'config' };
    env.recipe.configuration = cfg;
    if (!cfg) { if (!unsupported.length) errors.push('the recipe has no EP-2350 configuration'); }
    else { const p = configProblems(cfg, CAT || { rules: { R: {}, ONCE: [], SHAPES: [] } }); errors.push(...p.errors); warnings.push(...p.warnings); }

    // derived summaries (rebuilt, never trusted from the file)
    if (cfg && Array.isArray(cfg.presets)) {
      const match = env.recipe.source.tool === 'fxmaker' ? env.recipe.source.fx : (CAT ? matchCatalog(cfg, CAT) : null);
      env.recipe.effects = cfg.presets.slice(0, 4).map((p, i) => {
        const f = match && match[i] && ix && ix.FX[match[i]];
        return { slot: i + 1, name: text(isObj(p) && p.name, 40), chain: isObj(p) && Array.isArray(p.list) ? p.list.map(x => text(isObj(x) && x.effect, 12).toLowerCase()) : [], comment: text(isObj(p) && p.comment, 200), from: f ? `${ix.C[f.c].name} / ${f.pack}` : '', catalogId: f ? f.id : null };
      });
    }
    const pkg = isObj(obj.assets) && Array.isArray(obj.assets.samples) ? obj.assets.samples : [];
    if (env.recipe.source.tool === 'fxmaker' && ix) env.recipe.samples = env.recipe.source.sounds.map((x, i) => { const s = x && ix.SN[x.id]; return { slot: i + 1, file: `${i + 1}.wav`, playmode: x ? x.mode : null, name: s ? s.name : '', from: s ? `${ix.C[s.c].name} / ${s.pack}` : '', ref: s ? 'hub:' + s.id : 'missing', bytes: s ? s.bytes : 0 }; });
    else if (cfg && Array.isArray(cfg.samples)) env.recipe.samples = cfg.samples.slice(0, 4).map((s, i) => ({ slot: i + 1, file: `${i + 1}.wav`, playmode: isObj(s) ? s.playmode : null, name: '', from: '', ref: pkg.some(p => p && p.file === `${i + 1}.wav`) ? 'package' : 'not-included', bytes: 0 }));
    else env.recipe.samples = [];

    // compatibility is recomputed, never taken from the file
    const c = isObj(obj.compatibility) ? obj.compatibility : {};
    env.compatibility = { schemaValidated: !errors.length && !unsupported.length, hardwareTested: c.hardwareTested === true, problems: [...errors, ...unsupported] };

    // attribution
    const a = isObj(obj.attribution) ? obj.attribution : {};
    const ref = x => isObj(x) && typeof x.id === 'string' ? { id: x.id.slice(0, 32), title: text(x.title, LIM.title), creator: text(x.creator, LIM.creator), version: Number.isInteger(x.version) ? x.version : 1 } : null;
    env.attribution.originalCreator = text(a.originalCreator, LIM.creator) || md.creator;
    env.attribution.sourceRecipe = ref(a.sourceRecipe);
    env.attribution.lineage = (Array.isArray(a.lineage) ? a.lineage : []).map(ref).filter(Boolean).slice(-LIM.lineage);
    env.attribution.remixAllowed = LICENSES[md.license].remixAllowed;
    if (a.remixAllowed === false && md.license !== 'no-remix') { md.license = 'no-remix'; env.attribution.remixAllowed = false; cleaned.push('the file said "no remixing", so the license was kept at no remixing'); }
    env.attribution.changes = (Array.isArray(a.changes) ? a.changes : []).map(x => text(x, LIM.change)).filter(Boolean).slice(0, LIM.changes);

    // assets: file names only, checked; contents are dealt with by the importer
    if (isObj(obj.assets)) {
      const fname = (f, re) => typeof f === 'string' && re.test(f) ? f : null;
      env.assets.artwork = isObj(obj.assets.artwork) && fname(obj.assets.artwork.file, /^artwork\.(png|jpg|webp)$/) ? { file: obj.assets.artwork.file } : null;
      env.assets.audio = (Array.isArray(obj.assets.audio) ? obj.assets.audio : []).map(x => isObj(x) && fname(x.file, /^audio\/[A-Za-z0-9 ._-]{1,60}\.(mp3|m4a|wav|ogg|aac)$/) ? { file: x.file, label: text(x.label, 80) } : null).filter(Boolean).slice(0, LIM.refs);
      env.assets.samples = pkg.map(x => isObj(x) && fname(x.file, /^[1-4]\.wav$/) ? { file: x.file, name: text(x.name, 60) } : null).filter(Boolean).slice(0, 4);
    }
    return { env, config: cfg, errors, warnings, unsupported, notes, cleaned };
  }
  function isoOr(v, dflt) { const d = typeof v === 'string' ? new Date(v) : null; return d && !isNaN(d) && v.length <= 40 ? d.toISOString() : dflt; }

  // Build a recipe from studio inputs. src: {tool:'fxmaker', name, fx, sounds} or {tool:'config', configuration}
  function create(CAT, src, meta, prev) {
    const base = prev ? clone(prev) : blank();
    base.metadata = Object.assign(base.metadata, meta.metadata || {}, { device: DEVICE });
    if (prev) base.metadata.updatedAt = new Date().toISOString();
    base.recipe.controls = meta.controls || base.recipe.controls;
    base.recipe.references = meta.references || base.recipe.references;
    base.compatibility = { schemaValidated: false, hardwareTested: !!meta.hardwareTested, problems: [] };
    if (meta.attribution) Object.assign(base.attribution, meta.attribution);
    if (!prev || !base.attribution.originalCreator) base.attribution.originalCreator = base.metadata.creator;
    if (src.tool === 'fxmaker') { base.recipe.source = { tool: 'fxmaker', name: src.name, fx: src.fx.slice(), sounds: src.sounds.map(x => x && { id: x.id, mode: x.mode }) }; base.recipe.configuration = null; }
    else { base.recipe.source = { tool: 'config' }; base.recipe.configuration = clone(src.configuration); }
    if (meta.assets) base.assets = meta.assets;
    return normalize(base, CAT);
  }

  // slim copy for links/QR: no derived summaries, no assets, no regenerable config
  function slim(env) {
    const o = clone(env);
    delete o.recipe.effects; delete o.recipe.samples; delete o.assets; delete o.compatibility.problems; delete o.compatibility.schemaValidated;
    if (o.recipe.source.tool === 'fxmaker' && o.recipe.configuration) { o.recipe.source.cfgHash = fingerprint(o.recipe.configuration); delete o.recipe.configuration; }
    if (!o.recipe.references.audio.length && !o.recipe.references.notes) delete o.recipe.references;
    if (!o.attribution.lineage.length) delete o.attribution.lineage;
    if (!o.attribution.changes.length) delete o.attribution.changes;
    if (!o.attribution.sourceRecipe) delete o.attribution.sourceRecipe;
    if (!o.metadata.updatedAt) delete o.metadata.updatedAt;
    delete o.metadata.device; // always EP-2350; normalize() puts it back
    ['genre', 'description'].forEach(k => { if (!o.metadata[k]) delete o.metadata[k]; });
    ['handle', 'shake'].forEach(k => { if (!o.recipe.controls[k]) delete o.recipe.controls[k]; });
    if (o.attribution.originalCreator === o.metadata.creator) delete o.attribution.originalCreator;
    delete o.attribution.remixAllowed; // follows from the license
    if (!o.compatibility.hardwareTested) delete o.compatibility;
    return o;
  }
  // full copy for recipe.json files: everything, derived summaries included for humans
  function forFile(env) { const o = clone(env); if (o.recipe.source.tool === 'fxmaker' && o.recipe.configuration) o.recipe.source.cfgHash = fingerprint(o.recipe.configuration); return o; }

  // ------------------------------------------------------------ link encoding
  function b64url(u8) {
    let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(s) {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('the link has characters a share link never contains');
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    const bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
    const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
  }
  const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
  async function deflate(u8) { const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
  async function inflate(u8, limit) {
    const reader = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = []; let n = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > limit) { reader.cancel(); throw new Error('the recipe in this link is larger than any recipe should be'); } parts.push(value); }
    const out = new Uint8Array(n); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out;
  }
  // Links use short keys (schema 1's fixed table) to keep QR codes small. The EP-2350 configuration
  // itself is never renamed: it travels exactly as written.
  const KEYS1 = { format: 'F', schemaVersion: 'V', id: 'i', version: 'n', metadata: 'm', title: 't', creator: 'c', genre: 'g', description: 'd', createdAt: 'a', updatedAt: 'u', license: 'l', device: 'dv', recipe: 'r', source: 's', tool: 'o', name: 'N', fx: 'x', sounds: 'z', mode: 'M', cfgHash: 'h', controls: 'k', handle: 'H', shake: 'S', references: 'R', audio: 'A', label: 'L', url: 'U', notes: 'T', compatibility: 'C', hardwareTested: 'w', attribution: 'b', originalCreator: 'O', sourceRecipe: 'Q', lineage: 'G', changes: 'X', remixAllowed: 'Y', configuration: 'cf' };
  const KEYS1R = Object.fromEntries(Object.entries(KEYS1).map(([k, v]) => [v, k]));
  function mapKeys(v, table) {
    if (Array.isArray(v)) return v.map(x => mapKeys(x, table));
    if (!isObj(v)) return v;
    const o = {};
    for (const [k, x] of Object.entries(v)) { const nk = Object.prototype.hasOwnProperty.call(table, k) ? table[k] : k; o[nk] = nk === 'configuration' || nk === 'cf' ? x : mapKeys(x, table); }
    return o;
  }
  // "1z.<data>" = schema 1, deflate-raw · "1j.<data>" = schema 1, plain JSON (browsers without compression)
  async function encodePayload(env) {
    const o = slim(env); delete o.format; delete o.schemaVersion;
    const json = new TextEncoder().encode(JSON.stringify(mapKeys(o, KEYS1)));
    if (canCompress()) return SCHEMA + 'z.' + b64url(await deflate(json));
    return SCHEMA + 'j.' + b64url(json);
  }
  async function decodePayload(p) {
    p = String(p || '').trim();
    if (p.length > LIM.payloadChars) throw new Error('this link is too long to be a share link');
    const m = /^(\d{1,3})([zj])\.([A-Za-z0-9_-]+)$/.exec(p);
    if (!m) throw new Error('this doesn\'t look like an FX Share link (the recipe part is damaged or incomplete)');
    if (+m[1] > SCHEMA) throw new Error(`this link uses schema ${m[1]}, made by a newer FX Share Studio. reload the page and try again.`);
    const CUT = 'the recipe in this link is damaged or cut off. ask for the link again, or for the recipe .json file.';
    let bytes; try { bytes = unb64url(m[3]); } catch (_) { throw new Error(CUT); }
    if (m[2] === 'z') {
      if (!canCompress()) throw new Error('this browser can\'t unpack compressed share links. try a current Safari, Chrome, Firefox or Edge, or ask for the recipe .json file.');
      try { bytes = await inflate(bytes, LIM.inflated); } catch (e) { throw new Error(/larger than any recipe/.test(e && e.message) ? e.message : CUT); }
    }
    else if (bytes.length > LIM.inflated) throw new Error('the recipe in this link is larger than any recipe should be');
    let obj; try { obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); } catch (_) { throw new Error('the recipe in this link is damaged (it isn\'t valid JSON). it may have been cut off when it was copied.'); }
    if (isObj(obj) && obj.format === undefined && obj.F === undefined && (obj.m || obj.r)) { obj = mapKeys(obj, KEYS1R); obj.format = FORMAT; obj.schemaVersion = +m[1]; }
    return obj;
  }
  // pulls the payload out of a full URL, a bare "#fxshare=…" or the payload itself
  function payloadFrom(str) {
    str = String(str || '').trim();
    const i = str.indexOf(HASH_KEY + '=');
    if (i >= 0) { let p = str.slice(i + HASH_KEY.length + 1); p = p.split(/[&\s]/)[0]; try { p = decodeURIComponent(p); } catch (_) {} return p; }
    return /^\d{1,3}[zj]\./.test(str) ? str : null;
  }
  const shareUrl = (base, payload) => base.replace(/#.*$/, '') + '#' + HASH_KEY + '=' + payload;

  // QR sizing: smallest code at ECC M, else ECC L, never past QRL.maxVersion
  function qrPlan(url) {
    const bytes = new TextEncoder().encode(url).length;
    for (const ecl of ['M', 'L']) {
      try {
        const qr = QR.encode(url, { ecl, maxVersion: QRL.maxVersion });
        const tier = qr.version <= QRL.easy ? 'easy' : qr.version <= QRL.good ? 'good' : 'dense';
        return { ok: true, qr, bytes, version: qr.version, ecl: qr.ecl, modules: qr.size, tier, limit: QR.capacity(QRL.maxVersion, 0) };
      } catch (e) { if (e.message !== 'TOO_LONG') throw e; }
    }
    return { ok: false, bytes, limit: QR.capacity(QRL.maxVersion, 0) };
  }

  // ------------------------------------------------------------ remix
  function canRemix(env) { return LICENSES[env.metadata.license].remixAllowed; }
  const licenseOk = (from, to) => LICENSES[to] && LICENSES[to].rank >= LICENSES[from].rank;
  function variation(env, creator) {
    if (!canRemix(env)) throw new Error('the creator of this recipe chose "no remixing", so it can be imported and played but not turned into a variation.');
    const v = clone(env), src = { id: env.id, title: env.metadata.title, creator: env.metadata.creator, version: env.version };
    v.id = newId(); v.version = 1;
    v.metadata.title = text(env.metadata.title.replace(/ \(variation\)$/, '') + ' (variation)', LIM.title);
    v.metadata.creator = text(creator || '', LIM.creator);
    v.metadata.createdAt = new Date().toISOString(); v.metadata.updatedAt = null;
    v.attribution.originalCreator = env.attribution.originalCreator || env.metadata.creator;
    v.attribution.sourceRecipe = src;
    v.attribution.lineage = [...(env.attribution.lineage || []), src].slice(-LIM.lineage);
    v.attribution.changes = [];
    v.compatibility.hardwareTested = false;
    v._base = clone(env);
    return v;
  }
  // human list of what changed between two recipes (for a variation's change record)
  function diff(a, b, CAT) {
    const out = [], ix = catalogIndex(CAT);
    const f = (k, label) => { if ((a.metadata[k] || '') !== (b.metadata[k] || '')) out.push(`${label} changed`); };
    f('title', 'title'); f('genre', 'genre'); f('description', 'description');
    if (a.recipe.controls.handle !== b.recipe.controls.handle) out.push('handle notes changed');
    if (a.recipe.controls.shake !== b.recipe.controls.shake) out.push('shake notes changed');
    const sa = a.recipe.source, sb = b.recipe.source;
    if (sa.tool === 'fxmaker' && sb.tool === 'fxmaker') {
      const nm = id => (ix && ix.FX[id] ? ix.FX[id].name : id || 'empty'), sn = x => (x && ix && ix.SN[x.id] ? ix.SN[x.id].name : (x && x.id) || 'empty');
      for (let i = 0; i < 4; i++) {
        if (sa.fx[i] !== sb.fx[i]) out.push(`fx ${i + 1}: ${nm(sa.fx[i])} → ${nm(sb.fx[i])}`);
        const x = sa.sounds[i], y = sb.sounds[i];
        if ((x && x.id) !== (y && y.id)) out.push(`sound ${i + 1}: ${sn(x)} → ${sn(y)}`);
        else if (x && y && x.mode !== y.mode) out.push(`sound ${i + 1}: play mode ${x.mode} → ${y.mode}`);
      }
      if (sa.name !== sb.name) out.push(`pack name ${sa.name} → ${sb.name}`);
    } else if (stable(a.recipe.configuration) !== stable(b.recipe.configuration)) {
      const pa = (a.recipe.configuration || {}).presets || [], pb = (b.recipe.configuration || {}).presets || [];
      for (let i = 0; i < 4; i++) if (stable(pa[i]) !== stable(pb[i])) out.push(`fx ${i + 1} (${text(pb[i] && pb[i].name, 40) || 'empty'}) changed`);
      if (sa.tool !== sb.tool) out.push('configuration replaced');
    }
    return out.slice(0, LIM.changes);
  }

  // ------------------------------------------------------------ files
  const slug = s => (String(s || '').toLowerCase().normalize('NFKD').replace(/[^\x00-\x7F]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)) || 'recipe';
  const fileName = env => slug(env.metadata.title) + '.nolafx.json';
  function readme(env, extra) {
    const md = env.metadata, L = [
      md.title.toUpperCase() || 'FX RECIPE', `by ${md.creator || 'unknown'}${md.genre ? ' · ' + md.genre : ''}`, '',
      'A portable EP-2350 FX-MIC recipe made with FX Share Studio on the Nola Drift FX-MIC hub:',
      'https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/share.html', ''];
    if (md.description) L.push(md.description, '');
    L.push('WHAT\'S IN HERE', '  recipe.json   the portable recipe (format nola-fx-share, schema ' + SCHEMA + '). open it in FX Share Studio.');
    if (extra.config) L.push('  config.json   the EP-2350 config, ready for the root of the fx-mic disk.');
    if (extra.samples) L.push('  1.wav-4.wav   the four sounds for the white button (copy them with config.json).');
    if (extra.artwork) L.push('  ' + extra.artwork + '   the creator\'s artwork.');
    if (extra.audio) L.push('  audio/        audio demonstrations from the creator (listen only; not for the mic).');
    L.push('', 'ORANGE BUTTON EFFECTS');
    env.recipe.effects.forEach(e => L.push(`  ${e.slot}. ${e.name}${e.from ? '  (from ' + e.from + ')' : ''}`));
    if (env.recipe.samples.length) { L.push('', 'WHITE BUTTON SOUNDS'); env.recipe.samples.forEach(s => L.push(`  ${s.slot}. ${s.name || s.file} - ${s.playmode || '?'}${s.from ? '  (from ' + s.from + ')' : ''}${s.ref === 'not-included' ? '  [not included]' : ''}`)); }
    if (env.recipe.controls.handle) L.push('', 'HANDLE: ' + env.recipe.controls.handle);
    if (env.recipe.controls.shake) L.push('SHAKE: ' + env.recipe.controls.shake);
    const a = env.attribution;
    L.push('', 'ATTRIBUTION', `  sharing preference: ${LICENSES[md.license].label} (a creator-declared preference, not a legal licence)`, `  original creator: ${a.originalCreator || md.creator || 'unknown'}`);
    if (a.sourceRecipe) L.push(`  variation of: "${a.sourceRecipe.title}" by ${a.sourceRecipe.creator || 'unknown'} (v${a.sourceRecipe.version}, ${a.sourceRecipe.id})`);
    if (a.changes.length) L.push('  changes: ' + a.changes.join('; '));
    L.push('', `compatibility: ${env.compatibility.schemaValidated ? 'checked against the EP-2350 config rules' : 'NOT valid for the mic yet'}; ${env.compatibility.hardwareTested ? 'the creator says they played it on their mic' : 'not marked as hardware-tested by the creator'}.`,
      'Back up your mic before installing anything. Won\'t start? Hold white + grey while it powers on.', '',
      'Unofficial fan project. EP-2350 and FX MIC are products of teenage engineering; this recipe is', 'not made, endorsed or supported by them.', '');
    return L.join('\n');
  }

  return {
    FORMAT, SCHEMA, DEVICE, HASH_KEY, LIM, QRL, LICENSES, GENRES, PLAYMODES,
    text, httpsUrl, ascii, esc, newId, fingerprint, stable, catalogIndex, collectionPacks, fxmakerHash, parseFxMakerLink, matchCatalog,
    configProblems, blank, migrate, normalize, create, slim, forFile, encodePayload, decodePayload, payloadFrom, shareUrl, qrPlan, canCompress,
    canRemix, licenseOk, variation, diff, slug, fileName, readme, b64url, unb64url
  };
});
