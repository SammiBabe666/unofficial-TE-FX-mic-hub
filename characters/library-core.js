/* VOCAL CHARACTER LIBRARY · core
 * Give your voice another identity.
 *
 * A character is a creative package around four real EP-2350 presets (one pack, the four
 * orange-button positions). This file holds everything that isn't the page: the character
 * schema, the families, the personality mapping layer, evolution, the mashup engine, the
 * portable .ndvoice.json format, share links and the package builder.
 *
 * It has no effect definitions of its own. Every block, parameter, range, the once-per-chain
 * rule, the modulation limits, the serializer, the validator and the zip writer come from
 * ND Custom FX Forge's registry (forge/forge-core.js), which is checked against the official
 * guide (teenage.engineering/guides/ep-2350, sections 7.3–7.11). Every preset this file writes,
 * edited, evolved or mashed up, goes through NDForge.validate before anything can use it.
 *
 * The page (characters.html), the hub's download-all and the tests all load this file.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../forge/forge-core.js'));
  else root.NDVoice = factory(root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';
  if (!F) throw new Error('the Vocal Character Library needs forge/forge-core.js');

  const FORMAT = 'nd-vocal-character', COLLECTION = 'nd-vocal-character-collection', SCHEMA = 1;
  const HUB = 'https://fx.noladrift.com/';
  const PAGE = HUB + 'characters.html';
  // The longest chain in any published Nola Drift pack is 7 blocks. The guide gives no maximum,
  // so the library never writes more than 8: one past what has been played, no further.
  const MAX_BLOCKS = 8;
  // Feedback above this on DELAY echo starts to run away on a live mic; generated presets stay under it.
  const ECHO_SAFE = 0.6;  // and echo + cross-feed stays ≤ 0.75: NDForge.feedbackSafe holds every exported preset to both
  const LOWPASS_FLOOR = 0.08;
  const SLOT_ROLES = ['subtle', 'atmospheric', 'unstable', 'extreme'];
  const DIFFICULTY = ['beginner', 'intermediate', 'advanced'];
  const STAGES = ['origin', 'transformation', 'transcendence'];
  const TIME = new Set(['DELAY', 'REVERB']);

  const clone = F.clone, R = F.REGISTRY;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max);
  const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const fmt = v => (+v.toFixed(3)).toString();

  // ------------------------------------------------------------------ registry of families + characters
  const families = [], characters = [], byId = {};
  function addFamily(f) {
    if (!f || !f.id || families.some(x => x.id === f.id)) throw new Error('bad or duplicate family ' + (f && f.id));
    families.push(Object.assign({ characters: [] }, f));
  }
  function addCharacters(familyId, list) {
    const fam = families.find(f => f.id === familyId);
    if (!fam) throw new Error('unknown family ' + familyId);
    for (const c of list) {
      if (byId[c.id]) throw new Error('duplicate character ' + c.id);
      const ch = Object.assign({ kind: 'library', family: familyId, author: 'Nola Drift' }, c);
      // every library preset is held to the hub's feedback limits at load, so what the page shows is what the mic gets
      ch.presets = c.presets.map((p, i) => F.feedbackSafe(Object.assign({ pos: i }, p)));
      characters.push(ch); fam.characters.push(ch.id); byId[ch.id] = ch;
    }
  }
  const get = id => byId[id] || null;
  const family = id => families.find(f => f.id === id) || null;

  // Compact builders for the character data files. Rows count from 0 at the SAMPLE block.
  const B = {
    S: () => ({ effect: 'SAMPLE' }),
    HP: c => ({ effect: 'HIGHPASS', cutoff: c }),
    LP: c => ({ effect: 'LOWPASS', cutoff: c }),
    EQ: (cut, q, gain) => ({ effect: 'EQUALISER', CUTOFF: cut, Q: q, GAIN: gain }),
    DI: (amount, lp, hp, mix) => ({ effect: 'DIST', amount, 'lowpass-cutoff': lp, 'highpass-cutoff': hp, mix }),
    HA: (dry, pitch) => ({ effect: 'HARMONY', 'dry-level': dry, pitch }),
    RI: (frequency, mix) => ({ effect: 'RING', frequency, mix }),
    SS: frequency => ({ effect: 'SSB', frequency }),
    DL: (time, echo, wet, cf, lp, hp, dry, bal) => ({ effect: 'DELAY', time, 'lowpass-cutoff': lp, 'highpass-cutoff': hp, 'wet-level': wet, 'dry-level': dry == null ? 1.0 : dry, echo, 'cross-feed': cf, balance: bal == null ? 0.5 : bal }),
    RV: (dry, wet, time, hp, spring) => ({ effect: 'REVERB', 'dry-level': dry, 'wet-level': wet, time, 'spring-mix': spring || 0.0, 'highpass-cutoff': hp }),
    M: (row, param, depth) => ({ row, param, depth }),
    LFO: (row, param, depth, shape, speed) => ({ row, param, depth, shape, speed, phase: 0 }),
    TO_LFO: depth => ({ target: 'lfo', param: 'speed', depth }),
    P: (name, role, comment, list, handle, shake, lfo) => { const p = { name, role, comment, list, handle, shake }; if (lfo) p.lfo = lfo; return p; }
  };

  // ------------------------------------------------------------------ presets → EP-2350 objects
  // A character's preset in data form: { name, role, comment, list, handle, shake, lfo }.
  // On the way out it gets pos and a trigger on its SAMPLE row, exactly like a Forge build.
  function epPreset(p, pos) {
    const o = { pos, name: F.ascii(p.name, F.PRESET_NAME_MAX).trim() };
    const c = F.ascii(p.comment || '', F.COMMENT_MAX).trim(); if (c) o.comment = c;
    o.list = clone(p.list);
    for (const k of ['handle', 'shake', 'lfo']) if (p[k]) o[k] = clone(p[k]);
    const srow = o.list.findIndex(b => b.effect === 'SAMPLE');
    if (srow >= 0) o.trigger = { row: srow };
    return o;
  }
  const packName = name => F.ascii(String(name).replace(/^the\s+/i, 'THE '), F.NAME_MAX).toUpperCase().trim() || 'VOCAL CHARACTER';
  function config(ch) {
    // no "samples" field: the mic uses its built-in sounds (the same as a Forge build without sounds).
    return { name: packName(ch.name), presets: ch.presets.map((p, i) => epPreset(p, i)) };
  }
  const configText = ch => F.serialize(config(ch));
  function check(ch) {
    let text;
    try { text = configText(ch); } catch (e) { return { ok: false, errors: [{ where: 'config', msg: e.message }], warnings: [] }; }
    const v = F.validate(text);
    const sameSlots = [];
    const fp = ch.presets.map(p => JSON.stringify(p.list) + JSON.stringify([p.handle, p.shake, p.lfo]));
    fp.forEach((a, i) => fp.forEach((b, j) => { if (j > i && a === b) sameSlots.push([i, j]); }));
    if (sameSlots.length) v.errors.push({ where: 'character', msg: 'two presets are identical: every slot must sound different' });
    for (const p of ch.presets) if (p.list.length > MAX_BLOCKS) v.errors.push({ where: p.name, msg: `${p.list.length} blocks: the library keeps chains to ${MAX_BLOCKS} or fewer` });
    v.ok = v.errors.length === 0; v.text = text;
    return v;
  }
  function presetText(p, pos) { return F.serialize(epPreset(p, pos)); }

  // ------------------------------------------------------------------ with the character's signature sounds
  // sound: an entry of characters/data/sounds.js (playmodes for 1–4.wav); wavs: four Uint8Arrays.
  function soundConfig(ch, sound) {
    const c = config(ch);
    return { name: c.name, samples: sound.playmodes.map((m, i) => ({ pos: i, file: `${i + 1}.wav`, playmode: m })), presets: c.presets };
  }
  function checkWithSounds(ch, sound, wavs) {
    if (!sound || !Array.isArray(wavs) || wavs.length !== 4 || wavs.some(w => !w || !w.length)) return { ok: false, errors: [{ where: 'sounds', msg: 'all four sound files are needed' }], warnings: [] };
    const text = F.serialize(soundConfig(ch, sound));
    const v = F.validate(text, { wavs: wavs.map((b, i) => ({ name: `${i + 1}.wav`, bytes: b.length, info: F.parseWav(b) })) });
    v.text = text;
    return v;
  }

  // ------------------------------------------------------------------ describing a preset in words
  const PNAME = { 'wet-level': 'wet level', 'dry-level': 'dry level', 'lowpass-cutoff': 'echo tone', 'highpass-cutoff': 'low cut', 'cross-feed': 'stereo cross-feed', 'spring-mix': 'spring', CUTOFF: 'band', Q: 'width', GAIN: 'boost' };
  const blockWord = b => ({ SAMPLE: 'sample', HIGHPASS: 'highpass', LOWPASS: 'lowpass', EQUALISER: 'eq band', DIST: 'distortion', HARMONY: 'harmony voice', RING: 'ring mod', SSB: 'frequency shifter', DELAY: 'delay', REVERB: 'reverb' }[b] || b.toLowerCase());
  const paramWord = (eff, k) => (eff === 'DELAY' && k === 'lowpass-cutoff') ? 'echo tone' : (eff === 'DIST' && /cutoff/.test(k)) ? (k === 'lowpass-cutoff' ? 'drive tone' : 'drive low cut') : (eff === 'REVERB' && k === 'highpass-cutoff') ? 'room low cut' : (PNAME[k] || k);
  function modWords(p, kind) {
    const m = p[kind]; if (!m) return null;
    if (m.target === 'lfo') return `speeds up the lfo (up to +${fmt(m.depth)})`;
    const b = p.list[m.row]; if (!b) return null;
    const sign = kind === 'lfo' ? '±' : m.depth < 0 ? '−' : '+';
    const base = b[m.param];
    let s = `${kind === 'lfo' ? 'moves' : m.depth < 0 ? 'lowers' : 'raises'} the ${blockWord(b.effect)} ${paramWord(b.effect, m.param)} (${base === undefined ? '' : fmt(base) + ' '}${sign}${fmt(Math.abs(m.depth))})`;
    if (kind === 'lfo') s += `, ${m.shape} at ${fmt(m.speed)} Hz`;
    return s;
  }
  function chainWords(p) { return p.list.map(b => blockWord(b.effect)).join(' → '); }
  function interval(pitch) {
    const st = 12 * Math.log2(pitch), r = Math.round(st);
    if (Math.abs(st - r) > 0.25) return `${st > 0 ? '+' : ''}${st.toFixed(1)} semitones (detuned)`;
    const N = { 0: 'unison', 12: 'an octave up', '-12': 'an octave down', 7: 'a fifth up', '-7': 'a fifth down', 5: 'a fourth up', '-5': 'a fourth down', 4: 'a major third up', 3: 'a minor third up', '-1': 'a semitone down', 1: 'a semitone up' };
    return N[r] || `${r > 0 ? '+' : ''}${r} semitones`;
  }

  // ------------------------------------------------------------------ the personality mapping layer
  // Creative settings → documented parameters. Everything happens on a Forge slot model, so
  // modulation rows follow the blocks automatically and NDForge.settle keeps every handle, shake
  // and lfo depth inside its parameter's range. Settings at their defaults change nothing.
  const DEFAULTS = Object.freeze({ intensity: 50, space: 'original', movement: 'original', texture: 'original', wet: 0, rhythm: 0, experimental: 0, aggression: 0 });
  const OPTIONS = {
    space: ['original', 'intimate', 'vast', 'cavernous'],
    movement: ['original', 'drifting', 'pulsing', 'glitchy'],
    texture: ['original', 'ethereal', 'metallic', 'distorted', 'broadcast']
  };
  const BIPOLAR = ['wet', 'rhythm', 'experimental', 'aggression'];
  function cleanSettings(s) {
    s = Object.assign({}, DEFAULTS, s || {});
    const o = { intensity: Math.round(clamp(+s.intensity || 0, 0, 100)) };
    if (!Number.isFinite(+s.intensity)) o.intensity = 50;
    for (const k of Object.keys(OPTIONS)) o[k] = OPTIONS[k].includes(s[k]) ? s[k] : 'original';
    for (const k of BIPOLAR) o[k] = Number.isFinite(+s[k]) ? Math.round(clamp(+s[k], -100, 100)) : 0;
    return o;
  }
  const isDefault = s => { const c = cleanSettings(s); return Object.keys(DEFAULTS).every(k => c[k] === DEFAULTS[k]); };
  function intensityBand(v) { return v <= 25 ? 'subtle' : v <= 50 ? 'moderate' : v <= 75 ? 'strong' : 'extreme'; }
  const intensityFactor = v => v <= 50 ? 0.35 + 0.65 * (v / 50) : 1 + 0.7 * ((v - 50) / 50);

  function personalize(preset, settings, pos) {
    const S = cleanSettings(settings);
    const limits = [];
    const slot = F.slotFromPreset(epPreset(preset, pos || 0), pos || 0);
    if (!slot) return { preset: clone(preset), changes: [], limits: ['this preset uses a block the Forge registry doesn\'t know, so it was left as written.'] };
    const before = {}; for (const b of slot.chain) before[b.id] = Object.assign({ effect: b.effect }, clone(b.params));
    const added = [];
    const blocks = eff => slot.chain.filter(b => b.effect === eff);
    const first = eff => blocks(eff)[0] || null;
    const emits = b => F.emitsParam(b, Object.keys(R[b.effect].params)[0]);
    const set = (b, k, v) => { const p = R[b.effect].params[k]; if (!p) return; b.params[k] = F.roundTo(clamp(v, p.min, p.max), p.step); };
    const mul = (b, k, f) => b && set(b, k, b.params[k] * f);
    const room = () => slot.chain.length < MAX_BLOCKS;
    function insert(eff, params, why) {
      if (R[eff].once && first(eff)) return first(eff);
      if (!room()) { limits.push(`${why}: no room for another block (the library keeps chains to ${MAX_BLOCKS}), so it was left out.`); return null; }
      const b = F.newBlock(eff); Object.keys(params).forEach(k => set(b, k, params[k]));
      const at = slot.chain.findIndex(x => TIME.has(x.effect));
      if (at < 0) slot.chain.push(b); else slot.chain.splice(at, 0, b);
      added.push(b.id);
      return b;
    }
    function insertEnd(eff, params, why) {
      if (R[eff].once && first(eff)) return first(eff);
      if (!room()) { limits.push(`${why}: no room for another block, so it was left out.`); return null; }
      const b = F.newBlock(eff); Object.keys(params).forEach(k => set(b, k, params[k])); slot.chain.push(b); added.push(b.id); return b;
    }

    // 1 · vocal texture: may add a block (always before the space blocks, so echoes carry it)
    if (S.texture === 'ethereal') {
      blocks('DIST').forEach(b => mul(b, 'mix', 0.4));
      const hp = first('HIGHPASS'); if (hp) set(hp, 'cutoff', Math.max(hp.params.cutoff, 0.12));
      const air = blocks('EQUALISER').find(b => b.params.CUTOFF >= 0.7);
      if (air) set(air, 'GAIN', Math.max(air.params.GAIN, 0.3));
      else insert('EQUALISER', { CUTOFF: 0.85, Q: 0.35, GAIN: 0.3 }, 'ethereal air band');
      const rv = first('REVERB'); if (rv) { set(rv, 'highpass-cutoff', Math.max(rv.params['highpass-cutoff'], 0.3)); mul(rv, 'wet-level', 1.2); }
      blocks('RING').forEach(b => mul(b, 'mix', 0.6));
    } else if (S.texture === 'metallic') {
      const ring = first('RING');
      if (ring) { set(ring, 'mix', ring.params.mix + 0.15); if (ring.params.frequency < 60) set(ring, 'frequency', 220); }
      else insert('RING', { frequency: 330, mix: 0.22 }, 'metallic ring mod');
    } else if (S.texture === 'distorted') {
      const d = first('DIST');
      if (d) { set(d, 'amount', Math.max(d.params.amount * 1.6, 10)); set(d, 'mix', Math.max(d.params.mix, 0.45)); }
      else insert('DIST', { amount: 12, 'lowpass-cutoff': 0.55, 'highpass-cutoff': 0.15, mix: 0.45 }, 'distortion');
    } else if (S.texture === 'broadcast') {
      const hp = first('HIGHPASS');
      if (hp) set(hp, 'cutoff', Math.max(hp.params.cutoff, 0.32)); else insert('HIGHPASS', { cutoff: 0.32 }, 'broadcast low cut');
      const lp = first('LOWPASS');
      if (lp) set(lp, 'cutoff', Math.min(lp.params.cutoff, 0.48)); else insert('LOWPASS', { cutoff: 0.48 }, 'broadcast top cut');
      if (!first('DIST')) insert('DIST', { amount: 5, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.3, mix: 0.3 }, 'broadcast grit');
      const rv = first('REVERB'); if (rv) mul(rv, 'wet-level', 0.6);
    }

    // 2 · atmospheric space
    if (S.space === 'intimate') {
      const rv = first('REVERB'), dl = first('DELAY');
      if (rv) { mul(rv, 'time', 0.5); mul(rv, 'wet-level', 0.45); }
      if (dl) { mul(dl, 'wet-level', 0.5); mul(dl, 'echo', 0.6); }
      if (!rv && !dl) limits.push('intimate: this preset has no reverb or delay, so it is already as close as it gets.');
    } else if (S.space === 'vast') {
      let rv = first('REVERB');
      if (!rv) rv = insertEnd('REVERB', { 'dry-level': 0.9, 'wet-level': 0.45, time: 0.88, 'spring-mix': 0, 'highpass-cutoff': 0.3 }, 'vast space');
      if (rv) { set(rv, 'time', Math.max(rv.params.time, 0.85)); set(rv, 'wet-level', Math.max(rv.params['wet-level'], 0.45)); set(rv, 'highpass-cutoff', Math.max(rv.params['highpass-cutoff'], 0.3)); }
      const dl = first('DELAY'); if (dl && dl.params.time > 0.05) set(dl, 'time', Math.max(dl.params.time, 0.45));
    } else if (S.space === 'cavernous') {
      let rv = first('REVERB');
      if (!rv) rv = insertEnd('REVERB', { 'dry-level': 0.85, 'wet-level': 0.6, time: 1.0, 'spring-mix': 0, 'highpass-cutoff': 0.08 }, 'cavernous space');
      if (rv) { set(rv, 'time', 1.0); set(rv, 'wet-level', Math.max(rv.params['wet-level'], 0.6)); set(rv, 'highpass-cutoff', Math.min(rv.params['highpass-cutoff'], 0.08)); set(rv, 'dry-level', Math.min(rv.params['dry-level'], 0.85)); }
      const lp = first('LOWPASS');
      if (lp) mul(lp, 'cutoff', 0.8); else insertEnd('LOWPASS', { cutoff: 0.6 }, 'cavernous darkness');
      const dl = first('DELAY'); if (dl) mul(dl, 'lowpass-cutoff', 0.7);
    }

    // 3 · soft ↔ aggressive
    if (S.aggression) {
      const a = S.aggression / 100;
      if (a > 0) {
        blocks('DIST').forEach(b => { mul(b, 'amount', 1 + a); set(b, 'mix', Math.min(0.9, b.params.mix + 0.3 * a)); });
        blocks('EQUALISER').filter(b => b.params.CUTOFF > 0.5).forEach(b => set(b, 'GAIN', b.params.GAIN + 0.2 * a));
        const hp = first('HIGHPASS'); if (hp) set(hp, 'cutoff', hp.params.cutoff + 0.05 * a);
        if (a >= 0.6 && !first('DIST')) insert('DIST', { amount: 6 + 10 * a, 'lowpass-cutoff': 0.65, 'highpass-cutoff': 0.12, mix: 0.2 + 0.3 * a }, 'aggressive drive');
      } else {
        blocks('DIST').forEach(b => { mul(b, 'amount', 1 + 0.85 * a); mul(b, 'mix', 1 + 0.8 * a); });
        blocks('RING').forEach(b => mul(b, 'mix', 1 + 0.7 * a));
        blocks('EQUALISER').filter(b => b.params.CUTOFF > 0.6 && b.params.GAIN > 0).forEach(b => mul(b, 'GAIN', 1 + a));
        const lp = first('LOWPASS'); if (lp) set(lp, 'cutoff', Math.max(LOWPASS_FLOOR, lp.params.cutoff * (1 + 0.25 * a)));
      }
    }

    // 4 · rhythmic ↔ atmospheric
    if (S.rhythm) {
      const r = S.rhythm / 100, dl = first('DELAY'), rv = first('REVERB');
      if (r < 0) {
        const k = -r;
        if (dl && dl.params.time > 0.05) { set(dl, 'time', dl.params.time + (0.234 - dl.params.time) * k); set(dl, 'echo', dl.params.echo + 0.15 * k); }
        else if (!dl && k >= 0.4) insert('DELAY', { time: 0.234, echo: 0.35, 'wet-level': 0.2, 'dry-level': 1, 'cross-feed': 0.3, 'lowpass-cutoff': 0.55, 'highpass-cutoff': 0.3, balance: 0.5 }, 'rhythmic echo');
        if (rv) { mul(rv, 'wet-level', 1 - 0.5 * k); mul(rv, 'time', 1 - 0.4 * k); }
      } else {
        if (dl && dl.params.time > 0.05) { set(dl, 'time', dl.params.time + (Math.max(dl.params.time, 0.62) - dl.params.time) * r); set(dl, 'cross-feed', dl.params['cross-feed'] + 0.3 * r); set(dl, 'echo', dl.params.echo + 0.1 * r); }
        if (rv) { mul(rv, 'wet-level', 1 + 0.5 * r); set(rv, 'time', rv.params.time + (1 - rv.params.time) * 0.5 * r); }
        if (!dl && !rv && r >= 0.4) insertEnd('REVERB', { 'dry-level': 0.9, 'wet-level': 0.35, time: 0.8, 'spring-mix': 0, 'highpass-cutoff': 0.2 }, 'atmospheric room');
      }
    }

    // 5 · dry ↔ wet (dry-level exists on DELAY, REVERB and HARMONY; DIST and RING blend with mix)
    if (S.wet) {
      const w = S.wet / 100;
      const targets = slot.chain.filter(b => ['DELAY', 'REVERB', 'HARMONY'].includes(b.effect) || (['DIST', 'RING'].includes(b.effect)));
      if (!targets.length) limits.push('dry / wet: this preset has no block with a wet or dry level, so there is nothing to blend.');
      for (const b of targets) {
        if (b.effect === 'DIST' || b.effect === 'RING') { set(b, 'mix', b.params.mix * (1 + 0.5 * w)); continue; }
        if (b.effect !== 'HARMONY') set(b, 'wet-level', w > 0 ? b.params['wet-level'] + (1 - b.params['wet-level']) * 0.6 * w : b.params['wet-level'] * (1 + 0.8 * w));
        set(b, 'dry-level', w > 0 ? b.params['dry-level'] * (1 - 0.5 * w) : b.params['dry-level'] + (1 - b.params['dry-level']) * -w);
      }
    }

    // 6 · intensity: every "how much effect" parameter moves away from (or back toward) neutral
    if (S.intensity !== 50) {
      const k = intensityFactor(S.intensity);
      for (const b of slot.chain) {
        if (!emits(b)) continue;
        const P = b.params;
        switch (b.effect) {
          case 'DELAY': set(b, 'wet-level', P['wet-level'] * k); set(b, 'echo', Math.min(P.echo * k, Math.max(P.echo, ECHO_SAFE - 0.05))); break;
          case 'REVERB': set(b, 'wet-level', P['wet-level'] * k); set(b, 'time', P.time * (0.7 + 0.3 * k)); break;
          case 'DIST': set(b, 'amount', P.amount * k); set(b, 'mix', P.mix * k); break;
          case 'RING': set(b, 'mix', P.mix * k); break;
          case 'SSB': set(b, 'frequency', P.frequency * k); break;
          case 'HARMONY': set(b, 'dry-level', 1 - (1 - P['dry-level']) * k); break;
          case 'EQUALISER': set(b, 'GAIN', P.GAIN * k); break;
          case 'LOWPASS': set(b, 'cutoff', Math.max(LOWPASS_FLOOR, 1 - (1 - P.cutoff) * k)); break;
          case 'HIGHPASS': set(b, 'cutoff', P.cutoff * k); break;
        }
      }
      for (const kind of ['handle', 'shake']) { const m = slot[kind]; if (m.on && m.target !== 'lfo') m.amount = m.amount * k; }
      if (slot.lfo.on) slot.lfo.depth = slot.lfo.depth * k;
      if (S.intensity >= 90 && blocks('DELAY').some(b => b.params.echo >= ECHO_SAFE - 0.05)) limits.push(`intensity: delay feedback is held under ${ECHO_SAFE}, so the echoes can't run away on a live mic.`);
      if (S.intensity <= 10 && first('LOWPASS')) limits.push('intensity: even at its lowest the lowpass stays where it was set to keep the character recognisable.');
    }

    // 7 · stable ↔ experimental
    if (S.experimental) {
      const e = S.experimental / 100;
      if (e > 0) {
        if (slot.lfo.on) slot.lfo.depth *= 1 + 1.5 * e;
        if (slot.shake.on) slot.shake.amount *= 1 + e;
        const ssb = first('SSB');
        if (ssb) set(ssb, 'frequency', ssb.params.frequency * (1 + 0.8 * e));
        else if (e >= 0.6) insert('SSB', { frequency: 4 + 8 * e }, 'experimental frequency shift');
      } else {
        const k = 1 + e;
        if (slot.lfo.on) { slot.lfo.depth *= k; if (k <= 0.05) { slot.lfo.on = false; limits.push('stable: at fully stable the lfo is switched off.'); } }
        if (slot.shake.on) slot.shake.amount *= 1 + 0.6 * e;
        blocks('SSB').forEach(b => set(b, 'frequency', b.params.frequency * (1 + 0.8 * e)));
        blocks('RING').forEach(b => { if (b.params.frequency < 20) mul(b, 'mix', 1 + 0.6 * e); });
      }
    }

    // 8 · modulation movement: the preset's one lfo gets a new shape and speed (or is added)
    if (S.movement !== 'original') {
      const SHAPE = { drifting: ['sine', 0.1, 0.35, 0.2], pulsing: ['square', 1.5, 4.5, 2.0], glitchy: ['random', 4.0, 8.0, 6.0] }[S.movement];
      if (!slot.lfo.on || !slot.lfo.ref) {
        const pick = [['LOWPASS', 'cutoff', 0.12], ['EQUALISER', 'CUTOFF', 0.12], ['DELAY', 'lowpass-cutoff', 0.15], ['REVERB', 'wet-level', 0.12], ['HIGHPASS', 'cutoff', 0.06], ['DIST', 'mix', 0.15]]
          .map(([eff, param, depth]) => ({ b: first(eff), param, depth })).find(x => x.b);
        if (pick) Object.assign(slot.lfo, { on: true, ref: pick.b.id, param: pick.param, depth: pick.depth, phase: 0 });
        else limits.push('movement: this preset has nothing an lfo could move without changing the character, so no lfo was added.');
      }
      if (slot.lfo.on) {
        slot.lfo.shape = S.movement === 'pulsing' && slot.lfo.shape === 'sawtooth' ? 'sawtooth' : SHAPE[0];
        if (!(slot.lfo.speed >= SHAPE[1] && slot.lfo.speed <= SHAPE[2])) slot.lfo.speed = SHAPE[3];
        if (S.movement === 'pulsing') limits.push('movement: the fx‑mic has no tempo sync, so the pulse is free‑running (2.0 Hz is 120 bpm; 2.13 Hz is 128).');
      }
    }

    // keep every modulation legal, then write it back out
    F.settle(slot);
    for (const kind of ['handle', 'shake']) {
      const m = slot[kind];
      if (m.on && m.target !== 'lfo' && m.ref) { const room = F.modRoom(slot, kind); m.amount = F.roundTo(clamp(m.amount, 0, room.max), room.step); }
    }
    if (slot.lfo.on && slot.lfo.ref) { const room = F.modRoom(slot, 'lfo'); slot.lfo.depth = F.roundTo(clamp(slot.lfo.depth, 0, room.max), room.step); }
    const built = F.buildPreset(slot, pos || 0);
    for (const kind of ['handle', 'shake', 'lfo']) if (preset[kind] && !built[kind]) limits.push(`${kind}: its parameter has no room left to move at these settings, so the ${kind} does nothing in this slot.`);
    const out = { name: preset.name, role: preset.role, comment: preset.comment, list: built.list };
    for (const k of ['handle', 'shake', 'lfo']) if (built[k]) out[k] = built[k];

    // the change log, block by block
    const changes = [];
    for (const b of slot.chain) {
      if (added.includes(b.id)) { changes.push({ kind: 'added', text: `added ${blockWord(b.effect)} (${Object.entries(b.params).filter(([k]) => F.emitsParam(b, k)).map(([k, v]) => `${paramWord(b.effect, k)} ${fmt(v)}`).join(', ')})` }); continue; }
      const was = before[b.id]; if (!was) continue;
      for (const [k, v] of Object.entries(b.params)) if (F.emitsParam(b, k) && Math.abs(v - was[k]) > 1e-9) changes.push({ kind: 'changed', text: `${blockWord(b.effect)} ${paramWord(b.effect, k)} ${fmt(was[k])} → ${fmt(v)}` });
    }
    const mw = (p, k) => p[k] ? JSON.stringify(p[k]) : '';
    for (const k of ['handle', 'shake', 'lfo']) if (mw(preset, k) !== mw(out, k)) changes.push({ kind: 'mod', text: `${k}: ${modWords(out, k) || 'off'}` });
    return { preset: out, changes, limits: [...new Set(limits)] };
  }

  // apply settings to a whole character: four presets, validated together
  function customize(ch, settings, extra) {
    const S = cleanSettings(settings);
    const res = ch.presets.map((p, i) => personalize(p, S, i));
    const out = Object.assign({}, ch, extra || {}, { presets: res.map(r => r.preset), settings: S });
    const v = check(out);
    if (!v.ok) return { ok: false, character: ch, errors: v.errors, changes: [], limits: ['these settings produced a configuration that failed validation, so the original was kept: ' + v.errors.map(e => e.msg).join('; ')] };
    return { ok: true, character: out, changes: res.map(r => r.changes), limits: [...new Set(res.flatMap(r => r.limits))], text: v.text };
  }

  // ------------------------------------------------------------------ evolution
  const STAGE_BASE = {
    transformation: { intensity: 72, experimental: 45 },
    transcendence: { intensity: 94, experimental: 80, wet: 20 }
  };
  function evolve(ch, stage) {
    if (!stage || stage === 'origin') return { ok: true, character: Object.assign({}, ch, { stage: 'origin' }), changes: [[], [], [], []], limits: [] };
    if (!STAGE_BASE[stage]) throw new Error('unknown stage ' + stage);
    const ev = (ch.evolve && ch.evolve[stage]) || {};
    const settings = Object.assign({}, STAGE_BASE[stage], ev.set || {});
    const r = customize(ch, settings, { stage });
    if (r.ok) r.character.settings = undefined;
    r.stageSettings = cleanSettings(settings);
    return r;
  }

  // ------------------------------------------------------------------ mashup engine
  // Stage order the mashup writes in. SAMPLE first, so both characters process the white button's
  // sounds the same way; filters before pitch and drive; space last, so the echoes carry everything.
  const STAGE_RANK = { SAMPLE: 0, HIGHPASS: 1, HARMONY: 2, SSB: 3, RING: 4, DIST: 5, EQUALISER: 6, LOWPASS: 7, DELAY: 8, REVERB: 9 };
  const mean = (a, b) => (a + b) / 2;
  // How two of the same block become one. Each rule is written out so the page can show it.
  const RULES = {
    REVERB: { why: 'one reverb per chain: the bigger space wins, the wet levels meet in the middle', merge: (a, b) => ({ time: Math.max(a.time, b.time), 'wet-level': mean(a['wet-level'], b['wet-level']), 'dry-level': Math.min(a['dry-level'], b['dry-level']), 'spring-mix': mean(a['spring-mix'], b['spring-mix']), 'highpass-cutoff': mean(a['highpass-cutoff'], b['highpass-cutoff']) }) },
    DELAY: { why: 'one delay per chain: the lead keeps its timing, feedback and levels are averaged (and held under ' + ECHO_SAFE + ')', merge: (a, b) => ({ time: a.time, echo: Math.min(mean(a.echo, b.echo), ECHO_SAFE), 'wet-level': mean(a['wet-level'], b['wet-level']), 'dry-level': Math.min(a['dry-level'], b['dry-level']), 'lowpass-cutoff': Math.min(a['lowpass-cutoff'], b['lowpass-cutoff']), 'highpass-cutoff': Math.max(a['highpass-cutoff'], b['highpass-cutoff']), 'cross-feed': mean(a['cross-feed'], b['cross-feed']), balance: mean(a.balance, b.balance) }) },
    HARMONY: { why: 'one harmony voice per chain: a real interval beats a detuned double, and the lower dry level wins', merge: (a, b) => ({ pitch: Math.abs(a.pitch - 1) < 0.05 && Math.abs(b.pitch - 1) >= 0.05 ? b.pitch : a.pitch, 'dry-level': Math.min(a['dry-level'], b['dry-level']) }) },
    SSB: { why: 'one frequency shifter per chain: shifts in the same direction are averaged, opposite shifts keep the lead\'s', merge: (a, b) => ({ frequency: Math.sign(a.frequency) === Math.sign(b.frequency) ? mean(a.frequency, b.frequency) : a.frequency }) },
    HIGHPASS: { why: 'two highpasses would stack: one is kept, at the higher (thinner) cutoff', merge: (a, b) => ({ cutoff: Math.max(a.cutoff, b.cutoff) }) },
    LOWPASS: { why: 'two lowpasses would stack: one is kept, at the lower (darker) cutoff', merge: (a, b) => ({ cutoff: Math.min(a.cutoff, b.cutoff) }) },
    DIST: { why: 'two distortions get harsh fast: one is kept, with the heavier drive and an averaged blend', merge: (a, b) => ({ amount: Math.max(a.amount, b.amount), mix: mean(a.mix, b.mix), 'lowpass-cutoff': Math.min(a['lowpass-cutoff'], b['lowpass-cutoff']), 'highpass-cutoff': Math.max(a['highpass-cutoff'], b['highpass-cutoff']) }) },
    RING: { why: 'two ring mods turn the voice to noise: the lead\'s tone is kept, at the stronger mix', merge: (a, b) => ({ frequency: a.frequency, mix: Math.max(a.mix, b.mix) }) }
  };
  const NAMED = {
    'ghost+machine': ['Digital Haunting', 'A spirit trapped in the factory: hollow, distant, and grinding.'],
    'angel+glitch': ['Broken Divinity', 'Light through a cracked screen: radiant, then fractured.'],
    'broadcast+oracle': ['Forbidden Transmission', 'A prophecy you were never meant to pick up on this frequency.'],
    'coven+warehouse': ['Ritual Frequency', 'The circle moves to concrete: chant becomes groove.']
  };
  const pairKey = (a, b) => [a, b].sort().join('+');
  const WORDS = {
    ethereal: ['Luminous', 'Spectral', 'Dreaming', 'Weightless'],
    synthetic: ['Synthetic', 'Electric', 'Calibrated', 'Wired'],
    occult: ['Ritual', 'Hollowed', 'Ceremonial', 'Hidden'],
    underground: ['Midnight', 'Concrete', 'Strobe-lit', 'Basement'],
    transmission: ['Transmitted', 'Static', 'Distant', 'Recorded']
  };
  const NOUNS = { ethereal: ['Apparition', 'Reverie', 'Halo', 'Veil'], synthetic: ['Circuit', 'Signal', 'Machine', 'Code'], occult: ['Rite', 'Omen', 'Altar', 'Vigil'], underground: ['Pulse', 'Floor', 'Riot', 'Groove'], transmission: ['Frequency', 'Static', 'Line', 'Archive'] };

  function fusePreset(pa, pb, i, lead, other, notes) {
    const A = F.slotFromPreset(epPreset(pa, i), i), B = F.slotFromPreset(epPreset(pb, i), i);
    if (!A || !B) return null;
    const out = F.newSlot(i), mapA = {}, mapB = {};
    let contributed = 0;
    out.chain = [];
    const find = eff => out.chain.find(b => b.effect === eff);
    for (const b of A.chain) { const n = F.newBlock(b.effect); n.params = clone(b.params); n.tone = b.tone; out.chain.push(n); mapA[b.id] = n.id; }
    for (const b of B.chain) {
      if (b.effect === 'SAMPLE') { mapB[b.id] = find('SAMPLE').id; continue; }
      const have = b.effect === 'EQUALISER' ? null : find(b.effect);
      if (have) {
        const rule = RULES[b.effect];
        const merged = rule.merge(have.params, b.params);
        let moved = false;
        for (const [k, v] of Object.entries(merged)) { const p = R[b.effect].params[k]; const nv = F.roundTo(clamp(v, p.min, p.max), p.step); if (Math.abs(nv - have.params[k]) > 1e-9) moved = true; have.params[k] = nv; }
        if (moved) contributed++;
        notes.push({ slot: i, effect: b.effect, rule: rule.why });
        mapB[b.id] = have.id;
        continue;
      }
      if (b.effect === 'EQUALISER' && out.chain.filter(x => x.effect === 'EQUALISER').length >= 2) { notes.push({ slot: i, effect: 'EQUALISER', rule: 'two eq bands are enough: the other character\'s eq was left out' }); continue; }
      const n = F.newBlock(b.effect); n.params = clone(b.params); n.from = 'b'; out.chain.push(n); mapB[b.id] = n.id; contributed++;
    }
    out.chain.sort((x, y) => STAGE_RANK[x.effect] - STAGE_RANK[y.effect]);
    // the chain cap: drop the second character's additions, least defining first
    const DROP = ['EQUALISER', 'HIGHPASS', 'LOWPASS', 'DIST', 'RING', 'SSB', 'HARMONY', 'DELAY', 'REVERB'];
    while (out.chain.length > MAX_BLOCKS) {
      const victim = DROP.map(e => out.chain.find(b => b.from === 'b' && b.effect === e)).find(Boolean);
      if (!victim) return { fail: `slot ${i + 1} needs more than ${MAX_BLOCKS} blocks` };
      out.chain.splice(out.chain.indexOf(victim), 1); contributed--;
      notes.push({ slot: i, effect: victim.effect, rule: `the chain would pass ${MAX_BLOCKS} blocks, so ${other}'s ${blockWord(victim.effect)} was left out` });
    }
    // safety: feedback and stacked harshness
    const dl = find('DELAY'); if (dl && dl.params.echo > ECHO_SAFE) { dl.params.echo = ECHO_SAFE; notes.push({ slot: i, effect: 'DELAY', rule: 'feedback held at ' + ECHO_SAFE + ' so the merged echoes can\'t run away' }); }
    const ds = find('DIST'), rg = find('RING');
    if (ds && rg && ds.params.amount * ds.params.mix > 14 && rg.params.mix > 0.35) { rg.params.mix = 0.3; notes.push({ slot: i, effect: 'RING', rule: 'heavy drive and a strong ring mod together bury the voice: ring mix lowered to 0.3' }); }
    // modulation: the lead keeps the handle and the lfo, the other character brings its shake
    const remap = (m, map) => m && map[m.ref] ? map[m.ref] : null;
    const take = (dst, src, map) => { const r = remap(src, map); if (src.on && r) Object.assign(dst, clone(src), { ref: r }); };
    if (A.handle.on && A.handle.target === 'lfo') Object.assign(out.handle, clone(A.handle)); else take(out.handle, A.handle, mapA);
    take(out.shake, B.shake, mapB);
    if (out.shake.on && out.handle.on && out.shake.ref === out.handle.ref && out.shake.param === out.handle.param) { Object.assign(out.shake, F.newSlot(i).shake); take(out.shake, A.shake, mapA); notes.push({ slot: i, effect: 'shake', rule: 'both controls landed on one parameter, so the shake follows the lead instead' }); }
    if (!out.shake.on) take(out.shake, A.shake, mapA);
    if (A.lfo.on) take(out.lfo, A.lfo, mapA); else take(out.lfo, B.lfo, mapB);
    if (!out.handle.on) take(out.handle, B.handle, mapB);
    if (out.handle.on && out.handle.target === 'lfo' && !out.lfo.on) { out.handle.on = false; notes.push({ slot: i, effect: 'handle', rule: 'the handle drove an lfo that didn\'t survive the merge, so it moves nothing here' }); }
    F.settle(out);
    const built = F.buildPreset(out, i);
    const p = { name: F.ascii(`${pa.name.split(' ')[0]} X ${pb.name.split(' ').slice(-1)[0]}`, F.PRESET_NAME_MAX), role: pa.role, comment: '', list: built.list };
    for (const k of ['handle', 'shake', 'lfo']) if (built[k]) p[k] = built[k];
    const hw = modWords(p, 'handle'), sw = modWords(p, 'shake');
    p.comment = F.ascii(`${lead}'s ${pa.name.toLowerCase()} with ${other}'s ${pb.name.toLowerCase()}.${hw ? ' Handle ' + hw.replace(/ \(.*\)/, '') + '.' : ''}${sw ? ' Shake ' + sw.replace(/ \(.*\)/, '') + '.' : ''}`, F.COMMENT_MAX);
    return { preset: p, contributed };
  }

  function mashup(a, b) {
    const A = typeof a === 'string' ? get(a) : a, B = typeof b === 'string' ? get(b) : b;
    const suggest = (x) => characters.filter(c => c.id !== (x && x.id) && c.family !== (x && x.family)).filter((c, i) => (hash((x && x.id) + c.id) % 5) === 0).slice(0, 3).map(c => c.id);
    if (!A || !B) return { ok: false, why: 'pick two characters first.', suggestions: [] };
    if (A.id === B.id) return { ok: false, why: `${A.name} can't be mashed up with itself: there's nothing to resolve.`, suggestions: suggest(A) };
    const notes = [], presets = [];
    let contributed = 0;
    for (let i = 0; i < 4; i++) {
      const r = fusePreset(A.presets[i], B.presets[i], i, A.name, B.name, notes);
      if (!r || r.fail) return { ok: false, why: `${A.name} and ${B.name} can't be combined safely: ${r ? r.fail : 'one of them uses a block the registry doesn\'t know'}.`, suggestions: suggest(A) };
      presets.push(r.preset); contributed += r.contributed;
    }
    if (contributed <= 0) return { ok: false, why: `${B.name} would add nothing ${A.name} doesn't already do: every block it brings is already in the lead's chains at the same settings, so the result would just be ${A.name}.`, suggestions: suggest(A) };
    const named = NAMED[pairKey(A.id, B.id)];
    const famA = A.family, famB = B.family, h = hash(A.id + '|' + B.id);
    const name = named ? named[0] : `${WORDS[famA] ? WORDS[famA][h % 4] : 'Strange'} ${NOUNS[famB] ? NOUNS[famB][(h >>> 3) % 4] : 'Voice'}`;
    const ch = {
      kind: 'mashup', id: 'mx-' + A.id + '-' + B.id, name, family: A.family, author: 'you',
      tagline: named ? named[1] : `${A.name} leads; ${B.name} haunts the edges.`,
      description: `${A.tagline} ${B.tagline}`,
      extended: `A mashup with ${A.name} as the lead and ${B.name} woven in. Where both characters use the same block, one explicit rule decides (listed below). ${A.name} keeps the handle and the lfo; ${B.name} brings the shake.`,
      traits: [...new Set([...(A.traits || []).slice(0, 2), ...(B.traits || []).slice(0, 2)])],
      genres: [...new Set([...(A.genres || []).slice(0, 2), ...(B.genres || []).slice(0, 2)])],
      difficulty: DIFFICULTY[Math.max(DIFFICULTY.indexOf(A.difficulty), DIFFICULTY.indexOf(B.difficulty))] || 'intermediate',
      art: { glyph: A.art.glyph, hue: A.art.hue, hue2: B.art.hue, seed: h % 997, family2: B.family },
      presets, mashup: [A.id, B.id],
      performance: A.performance, samples: (A.samples || []).slice(0, 2).concat((B.samples || []).slice(2, 4)),
      notes: [`Built by the mashup engine from ${A.name} (lead) and ${B.name}. Validated in the browser, not played on a mic.`]
    };
    const v = check(ch);
    if (!v.ok) return { ok: false, why: `the merged configuration failed validation (${v.errors.map(e => e.msg).join('; ')}).`, suggestions: suggest(A) };
    return { ok: true, character: ch, notes, contributed };
  }

  // ------------------------------------------------------------------ recipes: a character as a short derivation
  // { base, mashup:[a,b], stage, settings, name, author } → a full character. Library characters,
  // variations, evolutions and mashups can all be rebuilt from this, so a share link stays tiny.
  function resolve(recipe) {
    if (!recipe || typeof recipe !== 'object') throw new Error('no recipe');
    let ch;
    if (Array.isArray(recipe.mashup)) {
      const m = mashup(recipe.mashup[0], recipe.mashup[1]);
      if (!m.ok) throw new Error(m.why);
      ch = m.character;
    } else {
      ch = get(recipe.base);
      if (!ch) throw new Error(`"${recipe.base}" isn't a character in this library (it may be from a newer version of the hub)`);
    }
    if (recipe.stage && recipe.stage !== 'origin') { const e = evolve(ch, recipe.stage); if (!e.ok) throw new Error('evolution failed'); ch = e.character; }
    if (recipe.settings && !isDefault(recipe.settings)) { const c = customize(ch, recipe.settings); if (!c.ok) throw new Error('these settings fail validation'); ch = c.character; }
    ch = Object.assign({}, ch, { stage: recipe.stage || 'origin', settings: cleanSettings(recipe.settings) });
    if (recipe.name) ch.name = str(recipe.name, 40);
    if (recipe.author) ch.author = str(recipe.author, 40);
    ch.recipe = cleanRecipe(recipe);
    if (ch.kind === 'library' && (ch.recipe.stage || ch.recipe.settings || ch.recipe.name)) { ch.kind = 'variant'; ch.base = ch.id; }
    return ch;
  }
  function cleanRecipe(r) {
    const o = {};
    if (Array.isArray(r.mashup)) o.mashup = r.mashup.slice(0, 2).map(x => str(x, 40)); else o.base = str(r.base, 40);
    if (r.stage && STAGES.includes(r.stage) && r.stage !== 'origin') o.stage = r.stage;
    if (r.settings && !isDefault(r.settings)) o.settings = cleanSettings(r.settings);
    if (r.name) o.name = str(r.name, 40);
    if (r.author) o.author = str(r.author, 40);
    return o;
  }

  // ------------------------------------------------------------------ portable format (.ndvoice.json)
  function envelope(ch, opts) {
    opts = opts || {};
    const now = new Date().toISOString();
    return {
      format: FORMAT, schemaVersion: SCHEMA,
      id: ch.uid || ('ndv-' + (ch.id || slug(ch.name)) + '-' + hash(JSON.stringify(ch.presets)).toString(36)),
      version: ch.version || 1,
      createdAt: ch.createdAt || now, updatedAt: ch.updatedAt || null,
      device: 'EP-2350',
      character: {
        name: ch.name, family: ch.family, tagline: ch.tagline || '', description: ch.description || '', extended: ch.extended || '',
        traits: ch.traits || [], genres: ch.genres || [], difficulty: ch.difficulty || 'intermediate', stage: ch.stage || 'origin',
        art: ch.art || null
      },
      recipe: ch.recipe || (ch.kind === 'library' ? { base: ch.id } : ch.kind === 'mashup' ? { mashup: ch.mashup } : null),
      presets: ch.presets.map((p, i) => Object.assign({ role: p.role || SLOT_ROLES[i] }, epPreset(p, i))),
      samples: (ch.samples || []).map(s => ({ title: s.title, description: s.desc, technique: s.how, playmode: s.mode, length: s.len, file: null })),
      performance: ch.performance || null,
      technicalNotes: ch.notes || [],
      attribution: { author: ch.author || 'Nola Drift', originalCreator: 'Nola Drift', basedOn: ch.kind === 'library' ? [ch.id] : (ch.mashup || (ch.recipe && (ch.recipe.mashup || [ch.recipe.base])) || []), lineage: ch.lineage || [] },
      compatibility: { schemaValidated: check(ch).ok, hardwareTested: !!opts.hardwareTested },
      generator: { tool: 'vocal-character-library', url: PAGE }
    };
  }
  const envelopeText = (ch, o) => JSON.stringify(envelope(ch, o), null, 2) + '\n';

  // read a .ndvoice.json (or a collection, or a bare config.json) and give back characters + problems
  function importText(text, filename) {
    const problems = [], out = [];
    if (typeof text !== 'string' || text.length > 2 * 1024 * 1024) throw new Error('that file is too large to be a character (max 2 MB)');
    let j; try { j = JSON.parse(text); } catch (e) { throw new Error('not valid JSON: ' + e.message); }
    const list = j && j.format === COLLECTION ? (Array.isArray(j.characters) ? j.characters : []) : [j];
    if (j && j.format === COLLECTION && (j.schemaVersion | 0) > SCHEMA) throw new Error('this collection was saved by a newer version of the library. reload the page to get the newest one.');
    for (const [n, e] of list.entries()) {
      try { out.push(fromEnvelope(e, filename)); }
      catch (er) { problems.push(`${list.length > 1 ? `character ${n + 1}: ` : ''}${er.message}`); }
    }
    return { characters: out, problems, favorites: j && j.format === COLLECTION && Array.isArray(j.favorites) ? j.favorites.map(x => str(x, 60)).slice(0, 500) : [] };
  }
  function fromEnvelope(e, filename) {
    if (!e || typeof e !== 'object') throw new Error('not a character');
    // a plain EP-2350 config.json becomes a character of its own (its four presets, as written)
    if (!e.format && Array.isArray(e.presets) && typeof e.name === 'string') {
      e = { format: FORMAT, schemaVersion: 1, character: { name: e.name.replace(/\b\w/g, c => c.toUpperCase()).replace(/\B\w/g, c => c.toLowerCase()), family: 'custom', tagline: 'imported from a config.json' }, presets: e.presets };
    }
    if (e.format !== FORMAT) throw new Error(`not a vocal character file (format "${str(e.format, 40)}")`);
    if ((e.schemaVersion | 0) > SCHEMA) throw new Error('saved by a newer version of the library. reload the page to get the newest one.');
    if (!Array.isArray(e.presets) || e.presets.length !== 4) throw new Error('a character needs exactly four presets');
    const c = e.character || {};
    const ch = {
      kind: 'custom', uid: str(e.id, 80) || null, version: e.version | 0 || 1,
      name: str(c.name, 40) || str(filename, 40) || 'Imported character',
      family: families.some(f => f.id === c.family) ? c.family : 'custom',
      tagline: str(c.tagline, 200), description: str(c.description, 600), extended: str(c.extended, 1500),
      traits: (Array.isArray(c.traits) ? c.traits : []).map(x => str(x, 30)).filter(Boolean).slice(0, 8),
      genres: (Array.isArray(c.genres) ? c.genres : []).map(x => str(x, 30)).filter(Boolean).slice(0, 8),
      difficulty: DIFFICULTY.includes(c.difficulty) ? c.difficulty : 'intermediate', stage: STAGES.includes(c.stage) ? c.stage : 'origin',
      art: c.art && typeof c.art === 'object' ? { glyph: str(c.art.glyph, 20), hue: +c.art.hue || 280, hue2: +c.art.hue2 || undefined, seed: +c.art.seed | 0 } : { glyph: 'star', hue: 280, seed: hash(c.name) % 997 },
      author: str(e.attribution && e.attribution.author, 40) || 'unknown',
      lineage: Array.isArray(e.attribution && e.attribution.lineage) ? e.attribution.lineage.slice(0, 20).map(x => str(x, 80)) : [],
      createdAt: str(e.createdAt, 40) || null,
      samples: (Array.isArray(e.samples) ? e.samples : []).slice(0, 4).map(s => ({ title: str(s.title, 80), desc: str(s.description, 300), how: str(s.technique, 400), mode: F.PLAYMODES.includes(s.playmode) ? s.playmode : 'oneshot', len: str(s.length, 30) })),
      performance: sanitizePerf(e.performance),
      notes: (Array.isArray(e.technicalNotes) ? e.technicalNotes : []).map(x => str(x, 300)).slice(0, 8)
    };
    ch.presets = e.presets.map((p, i) => {
      if (!p || !Array.isArray(p.list)) throw new Error(`preset ${i + 1} has no effect chain`);
      const o = { name: str(p.name, F.PRESET_NAME_MAX) || 'SLOT 0' + (i + 1), role: str(p.role, 40) || SLOT_ROLES[i], comment: str(p.comment, F.COMMENT_MAX), list: clone(p.list) };
      for (const k of ['handle', 'shake', 'lfo']) if (p[k]) o[k] = clone(p[k]);
      return o;
    });
    const v = check(ch);
    if (!v.ok) throw new Error('its presets fail the EP-2350 checks: ' + v.errors.slice(0, 4).map(x => `${x.where}: ${x.msg}`).join('; '));
    // if it says how it was made and this library can make it, compare
    if (e.recipe && typeof e.recipe === 'object') {
      try {
        const rebuilt = resolve(e.recipe);
        ch.recipe = cleanRecipe(e.recipe);
        ch.matchesRecipe = JSON.stringify(config(rebuilt).presets) === JSON.stringify(config(ch).presets);
      } catch (_) { ch.matchesRecipe = null; }
    }
    return ch;
  }
  function sanitizePerf(p) {
    if (!p || typeof p !== 'object') return null;
    const o = {};
    for (const [k, v] of Object.entries(p).slice(0, 20)) {
      if (typeof v === 'string') o[str(k, 30)] = str(v, 800);
      else if (Array.isArray(v)) o[str(k, 30)] = v.slice(0, 8).map(x => typeof x === 'string' ? str(x, 400) : x && typeof x === 'object' ? { t: str(x.t || x.title, 80), d: str(x.d || x.desc, 400) } : '').filter(Boolean);
    }
    return o;
  }
  function collectionText(chars, favorites) {
    return JSON.stringify({ format: COLLECTION, schemaVersion: SCHEMA, exportedAt: new Date().toISOString(), favorites: favorites || [], characters: chars.map(c => envelope(c)) }, null, 2) + '\n';
  }

  // ------------------------------------------------------------------ share links (+ QR)
  // characters.html#voice=1.<base64url of a short recipe>. It sits after the #, so it never reaches a server.
  const SK = { intensity: 'i', space: 'p', movement: 'm', texture: 't', wet: 'w', rhythm: 'r', experimental: 'e', aggression: 'a' };
  const SV = { space: OPTIONS.space, movement: OPTIONS.movement, texture: OPTIONS.texture };
  const b64u = s => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); };
  function linkPayload(recipe) {
    const r = cleanRecipe(recipe), o = {};
    if (r.mashup) o.x = r.mashup; else o.b = r.base;
    if (r.stage) o.g = STAGES.indexOf(r.stage);
    if (r.settings) { o.s = {}; for (const [k, v] of Object.entries(r.settings)) if (DEFAULTS[k] !== v) o.s[SK[k]] = SV[k] ? SV[k].indexOf(v) : v; }
    if (r.name) o.n = r.name; if (r.author) o.a = r.author;
    return '1.' + b64u(JSON.stringify(o));
  }
  function shareLink(recipe) { return PAGE + '#voice=' + linkPayload(recipe); }
  function decodeLink(s) {
    const m = /(?:#|^|&)voice=([0-9]+)\.([A-Za-z0-9_-]{1,2000})/.exec(String(s || ''));
    if (!m) throw new Error('no character in this link');
    if (m[1] !== '1') throw new Error('this link was made by a newer version of the library');
    let o; try { o = JSON.parse(unb64u(m[2])); } catch (_) { throw new Error('this link is damaged (it may have been cut short)'); }
    const r = {};
    if (Array.isArray(o.x)) r.mashup = o.x; else r.base = o.b;
    if (Number.isInteger(o.g)) r.stage = STAGES[o.g];
    if (o.s && typeof o.s === 'object') { r.settings = {}; for (const [k, short] of Object.entries(SK)) if (short in o.s) r.settings[k] = SV[k] ? SV[k][o.s[short]] : o.s[short]; }
    if (o.n) r.name = o.n; if (o.a) r.author = o.a;
    return cleanRecipe(r);
  }

  // ------------------------------------------------------------------ artwork: a sigil per character, drawn from its data
  // Generative, not illustration: family motif + the character's glyph + a seed. Plain SVG, no fonts.
  const FAMILY_HUES = { ethereal: [262, 212], synthetic: [196, 286], occult: [300, 268], underground: [318, 228], transmission: [230, 282], custom: [280, 220] };
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }
  const GLYPHS = {
    eye: 'M-34 0 Q0 -26 34 0 Q0 26 -34 0Z M0 -11 A11 11 0 1 0 0.01 -11Z',
    crescent: 'M8 -30 A30 30 0 1 0 8 30 A23 23 0 1 1 8 -30Z',
    halo: 'M-30 0 A30 9 0 1 0 30 0 A30 9 0 1 0 -30 0Z M-6 6 L0 30 L6 6Z',
    veil: 'M0 -32 C22 -32 26 -6 26 30 L16 18 L8 30 L0 18 L-8 30 L-16 18 L-26 30 C-26 -6 -22 -32 0 -32Z',
    wing: 'M0 -30 L4 -6 L30 -18 L10 4 L26 26 L0 12 L-26 26 L-10 4 L-30 -18 L-4 -6Z',
    cloud: 'M-28 10 A12 12 0 0 1 -18 -8 A16 16 0 0 1 10 -14 A13 13 0 0 1 28 4 A9 9 0 0 1 22 18 L-22 18 A8 8 0 0 1 -28 10Z',
    gear: 'M-6 -32 L6 -32 L8 -22 L18 -27 L26 -18 L20 -8 L31 -5 L31 7 L20 9 L26 19 L18 27 L8 21 L6 32 L-6 32 L-8 21 L-18 27 L-26 19 L-20 9 L-31 7 L-31 -5 L-20 -8 L-26 -18 L-18 -27 L-8 -22Z M0 -11 A11 11 0 1 0 0.01 -11Z',
    visor: 'M-30 -8 L30 -8 L24 10 L-24 10Z M-18 -2 L18 -2 L16 4 L-16 4Z',
    shard: 'M-4 -32 L10 -10 L2 -6 L20 26 L-8 0 L0 -4 L-16 -24Z',
    antenna: 'M0 -32 L4 30 L-4 30Z M-22 -12 A26 26 0 0 1 22 -12 M-14 -4 A16 16 0 0 1 14 -4',
    star5: 'M0 -32 L7.5 -10 L30 -10 L12 4 L19 26 L0 13 L-19 26 L-12 4 L-30 -10 L-7.5 -10Z',
    bell: 'M0 -30 C14 -30 16 -14 18 4 L26 18 L-26 18 L-18 4 C-16 -14 -14 -30 0 -30Z M-5 22 A5 5 0 0 0 5 22Z',
    triangle: 'M0 -32 L28 20 L-28 20Z M0 -12 L12 10 L-12 10Z',
    void: 'M0 -32 A32 32 0 1 0 0.01 -32Z M0 -18 A18 18 0 1 1 -0.01 -18Z',
    bolt: 'M6 -32 L-14 4 L0 4 L-6 32 L16 -6 L2 -6Z',
    pillar: 'M-14 -30 L14 -30 L10 -24 L10 24 L14 30 L-14 30 L-10 24 L-10 -24Z',
    crown: 'M-26 16 L-26 -14 L-13 2 L0 -26 L13 2 L26 -14 L26 16Z',
    mouth: 'M-30 0 Q0 -18 30 0 Q0 24 -30 0Z M-24 0 L24 0',
    dial: 'M0 -30 A30 30 0 1 0 0.01 -30Z M0 0 L16 -18 M-30 0 L-22 0 M30 0 L22 0 M0 30 L0 22',
    handset: 'M-26 -14 Q-26 -28 -12 -26 L-8 -14 Q-14 -10 -10 0 Q-4 10 8 12 L14 6 L26 12 Q28 26 14 26 Q-22 22 -26 -14Z',
    reel: 'M0 -30 A30 30 0 1 0 0.01 -30Z M0 -6 A6 6 0 1 0 0.01 -6Z M0 -24 A5 5 0 1 0 0.01 -24Z M-20 12 A5 5 0 1 0 -19.99 12Z M20 12 A5 5 0 1 0 20.01 12Z',
    wave: 'M-32 0 C-24 -20 -16 -20 -8 0 C0 20 8 20 16 0 C22 -14 28 -14 32 -6'
  };
  function artwork(ch, opts) {
    opts = opts || {};
    const a = ch.art || { glyph: 'star5', hue: 280, seed: 1 };
    const fam = ch.family || 'custom', [h1, h2d] = FAMILY_HUES[fam] || FAMILY_HUES.custom;
    const hue = a.hue != null ? a.hue : h1, hue2 = a.hue2 != null ? a.hue2 : h2d;
    const r = rng(hash(ch.id || ch.name) + (a.seed | 0)), id = 'a' + (hash((ch.id || ch.name) + 'x') % 100000);
    const W = 240, C = 120, P = [];
    const line = `hsl(${hue} 70% 78% / .55)`, faint = `hsl(${hue2} 60% 70% / .22)`;
    // family motif
    if (fam === 'ethereal') {
      for (let i = 0; i < 6; i++) P.push(`<circle cx="${C}" cy="${C}" r="${30 + i * 15 + r() * 6}" fill="none" stroke="${i % 2 ? faint : line}" stroke-width="${0.6 + r() * 0.8}" stroke-dasharray="${i % 3 ? `${2 + r() * 6} ${4 + r() * 10}` : '0'}"/>`);
      for (let i = 0; i < 18; i++) { const t = r() * 6.283, d = 40 + r() * 80; P.push(`<circle cx="${(C + Math.cos(t) * d).toFixed(1)}" cy="${(C + Math.sin(t) * d).toFixed(1)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="hsl(${hue} 90% 88% / ${(0.3 + r() * 0.6).toFixed(2)})"/>`); }
    } else if (fam === 'synthetic') {
      for (let i = 0; i <= 12; i++) P.push(`<path d="M${i * 20} 0V240M0 ${i * 20}H240" stroke="${faint}" stroke-width=".5"/>`);
      const n = 5 + Math.floor(r() * 4), rr = 62 + r() * 18;
      P.push(`<polygon points="${Array.from({ length: n }, (_, i) => { const t = i / n * 6.283 + r() * 0.2; return `${(C + Math.cos(t) * rr).toFixed(1)},${(C + Math.sin(t) * rr).toFixed(1)}`; }).join(' ')}" fill="none" stroke="${line}" stroke-width="1"/>`);
      for (let i = 0; i < 7; i++) { const x = 20 + Math.floor(r() * 10) * 20, y = 20 + Math.floor(r() * 10) * 20; P.push(`<path d="M${x} ${y}h${(r() > .5 ? 1 : -1) * 20 * (1 + Math.floor(r() * 3))}v${(r() > .5 ? 1 : -1) * 20}" stroke="${line}" fill="none" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="2.2" fill="hsl(${hue} 90% 80%)"/>`); }
    } else if (fam === 'occult') {
      P.push(`<circle cx="${C}" cy="${C}" r="92" fill="none" stroke="${line}" stroke-width="1"/><circle cx="${C}" cy="${C}" r="84" fill="none" stroke="${faint}" stroke-width=".6"/>`);
      const n = [5, 7, 6, 9][Math.floor(r() * 4)], step = n === 6 ? 2 : Math.floor(n / 2);
      const pts = Array.from({ length: n }, (_, i) => { const t = i / n * 6.283 - 1.5708; return [C + Math.cos(t) * 84, C + Math.sin(t) * 84]; });
      P.push(`<path d="${pts.map((_, i) => { const p = pts[(i * step) % n]; return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('')}Z" fill="none" stroke="${faint}" stroke-width="1"/>`);
      pts.forEach(p => P.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="hsl(${hue} 70% 75% / .8)"/>`));
      for (let i = 0; i < 24; i++) { const t = i / 24 * 6.283; P.push(`<path d="M${(C + Math.cos(t) * 96).toFixed(1)} ${(C + Math.sin(t) * 96).toFixed(1)}L${(C + Math.cos(t) * 104).toFixed(1)} ${(C + Math.sin(t) * 104).toFixed(1)}" stroke="${faint}"/>`); }
    } else if (fam === 'underground') {
      for (let i = 0; i < 22; i++) { const x = r() * 240, w = 1 + r() * 7; P.push(`<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="240" fill="hsl(${r() > .5 ? hue : hue2} 80% 65% / ${(0.05 + r() * 0.16).toFixed(2)})"/>`); }
      P.push(`<circle cx="${C}" cy="${C}" r="78" fill="none" stroke="${line}" stroke-width="2"/>`);
      for (let i = 0; i < 4; i++) P.push(`<path d="M${C} ${C}L${(C + Math.cos(i * 1.57 + r()) * 140).toFixed(1)} ${(C + Math.sin(i * 1.57 + r()) * 140).toFixed(1)}" stroke="hsl(${hue2} 90% 75% / .18)" stroke-width="${8 + r() * 16}"/>`);
    } else {
      for (let i = 0; i < 7; i++) { const rad = 26 + i * 16; P.push(`<path d="M${C - rad} ${C} A${rad} ${rad} 0 0 1 ${C + rad} ${C}" fill="none" stroke="${i % 2 ? faint : line}" stroke-width="${1.2 - i * 0.1}" stroke-dasharray="${r() > .5 ? '3 5' : '0'}"/>`); }
      let d = `M0 ${180}`; const f = 0.04 + r() * 0.06, amp = 8 + r() * 10;
      for (let x = 0; x <= 240; x += 4) d += `L${x} ${(180 + Math.sin(x * f) * amp * (0.4 + r() * 0.8)).toFixed(1)}`;
      P.push(`<path d="${d}" fill="none" stroke="${line}" stroke-width="1"/>`);
      for (let i = 0; i < 40; i++) P.push(`<rect x="${(r() * 240).toFixed(0)}" y="${(r() * 240).toFixed(0)}" width="1.5" height="1.5" fill="hsl(${hue} 30% 85% / .35)"/>`);
    }
    if (a.family2) P.push(`<circle cx="${C}" cy="${C}" r="108" fill="none" stroke="hsl(${hue2} 80% 70% / .35)" stroke-width="1" stroke-dasharray="1 6"/>`);
    const g = GLYPHS[a.glyph] || GLYPHS.star5, rot = ((r() - 0.5) * 16).toFixed(1);
    const title = opts.title === false ? '' : `<title>${esc(ch.name)} · sigil</title>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" role="img" aria-label="${esc(ch.name)} sigil">${title}<defs>` +
      `<radialGradient id="${id}g" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="hsl(${hue} 45% 22%)"/><stop offset=".55" stop-color="hsl(${hue2} 35% 10%)"/><stop offset="1" stop-color="#0b0a0d"/></radialGradient>` +
      `<radialGradient id="${id}c" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="hsl(${hue} 90% 80% / .55)"/><stop offset="1" stop-color="hsl(${hue} 90% 60% / 0)"/></radialGradient>` +
      `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 85% 88%)"/><stop offset="1" stop-color="hsl(${hue2} 75% 66%)"/></linearGradient>` +
      `</defs><rect width="${W}" height="${W}" fill="url(#${id}g)"/>${P.join('')}<circle cx="${C}" cy="${C}" r="64" fill="url(#${id}c)"/>` +
      `<g transform="translate(${C} ${C}) rotate(${rot}) scale(1.35)"><path d="${g}" fill="url(#${id}f)" fill-rule="evenodd" stroke="hsl(${hue} 90% 92% / .7)" stroke-width=".8" stroke-linejoin="round" fill-opacity=".92"/></g></svg>`;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ------------------------------------------------------------------ packages (zip files, built locally)
  const enc = s => new TextEncoder().encode(s);
  const folderName = s => F.ascii(String(s), 60).replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().toUpperCase() || 'CHARACTER';
  const fileStem = s => slug(s) || 'preset';
  function readme(ch, opts) {
    const fam = family(ch.family);
    const L = [];
    L.push(`${ch.name.toUpperCase()}  ·  VOCAL CHARACTER LIBRARY`);
    L.push(`${fam ? fam.name : 'custom character'}${ch.stage && ch.stage !== 'origin' ? '  ·  stage: ' + ch.stage : ''}${ch.kind === 'mashup' ? '  ·  mashup of ' + ch.mashup.map(id => (get(id) || { name: id }).name).join(' + ') : ''}`);
    L.push('', ch.tagline || '', '', ch.description || '', '');
    if (ch.extended) L.push(ch.extended, '');
    if (ch.genres && ch.genres.length) L.push('genres: ' + ch.genres.join(', '));
    if (ch.traits && ch.traits.length) L.push('sonic personality: ' + ch.traits.join(', '));
    L.push('difficulty: ' + (ch.difficulty || 'intermediate'), '');
    L.push('THE FOUR PRESETS (orange button)');
    ch.presets.forEach((p, i) => {
      L.push('', `${i + 1}. ${p.name}${p.role ? '  ·  ' + p.role : ''}`, `   chain: ${chainWords(p)}`);
      if (p.comment) L.push('   ' + p.comment);
      for (const k of ['handle', 'shake', 'lfo']) { const w = modWords(p, k); if (w) L.push(`   ${k}: ${w}`); }
    });
    const P = ch.performance;
    if (P) {
      L.push('', 'PERFORMANCE');
      for (const [k, t] of [['approach', 'approach'], ['delivery', 'vocal delivery'], ['handle', 'handle'], ['shake', 'shake'], ['switching', 'when to change presets'], ['transitions', 'transitions'], ['beginner', 'beginner'], ['advanced', 'advanced'], ['anyGenre', 'in any genre']]) if (P[k]) L.push(`${t}: ${P[k]}`);
      if (P.exercises && P.exercises.length) { L.push('exercises:'); P.exercises.forEach(x => L.push(`  - ${typeof x === 'string' ? x : x.t + ': ' + x.d}`)); }
    }
    if (ch.samples && ch.samples.length) {
      L.push('', 'SAMPLE COMPANION (record these yourself, then make 1.wav-4.wav in Sample Forge)');
      ch.samples.forEach((s, i) => L.push(`${i + 1}. ${s.title}${s.mode ? ' (' + s.mode + ')' : ''}: ${s.desc}${s.how ? ' How: ' + s.how : ''}`));
      L.push('Sample Forge: ' + HUB + 'sample-forge.html (four sounds, fitted into the ~1 MB the mic holds)');
    }
    const withSounds = opts && opts.sounds;
    if (withSounds) L.push('', 'SIGNATURE SOUNDS (white button)', `1.wav ${withSounds.sound}  ·  2.wav a short hit from it  ·  3.wav reversed  ·  4.wav an octave down`,
      'generated in code by the library (characters/sounds/generate.py): synthesised, not recorded, no voices.', 'how they sound through these effects on a real mic has not been checked.');
    L.push('', 'INSTALL',
      withSounds ? 'copy config.json and 1.wav-4.wav to the top level of the "fx-mic" disk (back up what is there first), then eject.' : 'copy config.json to the top level of the "fx-mic" disk (back up what is there first), then eject.',
      withSounds ? 'to use other sounds, make your own 1.wav-4.wav in Sample Forge.' : 'this config uses the mic\'s built-in sounds. the "with sounds" download adds the character\'s signature sounds as 1.wav-4.wav;',
      withSounds ? '' : 'for your own, make 1.wav-4.wav in Sample Forge and build the pack in ND Custom FX Forge.',
      'the fx folder holds each preset as a single effect, like the collections. it is not installed on its own.',
      'installation assistant: ' + HUB + '#assistant', '',
      'every preset here was checked in a browser against the EP-2350 guide (teenage.engineering/guides/ep-2350).',
      'they have not been played on a mic by the library. test on your own mic and keep a backup.', '',
      'library: ' + PAGE + (ch.kind === 'library' ? '#/c/' + ch.id : ''),
      'unofficial fan project. ep-2350 and fx-mic are products of teenage engineering.', '');
    return L.join('\n');
  }
  function characterFiles(ch, dir, sounds) {
    const v = check(ch);
    if (!v.ok) throw new Error(`${ch.name} failed validation: ${v.errors.map(e => e.msg).join('; ')}`);
    dir = dir ? dir.replace(/\/?$/, '/') : '';
    let files = [[dir + 'config.json', enc(v.text)]];
    if (sounds && sounds.wavs) {
      const w = checkWithSounds(ch, sounds.sound, sounds.wavs);
      if (!w.ok) throw new Error(`${ch.name} with its sounds failed validation: ${w.errors.map(e => e.msg).join('; ')}`);
      files = [[dir + 'config.json', enc(w.text)], ...sounds.wavs.map((b, i) => [`${dir}${i + 1}.wav`, b])];
    }
    ch.presets.forEach((p, i) => files.push([`${dir}fx/${String(i + 1).padStart(2, '0')}-${fileStem(p.name)}.json`, enc(presetText(p, i))]));
    files.push([dir + fileStem(ch.name) + '.ndvoice.json', enc(envelopeText(ch))]);
    files.push([dir + 'artwork.svg', enc(artwork(ch) + '\n')]);
    files.push([dir + 'README.txt', enc(readme(ch, sounds && sounds.wavs ? { sounds: { sound: sounds.sound.sound } } : null))]);
    return files;
  }
  function libraryReadme(title, chars) {
    return [title, `built ${new Date().toISOString().slice(0, 10)} from ${PAGE}`, '',
      `${chars.length} character${chars.length === 1 ? '' : 's'}. each folder is one pack: four orange-button presets in config.json.`,
      'copy one folder\'s config.json to the top level of the "fx-mic" disk (the mic holds one pack at a time).',
      'every folder also has the presets as single effects (fx/), a portable .ndvoice.json, artwork and a readme.',
      'where a folder has 1.wav-4.wav, they are the character\'s signature sounds: generated in code, not recorded, no voices.', '',
      ...chars.map(c => `  ${c.name}${c.tagline ? '  ·  ' + c.tagline : ''}`), '',
      'checked in a browser against the EP-2350 guide. not hardware-tested by the library: try them on your mic and keep a backup.',
      'installation assistant: ' + HUB + '#assistant',
      'unofficial fan project. ep-2350 and fx-mic are products of teenage engineering.', ''].join('\n');
  }
  // soundsFor(id) → { sound, wavs } or null; with it, every character folder carries its signature sounds
  function familyFiles(famId, root, soundsFor) {
    const fam = family(famId); if (!fam) throw new Error('unknown family');
    root = root || folderName(fam.name);
    const chars = fam.characters.map(get);
    const files = [[root + '/README.txt', enc(libraryReadme(fam.name.toUpperCase() + '  ·  VOCAL CHARACTER LIBRARY', chars))]];
    chars.forEach((c, i) => files.push(...characterFiles(c, `${root}/${String(i + 1).padStart(2, '0')} ${folderName(c.name)}`, soundsFor ? soundsFor(c.id) : null)));
    return files;
  }
  function libraryFiles(root, soundsFor) {
    root = root || 'VOCAL CHARACTER LIBRARY';
    const files = [[root + '/README.txt', enc(libraryReadme('NOLA DRIFT  ·  VOCAL CHARACTER LIBRARY  ·  give your voice another identity', characters))]];
    families.forEach((f, i) => files.push(...familyFiles(f.id, `${root}/${String.fromCharCode(65 + i)} ${folderName(f.name)}`, soundsFor)));
    return files;
  }
  function collectionFiles(chars, root, favorites) {
    root = root || 'MY VOCAL CHARACTERS';
    const files = [[root + '/README.txt', enc(libraryReadme('MY VOCAL CHARACTERS', chars))], [root + '/my-characters.ndvoice-collection.json', enc(collectionText(chars, favorites))]];
    chars.forEach((c, i) => files.push(...characterFiles(c, `${root}/${String(i + 1).padStart(2, '0')} ${folderName(c.name)}`)));
    return files;
  }
  const zip = files => F.zip(files);

  return {
    B, FORMAT, COLLECTION, SCHEMA, PAGE, MAX_BLOCKS, ECHO_SAFE, SLOT_ROLES, DIFFICULTY, STAGES, DEFAULTS, OPTIONS, BIPOLAR, RULES, STAGE_RANK, NAMED,
    families, characters, addFamily, addCharacters, get, family,
    epPreset, config, configText, presetText, check, packName, soundConfig, checkWithSounds,
    chainWords, modWords, blockWord, paramWord, interval,
    cleanSettings, isDefault, intensityBand, personalize, customize, evolve, mashup, resolve, cleanRecipe,
    envelope, envelopeText, importText, collectionText,
    linkPayload, shareLink, decodeLink,
    artwork, readme, characterFiles, familyFiles, libraryFiles, collectionFiles, zip, folderName, fileStem, slug, esc
  };
});
