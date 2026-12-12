/* ND CUSTOM FX FORGE 2.5 · signal chain engine
 * A signal chain is one orange-button preset seen as a journey: the EP-2350 really does run the
 * effects of a preset in series, top to bottom (config.json "list"). This file adds no effects and
 * no parameters of its own: every hardware module is a forge-core block, edited, settled, built and
 * validated by forge-core, and every import goes through forge-repair. The only things it adds are
 * "conceptual stages" (chorus, bit-crush, glitch, tremolo), which the mic doesn't have as blocks.
 * They are drawn in the design, never written into a config, and each one says how to get close
 * with real blocks (forge-core's MISSING list) and can be translated into them on request.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge-core.js'), require('./forge-repair.js'));
  else root.NDChain = factory(root.NDForge, root.NDRepair);
})(typeof self !== 'undefined' ? self : this, function (F, RP) {
  'use strict';
  const R = F.REGISTRY;
  const FORMAT = 'nd-signal-chain', SCHEMA = 1, VERSION = '2.5';
  // name/description/tag are design notes; the exported preset name is still F.PRESET_NAME_MAX plain text.
  // modules and chains are file-safety caps for imports, not hardware limits (the guide gives no chain length).
  const LIM = { name: 40, description: 300, tag: 32, modules: 24, chains: 200, fileBytes: 2 * 1024 * 1024 };
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const CTRL = /[\u0000-\u001F\u007F​-‏‪-‮⁠-⁩﻿]/g;
  const text = (v, max) => typeof v === 'string' ? v.replace(CTRL, ' ').replace(/ {2,}/g, ' ').trim().slice(0, max) : '';
  const mtext = (v, max) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁠-⁩﻿]/g, ' ').trim().slice(0, max) : '';
  const newId = () => 'ch' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------------------------------------------------------------- library
  // Sound-design categories. Each hardware block can sit in more than one.
  const CATS = [
    ['dist', 'distortion & saturation', 'drive, grit and warmth'],
    ['filter', 'filtering & tone', 'which frequencies get through'],
    ['delay', 'delay & echo', 'repeats in time'],
    ['reverb', 'reverb & space', 'the room around the sound'],
    ['mod', 'modulation & movement', 'sound that moves on its own'],
    ['texture', 'texture & noise', 'metal, crunch and grain'],
    ['vocal', 'vocal processing', 'shaping the voice itself'],
    ['experimental', 'experimental & atmospheric', 'inharmonic, uncanny, strange'],
    ['source', 'source · sample playback', 'what the grey button plays']
  ];
  // Creative purpose of each documented block. Names, parameters and ranges stay in forge-core.
  const FX_INFO = {
    DIST: { cats: ['dist', 'texture'], kind: 'distortion', purpose: 'Adds teeth: warm saturation at low amounts, a crushed industrial roar at high ones.' },
    LOWPASS: { cats: ['filter'], kind: 'filter', purpose: 'Pushes the sound into the distance: muffled, underwater, behind a wall.' },
    HIGHPASS: { cats: ['filter', 'vocal'], kind: 'filter', purpose: 'Strips the body away: thin radio, telephone and broadcast voices.' },
    EQUALISER: { cats: ['filter', 'vocal'], kind: 'tone', purpose: 'One bell band to push chest, presence or a nasal honk, or to carve one out.' },
    DELAY: { cats: ['delay'], kind: 'echo', purpose: 'Throws words back at you: slapback, dub tails, rhythmic repeats.' },
    REVERB: { cats: ['reverb'], kind: 'space', purpose: 'Builds the room: a closet, a cathedral, or a metallic spring tank.' },
    HARMONY: { cats: ['vocal', 'mod'], kind: 'pitch', purpose: 'A second voice under or over yours: octave-down shadows, fifth halos, slow detune.' },
    RING: { cats: ['texture', 'experimental'], kind: 'ring mod', purpose: 'Metal and wobble: slow tremble at low frequencies, robotic clang at high ones.' },
    SSB: { cats: ['experimental', 'vocal'], kind: 'frequency shift', purpose: 'Bends every frequency the same distance: uncanny, alien, slightly wrong.' },
    SAMPLE: { cats: ['source'], kind: 'source', purpose: 'Where the grey button\'s sound joins the path. Effects after it process the sample too.' }
  };
  // The four things people look for that aren't blocks on the mic. Their "closest route" text is forge-core's MISSING list.
  const MISS = Object.fromEntries(F.MISSING);
  const CONCEPTS = {
    chorus: { name: 'CHORUS', cats: ['mod'], kind: 'conceptual · movement', purpose: 'A doubled, shimmering voice that never sits still.', route: MISS['chorus'] },
    bitcrush: { name: 'BIT-CRUSH', cats: ['texture'], kind: 'conceptual · texture', purpose: 'Digital grain and lost resolution: broken toys, dead consoles.', route: MISS['bit-crushing / lo-fi'] },
    glitch: { name: 'GLITCH', cats: ['experimental'], kind: 'conceptual · stutter', purpose: 'Chopped, skipping, malfunctioning transmission.', route: MISS['glitch / stutter'] },
    tremolo: { name: 'TREMOLO', cats: ['mod'], kind: 'conceptual · pump', purpose: 'Volume that pulses: a heartbeat, a sidechain pump.', route: MISS['tremolo / pump'] }
  };
  const LIBRARY = [
    ...F.ORDER.map(e => ({ key: e, kind: 'fx', name: e, desc: R[e].desc, purpose: FX_INFO[e].purpose, cats: FX_INFO[e].cats, label: FX_INFO[e].kind, once: !!R[e].once })),
    ...Object.entries(CONCEPTS).map(([k, c]) => ({ key: 'concept:' + k, kind: 'concept', name: c.name, desc: 'Not an EP-2350 block. Closest hardware route: ' + c.route, purpose: c.purpose, cats: c.cats, label: c.kind, once: true }))
  ];
  const TAGS = ['witch house', 'dark ambient', 'industrial', 'gothic', 'lo-fi', 'dream pop', 'house', 'techno', 'drum & bass', 'hip-hop', 'vocal', 'broadcast', 'atmospheric', 'aggressive', 'rhythmic', 'experimental', 'other'];

  // ---------------------------------------------------------------- model
  const isConcept = b => !!(b && b.concept);
  const conceptBlock = key => ({ id: F.uid(), concept: key, on: true });
  // The hardware view of a slot: the same objects, with conceptual stages left out.
  // forge-core's functions only ever see this view, so they never meet a block they don't know.
  const hw = slot => Object.assign({}, slot, { chain: slot.chain.filter(b => !isConcept(b)) });
  function newChain() {
    const now = Date.now();
    return { id: newId(), savedId: null, name: '', description: '', tag: '', created: now, updated: now, from: null, slot: F.newSlot(0) };
  }
  const settle = ch => F.settle(hw(ch.slot));
  const info = b => isConcept(b) ? CONCEPTS[b.concept] : FX_INFO[b.effect];
  const labelOf = b => isConcept(b) ? CONCEPTS[b.concept].name : b.effect;

  function canAdd(ch, key) {
    if (ch.slot.chain.length >= LIM.modules) return { ok: false, why: `a chain holds up to ${LIM.modules} modules here.` };
    if (key.startsWith('concept:')) {
      const k = key.slice(8); if (!CONCEPTS[k]) return { ok: false, why: 'unknown conceptual stage' };
      if (ch.slot.chain.some(b => b.concept === k)) return { ok: false, why: `${CONCEPTS[k].name} is already in this chain.` };
      return { ok: true };
    }
    return F.canAdd(hw(ch.slot), key);
  }
  function add(ch, key, at) {
    const c = canAdd(ch, key); if (!c.ok) return c;
    const b = key.startsWith('concept:') ? conceptBlock(key.slice(8)) : F.newBlock(key);
    const i = at == null ? ch.slot.chain.length : Math.max(0, Math.min(at, ch.slot.chain.length));
    ch.slot.chain.splice(i, 0, b); settle(ch);
    return { ok: true, id: b.id };
  }
  const find = (ch, id) => ch.slot.chain.findIndex(b => b.id === id);
  function duplicate(ch, id) {
    const i = find(ch, id), b = ch.slot.chain[i];
    if (!b) return { ok: false, why: 'no such module' };
    if (isConcept(b)) return { ok: false, why: 'a conceptual stage appears once per chain.' };
    if (R[b.effect].once) return { ok: false, why: `${b.effect} can only be used once per chain (ep–2350 guide).` };
    if (ch.slot.chain.length >= LIM.modules) return { ok: false, why: `a chain holds up to ${LIM.modules} modules here.` };
    const c = F.clone(b); c.id = F.uid(); ch.slot.chain.splice(i + 1, 0, c); settle(ch);
    return { ok: true, id: c.id };
  }
  function remove(ch, id) { const i = find(ch, id); if (i < 0) return []; ch.slot.chain.splice(i, 1); return settle(ch); }
  function move(ch, from, to) {
    const L = ch.slot.chain; if (from < 0 || from >= L.length || to < 0 || to >= L.length || from === to) return false;
    const [b] = L.splice(from, 1); L.splice(to, 0, b); settle(ch); return true;
  }
  function setOn(ch, id, on) { const b = ch.slot.chain[find(ch, id)]; if (!b) return []; b.on = !!on; return settle(ch); }
  // same clamping and rounding as the Forge's sliders: the registry's range and step
  function setParam(ch, id, k, v) {
    const b = ch.slot.chain[find(ch, id)]; if (!b || isConcept(b)) return null;
    const p = R[b.effect].params[k]; if (!p || !isNum(+v)) return null;
    b.params[k] = F.roundTo(Math.min(p.max, Math.max(p.min, +v)), p.step); settle(ch);
    return b.params[k];
  }
  function resetModule(ch, id) {
    const b = ch.slot.chain[find(ch, id)]; if (!b || isConcept(b)) return;
    for (const [k, p] of Object.entries(R[b.effect].params)) b.params[k] = p.def; settle(ch);
  }
  function reset(ch) { ch.slot = F.newSlot(0); ch.from = null; }

  // ---------------------------------------------------------------- translate a conceptual stage
  // Replaces it with real blocks at the same place, following forge-core's MISSING advice.
  // Refuses (and says why) when the hardware can't take it, e.g. the one lfo is already in use.
  function translate(ch, id) {
    const i = find(ch, id), b = ch.slot.chain[i];
    if (!b || !isConcept(b)) return { ok: false, why: 'not a conceptual stage' };
    const s = ch.slot, view = hw(s), notes = [];
    const lfoFree = !s.lfo.on;
    const lfoBusy = () => ({ ok: false, why: `${CONCEPTS[b.concept].name} needs the lfo, and this chain's lfo is already moving ${s.lfo.param ? (F.blockOf(view, s.lfo.ref) || {}).effect + ' ' + s.lfo.param : 'something'}. the mic has one lfo per preset: switch it off first, or keep this stage as a concept.` });
    const put = blocks => { s.chain.splice(i, 1, ...blocks); };
    if (b.concept === 'chorus') {
      if (!F.canAdd(view, 'HARMONY').ok) return { ok: false, why: 'chorus is built from HARMONY, and this chain already has its one HARMONY block.' };
      if (!lfoFree) return lfoBusy();
      const h = F.newBlock('HARMONY'); h.params['dry-level'] = 0.85; h.params.pitch = 1.0; put([h]);
      Object.assign(s.lfo, { on: true, ref: h.id, param: 'pitch', depth: 0.015, shape: 'sine', speed: 0.4 });
      notes.push('added HARMONY at pitch 1.0 (a copy at the same pitch) with a slow sine lfo of ±0.015 on its pitch: a detuned double.');
    } else if (b.concept === 'bitcrush') {
      const l = F.newBlock('LOWPASS'); l.params.cutoff = 0.35;
      // a chain that already distorts is pushed harder instead of getting a second DIST: two distortions in a row
      // amplify the same signal twice, which no published pack does (FX Stability Guard rule GN-DIST-STACK)
      const have = view.chain.find(x => x.effect === 'DIST');
      if (have) {
        const was = { amount: have.params.amount, lp: have.params['lowpass-cutoff'] };
        have.params.amount = Math.max(have.params.amount, 20.0); have.params['lowpass-cutoff'] = Math.min(have.params['lowpass-cutoff'], 0.5);
        put([l]);
        notes.push(`this chain already has a DIST, so instead of adding a second one (two distortions in a row is something no pack has played on the mic) its amount went ${was.amount} → ${have.params.amount} and its lowpass ${was.lp} → ${have.params['lowpass-cutoff']}, into a new LOWPASS at 0.35: crunch with the top rolled off. it isn't real bit reduction, which the mic doesn't do.`);
      } else {
        const d = F.newBlock('DIST'); Object.assign(d.params, { amount: 20.0, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.1, mix: 0.5 });
        put([d, l]);
        notes.push('added heavy DIST (amount 20, mix 0.5) into a LOWPASS at 0.35: crunch with the top rolled off. it isn\'t real bit reduction, which the mic doesn\'t do.');
      }
    } else if (b.concept === 'glitch') {
      if (!lfoFree) return lfoBusy();
      const l = F.newBlock('LOWPASS'); l.params.cutoff = 0.5; put([l]);
      Object.assign(s.lfo, { on: true, ref: l.id, param: 'cutoff', depth: 0.35, shape: 'square', speed: 6.0 });
      notes.push('added a LOWPASS at 0.5 with a fast square lfo (6 per second, ±0.35) on its cutoff: the sound flips between open and choked.');
    } else if (b.concept === 'tremolo') {
      if (!lfoFree) return lfoBusy();
      let t = view.chain.find(x => x.effect === 'REVERB' || x.effect === 'DELAY');
      if (!t) { t = F.newBlock('REVERB'); Object.assign(t.params, { 'dry-level': 0.7, 'wet-level': 0.2, time: 0.4, 'spring-mix': 0.0, 'highpass-cutoff': 0.2 }); put([t]); notes.push('added a short REVERB (dry 0.7, wet 0.2) to carry the pulse.'); }
      else { s.chain.splice(i, 1); if (t.params['dry-level'] > 0.7) { notes.push(`${t.effect} dry level was ${t.params['dry-level']}: lowered to 0.7 so the lfo has room to swing.`); t.params['dry-level'] = 0.7; } }
      Object.assign(s.lfo, { on: true, ref: t.id, param: 'dry-level', depth: 0.3, shape: 'square', speed: 4.0 });
      notes.push(`a square lfo (4 per second, ±0.3) now pumps the ${t.effect} dry level.`);
    }
    settle(ch);
    return { ok: true, notes };
  }

  // ---------------------------------------------------------------- build & check
  const CLEAN = pos => ({ pos, name: 'CLEAN SIGNAL', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } });
  const presetName = ch => (F.ascii(ch.name, F.PRESET_NAME_MAX).trim() || 'SIGNAL CHAIN').toUpperCase();
  function presetOf(ch, pos) {
    const v = hw(ch.slot); v.name = presetName(ch); v.comment = F.ascii(ch.description || '', F.COMMENT_MAX);
    F.settle(v);
    return F.buildPreset(v, pos || 0);
  }
  const STATES = {
    compatible: { label: 'compatible', say: 'passes every check the browser can run against the EP-2350 guide.' },
    attention: { label: 'needs attention', say: 'exportable, but something in the design is left out or unfinished. read the notes.' },
    conceptual: { label: 'conceptual only', say: 'a creative design: it uses stages the mic doesn\'t have, so it can\'t be exported as a hardware effect as drawn.' },
    invalid: { label: 'invalid', say: 'the hardware part breaks the mic\'s rules, so it can\'t be exported safely.' }
  };
  function check(ch) {
    settle(ch);
    const s = ch.slot, reasons = [];
    const R2 = (level, msg) => reasons.push({ level, msg });
    const live = s.chain.filter(b => b.on && !isConcept(b)), concepts = s.chain.filter(b => b.on && isConcept(b));
    const offFx = s.chain.filter(b => !b.on && !isConcept(b)), offC = s.chain.filter(b => !b.on && isConcept(b));
    let preset = null, presetText = null, errors = 0;
    if (!live.length) { R2('error', 'no hardware modules are switched on: there\'s nothing the mic could run.'); errors++; }
    else {
      preset = presetOf(ch, 0);
      const cfg = { name: 'SIGNAL CHAIN CHECK', presets: [preset, CLEAN(1), CLEAN(2), CLEAN(3)] };
      const v = F.validate(F.serialize(cfg));
      for (const e of v.errors) if (!/^slot 0[234]/.test(e.where)) { R2('error', (e.where.startsWith('slot 01') ? e.where.replace(/^slot 01 ?/, '').replace(/^row /, 'hardware row ') + (e.where === 'slot 01' ? '' : ': ') : '') + e.msg); errors++; }
      for (const w of v.warnings) if (w.where === 'slot 01') R2(/handle does nothing/.test(w.msg) ? 'info' : 'warn', /handle does nothing/.test(w.msg) ? 'the handle does nothing in this chain. that\'s allowed: it just won\'t change the sound.' : w.msg);
      presetText = F.serialize(preset);
    }
    for (const b of offFx) R2('warn', `${b.effect} is bypassed: it stays in the design but is left out of the exported effect.`);
    for (const b of offC) R2('info', `${CONCEPTS[b.concept].name} (conceptual) is bypassed, so it doesn't stop the export.`);
    const v = hw(s);
    for (const kind of ['handle', 'shake', 'lfo']) {
      const m = s[kind]; if (!m.on) continue;
      const written = preset && preset[kind];
      if (written) continue;
      if (kind === 'handle' && m.target === 'lfo') R2('warn', 'the handle is set to lfo speed, but the lfo is off: the handle is left out of the export.');
      else { const b = F.blockOf(v, m.ref); R2('warn', `${kind} is switched on but ${!b ? 'has no target' : !b.on ? `points at ${b.effect}, which is bypassed` : (kind === 'lfo' ? !m.depth : !m.amount) ? 'its depth is 0' : 'has nothing to move'}: it's left out of the export.`); }
    }
    if (s.routing && live.some(b => b.bus)) R2('warn', 'uses BUS routing from the Forge\'s advanced editor (parallel paths). it\'s written into the export, but this designer draws the chain in series. edit routing in the advanced editor.');
    for (const b of concepts) R2('concept', `${CONCEPTS[b.concept].name} is a conceptual stage: the EP-2350 has no ${CONCEPTS[b.concept].name.toLowerCase()} block. closest hardware route: ${CONCEPTS[b.concept].route}`);
    const state = errors ? 'invalid' : concepts.length ? 'conceptual' : reasons.some(r => r.level === 'warn') ? 'attention' : 'compatible';
    return {
      state, label: STATES[state].label, say: STATES[state].say, reasons,
      exportable: state === 'compatible' || state === 'attention',
      // conceptual chains: is the hardware part valid on its own? (shown, and exportable only on request)
      hardwareOnly: state === 'conceptual' && !errors && !!preset,
      preset, presetText, hardware: live.map(b => b.effect), concepts: concepts.map(b => b.concept), bypassed: [...offFx, ...offC].map(labelOf)
    };
  }

  // ---------------------------------------------------------------- packs from chains
  // Up to four exportable chains become the four orange-button slots; empty slots are a clean voice
  // (a bare SAMPLE block, the same "CLEAN SIGNAL" preset that ships in the Techno collection).
  function pack(chains, name) {
    const problems = [], presets = [];
    chains.slice(0, 4).forEach((ch, i) => {
      const c = check(ch);
      if (!c.exportable) problems.push(`${ch.name || 'untitled chain'} is ${c.label}: ${(c.reasons.find(r => r.level === 'error' || r.level === 'concept') || {}).msg || c.say}`);
      else presets.push(Object.assign(presetOf(ch, i), { pos: i }));
    });
    if (chains.length > 4) problems.push('a pack holds four effects; chains after the fourth were not used.');
    const filled = presets.length;
    while (presets.length < 4) presets.push(CLEAN(presets.length));
    presets.forEach((p, i) => { p.pos = i; });
    const config = { name: (F.ascii(name || '', F.NAME_MAX).trim() || 'MY SIGNAL CHAINS').toUpperCase(), presets };
    const textOut = F.serialize(config), v = F.validate(textOut);
    return { ok: !problems.length && v.ok && filled > 0, problems, filled, config, text: textOut, validation: v };
  }

  // ---------------------------------------------------------------- recipes (nd-signal-chain, schema 1)
  function toRecipe(ch) {
    const s = ch.slot, idx = id => { const i = s.chain.findIndex(b => b.id === id); return i < 0 ? null : i; };
    const c = check(ch);
    const out = {
      name: ch.name || '', description: ch.description || '', tag: ch.tag || '',
      created: new Date(ch.created || Date.now()).toISOString(), updated: new Date(ch.updated || Date.now()).toISOString(),
      from: ch.from ? { kind: ch.from.kind, title: ch.from.title || '' } : null,
      modules: s.chain.map(b => {
        if (isConcept(b)) return { concept: b.concept, on: !!b.on };
        const m = { effect: b.effect, on: !!b.on, params: F.clone(b.params) };
        if (R[b.effect].sample) m.tone = !!b.tone;
        if (s.routing && (b.bus === 1 || b.bus === 2)) m.bus = b.bus;
        return m;
      }),
      controls: {
        handle: { on: !!s.handle.on, target: s.handle.target === 'lfo' ? 'lfo' : 'module', module: s.handle.target === 'lfo' ? null : idx(s.handle.ref), param: s.handle.target === 'lfo' ? 'speed' : s.handle.param, depth: s.handle.amount, invert: !!s.handle.invert },
        shake: { on: !!s.shake.on, module: idx(s.shake.ref), param: s.shake.param, depth: s.shake.amount, invert: !!s.shake.invert },
        lfo: { on: !!s.lfo.on, module: idx(s.lfo.ref), param: s.lfo.param, depth: s.lfo.depth, shape: s.lfo.shape, speed: s.lfo.speed }
      },
      // informational: recomputed on every import, never trusted from a file
      compatibility: { state: c.state, hardwareTested: false, checkedBy: 'browser validation against the EP-2350 guide' }
    };
    if (c.exportable) out.ep2350Preset = c.preset;
    return out;
  }
  function envelope(chains, note) {
    return { format: FORMAT, schemaVersion: SCHEMA, app: 'ND Custom FX Forge ' + VERSION + ' · Signal Chain Designer', exported: new Date().toISOString(),
      note: note || 'Signal chain recipes. Import them in the Signal Chain Designer (forge 2.5). "ep2350Preset" is the exact effect the designer would export; it is checked again on import. Nothing here has been tested on hardware unless you test it.',
      chains: chains.map(toRecipe) };
  }
  const recipeText = (chains, note) => JSON.stringify(envelope(chains, note), null, 2) + '\n';

  // One recipe chain → an editable chain. Unknown effects or conceptual stages reject the chain
  // (with the reason): nothing is dropped silently. Values the Forge would correct are listed.
  function fromRecipeChain(c, n) {
    const where = `chain ${n + 1}`;
    if (!isObj(c)) return { rejected: { name: where, reasons: ['not a chain object'] } };
    const name = text(c.name, LIM.name) || 'imported chain', reasons = [];
    const mods = Array.isArray(c.modules) ? c.modules : null;
    if (!mods || !mods.length) return { rejected: { name, reasons: ['it has no modules'] } };
    if (mods.length > LIM.modules) return { rejected: { name, reasons: [`it has ${mods.length} modules; this designer opens up to ${LIM.modules}`] } };
    const seen = new Set(), fx = [], fxIndex = [];
    mods.forEach((m, i) => {
      if (!isObj(m)) return reasons.push(`module ${i + 1} isn't a module object`);
      if ('concept' in m) { if (!CONCEPTS[m.concept]) reasons.push(`module ${i + 1}: "${text(String(m.concept), 24)}" isn't a conceptual stage this designer knows`); else if (seen.has('c:' + m.concept)) reasons.push(`module ${i + 1}: ${CONCEPTS[m.concept].name} appears twice`); seen.add('c:' + m.concept); return; }
      const e = typeof m.effect === 'string' ? (R[m.effect] ? m.effect : R[m.effect.toUpperCase()] ? m.effect.toUpperCase() : null) : null;
      if (!e) return reasons.push(`module ${i + 1}: "${text(String(m.effect), 24)}" isn't one of the ten documented EP-2350 effects`);
      if (R[e].once && seen.has(e)) return reasons.push(`module ${i + 1}: ${e} can only be used once per chain (ep–2350 guide)`);
      seen.add(e); fxIndex[i] = fx.length; fx.push(Object.assign({ i, e }, { m }));
    });
    if (reasons.length) return { rejected: { name, reasons } };
    // hand the hardware modules to the Forge's own importer as one effect
    const list = fx.map(({ e, m }) => {
      const o = { effect: e };
      if (!R[e].sample || m.tone) for (const [k, v] of Object.entries(isObj(m.params) ? m.params : {})) o[k] = v;
      if (m.bus === 1 || m.bus === 2) o.BUS = m.bus;
      return o;
    });
    const pr = { name: F.ascii(name, F.PRESET_NAME_MAX).toUpperCase() || 'SIGNAL CHAIN', list };
    const ctl = isObj(c.controls) ? c.controls : {}, changes = [];
    for (const kind of ['handle', 'shake', 'lfo']) {
      const m = ctl[kind]; if (!isObj(m) || !m.on) continue;
      if (kind === 'handle' && m.target === 'lfo') { pr.handle = { target: 'lfo', param: 'speed', depth: m.depth }; continue; }
      const r = Number.isInteger(m.module) ? fxIndex[m.module] : undefined;
      if (r === undefined) { changes.push({ where: kind, after: '(off)', why: `it pointed at module ${isNum(m.module) ? m.module + 1 : '?'}, which isn't a hardware module.` }); continue; }
      const depth = isNum(m.depth) ? (m.invert && kind !== 'lfo' ? -Math.abs(m.depth) : m.depth) : 0;
      pr[kind] = Object.assign({ row: r, param: m.param, depth }, kind === 'lfo' ? { shape: m.shape, speed: m.speed, phase: 0 } : {});
    }
    let imp;
    try { imp = RP.importText(JSON.stringify(pr), name); } catch (e) { return { rejected: { name, reasons: [e.message] } }; }
    const slot = imp.pack.slots[0];
    changes.push(...imp.changes.map(x => Object.assign({}, x, { where: x.where.replace(/^slot 01 ?/, '').replace(/^row (\d+)/, (_, d) => 'hardware row ' + d) || 'chain' })));
    const offset = slot.chain.length - fx.length;
    if (offset !== 0 && offset !== 1) return { rejected: { name, reasons: ['the Forge couldn\'t read every module of this chain'] } };
    const chain = [];
    if (offset === 1) chain.push(slot.chain[0]);
    mods.forEach((m, i) => {
      if ('concept' in m) { const b = conceptBlock(m.concept); b.on = m.on !== false; chain.push(b); return; }
      const b = slot.chain[offset + fxIndex[i]]; b.on = m.on !== false; chain.push(b);
    });
    slot.chain = chain;
    const ch = newChain();
    Object.assign(ch, { name, description: mtext(c.description, LIM.description), tag: text(c.tag, LIM.tag), from: { kind: 'import', title: name }, slot });
    const t0 = Date.parse(c.created); if (isNum(t0)) ch.created = t0;
    settle(ch);
    return { chain: ch, changes };
  }

  // Any file the designer accepts → a preview. Never touches the library itself.
  // { kind, accepted:[{chain, changes, check}], rejected:[{name, reasons}], notes:[] }
  function importText(str, filename) {
    if (typeof str !== 'string') throw new Error('nothing to import');
    if (str.length > LIM.fileBytes) throw new Error('that file is too large to be a chain recipe (2 MB max)');
    let j; try { j = JSON.parse(str.charCodeAt(0) === 0xFEFF ? str.slice(1) : str); } catch (e) { throw new Error('this isn\'t valid JSON, so it can\'t be a chain recipe or a config.json.'); }
    const out = { kind: '', accepted: [], rejected: [], notes: [] };
    const fin = () => { out.accepted.forEach(a => { a.check = check(a.chain); }); return out; };
    if (isObj(j) && j.format === FORMAT) {
      out.kind = 'recipe';
      if (j.schemaVersion !== SCHEMA) out.notes.push(`made with schema ${text(String(j.schemaVersion), 8)}; read as schema ${SCHEMA}.`);
      const list = Array.isArray(j.chains) ? j.chains : [];
      if (!list.length) throw new Error('this recipe file has no chains in it.');
      if (list.length > LIM.chains) out.notes.push(`${list.length} chains found; the first ${LIM.chains} were read.`);
      list.slice(0, LIM.chains).forEach((c, n) => { const r = fromRecipeChain(c, n); r.rejected ? out.rejected.push(r.rejected) : out.accepted.push(r); });
      return fin();
    }
    if (isObj(j) && j.format !== undefined && j.format !== 'nola-fx-share') throw new Error(`this file's format is "${text(String(j.format), 40)}", not a chain recipe.`);
    let cfgText = str, label = filename || 'file';
    if (isObj(j) && j.format === 'nola-fx-share') {
      const cfg = isObj(j.recipe) ? j.recipe.configuration : null;
      if (!isObj(cfg)) throw new Error('this FX Share recipe carries ND FX Maker ids, not a config. open it in FX Share Studio and send it to the Forge first.');
      cfgText = JSON.stringify(cfg); label = (isObj(j.metadata) && text(j.metadata.title, 60)) || label; out.notes.push('read the EP-2350 configuration inside an FX Share recipe.');
    }
    const imp = RP.importText(cfgText, label); // config.json, a single effect, or a forge backup: the Forge's own importer
    out.kind = imp.kind;
    imp.pack.slots.forEach((slot, i) => {
      if (imp.kind === 'effect' && i > 0) return; // a single effect fills slot 01 only
      const live = F.liveChain(slot);
      if (live.length === 1 && live[0].effect === 'SAMPLE' && !slot.handle.on && !slot.shake.on && !slot.lfo.on && imp.kind !== 'effect') {
        if (imp.kind === 'config' || imp.kind === 'backup') out.notes.push(`slot 0${i + 1} (${slot.name}) is a clean voice with no effects, so it isn't a chain to design. left out.`);
        return;
      }
      const ch = newChain();
      Object.assign(ch, { name: text(slot.name, LIM.name) || `slot 0${i + 1}`, description: mtext(slot.comment, LIM.description), from: { kind: 'import', title: imp.title }, slot: F.copySlot(slot, 0) });
      settle(ch);
      const mine = imp.changes.filter(c => c.where.startsWith(`slot 0${i + 1}`) || !/^slot 0/.test(c.where))
        .map(c => Object.assign({}, c, { where: c.where.replace(/^slot 0\d ?/, '').replace(/^row (\d+)/, (_, d) => 'hardware row ' + d) || 'chain' }));
      out.accepted.push({ chain: ch, changes: mine });
    });
    if (!out.accepted.length && !out.rejected.length) throw new Error('there\'s no effect chain in this file to design with.');
    if (imp.kind === 'config' && imp.pack.sampleMode === 'custom') out.notes.push('this config uses custom sounds (1.wav–4.wav). a chain is the effects only: sounds stay with the pack.');
    return fin();
  }

  // ---------------------------------------------------------------- starting points
  function fromPreset(preset, meta) {
    const imp = RP.importText(JSON.stringify(preset), meta && meta.title);
    const ch = newChain();
    Object.assign(ch, { name: text((meta && meta.name) || imp.pack.slots[0].name, LIM.name), description: mtext((meta && meta.description) || preset.comment || '', LIM.description), tag: text(meta && meta.tag, LIM.tag), from: meta && meta.from || null, slot: F.copySlot(imp.pack.slots[0], 0) });
    settle(ch);
    return { chain: ch, changes: imp.changes };
  }
  // Five example chains. The presets are ordinary EP-2350 presets; "concepts" places conceptual
  // stages (Underground Warehouse carries one on purpose, to show the difference).
  const EX = (name, tag, description, list, handle, shake, lfo, concepts) => ({ name, tag, description, preset: Object.assign({ name: name.toUpperCase().slice(0, 24), list }, handle ? { handle } : {}, shake ? { shake } : {}, lfo ? { lfo } : {}), concepts: concepts || [] });
  const EXAMPLES = {
    'haunted-broadcast': EX('Haunted Broadcast', 'broadcast', 'A voice coming through a dying transmitter: thinned, overdriven, muffled, then left to ring in an empty studio. Handle opens the signal, shake overloads it, a random lfo makes it flicker.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.3 }, { effect: 'DIST', amount: 6.0, 'lowpass-cutoff': 0.55, 'highpass-cutoff': 0.2, mix: 0.45 }, { effect: 'LOWPASS', cutoff: 0.5 }, { effect: 'REVERB', 'dry-level': 0.85, 'wet-level': 0.35, time: 0.7, 'spring-mix': 0.3, 'highpass-cutoff': 0.2 }],
      { row: 3, param: 'cutoff', depth: 0.4 }, { row: 2, param: 'amount', depth: 20.0 }, { row: 3, param: 'cutoff', depth: 0.06, shape: 'random', speed: 5.0, phase: 0 }),
    'industrial-cathedral': EX('Industrial Cathedral', 'industrial', 'Machinery in a stone hall: heavy drive, a low ring-mod pulse, a dark echo and a vast room. Handle floods the hall, shake slams the ring mod forward.',
      [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 16.0, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.1, mix: 0.6 }, { effect: 'HIGHPASS', cutoff: 0.1 }, { effect: 'RING', frequency: 70.0, mix: 0.2 }, { effect: 'DELAY', time: 0.4, 'lowpass-cutoff': 0.4, 'highpass-cutoff': 0.2, 'wet-level': 0.25, 'dry-level': 1.0, echo: 0.4, 'cross-feed': 0.4, balance: 0.5 }, { effect: 'REVERB', 'dry-level': 0.8, 'wet-level': 0.5, time: 0.95, 'spring-mix': 0.0, 'highpass-cutoff': 0.2 }],
      { row: 5, param: 'wet-level', depth: 0.4 }, { row: 3, param: 'mix', depth: 0.5 }, { row: 3, param: 'frequency', depth: 30.0, shape: 'square', speed: 2.0, phase: 0 }),
    'dream-transmission': EX('Dream Transmission', 'dream pop', 'Soft and far away: a slowly detuned double (the mic\'s closest thing to chorus), wide echoes and a big soft room. Handle opens the room, shake lengthens the echoes.',
      [{ effect: 'SAMPLE' }, { effect: 'HARMONY', 'dry-level': 0.85, pitch: 1.0 }, { effect: 'HIGHPASS', cutoff: 0.08 }, { effect: 'DELAY', time: 0.42, 'lowpass-cutoff': 0.45, 'highpass-cutoff': 0.2, 'wet-level': 0.3, 'dry-level': 1.0, echo: 0.45, 'cross-feed': 0.6, balance: 0.5 }, { effect: 'REVERB', 'dry-level': 0.85, 'wet-level': 0.5, time: 0.9, 'spring-mix': 0.0, 'highpass-cutoff': 0.15 }],
      { row: 4, param: 'wet-level', depth: 0.4 }, { row: 3, param: 'echo', depth: 0.35 }, { row: 1, param: 'pitch', depth: 0.015, shape: 'sine', speed: 0.4, phase: 0 }),
    'underground-warehouse': EX('Underground Warehouse', 'techno', 'Low-end pressure, drive and a quarter-note echo for a warehouse set, with a tremolo pump drawn in as a concept. The mic has no tremolo block: translate it to pump a dry level with the lfo, or keep it as a note.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.05 }, { effect: 'EQUALISER', CUTOFF: 0.2, Q: 0.4, GAIN: 0.3 }, { effect: 'DIST', amount: 12.0, 'lowpass-cutoff': 0.6, 'highpass-cutoff': 0.08, mix: 0.3 }, { effect: 'LOWPASS', cutoff: 0.8 }, { effect: 'DELAY', time: 0.23, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.3, 'wet-level': 0.2, 'dry-level': 1.0, echo: 0.3, 'cross-feed': 0.3, balance: 0.5 }],
      { row: 3, param: 'mix', depth: 0.5 }, { row: 5, param: 'wet-level', depth: 0.5 }, null, [{ at: 5, key: 'tremolo' }]),
    'ghost-in-the-telephone': EX('Ghost in the Telephone', 'vocal', 'A narrow, degraded line: high and low cut to a telephone band, a nasal push, a little crackle and a flickering mid. Handle thins it further, shake breaks the line up.',
      [{ effect: 'SAMPLE' }, { effect: 'HIGHPASS', cutoff: 0.4 }, { effect: 'LOWPASS', cutoff: 0.45 }, { effect: 'EQUALISER', CUTOFF: 0.6, Q: 0.7, GAIN: 0.4 }, { effect: 'DIST', amount: 4.0, 'lowpass-cutoff': 0.5, 'highpass-cutoff': 0.3, mix: 0.3 }],
      { row: 1, param: 'cutoff', depth: 0.3 }, { row: 4, param: 'amount', depth: 15.0 }, { row: 3, param: 'GAIN', depth: 0.1, shape: 'random', speed: 6.0, phase: 0 })
  };
  function example(key) {
    const x = EXAMPLES[key]; if (!x) return null;
    const { chain } = fromPreset(x.preset, { name: x.name, description: x.description, tag: x.tag, from: { kind: 'example', id: key, title: x.name } });
    // concepts are placed at visual positions after the hardware modules exist
    x.concepts.slice().sort((a, b) => a.at - b.at).forEach(c => chain.slot.chain.splice(c.at, 0, conceptBlock(c.key)));
    settle(chain);
    return chain;
  }

  // ---------------------------------------------------------------- readable summary
  const fmt = v => String(+(+v).toFixed(3));
  function describeMod(s, kind) {
    const m = s[kind], v = hw(s); if (!m.on) return null;
    if (kind === 'handle' && m.target === 'lfo') return s.lfo.on ? `pushing it speeds the lfo up by up to ${fmt(m.amount)}` : null;
    const b = F.blockOf(v, m.ref); if (!b || !m.param) return null;
    if (kind === 'lfo') return m.depth ? `${m.shape} on ${b.effect} ${m.param}, ±${fmt(m.depth)} around ${fmt(b.params[m.param])}, ${fmt(m.speed)} per second` : null;
    if (!m.amount) return null;
    const d = m.invert ? -m.amount : m.amount;
    return `${kind === 'handle' ? 'pushing it' : 'shaking the mic'} ${d < 0 ? 'lowers' : 'raises'} ${b.effect} ${m.param} from ${fmt(b.params[m.param])} to ${fmt(b.params[m.param] + d)}`;
  }
  function moduleLine(b) {
    if (isConcept(b)) return `${CONCEPTS[b.concept].name} [conceptual${b.on ? '' : ', bypassed'}]`;
    const p = R[b.effect].sample && !b.tone ? '' : ' (' + Object.entries(b.params).map(([k, v]) => `${k} ${fmt(v)}`).join(', ') + ')';
    return `${b.effect}${b.on ? '' : ' [bypassed]'}${p}`;
  }
  function summary(ch, url) {
    const c = check(ch), s = ch.slot;
    const L = [`SIGNAL CHAIN · ${(ch.name || 'untitled chain').toUpperCase()}`, `${ch.tag ? ch.tag + ' · ' : ''}${c.label}`];
    if (ch.description) L.push('', ch.description);
    L.push('', 'path (processed in this order):', '  MIC IN', ...s.chain.map((b, i) => `  ${String(i + 1).padStart(2)}. ${moduleLine(b)}`), '  OUT');
    const mods = ['handle', 'shake', 'lfo'].map(k => [k, describeMod(s, k)]).filter(x => x[1]);
    if (mods.length) L.push('', ...mods.map(([k, t]) => `${k}: ${t}`));
    const notes = c.reasons.filter(r => r.level !== 'info');
    if (notes.length) L.push('', 'notes:', ...notes.map(r => '  - ' + r.msg));
    L.push('', 'checked in the browser against the official EP-2350 guide. not tested on hardware unless you have tried it.', 'made with ND Custom FX Forge ' + VERSION + ' · Signal Chain Designer' + (url ? ' · ' + url : ''));
    return L.join('\n') + '\n';
  }

  // ---------------------------------------------------------------- catalog (ND FX Maker) round trip
  const presetKey = p => JSON.stringify((p.list || []).map(x => x)) + '|' + JSON.stringify([p.handle || null, p.shake || null, p.lfo || null, p.trigger || null]);
  // is this chain exactly one of the hub's effects? then ND FX Maker can open it as it is.
  function keyOf(ch) { const c = check(ch); return c.exportable && !c.bypassed.length ? presetKey(c.preset) : null; }
  // built once per page: preset fingerprint → hub effect
  function catalogIndex(CAT) {
    const m = new Map(); if (!CAT || !Array.isArray(CAT.fx)) return m;
    for (const f of CAT.fx) {
      if (f.bad && f.bad.length) continue;
      try { const r = fromCatalog(f); if (r) { const k = keyOf(r.chain); if (k && !m.has(k)) m.set(k, f); } } catch (_) {}
    }
    return m;
  }
  function matchCatalog(ch, CAT, index) { const k = keyOf(ch); return k ? (index || catalogIndex(CAT)).get(k) || null : null; }
  function fromCatalog(f) {
    if (!f || !f.preset || !Array.isArray(f.preset.list) || !f.preset.list.every(x => x && R[x.effect])) return null;
    return fromPreset(Object.assign({}, f.preset, { comment: f.desc }), { name: f.name.replace(/\b\w/g, m => m.toUpperCase()), description: f.desc || '', from: { kind: 'ndfx', id: f.id, title: f.name } });
  }

  // ---------------------------------------------------------------- my signal chains (local library)
  // storage: anything with getItem/setItem (localStorage in the browser, a Map wrapper in tests).
  const KEY = 'nd-chains-v1', SNAP = 'nd-chains-snapshot-v1';
  function library(storage) {
    const read = () => { try { const j = JSON.parse(storage.getItem(KEY) || 'null'); return j && Array.isArray(j.chains) ? j : { v: 1, chains: [] }; } catch (_) { return { v: 1, chains: [] }; } };
    const write = j => { try { storage.setItem(KEY, JSON.stringify(j)); return true; } catch (_) { return false; } };
    const snapshot = why => { try { storage.setItem(SNAP, JSON.stringify({ at: Date.now(), why, lib: read() })); return true; } catch (_) { return false; } };
    const stamp = (c, extra) => Object.assign(F.clone(c), extra);
    return {
      list() { return read().chains.slice().sort((a, b) => b.updated - a.updated); },
      get(id) { return read().chains.find(c => c.id === id) || null; },
      // save a working chain: updates the saved chain it came from, or adds a new one
      save(ch, asNew) {
        const j = read(), now = Date.now();
        const cur = !asNew && ch.savedId ? j.chains.find(c => c.id === ch.savedId) : null;
        let out;
        if (cur) { out = stamp(ch, { id: cur.id, savedId: undefined, created: cur.created, updated: now }); j.chains[j.chains.indexOf(cur)] = out; }
        else { if (j.chains.length >= LIM.chains) return null; out = stamp(ch, { id: newId(), savedId: undefined, created: now, updated: now }); j.chains.push(out); }
        delete out.savedId;
        return write(j) ? out : null;
      },
      rename(id, name) { const j = read(), c = j.chains.find(x => x.id === id); if (!c) return null; c.name = text(name, LIM.name) || c.name; c.updated = Date.now(); return write(j) ? c : null; },
      patch(id, fields) { const j = read(), c = j.chains.find(x => x.id === id); if (!c) return null; if ('description' in fields) c.description = mtext(fields.description, LIM.description); if ('tag' in fields) c.tag = text(fields.tag, LIM.tag); c.updated = Date.now(); return write(j) ? c : null; },
      duplicate(id) { const j = read(), c = j.chains.find(x => x.id === id); if (!c || j.chains.length >= LIM.chains) return null; const d = stamp(c, { id: newId(), name: (c.name + ' copy').slice(0, LIM.name), created: Date.now(), updated: Date.now() }); d.slot = F.copySlot(c.slot, 0); j.chains.push(d); return write(j) ? d : null; },
      remove(id) { snapshot('before deleting a chain'); const j = read(); j.chains = j.chains.filter(c => c.id !== id); return write(j); },
      addMany(chains) { snapshot('before importing chains'); const j = read(), now = Date.now(), added = []; for (const c of chains) { if (j.chains.length >= LIM.chains) break; const n = stamp(c, { id: newId(), created: c.created || now, updated: now }); delete n.savedId; j.chains.push(n); added.push(n); } return write(j) ? added : null; },
      replaceAll(chains) { snapshot('before restoring a backup'); const now = Date.now(); const j = { v: 1, chains: chains.slice(0, LIM.chains).map(c => { const n = stamp(c, { id: newId(), updated: now }); delete n.savedId; return n; }) }; return write(j) ? j.chains : null; },
      snapshotInfo() { try { const s = JSON.parse(storage.getItem(SNAP) || 'null'); return s && s.lib ? { at: s.at, why: s.why, count: s.lib.chains.length } : null; } catch (_) { return null; } },
      restoreSnapshot() { let s; try { s = JSON.parse(storage.getItem(SNAP) || 'null'); } catch (_) { return null; } if (!s || !s.lib) return null; const cur = read(); write(s.lib); try { storage.setItem(SNAP, JSON.stringify({ at: Date.now(), why: 'before restoring the local backup', lib: cur })); } catch (_) {} return s.lib.chains; }
    };
  }

  return {
    FORMAT, SCHEMA, VERSION, LIM, CATS, FX_INFO, CONCEPTS, LIBRARY, TAGS, STATES, EXAMPLES,
    isConcept, hw, newChain, settle, info, labelOf, canAdd, add, duplicate, remove, move, setOn, setParam, resetModule, reset, translate,
    presetOf, presetName, check, pack, CLEAN, toRecipe, envelope, recipeText, importText, fromPreset, example, summary, describeMod, moduleLine,
    matchCatalog, catalogIndex, keyOf, fromCatalog, library, text, mtext
  };
});
