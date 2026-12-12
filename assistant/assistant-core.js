/* FX-MIC INSTALLATION ASSISTANT · core
 *
 * Reads what the user gives us (a zip, loose files or a folder), works out which files would go
 * on the mic, and checks them. Everything here is a FILE check: it looks at names, structure and
 * file contents. A web page can't talk to the EP-2350 itself, so nothing here claims to.
 *
 * Rules come from teenage engineering's EP-2350 guide (teenage.engineering/guides/ep-2350):
 *   · the "fx-mic disk" root holds 1.wav–4.wav (the four sample slots) and an optional config.json
 *   · config.json: "name", optional "samples", "presets"; effect names are uppercase;
 *     playmodes are oneshot / hold / startstop; sample "pos" is 0–3; JSON syntax is strict
 *   · WAV only, mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz, about 1 MB in total
 *   · with no "samples" block the mic uses its built-in sounds; a chain needs SAMPLE to make sound
 * WAV parsing and storage maths are shared with ND Custom FX Forge (forge/forge-core.js).
 * The Forge's own stricter house rules (trigger blocks, name lengths…) are NOT applied here,
 * because packs that work on the mic don't all follow them.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../forge/forge-core.js'));
  else root.NDAssist = factory(root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';

  const PLAYMODES = ['oneshot', 'hold', 'startstop'];
  // every effect name used by a working pack on this hub (the Forge's ten plus SPRING)
  const KNOWN_EFFECTS = ['SAMPLE', 'DELAY', 'REVERB', 'SPRING', 'DIST', 'HARMONY', 'EQUALISER', 'LOWPASS', 'HIGHPASS', 'RING', 'SSB'];
  const CAP = (F && F.STORAGE && F.STORAGE.cap) || 1000000;
  const SAFE = (F && F.STORAGE) ? F.STORAGE.cap - F.STORAGE.reserve : 983616;
  const SLOT = /^[1-4]\.wav$/;

  // ------------------------------------------------------------------ zip
  // Reads the central directory, then inflates single entries on demand with the browser's
  // DecompressionStream. CRCs are checked, so a damaged download is caught.
  function u16(dv, o) { return dv.getUint16(o, true); }
  function u32(dv, o) { return dv.getUint32(o, true); }
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('NO_INFLATE');
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([u8]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  function readZip(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let e = u8.length - 22;
    const stop = Math.max(0, u8.length - 22 - 65535);
    while (e >= stop && u32(dv, e) !== 0x06054b50) e--;
    if (e < stop) throw new Error('NOT_ZIP');
    const count = u16(dv, e + 10);
    let o = u32(dv, e + 16);
    if (count === 0xFFFF || o === 0xFFFFFFFF) throw new Error('ZIP64');
    const dec = new TextDecoder(), out = [];
    for (let k = 0; k < count; k++) {
      if (u32(dv, o) !== 0x02014b50) throw new Error('BAD_ZIP');
      const flags = u16(dv, o + 8), method = u16(dv, o + 10), crc = u32(dv, o + 16);
      const csize = u32(dv, o + 20), size = u32(dv, o + 24);
      const nlen = u16(dv, o + 28), xlen = u16(dv, o + 30), clen = u16(dv, o + 32), loff = u32(dv, o + 42);
      const name = dec.decode(u8.subarray(o + 46, o + 46 + nlen));
      o += 46 + nlen + xlen + clen;
      if (name.endsWith('/')) continue;
      out.push({
        path: name, size,
        async bytes() {
          if (flags & 1) throw new Error('ENCRYPTED');
          if (u32(dv, loff) !== 0x04034b50) throw new Error('BAD_ZIP');
          const start = loff + 30 + u16(dv, loff + 26) + u16(dv, loff + 28);
          const raw = u8.subarray(start, start + csize);
          let data;
          if (method === 0) data = raw.slice();
          else if (method === 8) data = await inflateRaw(raw);
          else throw new Error('METHOD');
          if (data.length !== size || (F && F.crc32 && F.crc32(data) !== crc)) throw new Error('CRC');
          return data;
        }
      });
    }
    return out;
  }

  // ------------------------------------------------------------------ inputs
  // Turns File objects (from a file picker, folder picker or drop) into entries; zips are opened.
  async function entriesFromFiles(files) {
    const all = [], zips = [];
    for (const f of files) {
      const path = (f.webkitRelativePath || f._path || f.name).replace(/\\/g, '/').replace(/^\/+/, '');
      if (/\.zip$/i.test(f.name)) {
        const u8 = new Uint8Array(await f.arrayBuffer());
        const inner = readZip(u8);
        zips.push({ name: f.name, count: inner.length });
        all.push(...inner);
      } else all.push({ path, size: f.size, bytes: async () => new Uint8Array(await f.arrayBuffer()) });
    }
    return { entries: all, zips };
  }

  // ------------------------------------------------------------------ classify
  const base = p => p.split('/').pop();
  // the name the mic expects for this file (config.json / 1.wav…), whatever case it was saved in
  const canon = e => base(e.path).toLowerCase();
  const dir = p => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
  function classify(path) {
    const b = base(path), lower = b.toLowerCase();
    if (/(^|\/)__MACOSX\//.test(path) || b.startsWith('._') || ['.ds_store', 'thumbs.db', 'desktop.ini'].includes(lower) ||
        /(^|\/)\.(Spotlight-V100|Trashes|fseventsd|TemporaryItems)(\/|$)/.test(path)) return 'system';
    if (lower === 'config.json') return 'config';
    if (SLOT.test(lower)) return 'slot';
    if (/^config[\s_-]*(\(?\d+\)?|copy|kopie|copie)?\.json(\.txt)?$/i.test(b) || /^config\.(txt|json\.json)$/i.test(b)) return 'config-misnamed';
    if (/^[1-4](\s*\(\d+\)|\s*-?\s*copy|\s+\d)?\.wav(\.wav)?$/i.test(b) || /^[1-4]\.wave?$/i.test(b)) return 'slot-misnamed';
    if (/\.json$/i.test(b)) return 'json-other';
    if (/\.wav$/i.test(b)) return 'wav-other';
    if (/\.(mp3|aiff?|flac|m4a|ogg|opus|caf|wma|aac)$/i.test(b)) return 'audio-other';
    if (/\.(md|txt|pdf|rtf|html?)$/i.test(b) || /^(readme|license|licence|changelog|notice)(\.|$)/i.test(b)) return 'doc';
    if (/\.(py|js|sh|bat|ps1)$/i.test(b)) return 'tool';
    if (/\.zip$/i.test(b)) return 'zip';
    return 'other';
  }
  // the slot number a misnamed sample was probably meant to be
  const slotOf = b => +b[0];

  // ------------------------------------------------------------------ install sets
  // An install set is the group of files that would be copied to the root of the drive:
  // a config.json and the 1.wav–4.wav that belong with it (same folder, or its samples/ folder),
  // or four wavs on their own. Downloads that hold several packs produce several sets.
  function findSets(entries) {
    const byDir = new Map();
    for (const e of entries) {
      e.kind = e.kind || classify(e.path);
      if (e.kind === 'system') continue;
      const d = dir(e.path);
      if (!byDir.has(d)) byDir.set(d, []);
      byDir.get(d).push(e);
    }
    const sets = [], used = new Set();
    const slotsIn = d => (byDir.get(d) || []).filter(e => e.kind === 'slot');
    for (const [d, list] of byDir) {
      const cfg = list.find(e => e.kind === 'config');
      if (!cfg) continue;
      let wavs = slotsIn(d), wavDir = d;
      if (!wavs.length) for (const sub of ['samples', 'Samples', 'SAMPLES']) {
        const sd = d ? d + '/' + sub : sub;
        if (slotsIn(sd).length) { wavs = slotsIn(sd); wavDir = sd; break; }
      }
      wavs.forEach(w => used.add(w));
      const test = /(^|\/)(testing|test)(\/|$)/i.test(d);
      sets.push({ dir: d, wavDir, config: cfg, wavs, test });
    }
    for (const [d, list] of byDir) {
      const w = list.filter(e => e.kind === 'slot' && !used.has(e));
      if (w.length && !list.some(e => e.kind === 'config')) sets.push({ dir: d, wavDir: d, config: null, wavs: w, test: false });
    }
    // misnamed stand-ins: attach to the set in the same folder so we can explain them
    for (const s of sets) {
      const here = [...(byDir.get(s.dir) || []), ...(s.wavDir !== s.dir ? byDir.get(s.wavDir) || [] : [])];
      s.misnamed = here.filter(e => e.kind === 'config-misnamed' || e.kind === 'slot-misnamed');
    }
    // the folder you'd copy from first: real packs before test configs, shallow before deep
    sets.sort((a, b) => (a.test - b.test) || (!!b.config - !!a.config) || (b.wavs.length - a.wavs.length) || (a.dir.split('/').length - b.dir.split('/').length));
    return sets;
  }

  // findSets, plus: when no config.json exists anywhere, look inside other .json files for one
  // that really is an fx-mic config saved under another name, so we can say "rename it".
  async function locate(entries) {
    let sets = findSets(entries);
    if (sets.some(s => s.config)) return sets;
    const cands = entries.filter(e => (e.kind === 'json-other' || e.kind === 'config-misnamed') && e.size < 262144);
    for (const e of cands) {
      try {
        const j = JSON.parse(new TextDecoder().decode(await e.bytes()).replace(/^\uFEFF/, ''));
        if (!j || !Array.isArray(j.presets)) continue;
        const d = dir(e.path);
        const wavs = entries.filter(x => x.kind === 'slot' && (dir(x.path) === d || dir(x.path) === (d ? d + '/' : '') + 'samples'));
        sets = sets.filter(s => !(s.wavs.length && s.wavs.every(w => wavs.includes(w))));
        sets.unshift({ dir: d, wavDir: d, config: e, wavs, test: false, renamed: true, misnamed: [] });
      } catch (_) {}
    }
    return sets;
  }

  // ------------------------------------------------------------------ catalogue lookup
  function identify(cfg, catalog) {
    if (!cfg || !catalog) return null;
    const n = String(cfg.name || '').trim().toLowerCase();
    const names = (cfg.presets || []).map(p => String(p && p.name || '').toLowerCase());
    // a pack named exactly like the config wins first: two packs can share the same four effects
    for (const c of catalog) for (const p of c.packs) {
      if (p.configName.toLowerCase() !== n) continue;
      const same = p.presets.map(x => x.toLowerCase());
      return { collection: c, pack: p, exact: same.every((x, i) => x === names[i]) };
    }
    for (const c of catalog) for (const p of c.packs) {
      const same = p.presets.map(x => x.toLowerCase());
      if (p.configName.toLowerCase() === n || (names.length === 4 && same.every((x, i) => x === names[i]))) {
        const exact = p.configName.toLowerCase() === n && same.every((x, i) => x === names[i]);
        return { collection: c, pack: p, exact };
      }
    }
    return null;
  }

  // JSON error → human words, with a line number when the browser tells us where
  function jsonProblem(text, e) {
    const m = /position (\d+)/i.exec(e.message) || /column (\d+)/i.exec(e.message);
    let where = '';
    if (m && /position/i.test(m[0])) { const line = text.slice(0, +m[1]).split('\n').length; where = ` (around line ${line})`; }
    else { const l = /line (\d+)/i.exec(e.message); if (l) where = ` (around line ${l[1]})`; }
    return where;
  }

  // ------------------------------------------------------------------ check one set
  // expect: { type: 'collection'|'config'|'samples'|'custom'|'auto', pack?: {…from catalog}, collection? }
  // Every row says what was actually inspected: verify:'file'.
  // the guard is loaded next to this file in the browser and required here in node
  const guardRef = () => { try { return (typeof module === 'object' && module.exports) ? require('../forge/stability-guard.js') : (typeof self !== 'undefined' ? self.NDGuard : null); } catch (_) { return null; } };
  async function checkSet(set, all, expect, catalog) {
    expect = expect || {};
    const rows = [], add = (state, label, msg, extra) => rows.push(Object.assign({ state, label, msg, verify: 'file' }, extra || {}));
    const r = { rows, config: null, configText: null, wavInfo: [null, null, null, null], wavSize: [0, 0, 0, 0], recognised: null, presets: [], playmodes: [], usesBuiltIn: false, recs: [] };
    const type = expect.type || 'auto';
    const wantsConfig = type === 'collection' || type === 'config';
    const wantsWavs = type === 'collection' || type === 'samples';

    // ---- config.json
    if (set.renamed) add('fail', 'file names', `"${base(set.config.path)}" is an fx‑mic config, but the mic only reads a file named exactly config.json. rename it to config.json when you copy it.`);
    if (set.config) {
      let text = '';
      try { text = new TextDecoder().decode(await set.config.bytes()); }
      catch (e) { add('fail', 'configuration', zipMsg(e, 'config.json')); }
      r.configText = text;
      let cfg = null;
      if (text) {
        try { cfg = JSON.parse(text.replace(/^﻿/, '')); }
        catch (e) {
          add('fail', 'configuration', `config.json can't be read: it isn't valid JSON${jsonProblem(text, e)}. the mic won't start with a broken config. a missing or extra comma is the most common cause.`);
          r.recs.push('download the pack again, or fix the file in a JSON checker before copying it.');
        }
      }
      if (cfg && (typeof cfg !== 'object' || Array.isArray(cfg))) { add('fail', 'configuration', 'config.json doesn\'t have the { "name", "samples", "presets" } shape the mic expects.'); cfg = null; }
      if (cfg) {
        r.config = cfg;
        const extra = Object.keys(cfg).filter(k => !['name', 'samples', 'presets'].includes(k));
        if (typeof cfg.name !== 'string' || !cfg.name.trim()) add('warn', 'pack name', 'config.json has no "name". it may still load, but every pack on this hub names itself.');
        if (extra.length) add('warn', 'configuration', `config.json has fields the guide doesn't describe: ${extra.map(k => '"' + k + '"').join(', ')}.`);
        // presets
        const P = cfg.presets;
        if (!Array.isArray(P) || !P.length) add('fail', 'effects', 'config.json has no "presets" list, so the orange button has no effects to load.');
        else {
          r.presets = P.map(p => (p && p.name) || '(unnamed)');
          if (P.length !== 4) add('warn', 'effects', `${P.length} effect${P.length > 1 ? 's' : ''} found. the orange button steps through clean plus four effects, and every pack on this hub has exactly four.`);
          const bad = [], unknown = new Set(), noSample = [], rowsOut = [];
          P.forEach((p, i) => {
            const L = p && p.list;
            if (!Array.isArray(L) || !L.length) { bad.push(`effect ${i + 1} has an empty chain`); return; }
            L.forEach(x => {
              const n = x && x.effect;
              if (typeof n !== 'string') bad.push(`effect ${i + 1} has a block with no effect name`);
              else if (n !== n.toUpperCase()) bad.push(`"${n}" in effect ${i + 1} must be written in capitals (${n.toUpperCase()})`);
              else if (!KNOWN_EFFECTS.includes(n)) unknown.add(n);
            });
            if (!L.some(x => x && x.effect === 'SAMPLE')) noSample.push(i + 1);
            for (const k of ['handle', 'shake', 'lfo']) { const m = p[k]; if (m && Number.isInteger(m.row) && (m.row < 0 || m.row >= L.length)) rowsOut.push(`effect ${i + 1} ${k}`); }
          });
          if (bad.length) add('fail', 'effects', bad.slice(0, 3).join('; ') + (bad.length > 3 ? ` (+${bad.length - 3} more)` : '') + '.');
          else add('ok', 'effects', `${P.length} detected: ${r.presets.join(', ').toLowerCase()}.`);
          if (unknown.size) add('warn', 'effects', `uses ${[...unknown].join(', ')}, which none of the packs on this hub use. check the name against the ep–2350 guide.`);
          if (rowsOut.length) add('warn', 'effects', `${rowsOut.join(', ')} points at a row that isn't in its chain.`);
          if (noSample.length) add('warn', 'sample routing', `effect ${noSample.join(', ')} has no SAMPLE block, so the grey button makes no sound there. your voice still works.`);
        }
        // FX Stability Guard: the same validator every tool uses. Imports are untrusted: a pack
        // exported by another tool or another version of the hub is checked again from scratch.
        const G = guardRef();
        if (!G) add('fail', 'stability', 'the FX Stability Guard isn\'t loaded, so this pack can\'t be checked. reload the page.');
        else {
          const rep = G.check(cfg), prof = G.profile(), need = rep.minProfile && G.PROFILES[rep.minProfile];
          r.guard = rep;
          if (rep.outcome === 'blocked') { r.guardBlocked = true; add('fail', 'stability', `${rep.summary} ${rep.blocks.slice(0, 3).map(i => i.msg).join(' ')}`, { guard: true }); r.recs.push('open it in the forge (it imports and repairs a config.json) or the config checker in the recovery center; both show the guard\'s repair with every change listed.'); }
          else if (rep.outcome === 'warning' && G.PROFILES[prof].rank < need.rank) { r.guardBlocked = true; add('fail', 'stability', `${rep.summary} you're in the ${G.PROFILES[prof].label} profile, which only installs configurations that pass every check. switch the stability profile to ${need.label} to install it as a reviewed configuration.`, { guard: true }); }
          else if (rep.outcome === 'warning') add('warn', 'stability', `${rep.summary} ${rep.reviews.slice(0, 3).map(i => i.msg).join(' ')} this is a reviewed install, not a normal one: tick the review box before installing.`, { guard: true });
          else add('ok', 'stability', `FX Stability Guard: stable. feedback, gain, routing and every parameter range checked (rules ${rep.rulesVersion}).`, { guard: true });
        }
        // samples block
        if ('samples' in cfg) {
          const S = cfg.samples;
          if (!Array.isArray(S)) add('fail', 'samples', '"samples" in config.json should be a list.');
          else {
            const probs = [];
            S.forEach((s, i) => {
              if (!s || typeof s !== 'object') return probs.push(`entry ${i + 1} isn't a sample`);
              if (!PLAYMODES.includes(s.playmode)) probs.push(`${s.file || 'entry ' + (i + 1)} has play mode "${s.playmode}" (use oneshot, hold or startstop)`);
              if (!Number.isInteger(s.pos) || s.pos < 0 || s.pos > 3) probs.push(`${s.file || 'entry ' + (i + 1)} has pos ${s.pos} (use 0–3)`);
            });
            if (probs.length) add('fail', 'samples', probs.join('; ') + '.');
            r.playmodes = [0, 1, 2, 3].map(i => { const s = S.find(x => x && x.pos === i); return s ? s.playmode : null; });
            r.wanted = S.map(s => s && s.file).filter(Boolean);
          }
        } else {
          r.usesBuiltIn = true;
          add('info', 'samples', 'this config has no "samples" block, so the white button uses the mic\'s built-in sounds.');
        }
      }
    } else if (wantsConfig) {
      add('fail', 'configuration', 'no config.json found. without it you\'d only be changing the four sounds, not the effects.');
      if (type === 'collection') r.recs.push('download the complete pack or collection instead of copying the sample files alone.');
    } else if (type === 'samples') {
      add('info', 'configuration', 'no config.json: that\'s expected for a sample pack. the effects already on your mic stay as they are.');
    }

    if (set.test) add('warn', 'test config', 'this config sits in a Testing folder. it\'s there for testing with the mic\'s built-in sounds, not the one to install. pick the pack\'s main folder instead.');

    // ---- wavs
    const have = new Map(set.wavs.map(w => [canon(w), w]));
    for (const e of [set.config, ...set.wavs].filter(Boolean)) if (base(e.path) !== canon(e)) add('warn', 'file names', `"${base(e.path)}": the guide names it ${canon(e)}. rename it to exactly that to be safe.`);
    let needed = [];
    if (r.wanted) needed = r.wanted;
    else if (!r.usesBuiltIn && (wantsWavs || set.wavs.length || !set.config)) needed = ['1.wav', '2.wav', '3.wav', '4.wav'];
    const missing = needed.filter(n => !have.has(n));
    for (const [n, w] of have) {
      const i = slotOf(n) - 1;
      r.wavSize[i] = w.size;
      try { r.wavInfo[i] = F.parseWav(await w.bytes()); }
      catch (e) { r.wavInfo[i] = { ok: false, err: zipMsg(e, n) }; }
    }
    const badWav = [...have.keys()].sort().filter(n => !r.wavInfo[slotOf(n) - 1].ok);
    if (have.size) {
      if (badWav.length) add('fail', 'samples', badWav.map(n => `${n}: ${r.wavInfo[slotOf(n) - 1].err}`).join('; ') + '.');
      else add('ok', 'samples', `${have.size} detected, all readable WAVs the mic accepts (${fmtWavs(r.wavInfo)}).`);
    }
    if (missing.length) {
      const fromCfg = !!r.wanted;
      add(fromCfg || wantsWavs ? 'fail' : 'warn', 'missing', `${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} missing${fromCfg ? ': config.json asks for ' + (missing.length > 1 ? 'them' : 'it') : ''}.`);
      if (!set.config && have.size) r.recs.push('download the complete collection instead of installing the sample files alone.');
    }
    if (r.usesBuiltIn && have.size) add('warn', 'samples', 'wavs are here, but this config doesn\'t use them (no "samples" block). it may be a test config: check you picked the right folder.');

    // ---- misnamed files
    for (const m of set.misnamed || []) {
      const b = base(m.path);
      if (m.kind === 'config-misnamed') add(set.config ? 'warn' : 'fail', 'file names', `"${b}" isn't named config.json, so the mic ignores it.${set.config ? ' you also have a config.json: copy only one.' : ' rename it to config.json.'}`);
      else add(have.has(slotOf(b) + '.wav') ? 'warn' : 'fail', 'file names', `"${b}" should be named exactly ${slotOf(b)}.wav.`);
    }

    // ---- storage
    const cfgBytes = set.config ? set.config.size : 0;
    const sp = F.storage(cfgBytes, set.wavs.map(w => w.size));
    r.storage = sp;
    const kb = n => Math.round(n / 1024);
    if (sp.used > CAP) add('fail', 'size', `these files take about ${kb(sp.used)} KB on the drive and the mic holds about ${kb(CAP)} KB. shorten the sounds or run them through Sample Forge.`);
    else if (sp.used > SAFE) add('warn', 'size', `about ${kb(sp.used)} KB of ${kb(CAP)} KB: right at the limit. if the drive says it's full, clear hidden files first.`);
    else if (set.wavs.length || cfgBytes) add('ok', 'size', `about ${kb(sp.used)} KB of the mic's ~${kb(CAP)} KB.`);

    // ---- which pack is this?
    const id = identify(r.config, catalog);
    r.recognised = id;
    if (expect.pack) {
      if (id && id.pack === expect.pack) add('ok', 'pack', `matches ${expect.pack.name} as published on the hub.`);
      else if (id) add('warn', 'pack', `this is ${id.pack.name} (${id.collection.name}), not ${expect.pack.name}. that's fine if you meant it.`);
      else if (r.config) add('warn', 'pack', `this config doesn't match ${expect.pack.name} as published on the hub. if you edited it, that's expected.`);
    } else if (id) add('info', 'pack', `recognised: ${id.pack.name} from ${id.collection.name}${id.exact ? '' : ' (edited)'}.`);

    // ---- other files in the download
    const inSet = new Set([set.config, ...set.wavs, ...(set.misnamed || [])].filter(Boolean));
    const others = all.filter(e => !inSet.has(e));
    const count = k => others.filter(e => e.kind === k);
    const sys = count('system'), odd = count('other'), audio = count('audio-other'), zips = count('zip');
    r.extras = { docs: count('doc').length + count('tool').length, fx: count('json-other').length, sources: count('wav-other').length, system: sys.length, audio: audio.length, other: odd.length, otherSets: count('config').length + count('slot').length };
    if (sys.length) add('warn', 'hidden files', `${sys.length} hidden system file${sys.length > 1 ? 's' : ''} (like .DS_Store or __MACOSX). don't copy ${sys.length > 1 ? 'them' : 'it'}: ${sys.length > 1 ? 'they' : 'it'} only use up the ~1 MB.`);
    if (audio.length) add(have.size ? 'warn' : 'fail', 'audio', `${audio.map(e => base(e.path)).slice(0, 3).join(', ')} ${audio.length > 1 ? 'aren\'t WAVs' : 'isn\'t a WAV'}. the mic only plays WAV: convert ${audio.length > 1 ? 'them' : 'it'} with Sample Forge.`);
    if (zips.length) add('warn', 'zip inside', `${base(zips[0].path)} is a zip inside your download. open it and check its contents.`);
    if (odd.length) add('warn', 'unexpected', `${odd.length} file${odd.length > 1 ? 's' : ''} the mic doesn't use: ${odd.slice(0, 3).map(e => base(e.path)).join(', ')}${odd.length > 3 ? '…' : ''}. leave ${odd.length > 1 ? 'them' : 'it'} off the drive.`);

    // ---- status
    const has = s => rows.some(x => x.state === s);
    r.status = has('fail') ? 'fail' : has('warn') ? 'warn' : 'ok';
    if (!r.recs.length && r.status === 'fail' && missing.length) r.recs.push('download the pack again and check every file came through.');
    return r;
  }
  function fmtWavs(info) {
    const ok = info.filter(x => x && x.ok);
    const rates = [...new Set(ok.map(x => (x.rate / 1000) + ' kHz'))], ch = [...new Set(ok.map(x => x.channels === 1 ? 'mono' : 'stereo'))];
    const secs = ok.reduce((a, x) => a + x.duration, 0);
    return `${rates.join('/')}, ${ch.join('/')}, ${secs.toFixed(1)} s in total`;
  }
  function zipMsg(e, n) {
    const m = e && e.message;
    if (m === 'CRC') return `${n} is damaged inside the zip. download it again`;
    if (m === 'NO_INFLATE') return 'this browser can\'t open compressed zips. unzip it first, then choose the folder or files';
    if (m === 'ENCRYPTED') return `${n} is password-protected`;
    return `${n} couldn't be read (${m || 'unknown error'})`;
  }

  // ------------------------------------------------------------------ drive check
  // After copying: the user picks the fx-mic disk folder. We look at its top level only.
  function driveCheck(entries, expected) {
    const rows = [], add = (state, label, msg) => rows.push({ state, label, msg, verify: 'file' });
    entries.forEach(e => { e.kind = e.kind || classify(e.path); });
    // a folder picker puts the folder's own name first: strip it
    const tops = new Set(entries.map(e => e.path.split('/')[0]));
    const strip = tops.size === 1 && entries.every(e => e.path.includes('/'));
    const rel = e => strip ? e.path.slice(e.path.indexOf('/') + 1) : e.path;
    const atRoot = entries.filter(e => !rel(e).includes('/'));
    const deeper = entries.filter(e => rel(e).includes('/') && (e.kind === 'config' || e.kind === 'slot'));
    const rootNames = new Map(atRoot.map(e => [canon(e), e]));
    const want = expected && expected.files ? expected.files : ['config.json', '1.wav', '2.wav', '3.wav', '4.wav'];
    const miss = want.filter(n => !rootNames.has(n));
    if (!miss.length) add('ok', 'on the drive', `${want.join(', ')} ${want.length > 1 ? 'are' : 'is'} at the top level.`);
    else add('fail', 'on the drive', `${miss.join(', ')} ${miss.length > 1 ? 'aren\'t' : 'isn\'t'} at the top level of the drive.`);
    if (deeper.length) add('warn', 'folders', `${deeper.slice(0, 2).map(rel).join(', ')} ${deeper.length > 1 ? 'are' : 'is'} inside a folder. the mic only reads the top level, so move ${deeper.length > 1 ? 'them' : 'it'} up.`);
    if (expected && expected.sizes) {
      const diff = Object.entries(expected.sizes).filter(([n, s]) => rootNames.has(n) && rootNames.get(n).size !== s).map(([n]) => n);
      if (diff.length) add('warn', 'copies', `${diff.join(', ')} on the drive ${diff.length > 1 ? 'differ' : 'differs'} from the file${diff.length > 1 ? 's' : ''} you checked. copy ${diff.length > 1 ? 'them' : 'it'} again.`);
      else if (!miss.length) add('ok', 'copies', 'same sizes as the files you checked.');
    }
    const dupes = atRoot.filter(e => e.kind === 'config-misnamed' || e.kind === 'slot-misnamed');
    if (dupes.length) add('warn', 'file names', `${dupes.map(e => base(e.path)).join(', ')}: your computer may have kept an old copy. delete the extra and keep the exact name.`);
    const sys = atRoot.filter(e => e.kind === 'system').length;
    if (sys) add('info', 'hidden files', `${sys} hidden system file${sys > 1 ? 's' : ''} on the drive. harmless unless the drive says it's full: then see "not enough disk space" in the help.`);
    const status = rows.some(x => x.state === 'fail') ? 'fail' : rows.some(x => x.state === 'warn') ? 'warn' : 'ok';
    return { rows, status };
  }

  return { readZip, entriesFromFiles, classify, findSets, locate, checkSet, identify, driveCheck, PLAYMODES, KNOWN_EFFECTS, CAP };
});
