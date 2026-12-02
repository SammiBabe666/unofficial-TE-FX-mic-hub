/* ND CUSTOM FX FORGE 2.0 · import & repair
 * Reads a config.json, a single effect (a preset object, like the FX/*.json files in the
 * collections) or a Forge backup, and turns it into an editable pack. Anything the Forge has to
 * change is listed in `changes` with before/after: nothing is modified silently, and the page
 * only loads the result after the user has seen the list.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge-core.js'));
  else root.NDRepair = factory(root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';
  const R = F.REGISTRY;
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // JSON with the two most common hand-editing slips (trailing commas, a BOM) repaired and reported
  function parse(text, changes) {
    let t = String(text);
    if (t.charCodeAt(0) === 0xFEFF) t = t.slice(1);
    try { return JSON.parse(t); } catch (e) {
      const fixed = t.replace(/,(\s*[\]}])/g, '$1');
      if (fixed !== t) { try { const j = JSON.parse(fixed); changes.push({ where: 'file', why: 'removed trailing commas (a comma before a closing ] or }), which strict JSON doesn\'t allow.' }); return j; } catch (_) {} }
      const m = /position (\d+)/.exec(e.message), l = /line (\d+)/.exec(e.message);
      const line = m ? t.slice(0, +m[1]).split('\n').length : l ? +l[1] : null;
      throw new Error(`this isn't valid JSON${line ? ' (around line ' + line + ')' : ''}. a missing comma or quote is the usual cause, and the forge can't guess where it goes.`);
    }
  }

  function cleanPreset(pr, i, changes) {
    const w = `slot 0${i + 1}`, out = { name: pr.name, comment: pr.comment, list: [] }, map = [];
    if (typeof pr.name !== 'string' || !pr.name.trim()) { out.name = 'SLOT 0' + (i + 1); changes.push({ where: w, why: 'had no name, so it\'s called ' + out.name + '.' }); }
    const asc = F.ascii(plain(out.name), F.PRESET_NAME_MAX);
    if (asc !== out.name) { changes.push({ where: w, before: out.name, after: asc, why: `the forge keeps preset names to plain text, max ${F.PRESET_NAME_MAX} characters.` }); out.name = asc; }
    if (pr.comment != null) { const c = F.ascii(plain(pr.comment), F.COMMENT_MAX); if (c !== pr.comment) changes.push({ where: w, why: `comment shortened: the forge keeps comments to plain text, max ${F.COMMENT_MAX} characters.` }); out.comment = c; }
    const seen = new Set();
    (Array.isArray(pr.list) ? pr.list : []).forEach((x, r) => {
      const at = `${w} row ${r}`;
      let e = x && x.effect;
      if (typeof e === 'string' && !R[e] && R[e.toUpperCase()]) { changes.push({ where: at, before: e, after: e.toUpperCase(), why: 'effect names must be capitals (ep–2350 guide).' }); e = e.toUpperCase(); }
      if (!R[e]) { map[r] = -1; changes.push({ where: at, before: String(e), after: '(left out)', why: e === 'SPRING' ? 'SPRING appears in some working packs but isn\'t one of the ten documented blocks, so the forge can\'t edit it. keep your original file if you need it.' : `"${e}" isn't an ep–2350 effect block.` }); return; }
      if (R[e].once && seen.has(e)) { map[r] = -1; changes.push({ where: at, before: e, after: '(left out)', why: `${e} can only be used once per chain; kept the first one.` }); return; }
      seen.add(e);
      const b = { effect: e };
      const keys = Object.keys(R[e].params), lower = Object.fromEntries(keys.map(k => [k.toLowerCase(), k]));
      for (const [k0, v0] of Object.entries(x)) {
        if (k0 === 'effect') continue;
        if (k0 === 'BUS') {
          if (R[e].sample) changes.push({ where: at, why: 'SAMPLE stays on the main path in the forge, so its BUS was removed.' });
          else if (v0 === 1 || v0 === 2) b.BUS = v0; else changes.push({ where: at, before: `BUS ${v0}`, after: 'serial', why: 'BUS must be 1 or 2.' });
          continue;
        }
        const k = R[e].params[k0] ? k0 : lower[k0.toLowerCase()];
        if (!k) { changes.push({ where: at, before: `${k0}`, after: '(left out)', why: `${e} has no parameter "${k0}".` }); continue; }
        if (k !== k0) changes.push({ where: at, before: k0, after: k, why: 'parameter names are case-sensitive.' });
        const p = R[e].params[k];
        let v = typeof v0 === 'string' && v0.trim() !== '' && isFinite(+v0) ? +v0 : v0;
        if (!isNum(v)) { changes.push({ where: at, before: `${k} ${JSON.stringify(v0)}`, after: `${k} ${p.def}`, why: 'not a number, so it\'s back at the default.' }); v = p.def; }
        else if (v < p.min || v > p.max) { const c = Math.min(p.max, Math.max(p.min, v)); changes.push({ where: at, before: `${k} ${v}`, after: `${k} ${c}`, why: `outside the documented range ${p.min}–${p.max}.` }); v = c; }
        else if (typeof v0 === 'string') changes.push({ where: at, before: `${k} "${v0}"`, after: `${k} ${v}`, why: 'numbers are written without quotes.' });
        b[k] = v;
      }
      map[r] = out.list.length; out.list.push(b);
    });
    if (!out.list.some(b => b.effect === 'SAMPLE')) { out.list.unshift({ effect: 'SAMPLE' }); map.forEach((v, k) => { if (v >= 0) map[k] = v + 1; }); changes.push({ where: w, after: 'SAMPLE at the top', why: 'without a SAMPLE block the grey button makes no sound in this slot.' }); }
    for (const kind of ['handle', 'shake', 'lfo']) {
      const m = pr[kind]; if (!m) continue;
      if (typeof m !== 'object') { changes.push({ where: `${w} ${kind}`, after: '(off)', why: 'not a modulation block.' }); continue; }
      if (kind === 'handle' && m.target === 'lfo') { out.handle = { target: 'lfo', param: 'speed', depth: m.depth }; continue; }
      const nr = map[m.row];
      if (!(nr >= 0)) { changes.push({ where: `${w} ${kind}`, after: '(off)', why: `it pointed at row ${m.row}, which isn't in the chain any more.` }); continue; }
      const eff = out.list[nr].effect, k = R[eff].params[m.param] ? m.param : Object.keys(R[eff].params).find(x => x.toLowerCase() === String(m.param).toLowerCase());
      if (!k) { changes.push({ where: `${w} ${kind}`, after: '(off)', why: `${eff} has no parameter "${m.param}".` }); continue; }
      if (!(k in out.list[nr])) { const d = R[eff].params[k].def; out.list[nr][k] = d; if (!R[eff].sample) changes.push({ where: `${w} row ${nr}`, after: `${k} ${d}`, why: `${kind} moves ${k}, so it needs a starting value; set to the default.` }); }
      const n = { row: nr, param: k, depth: isNum(m.depth) ? m.depth : 0 };
      if (kind === 'lfo') {
        n.shape = F.LFO_SHAPES.includes(m.shape) ? m.shape : 'sine'; if (n.shape !== m.shape) changes.push({ where: `${w} lfo`, before: String(m.shape), after: 'sine', why: `lfo shape must be ${F.LFO_SHAPES.join(', ')}.` });
        n.speed = isNum(m.speed) ? m.speed : F.LFO_SPEED.def;
        const sc = Math.min(F.LFO_SPEED.max, Math.max(F.LFO_SPEED.min, n.speed)); if (sc !== m.speed) changes.push({ where: `${w} lfo`, before: `speed ${m.speed}`, after: `speed ${sc}`, why: `the forge keeps lfo speed at ${F.LFO_SPEED.min}–${F.LFO_SPEED.max}, the range proven on hardware.` }); n.speed = sc;
        if (m.phase !== undefined && m.phase !== 0) changes.push({ where: `${w} lfo`, before: `phase ${m.phase}`, after: 'phase 0', why: 'the guide shows no other phase value.' });
        n.phase = 0;
      }
      out[kind] = n;
    }
    return out;
  }

  // describe how settle() trimmed modulation depths, so those changes are visible too
  function depthChanges(slot, pr, i, changes) {
    const w = `slot 0${i + 1}`;
    for (const kind of ['handle', 'shake', 'lfo']) {
      const want = pr[kind], m = slot[kind]; if (!want) continue;
      const got = kind === 'lfo' ? m.depth : (m.invert ? -m.amount : m.amount);
      if (kind === 'handle' && want.target === 'lfo') { if (Math.abs(m.amount - want.depth) > 1e-9) changes.push({ where: `${w} handle`, before: `depth ${want.depth}`, after: `depth ${m.amount}`, why: `handle → lfo depth stays at ${F.LFO_TARGET_DEPTH.min}–${F.LFO_TARGET_DEPTH.max}.` }); continue; }
      const wd = kind === 'lfo' ? Math.abs(want.depth) : want.depth;
      if (!m.on || !got) changes.push({ where: `${w} ${kind}`, before: `depth ${want.depth}`, after: '(no effect)', why: 'its parameter is already at the edge of its range, so there\'s no room to move it that way.' });
      else if (Math.abs(got - wd) > 1e-9) changes.push({ where: `${w} ${kind}`, before: `depth ${want.depth}`, after: `depth ${F.roundTo(got, 0.0001)}`, why: kind === 'lfo' ? 'base ± depth has to stay inside the parameter\'s range.' : 'base + depth has to stay inside the parameter\'s range.' });
    }
  }

  function importText(text, name) {
    const changes = [];
    const j = parse(text, changes);
    if (j && j.ndforge && j.pack && Array.isArray(j.pack.slots)) return { kind: 'backup', pack: j.pack, changes, title: j.title || j.pack.name || 'backup' };
    let presets, kind;
    if (j && Array.isArray(j.presets)) { presets = j.presets; kind = 'config'; }
    else if (j && Array.isArray(j.list)) { presets = [j]; kind = 'effect'; }
    else throw new Error('this JSON isn\'t an fx‑mic config (no "presets" list) or a single effect (no "list").');
    const pack = F.newPack();
    if (kind === 'config') {
      const n = F.ascii(plain(j.name || ''), F.NAME_MAX);
      pack.name = n || (name ? F.ascii(name.replace(/\.json$/i, ''), F.NAME_MAX).toUpperCase() : '');
      if (j.name && n !== j.name) changes.push({ where: 'pack', before: j.name, after: n, why: `the forge keeps pack names to plain text, max ${F.NAME_MAX} characters.` });
      if (presets.length > 4) changes.push({ where: 'pack', why: `${presets.length} presets found; the orange button has four slots, so presets 5+ were left out.` });
      if (presets.length < 4) changes.push({ where: 'pack', why: `only ${presets.length} preset${presets.length === 1 ? '' : 's'}; the rest of the four slots start empty.` });
      if (Array.isArray(j.samples)) {
        pack.sampleMode = 'custom';
        pack.samplesWanted = [0, 1, 2, 3].map(i => { const s = j.samples.find(x => x && x.pos === i); return s && F.PLAYMODES.includes(s.playmode) ? s.playmode : 'oneshot'; });
        changes.push({ where: 'sounds', why: 'this config uses custom sounds (1.wav–4.wav). the json doesn\'t contain the audio, so add the four wavs in the sounds panel, or switch to built-in sounds.' });
      }
    }
    presets.slice(0, 4).forEach((pr, i) => {
      if (!pr || typeof pr !== 'object') { changes.push({ where: `slot 0${i + 1}`, why: 'not a preset, left empty.' }); return; }
      const clean = cleanPreset(pr, i, changes);
      const slot = F.slotFromPreset(clean, i);
      if (!slot) return;
      depthChanges(slot, clean, i, changes);
      pack.slots[i] = slot;
    });
    pack.slots.forEach(F.settle);
    return { kind, pack, changes, title: pack.name || (kind === 'effect' ? presets[0].name : 'imported config') };
  }
  return { importText };
});
