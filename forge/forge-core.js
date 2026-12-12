/* ND CUSTOM FX FORGE · core
 * One registry, one serializer, one validator. The page and the tests both load this file,
 * so the interface can never offer a control the validator doesn't know.
 * Source of truth: teenage.engineering/guides/ep-2350 (sections 7.3–7.11), checked against
 * the working config.json files of every Nola Drift collection on this hub.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./stability-rules.js'), () => require('./stability-guard.js'));
  else root.NDForge = factory(root.NDGuardRules, () => root.NDGuard);
})(typeof self !== 'undefined' ? self : this, function (GUARD_RULES, guardRef) {
  'use strict';
  // The FX Stability Guard's rules (forge/stability-rules.js) are the one source of the feedback
  // limits, and validate() asks the guard (forge/stability-guard.js) for its stability review.
  // Without them the Forge refuses to start, so no page can skip the guard by forgetting a file.
  if (!GUARD_RULES) throw new Error('ND Forge needs forge/stability-rules.js (the FX Stability Guard rules) loaded before forge-core.js');

  // ---------------------------------------------------------------- registry
  // min/max: guide 7.7. def: a musical starting point inside the range.
  // step: slider resolution. once: "use once per effect chain" (guide footnote).
  const P = (label, min, max, def, step, unit) => ({ label, min, max, def, step, unit: unit || '' });
  const REGISTRY = {
    DELAY: {
      name: 'delay', cat: 'time', once: true,
      desc: 'Echoes of your voice. Time sets the gap, echo the feedback.',
      params: {
        'time': P('time', 0.0, 1.1, 0.35, 0.001),
        'lowpass-cutoff': P('lowpass cutoff', 0.0, 1.0, 0.6, 0.01),
        'highpass-cutoff': P('highpass cutoff', 0.0, 1.0, 0.15, 0.01),
        'wet-level': P('wet level', 0.0, 1.0, 0.35, 0.01),
        'dry-level': P('dry level', 0.0, 1.0, 1.0, 0.01),
        'echo': P('echo (feedback)', 0.0, 1.0, 0.4, 0.01),
        'cross-feed': P('cross-feed', 0.0, 1.0, 0.3, 0.01),
        'balance': P('balance', 0.0, 1.0, 0.5, 0.01)
      }
    },
    REVERB: {
      name: 'reverb', cat: 'time', once: true,
      desc: 'Room simulation. Spring mix adds the metallic boing.',
      params: {
        'dry-level': P('dry level', 0.0, 1.0, 0.9, 0.01),
        'wet-level': P('wet level', 0.0, 1.0, 0.35, 0.01),
        'time': P('time', 0.0, 1.0, 0.7, 0.01),
        'spring-mix': P('spring mix', 0.0, 1.0, 0.0, 0.01),
        'highpass-cutoff': P('highpass cutoff', 0.0, 1.0, 0.15, 0.01)
      }
    },
    DIST: {
      name: 'distortion', cat: 'character', once: false,
      desc: 'Drive and grit. Mix blends the distorted signal with the clean one.',
      params: {
        'amount': P('amount', 0.0, 40.0, 6.0, 0.1),
        'lowpass-cutoff': P('lowpass cutoff', 0.0, 1.0, 0.7, 0.01),
        'highpass-cutoff': P('highpass cutoff', 0.0, 1.0, 0.05, 0.01),
        'mix': P('mix', 0.0, 1.0, 0.4, 0.01)
      }
    },
    HARMONY: {
      name: 'harmony', cat: 'character', once: true,
      desc: 'A pitched copy of your voice. 0.5 is an octave down, 2.0 an octave up.',
      params: {
        'dry-level': P('dry level', 0.0, 1.0, 0.6, 0.01),
        'pitch': P('pitch', 0.5, 2.0, 0.75, 0.001)
      }
    },
    EQUALISER: {
      name: 'equaliser', cat: 'filtering', once: false,
      desc: 'One bell band: pick a frequency, its width and boost or cut.',
      params: {
        'CUTOFF': P('cutoff', 0.0, 1.0, 0.5, 0.01),
        'Q': P('q (width)', 0.0, 1.0, 0.5, 0.01),
        'GAIN': P('gain', -1.0, 1.0, 0.2, 0.01)
      }
    },
    LOWPASS: {
      name: 'lowpass', cat: 'filtering', once: false,
      desc: 'Cuts the highs. Lower cutoff sounds darker and further away.',
      params: { 'cutoff': P('cutoff', 0.0, 1.0, 0.6, 0.01) }
    },
    HIGHPASS: {
      name: 'highpass', cat: 'filtering', once: false,
      desc: 'Cuts the lows. Higher cutoff sounds thinner, like a radio.',
      params: { 'cutoff': P('cutoff', 0.0, 1.0, 0.08, 0.01) }
    },
    SAMPLE: {
      name: 'sample', cat: 'sample', once: true, sample: true,
      desc: 'The grey button\'s sound. Effects below it process the sample, effects above it don\'t.',
      params: {
        'speed': P('speed', 0.0, 4.0, 1.0, 0.01),
        'pitch': P('pitch', -24.0, 24.0, 0.0, 0.1, 'st'),
        'level': P('level', 0.0, 1.0, 1.0, 0.01),
        'balance': P('balance', 0.0, 1.0, 0.5, 0.01)
      }
    },
    RING: {
      name: 'ring mod', cat: 'sample', once: false,
      desc: 'Multiplies your voice by a tone. Low frequency wobbles, high frequency clangs.',
      params: {
        'frequency': P('frequency', 0.0, 20000.0, 220.0, 0.5, 'hz'),
        'mix': P('mix', 0.0, 1.0, 0.3, 0.01)
      }
    },
    SSB: {
      name: 'single sideband', cat: 'sample', once: true,
      desc: 'Shifts every frequency by the same amount. Inharmonic, uncanny, robotic.',
      params: { 'frequency': P('frequency', -20000.0, 20000.0, 30.0, 0.5, 'hz') }
    }
  };
  const ORDER = ['DELAY', 'REVERB', 'DIST', 'HARMONY', 'EQUALISER', 'LOWPASS', 'HIGHPASS', 'SAMPLE', 'RING', 'SSB'];
  // Grouped the way a sound designer thinks about them. Every block is one of the ten above:
  // the EP-2350 has no separate chorus, bit-crusher, glitch or stutter block (see MISSING).
  const CATEGORIES = [
    ['space', 'space', ['REVERB', 'DELAY']],
    ['character', 'character', ['DIST']],
    ['filter', 'filter', ['LOWPASS', 'HIGHPASS', 'EQUALISER']],
    ['movement', 'movement · pitch', ['HARMONY']],
    ['experimental', 'experimental', ['RING', 'SSB']],
    ['source', 'source', ['SAMPLE']]
  ];
  // Things people look for that the hardware doesn't have as a block, and the honest way to get close.
  const MISSING = [
    ['chorus', 'HARMONY at pitch 1.0 with a slow, small LFO on its pitch: a detuned double.'],
    ['bit-crushing / lo-fi', 'heavy DIST with a low lowpass cutoff, or a high RING frequency at low mix.'],
    ['glitch / stutter', 'a fast square or random LFO on a filter cutoff or a wet level.'],
    ['tremolo / pump', 'a square or sawtooth LFO on a DELAY or REVERB dry level.']
  ];
  // The guide names these four shapes, lowercase (7.8).
  const LFO_SHAPES = ['sine', 'square', 'sawtooth', 'random'];
  // The guide gives no range for lfo speed, phase or handle→lfo depth (7.8, 7.9), so the
  // forge allows the range the published Nola Drift packs use (software-checked, not hardware-tested).
  const LFO_SPEED = { min: 0.05, max: 10.0, def: 1.0, step: 0.01 };  // wide enough for every published pack (0.07 to 9.33)
  const LFO_PHASE = 0;
  const LFO_TARGET_DEPTH = { min: 0.1, max: 12.0, def: 4.0, step: 0.1 };
  const PLAYMODES = ['oneshot', 'hold', 'startstop'];
  // ~1 MB total (guide 6, 7.4). Same accounting as ND FX Maker: 4 kb blocks, 16 kb reserve.
  const STORAGE = { cap: 1000000, reserve: 16384, block: 4096 };
  STORAGE.limit = STORAGE.cap - STORAGE.reserve;
  const NAME_MAX = 32, PRESET_NAME_MAX = 24, COMMENT_MAX = 200;
  const INT_KEYS = new Set(['pos', 'row', 'BUS', 'phase']);

  // ---------------------------------------------------------------- helpers
  let idc = 0;
  const uid = () => 'b' + Date.now().toString(36).slice(-4) + (idc++).toString(36) + Math.random().toString(36).slice(2, 5);
  const clone = o => JSON.parse(JSON.stringify(o));
  const decimals = step => { const s = String(step); return s.includes('.') ? s.split('.')[1].length : 0; };
  const roundTo = (v, step) => { const d = Math.max(decimals(step), 0); return +(+v).toFixed(d); };
  const clampN = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const ascii = (s, max) => String(s || '').replace(/[^\x20-\x7E]/g, '').replace(/"/g, "'").replace(/\\/g, '/').replace(/ {2,}/g, ' ').slice(0, max);

  function newBlock(effect) {
    const r = REGISTRY[effect];
    if (!r) throw new Error('unknown effect ' + effect);
    const params = {};
    for (const [k, p] of Object.entries(r.params)) params[k] = p.def;
    return { id: uid(), effect, on: true, params, tone: false, bus: 0 };
  }
  const emptyMod = () => ({ on: false, ref: null, param: null, amount: 0, invert: false });
  function newSlot(i) {
    return {
      name: 'SLOT 0' + (i + 1), comment: '',
      chain: [newBlock('SAMPLE')],
      handle: Object.assign(emptyMod(), { target: 'row' }),
      shake: emptyMod(),
      lfo: { on: false, ref: null, param: null, depth: 0, shape: 'sine', speed: LFO_SPEED.def, phase: LFO_PHASE },
      routing: false
    };
  }
  function newPack() {
    return { name: '', sampleMode: 'builtin', samples: [null, null, null, null], slots: [0, 1, 2, 3].map(newSlot) };
  }

  // Blocks that actually go into the config, in order.
  const liveChain = slot => slot.chain.filter(b => b.on);
  const rowOf = (slot, ref) => liveChain(slot).findIndex(b => b.id === ref);
  const blockOf = (slot, ref) => slot.chain.find(b => b.id === ref) || null;
  // Is this parameter written into the config (so it has a base value)?
  const emitsParam = (b, param) => !(REGISTRY[b.effect].sample && !b.tone) && param in REGISTRY[b.effect].params;

  function canAdd(slot, effect) {
    const r = REGISTRY[effect];
    if (!r) return { ok: false, why: 'unknown effect' };
    if (r.once && slot.chain.some(b => b.effect === effect))
      return { ok: false, why: `${effect} can only be used once per chain (ep–2350 guide).` };
    return { ok: true };
  }

  // Which parameters a modulator may point at: every emitted parameter of every live block.
  function modTargets(slot) {
    const out = [];
    for (const b of liveChain(slot))
      for (const k of Object.keys(REGISTRY[b.effect].params))
        if (emitsParam(b, k)) out.push({ ref: b.id, effect: b.effect, param: k, row: rowOf(slot, b.id) });
    return out;
  }

  // How far a modulator may move a parameter without leaving its documented range.
  // handle/shake: base + depth must stay in range. lfo: base ± depth must stay in range.
  function modRoom(slot, kind) {
    const m = slot[kind];
    if (kind === 'handle' && m.target === 'lfo') return { max: LFO_TARGET_DEPTH.max, min: LFO_TARGET_DEPTH.min, step: LFO_TARGET_DEPTH.step };
    const b = blockOf(slot, m.ref);
    if (!b || !m.param || !REGISTRY[b.effect].params[m.param]) return { max: 0, min: 0, step: 0.01 };
    const p = REGISTRY[b.effect].params[m.param], base = b.params[m.param];
    if (kind === 'lfo') return { min: 0, max: roundTo(Math.min(base - p.min, p.max - base), p.step), step: p.step };
    return { min: 0, max: roundTo(m.invert ? base - p.min : p.max - base, p.step), step: p.step };
  }

  // Keep every modulator valid after any edit: drop dead references, clamp depths.
  function settle(slot) {
    const notes = [];
    for (const kind of ['handle', 'shake', 'lfo']) {
      const m = slot[kind];
      if (kind === 'handle' && m.target === 'lfo') {
        if (m.on && !slot.lfo.on) notes.push('handle → lfo speed needs the lfo switched on');
        m.amount = roundTo(clampN(m.amount || LFO_TARGET_DEPTH.def, LFO_TARGET_DEPTH.min, LFO_TARGET_DEPTH.max), LFO_TARGET_DEPTH.step);
        m.invert = false; m.param = 'speed';
        continue;
      }
      if (!m.ref) continue;
      const b = blockOf(slot, m.ref);
      if (!b) { m.ref = null; m.param = null; if (m.on) { m.on = false; notes.push(kind + ' was switched off: its effect was removed'); } continue; }
      if (m.param && !emitsParam(b, m.param)) { m.param = null; }
      if (!m.param) continue;
      const room = modRoom(slot, kind);
      const key = kind === 'lfo' ? 'depth' : 'amount';
      if (m[key] > room.max) m[key] = room.max;
      if (m[key] < 0) m[key] = 0;
    }
    if (!isNum(slot.lfo.speed)) slot.lfo.speed = LFO_SPEED.def;
    slot.lfo.speed = roundTo(clampN(slot.lfo.speed, LFO_SPEED.min, LFO_SPEED.max), LFO_SPEED.step);
    if (!LFO_SHAPES.includes(slot.lfo.shape)) slot.lfo.shape = 'sine';
    slot.lfo.phase = LFO_PHASE;
    return notes;
  }

  // ---------------------------------------------------------------- feedback safety
  // The delay's two feedback paths (echo and cross-feed) add up: when echo + cross-feed reaches 1
  // the repeats never die away and keep getting louder until you switch preset. Every preset this
  // hub writes is held under these limits in its worst case (handle fully pushed, shake at its
  // peak, lfo at its top), and the validator refuses anything over them.
  // held to what stays stable on real hardware: a reverb at time 0.9 / wet 0.6 rang on by itself on the mic
  const FEEDBACK = Object.freeze(Object.assign({}, GUARD_RULES.LIMITS.feedback));  // echo 0.6, loop 0.75, crossFloor 0.15, reverb 0.75, wet 0.6
  const fbMods = (p, row, param) => ['handle', 'shake', 'lfo'].map(k => [k, p[k]]).filter(([k, m]) =>
    m && typeof m === 'object' && !('target' in m) && m.row === row && m.param === param && isNum(m.depth) && (k === 'lfo' || m.depth > 0));
  const fbWorst = (b, mods) => (isNum(b) ? b : 0) + mods.reduce((a, [, m]) => a + Math.abs(m.depth), 0);
  const floor2 = x => Math.floor(x * 100 + 1e-6) / 100;
  // worst-case numbers for every DELAY and REVERB row
  function feedbackReport(p) {
    const out = [];
    (p && Array.isArray(p.list) ? p.list : []).forEach((x, r) => {
      if (!x) return;
      if (x.effect === 'DELAY') {
        const e = fbWorst(x.echo, fbMods(p, r, 'echo')), c = fbWorst(x['cross-feed'], fbMods(p, r, 'cross-feed'));
        out.push({ row: r, effect: 'DELAY', echo: e, loop: e + c, ok: e <= FEEDBACK.echo + EPS && e + c <= FEEDBACK.loop + EPS });
      } else if (x.effect === 'REVERB') {
        const tm = fbWorst(x.time, fbMods(p, r, 'time')), wt = fbWorst(x['wet-level'], fbMods(p, r, 'wet-level'));
        out.push({ row: r, effect: 'REVERB', time: tm, wet: wt, ok: tm <= FEEDBACK.reverb + EPS && wt <= FEEDBACK.wet + EPS });
      }
    });
    return out;
  }
  // returns a copy held under the limits (base and modulation scaled together, cross-feed trimmed first)
  function feedbackSafe(p) {
    if (!p || typeof p !== 'object') return p;
    if (Array.isArray(p.presets)) return Object.assign({}, p, { presets: p.presets.map(feedbackSafe) });
    if (!Array.isArray(p.list)) return p;
    const q = clone(p), scale = (row, param, k) => {
      if (k >= 1) return;
      if (isNum(q.list[row][param])) q.list[row][param] = floor2(q.list[row][param] * k);
      for (const [, m] of fbMods(q, row, param)) m.depth = Math.sign(m.depth) * Math.max(0.01, floor2(Math.abs(m.depth) * k));
    };
    q.list.forEach((x, r) => {
      if (!x) return;
      if (x.effect === 'DELAY') {
        const E = fbWorst(x.echo, fbMods(q, r, 'echo')), C = fbWorst(x['cross-feed'], fbMods(q, r, 'cross-feed'));
        let ke = E > FEEDBACK.echo ? FEEDBACK.echo / E : 1, kc = 1;
        if (E * ke + C > FEEDBACK.loop) {
          const Ct = Math.max(FEEDBACK.loop - E * ke, Math.min(C, FEEDBACK.crossFloor));
          kc = C ? Ct / C : 1;
          if (E * ke + Ct > FEEDBACK.loop) ke = (FEEDBACK.loop - Ct) / E;
        }
        scale(r, 'echo', ke); scale(r, 'cross-feed', kc);
      } else if (x.effect === 'REVERB') {
        const T = fbWorst(x.time, fbMods(q, r, 'time'));
        if (T > FEEDBACK.reverb) scale(r, 'time', FEEDBACK.reverb / T);
        const W = fbWorst(x['wet-level'], fbMods(q, r, 'wet-level'));
        if (W > FEEDBACK.wet) scale(r, 'wet-level', FEEDBACK.wet / W);
      }
    });
    return q;
  }

  // ---------------------------------------------------------------- build config
  // raw = the slot exactly as the sliders say, before the feedback limits (used to show what was held back)
  function buildPreset(slot, pos, raw) {
    const live = liveChain(slot);
    const list = live.map(b => {
      const o = { effect: b.effect };
      if (emitsParam(b, Object.keys(REGISTRY[b.effect].params)[0]))
        for (const [k, p] of Object.entries(REGISTRY[b.effect].params)) o[k] = roundTo(clampN(b.params[k], p.min, p.max), p.step);
      if (slot.routing && (b.bus === 1 || b.bus === 2) && !REGISTRY[b.effect].sample) o.BUS = b.bus;
      return o;
    });
    const pr = { pos, name: ascii(slot.name, PRESET_NAME_MAX).trim() || ('SLOT 0' + (pos + 1)) };
    const comment = ascii(slot.comment, COMMENT_MAX).trim();
    if (comment) pr.comment = comment;
    pr.list = list;
    const h = slot.handle, s = slot.shake, l = slot.lfo;
    const lfoOn = l.on && rowOf(slot, l.ref) >= 0 && l.param && l.depth > 0;
    if (h.on) {
      if (h.target === 'lfo') { if (lfoOn) pr.handle = { target: 'lfo', param: 'speed', depth: h.amount }; }
      else if (rowOf(slot, h.ref) >= 0 && h.param && h.amount > 0) pr.handle = { row: rowOf(slot, h.ref), param: h.param, depth: h.invert ? -h.amount : h.amount };
    }
    if (s.on && rowOf(slot, s.ref) >= 0 && s.param && s.amount > 0)
      pr.shake = { row: rowOf(slot, s.ref), param: s.param, depth: s.invert ? -s.amount : s.amount };
    if (lfoOn) pr.lfo = { row: rowOf(slot, l.ref), param: l.param, depth: l.depth, shape: l.shape, speed: l.speed, phase: LFO_PHASE };
    const srow = live.findIndex(b => b.effect === 'SAMPLE');
    if (srow >= 0) pr.trigger = { row: srow };
    return raw ? pr : feedbackSafe(pr);
  }
  function buildConfig(pack, raw) {
    const cfg = { name: (ascii(pack.name, NAME_MAX).trim() || 'MY FORGE PACK').toUpperCase() };
    if (pack.sampleMode === 'custom')
      cfg.samples = pack.samples.map((x, i) => ({ pos: i, file: `${i + 1}.wav`, playmode: x && PLAYMODES.includes(x.mode) ? x.mode : 'oneshot' }));
    cfg.presets = pack.slots.map((s, i) => buildPreset(s, i, raw));
    return cfg;
  }

  // Deterministic serializer in the style of the official guide: 2-space indent, parameter
  // values always written with a decimal point (1.0, 27.0), indexes as integers.
  function fmtNum(k, v) {
    if (!Number.isFinite(v)) throw new Error(`not a number at ${k}`);
    if (INT_KEYS.has(k)) return String(Math.round(v));
    let s = String(+v.toFixed(6));
    if (/e/i.test(s)) s = v.toFixed(6).replace(/0+$/, '');
    return s.includes('.') ? s : s + '.0';
  }
  function serialize(cfg) {
    cfg = feedbackSafe(cfg);
    const out = (v, k, ind) => {
      const pad = '  '.repeat(ind + 1), end = '  '.repeat(ind);
      if (Array.isArray(v)) return v.length ? '[\n' + v.map(x => pad + out(x, k, ind + 1)).join(',\n') + '\n' + end + ']' : '[]';
      if (v && typeof v === 'object') {
        const es = Object.entries(v);
        return es.length ? '{\n' + es.map(([kk, vv]) => pad + JSON.stringify(kk) + ': ' + out(vv, kk, ind + 1)).join(',\n') + '\n' + end + '}' : '{}';
      }
      if (typeof v === 'number') return fmtNum(k, v);
      if (typeof v === 'string') return JSON.stringify(v);
      throw new Error(`can't write ${v} at ${k}`);
    };
    return out(cfg, '', 0) + '\n';
  }

  // ---------------------------------------------------------------- validator
  // Works on the parsed JSON text, not on the UI state, so it checks what will actually ship.
  const ROOT_KEYS = new Set(['name', 'samples', 'presets']);
  const PRESET_KEYS = new Set(['pos', 'name', 'comment', 'list', 'handle', 'shake', 'lfo', 'trigger']);
  const MOD_KEYS = { handle: ['row', 'target', 'param', 'depth'], shake: ['row', 'param', 'depth'], lfo: ['row', 'param', 'depth', 'shape', 'speed', 'phase'] };
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const EPS = 1e-9;

  function validate(text, opts) {
    opts = opts || {};
    const errors = [], warnings = [], checks = {};
    const err = (where, msg) => errors.push({ where, msg });
    const warn = (where, msg) => warnings.push({ where, msg });
    let cfg;
    try { cfg = JSON.parse(text); checks.json = true; }
    catch (e) { err('config', 'config.json is not valid JSON: ' + e.message); return { ok: false, errors, warnings, checks }; }
    if (/\b(NaN|undefined|null|Infinity)\b/.test(text.replace(/"(?:[^"\\]|\\.)*"/g, '""'))) err('config', 'config contains NaN, null, undefined or Infinity');
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) { err('config', 'the root must be an object'); return { ok: false, errors, warnings, checks }; }
    for (const k of Object.keys(cfg)) if (!ROOT_KEYS.has(k)) err('config', `unknown top-level field "${k}"`);
    if (typeof cfg.name !== 'string' || !cfg.name.trim()) err('pack', 'the pack needs a name');
    else if (/[^\x20-\x7E]/.test(cfg.name)) err('pack', 'pack name must be plain letters/numbers');
    else if (cfg.name.length > NAME_MAX) warn('pack', `pack name is longer than ${NAME_MAX} characters (the forge writes shorter names; the guide sets no limit)`);

    // samples
    if ('samples' in cfg) {
      if (!Array.isArray(cfg.samples) || cfg.samples.length !== 4) err('samples', 'custom sounds need all four white-button slots filled (1.wav–4.wav)');
      else cfg.samples.forEach((s, i) => {
        const w = `sound ${i + 1}`;
        if (!s || typeof s !== 'object') return err(w, 'not a sample entry');
        for (const k of Object.keys(s)) if (!['pos', 'file', 'playmode'].includes(k)) err(w, `unknown field "${k}"`);
        if (s.pos !== i) err(w, `pos should be ${i}`);
        if (s.file !== `${i + 1}.wav`) err(w, `file must be named ${i + 1}.wav`);
        if (!PLAYMODES.includes(s.playmode)) err(w, `play mode must be one of ${PLAYMODES.join(', ')}`);
      });
      const wavs = opts.wavs || [];
      for (let i = 0; i < 4; i++) {
        const w = wavs[i];
        if (!w) { err(`sound ${i + 1}`, 'no WAV file chosen for this slot'); continue; }
        if (w.info && !w.info.ok) err(`sound ${i + 1}`, `${w.name}: ${w.info.err}`);
      }
    }

    // presets
    if (!Array.isArray(cfg.presets)) { err('presets', 'presets list is missing'); }
    else {
      if (cfg.presets.length !== 4) err('presets', `needs exactly 4 orange-button presets, found ${cfg.presets.length}`);
      cfg.presets.forEach((p, i) => checkPreset(p, i, err, warn));
    }

    // storage
    const wavBytes = (opts.wavs || []).filter(Boolean).map(w => w.bytes);
    const sp = storage(new TextEncoder().encode(text).length, 'samples' in cfg ? wavBytes : []);
    checks.storage = sp;
    if (sp.free < 0) err('storage', `the pack is ${Math.ceil(-sp.free / 1024)} kb bigger than the mic can hold (~1 MB)`);

    // FX Stability Guard: gain, routing and length review (feedback is checked above, per preset)
    if (!opts.noGuard && Array.isArray(cfg.presets)) {
      let G = null; try { G = guardRef(); } catch (_) {}
      if (!G || !G.forValidator) err('stability', 'the FX Stability Guard isn\'t loaded, so this configuration can\'t be checked or exported. reload the page.');
      else { const g = G.forValidator(cfg); g.errors.forEach(e => err(e.where, e.msg)); g.warnings.forEach(w => warn(w.where, w.msg)); checks.guard = G.VERSION; }
    }
    return { ok: errors.length === 0, errors, warnings, checks, config: cfg };
  }

  function checkPreset(p, i, err, warn) {
    const w = `slot 0${i + 1}`;
    if (!p || typeof p !== 'object') return err(w, 'not a preset');
    for (const k of Object.keys(p)) if (!PRESET_KEYS.has(k)) err(w, `unknown field "${k}"`);
    if (p.pos !== i) err(w, `pos should be ${i}`);
    if (typeof p.name !== 'string' || !p.name.trim()) err(w, 'preset needs a name');
    if ('comment' in p && typeof p.comment !== 'string') err(w, 'comment must be text');
    const L = p.list;
    if (!Array.isArray(L) || !L.length) return err(w, 'the effect chain is empty');
    const names = L.map(x => x && x.effect);
    L.forEach((x, r) => {
      const where = `${w} row ${r}`;
      const reg = REGISTRY[x && x.effect];
      if (!reg) return err(where, `"${x && x.effect}" is not an ep–2350 effect`);
      for (const [k, v] of Object.entries(x)) {
        if (k === 'effect') continue;
        if (k === 'BUS') { if (v !== 1 && v !== 2) err(where, 'BUS must be 1 or 2'); if (reg.sample) err(where, 'the forge keeps SAMPLE on the main path'); continue; }
        const pr = reg.params[k];
        if (!pr) { err(where, `${x.effect} has no parameter "${k}"`); continue; }
        if (!isNum(v)) { err(where, `${x.effect} ${k} is not a number`); continue; }
        if (v < pr.min - EPS || v > pr.max + EPS) err(where, `${x.effect} ${k} = ${v} is outside ${pr.min}–${pr.max}`);
      }
    });
    for (const e of ORDER) if (REGISTRY[e].once && names.filter(n => n === e).length > 1) err(w, `${e} is used more than once (allowed once per chain)`);
    if (!names.includes('SAMPLE')) err(w, 'no SAMPLE block: the grey button would make no sound in this slot');
    const base = (r, param) => L[r] ? L[r][param] : undefined;
    for (const kind of ['handle', 'shake', 'lfo']) {
      const m = p[kind];
      if (m === undefined) continue;
      const where = `${w} ${kind}`;
      if (!m || typeof m !== 'object') { err(where, 'not a modulation block'); continue; }
      for (const k of Object.keys(m)) if (!MOD_KEYS[kind].includes(k)) err(where, `unknown field "${k}"`);
      if (!isNum(m.depth) || m.depth === 0) err(where, 'depth must be a non-zero number');
      if (kind === 'lfo') {
        if (!LFO_SHAPES.includes(m.shape)) err(where, `shape must be ${LFO_SHAPES.join(', ')}`);
        if (!isNum(m.speed) || m.speed < LFO_SPEED.min - EPS || m.speed > LFO_SPEED.max + EPS) err(where, `speed must be ${LFO_SPEED.min}–${LFO_SPEED.max}`);
        if (m.phase !== LFO_PHASE) err(where, 'phase must be 0');
      }
      if ('target' in m) {
        if (kind !== 'handle' || m.target !== 'lfo') { err(where, '"target" is only valid as handle → "lfo"'); continue; }
        if ('row' in m) err(where, 'a handle → lfo block has no row');
        if (m.param !== 'speed') err(where, 'handle → lfo controls the lfo "speed"');
        if (!p.lfo) err(where, 'handle → lfo needs an lfo in the same preset');
        if (isNum(m.depth) && (m.depth < LFO_TARGET_DEPTH.min - EPS || m.depth > LFO_TARGET_DEPTH.max + EPS)) err(where, `depth must be ${LFO_TARGET_DEPTH.min}–${LFO_TARGET_DEPTH.max}`);
        continue;
      }
      if (!Number.isInteger(m.row) || m.row < 0 || m.row >= L.length) { err(where, `row ${m.row} is outside the chain (0–${L.length - 1})`); continue; }
      const eff = names[m.row], reg = REGISTRY[eff];
      if (!reg || !reg.params[m.param]) { err(where, `"${m.param}" is not a parameter of ${eff} (row ${m.row})`); continue; }
      const pr = reg.params[m.param], b = base(m.row, m.param);
      if (!isNum(m.depth)) continue;
      if (b === undefined) { err(where, `${eff} ${m.param} has no value set to modulate`); continue; }
      const ends = kind === 'lfo' ? [b - m.depth, b + m.depth] : [b + m.depth];
      if (kind === 'lfo' && m.depth < 0) err(where, 'lfo depth must be positive');
      for (const v of ends) if (v < pr.min - EPS || v > pr.max + EPS) { err(where, `pushes ${eff} ${m.param} to ${+v.toFixed(4)}, outside ${pr.min}–${pr.max}`); break; }
    }
    if (p.trigger !== undefined) {
      const t = p.trigger;
      if (!t || !Number.isInteger(t.row) || names[t.row] !== 'SAMPLE' || Object.keys(t).length !== 1) err(`${w} trigger`, 'trigger must point at the SAMPLE row');
    } else if (names.includes('SAMPLE')) err(`${w} trigger`, 'missing trigger for the SAMPLE row');
    if (!p.handle) warn(w, 'the handle does nothing in this slot');
    for (const fb of feedbackReport(p)) if (!fb.ok) err(`${w} row ${fb.row}`, fb.effect === 'DELAY'
      ? `feedback can run away: at full handle/shake/lfo the delay reaches echo ${+fb.echo.toFixed(2)} and echo + cross-feed ${+fb.loop.toFixed(2)} (keep echo ≤ ${FEEDBACK.echo} and echo + cross-feed ≤ ${FEEDBACK.loop})`
      : `reverb can ring on by itself: at full handle/shake/lfo it reaches time ${+fb.time.toFixed(2)} and wet ${+fb.wet.toFixed(2)} (keep time ≤ ${FEEDBACK.reverb} and wet ≤ ${FEEDBACK.wet})`);
  }

  // ---------------------------------------------------------------- storage
  const rnd = n => Math.ceil(n / STORAGE.block) * STORAGE.block;
  function storage(cfgBytes, wavBytes) {
    const cfg = rnd(cfgBytes), wav = (wavBytes || []).reduce((a, b) => a + rnd(b), 0);
    return { cfg, wav, used: cfg + wav, limit: STORAGE.limit, free: STORAGE.limit - cfg - wav };
  }

  // ---------------------------------------------------------------- wav
  // Guide 7.4: WAV, mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz.
  function parseWav(u8) {
    const bad = err => ({ ok: false, err });
    if (!u8 || u8.length < 44) return bad('too small to be a WAV file');
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const tag = o => String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
    if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return bad('not a WAV file (RIFF/WAVE header missing)');
    let o = 12, fmt = null, data = null;
    while (o + 8 <= u8.length) {
      const id = tag(o), size = dv.getUint32(o + 4, true);
      if (id === 'fmt ') fmt = { at: o + 8, size };
      if (id === 'data') { data = { at: o + 8, size: Math.min(size, u8.length - o - 8) }; }
      o += 8 + size + (size & 1);
    }
    if (!fmt || fmt.size < 16) return bad('WAV has no format chunk');
    if (!data) return bad('WAV has no audio data');
    let format = dv.getUint16(fmt.at, true);
    const channels = dv.getUint16(fmt.at + 2, true), rate = dv.getUint32(fmt.at + 4, true), bits = dv.getUint16(fmt.at + 14, true);
    if (format === 0xFFFE && fmt.size >= 26) format = dv.getUint16(fmt.at + 24, true);
    if (channels !== 1 && channels !== 2) return bad(`${channels} channels: the mic takes mono or stereo`);
    if (!rate || rate > 96000) return bad(`${rate} Hz: the mic takes up to 96 kHz`);
    const pcm = format === 1 && [8, 16, 24].includes(bits), flt = format === 3 && bits === 32;
    if (!pcm && !flt) return bad(format === 1 ? `${bits}-bit PCM: use 8, 16 or 24-bit, or 32-bit float` : 'unsupported WAV encoding: use PCM or 32-bit float');
    const frame = channels * bits / 8;
    return { ok: true, channels, rate, bits, float: flt, duration: data.size / frame / rate };
  }

  // ---------------------------------------------------------------- zip (store)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
    for (const [name, data] of files) {
      const n = enc.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, 1); h.setUint16(4, 20, 1); h.setUint16(6, 0x0800, 1); h.setUint16(12, 0x5D81, 1);
      h.setUint32(14, crc, 1); h.setUint32(18, data.length, 1); h.setUint32(22, data.length, 1); h.setUint16(26, n.length, 1);
      parts.push(new Uint8Array(h.buffer), n, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, 1); c.setUint16(4, 20, 1); c.setUint16(6, 20, 1); c.setUint16(8, 0x0800, 1); c.setUint16(14, 0x5D81, 1);
      c.setUint32(16, crc, 1); c.setUint32(20, data.length, 1); c.setUint32(24, data.length, 1); c.setUint16(28, n.length, 1); c.setUint32(42, off, 1);
      cd.push(new Uint8Array(c.buffer), n); off += 30 + n.length + data.length;
    }
    const cdSize = cd.reduce((a, p) => a + p.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, 1); e.setUint16(8, files.length, 1); e.setUint16(10, files.length, 1); e.setUint32(12, cdSize, 1); e.setUint32(16, off, 1);
    const all = [...parts, ...cd, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
    let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
    return out;
  }

  // ---------------------------------------------------------------- import / templates
  // Turn a preset object (a Nola Drift effect or a template) back into an editable slot.
  function slotFromPreset(pr, i) {
    const slot = newSlot(i);
    if (pr.list.some(x => !REGISTRY[x.effect])) return null;
    slot.name = ascii(pr.name || slot.name, PRESET_NAME_MAX); slot.comment = ascii(pr.comment || '', COMMENT_MAX);
    slot.chain = pr.list.map(x => {
      const b = newBlock(x.effect), reg = REGISTRY[x.effect], keys = Object.keys(x).filter(k => reg.params[k]);
      if (reg.sample) b.tone = keys.length > 0;
      for (const k of keys) b.params[k] = x[k];
      if (x.BUS === 1 || x.BUS === 2) { b.bus = x.BUS; slot.routing = true; }
      return b;
    });
    const ref = r => slot.chain[r] ? slot.chain[r].id : null;
    for (const kind of ['handle', 'shake']) {
      const m = pr[kind]; if (!m) continue;
      if (kind === 'handle' && m.target === 'lfo') Object.assign(slot.handle, { on: true, target: 'lfo', param: 'speed', amount: m.depth });
      else Object.assign(slot[kind], { on: true, ref: ref(m.row), param: m.param, amount: Math.abs(m.depth), invert: m.depth < 0 });
    }
    if (pr.lfo) Object.assign(slot.lfo, { on: true, ref: ref(pr.lfo.row), param: pr.lfo.param, depth: Math.abs(pr.lfo.depth), shape: pr.lfo.shape, speed: pr.lfo.speed });
    settle(slot);
    return slot;
  }
  const T = (name, comment, list, handle, shake, lfo) => ({ name, comment, list, handle, shake, lfo });
  const TEMPLATES = {
    'witch house': T('WITCH HOUSE', 'Octave-down shadow voice into a dark wide room. Handle opens the filter, shake floods the reverb.',
      [{ effect: 'SAMPLE' }, { effect: 'HARMONY', 'dry-level': 0.6, pitch: 0.5 }, { effect: 'LOWPASS', cutoff: 0.4 }, { effect: 'REVERB', 'dry-level': 0.85, 'wet-level': 0.45, time: 0.85, 'spring-mix': 0.0, 'highpass-cutoff': 0.15 }],
      { row: 2, param: 'cutoff', depth: 0.45 }, { row: 3, param: 'wet-level', depth: 0.35 }, { row: 1, param: 'pitch', depth: 0.02, shape: 'sine', speed: 0.3, phase: 0 }),
    'cathedral': T('CATHEDRAL', 'Long echo into a vast hall. Handle pours in more space, shake makes the stone ring.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.06 }, { effect: 'DELAY', time: 0.45, 'lowpass-cutoff': 0.45, 'highpass-cutoff': 0.15, 'wet-level': 0.25, 'dry-level': 1.0, echo: 0.35, 'cross-feed': 0.4, balance: 0.5 }, { effect: 'REVERB', 'dry-level': 0.85, 'wet-level': 0.45, time: 0.95, 'spring-mix': 0.0, 'highpass-cutoff': 0.2 }],
      { row: 3, param: 'wet-level', depth: 0.45 }, { row: 2, param: 'echo', depth: 0.3 }, null),
    'industrial nightmare': T('INDUSTRIAL', 'Crushed drive into a low ring-mod pulse. Handle cranks the drive, shake throws the ring mod forward.',
      [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 12.0, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.1, mix: 0.6 }, { effect: 'RING', frequency: 60.0, mix: 0.3 }, { effect: 'LOWPASS', cutoff: 0.7 }],
      { row: 1, param: 'amount', depth: 20.0 }, { row: 2, param: 'mix', depth: 0.4 }, { row: 2, param: 'frequency', depth: 40.0, shape: 'square', speed: 4.0, phase: 0 }),
    'dream eater': T('DREAM EATER', 'Fifth-up halo, soft echoes and a slow drift. Handle speeds the drift into a shimmer.',
      [{ effect: 'SAMPLE' }, { effect: 'HARMONY', 'dry-level': 0.8, pitch: 1.5 }, { effect: 'DELAY', time: 0.45, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.15, 'wet-level': 0.35, 'dry-level': 1.0, echo: 0.5, 'cross-feed': 0.6, balance: 0.5 }, { effect: 'REVERB', 'dry-level': 0.85, 'wet-level': 0.5, time: 0.9, 'spring-mix': 0.0, 'highpass-cutoff': 0.2 }],
      { target: 'lfo', param: 'speed', depth: 5.0 }, { row: 3, param: 'wet-level', depth: 0.3 }, { row: 2, param: 'lowpass-cutoff', depth: 0.2, shape: 'sine', speed: 0.3, phase: 0 }),
    'lo-fi tape': T('LO-FI TAPE', 'Warm saturation, rolled-off top and tape wow. Handle darkens the tone, shake adds crunch.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.08 }, { effect: 'DIST', amount: 3.0, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.05, mix: 0.35 }, { effect: 'HARMONY', 'dry-level': 0.0, pitch: 1.0 }, { effect: 'LOWPASS', cutoff: 0.55 }],
      { row: 4, param: 'cutoff', depth: -0.35 }, { row: 2, param: 'amount', depth: 8.0 }, { row: 3, param: 'pitch', depth: 0.01, shape: 'sine', speed: 0.6, phase: 0 }),
    'house music': T('HOUSE FILTER', 'Mid push, filter sweep and a quarter-note echo. Handle opens the filter, shake throws the echo.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.03 }, { effect: 'EQUALISER', CUTOFF: 0.55, Q: 0.5, GAIN: 0.25 }, { effect: 'LOWPASS', cutoff: 0.5 }, { effect: 'DELAY', time: 0.25, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.2, 'wet-level': 0.2, 'dry-level': 1.0, echo: 0.35, 'cross-feed': 0.3, balance: 0.5 }],
      { row: 3, param: 'cutoff', depth: 0.4 }, { row: 4, param: 'wet-level', depth: 0.35 }, { row: 3, param: 'cutoff', depth: 0.1, shape: 'sine', speed: 2.0, phase: 0 }),
    'dj booth': T('ECHO THROW', 'Clean channel with an echo on tap. Push the handle to close the filter, shake to throw the echo.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.02 }, { effect: 'DELAY', time: 0.242, 'lowpass-cutoff': 0.55, 'highpass-cutoff': 0.2, 'wet-level': 0.3, 'dry-level': 1.0, echo: 0.45, 'cross-feed': 0.15, balance: 0.5 }, { effect: 'LOWPASS', cutoff: 0.95 }],
      { row: 3, param: 'cutoff', depth: -0.8 }, { row: 2, param: 'echo', depth: 0.4 }, null),
    'hip-hop': T('VINYL SOUL', 'Warm record voice: low-mid warmth, light saturation and a soft top. Handle ages the record, shake swells the warmth.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.05 }, { effect: 'EQUALISER', CUTOFF: 0.3, Q: 0.3, GAIN: 0.25 }, { effect: 'DIST', amount: 6.0, 'lowpass-cutoff': 0.55, 'highpass-cutoff': 0.1, mix: 0.15 }, { effect: 'LOWPASS', cutoff: 0.8 }],
      { row: 4, param: 'cutoff', depth: -0.4 }, { row: 2, param: 'GAIN', depth: 0.4 }, { row: 4, param: 'cutoff', depth: 0.02, shape: 'sine', speed: 0.56, phase: 0 }),
    'techno': T('PRESSURE DROP', 'Heavy low end and controlled saturation with a beat-rate filter pulse (130 bpm). Handle drives the saturation, shake slams it.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.04 }, { effect: 'EQUALISER', CUTOFF: 0.2, Q: 0.4, GAIN: 0.3 }, { effect: 'DIST', amount: 10.0, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.08, mix: 0.25 }, { effect: 'LOWPASS', cutoff: 0.85 }],
      { row: 3, param: 'mix', depth: 0.55 }, { row: 3, param: 'amount', depth: 25.0 }, { row: 4, param: 'cutoff', depth: 0.08, shape: 'sine', speed: 2.17, phase: 0 }),
    'eurodance': T('HANDS UP', 'A body that pumps on every beat (140 bpm), presence and a little drive. Handle brings in 8th echoes, shake fires up the drive.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.1 }, { effect: 'EQUALISER', CUTOFF: 0.35, Q: 0.25, GAIN: 0.0 }, { effect: 'EQUALISER', CUTOFF: 0.7, Q: 0.4, GAIN: 0.25 }, { effect: 'DIST', amount: 4.0, 'lowpass-cutoff': 0.8, 'highpass-cutoff': 0.2, mix: 0.1 }, { effect: 'DELAY', time: 0.214, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.35, 'wet-level': 0.18, 'dry-level': 1.0, echo: 0.3, 'cross-feed': 0.4, balance: 0.5 }],
      { row: 5, param: 'wet-level', depth: 0.45 }, { row: 4, param: 'mix', depth: 0.4 }, { row: 2, param: 'GAIN', depth: 0.35, shape: 'sawtooth', speed: 2.33, phase: 0 }),
    'broken radio': T('BROKEN RADIO', 'Thin, distorted and filtered, with the sample left clean at the end like the guide\'s example. Handle tunes the filter, shake overloads it.',
      [{ effect: 'HIGHPASS', cutoff: 0.35 }, { effect: 'DIST', amount: 8.0, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.2, mix: 0.7 }, { effect: 'LOWPASS', cutoff: 0.4 }, { effect: 'SAMPLE' }],
      { row: 2, param: 'cutoff', depth: 0.5 }, { row: 1, param: 'amount', depth: 25.0 }, { row: 0, param: 'cutoff', depth: 0.1, shape: 'random', speed: 6.0, phase: 0 })
  };
  // Starter architectures: a signal-path idea to build on. Same format as TEMPLATES.
  const ARCHITECTURES = {
    'vocal space': T('VOCAL SPACE', 'Filter, then a room, then a soft echo. Handle opens the room, shake throws the echo.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.06 }, { effect: 'LOWPASS', cutoff: 0.75 }, { effect: 'REVERB', 'dry-level': 0.9, 'wet-level': 0.4, time: 0.75, 'spring-mix': 0.0, 'highpass-cutoff': 0.1 }, { effect: 'DELAY', time: 0.32, 'lowpass-cutoff': 0.55, 'highpass-cutoff': 0.15, 'wet-level': 0.22, 'dry-level': 1.0, echo: 0.3, 'cross-feed': 0.2, balance: 0.5 }],
      { row: 3, param: 'wet-level', depth: 0.4 }, { row: 4, param: 'echo', depth: 0.4 }, null),
    'dark transmission': T('DARK TRANSMISSION', 'Drive into a closed filter and a long echo. Handle opens the filter, shake overloads it.',
      [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 10.0, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.15, mix: 0.55 }, { effect: 'LOWPASS', cutoff: 0.35 }, { effect: 'DELAY', time: 0.38, 'lowpass-cutoff': 0.4, 'highpass-cutoff': 0.2, 'wet-level': 0.3, 'dry-level': 1.0, echo: 0.45, 'cross-feed': 0.4, balance: 0.5 }],
      { row: 2, param: 'cutoff', depth: 0.45 }, { row: 1, param: 'amount', depth: 20.0 }, { row: 2, param: 'cutoff', depth: 0.06, shape: 'sine', speed: 0.25, phase: 0 }),
    'dub chamber': T('DUB CHAMBER', 'Dark echoes into a springy room, warmed by a touch of drive. Handle feeds the echo, shake floods the room.',
      [{ effect: 'SAMPLE' }, { effect: 'DELAY', time: 0.5, 'lowpass-cutoff': 0.35, 'highpass-cutoff': 0.25, 'wet-level': 0.35, 'dry-level': 1.0, echo: 0.6, 'cross-feed': 0.5, balance: 0.5 }, { effect: 'REVERB', 'dry-level': 0.9, 'wet-level': 0.35, time: 0.8, 'spring-mix': 0.4, 'highpass-cutoff': 0.2 }, { effect: 'DIST', amount: 2.5, 'lowpass-cutoff': 0.65, 'highpass-cutoff': 0.05, mix: 0.3 }],
      { row: 1, param: 'echo', depth: 0.3 }, { row: 2, param: 'wet-level', depth: 0.5 }, { row: 1, param: 'lowpass-cutoff', depth: 0.1, shape: 'sine', speed: 0.2, phase: 0 }),
    'industrial voice': T('INDUSTRIAL VOICE', 'Heavy drive, band-limited, then a pulsing ring mod. Handle cranks the drive, shake slams the ring mod in.',
      [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 18.0, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.1, mix: 0.65 }, { effect: 'HIGHPASS', cutoff: 0.12 }, { effect: 'LOWPASS', cutoff: 0.6 }, { effect: 'RING', frequency: 90.0, mix: 0.25 }],
      { row: 1, param: 'amount', depth: 20.0 }, { row: 4, param: 'mix', depth: 0.5 }, { row: 4, param: 'frequency', depth: 40.0, shape: 'square', speed: 2.0, phase: 0 }),
    'dream eater': T('DREAM EATER', 'A slowly detuned double (the mic\'s closest thing to chorus), a wide room, soft echoes. Handle opens the room, shake throws the echo.',
      [{ effect: 'SAMPLE' }, { effect: 'HARMONY', 'dry-level': 0.85, pitch: 1.0 }, { effect: 'REVERB', 'dry-level': 0.85, 'wet-level': 0.45, time: 0.9, 'spring-mix': 0.0, 'highpass-cutoff': 0.15 }, { effect: 'DELAY', time: 0.42, 'lowpass-cutoff': 0.45, 'highpass-cutoff': 0.2, 'wet-level': 0.28, 'dry-level': 1.0, echo: 0.4, 'cross-feed': 0.5, balance: 0.5 }],
      { row: 2, param: 'wet-level', depth: 0.4 }, { row: 3, param: 'echo', depth: 0.4 }, { row: 1, param: 'pitch', depth: 0.015, shape: 'sine', speed: 0.4, phase: 0 })
  };
  function architecturePreset(key) {
    const t = ARCHITECTURES[key]; if (!t) return null;
    const p = { name: t.name, comment: t.comment, list: clone(t.list) };
    if (t.handle) p.handle = clone(t.handle); if (t.shake) p.shake = clone(t.shake); if (t.lfo) p.lfo = clone(t.lfo);
    return p;
  }
  function templatePreset(key) {
    const t = TEMPLATES[key]; if (!t) return null;
    const p = { name: t.name, comment: t.comment, list: clone(t.list) };
    if (t.handle) p.handle = clone(t.handle); if (t.shake) p.shake = clone(t.shake); if (t.lfo) p.lfo = clone(t.lfo);
    return p;
  }

  // Copy a slot with fresh block ids so the two slots never share references.
  function copySlot(src, i, chainOnly) {
    const s = clone(src), map = {};
    s.chain.forEach(b => { const n = uid(); map[b.id] = n; b.id = n; });
    for (const k of ['handle', 'shake', 'lfo']) if (s[k].ref) s[k].ref = map[s[k].ref] || null;
    if (chainOnly) { s.handle = Object.assign(emptyMod(), { target: 'row' }); s.shake = emptyMod(); s.lfo = newSlot(i).lfo; }
    return s;
  }

  return {
    REGISTRY, ORDER, CATEGORIES, LFO_SHAPES, LFO_SPEED, LFO_PHASE, LFO_TARGET_DEPTH, PLAYMODES, STORAGE,
    NAME_MAX, PRESET_NAME_MAX, COMMENT_MAX,
    newPack, newSlot, newBlock, canAdd, liveChain, rowOf, blockOf, emitsParam, modTargets, modRoom, settle,
    buildPreset, buildConfig, serialize, validate, FEEDBACK, feedbackReport, feedbackSafe, storage, parseWav, zip, crc32,
    slotFromPreset, TEMPLATES, templatePreset, ARCHITECTURES, architecturePreset, MISSING, copySlot, ascii, roundTo, clone, uid
  };
});
