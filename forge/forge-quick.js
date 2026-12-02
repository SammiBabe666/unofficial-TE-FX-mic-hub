/* ND CUSTOM FX FORGE 2.0 · quick forge
 * Turns friendly choices (personality, components, performance, a few sliders) into a real
 * EP-2350 slot built from the documented blocks in forge-core.js. Personalities are recipes,
 * not hardware features: every choice ends up as ordinary block parameters, and every
 * substitution is reported in `notes` so the user can see exactly what was written.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge-core.js'));
  else root.NDQuick = factory(root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';
  const PERSONALITIES = {
    warm: 'a little gentle drive and a softened top end',
    dark: 'a low lowpass cutoff; with modulation, an octave-down shadow voice',
    metallic: 'a ring modulator and the reverb\'s spring',
    dreamlike: 'a fifth-up halo voice and a longer room',
    distorted: 'heavy drive',
    spacious: 'a bigger room and an echo',
    glitchy: 'a fast random lfo on the filter (the mic has no glitch block)'
  };
  const COMPONENTS = {
    reverb: 'REVERB', delay: 'DELAY', distortion: 'DIST', filter: 'LOWPASS + HIGHPASS',
    modulation: 'HARMONY with an lfo (the mic has no chorus block: a detuned double is the closest)'
  };
  const PERFORMANCE = {
    handleUp: 'handle increases intensity', handleDown: 'handle decreases intensity',
    shakeUp: 'shake increases intensity', lfo: 'lfo movement'
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const R = F.REGISTRY;
  const put = (b, k, v) => { const p = R[b.effect].params[k]; b.params[k] = F.roundTo(cl(v, p.min, p.max), p.step); };

  // opts: { personality:[], components:[], perf:[], intensity, space, tone, drive, motion } (sliders 0..1)
  function build(opts, slotIndex) {
    const P = new Set(opts.personality || []), C = new Set(opts.components || []), Q = new Set(opts.perf || []);
    const I = cl(opts.intensity ?? 0.6, 0, 1), sp = cl(opts.space ?? 0.5, 0, 1), tone = cl(opts.tone ?? 0.5, 0, 1), drv = cl(opts.drive ?? 0.4, 0, 1), mot = cl(opts.motion ?? 0.4, 0, 1);
    const notes = [], conflicts = [];
    const need = (c, why) => { if (!C.has(c)) { C.add(c); notes.push(`${why} added ${c === 'filter' ? 'a filter' : c}.`); } };
    if (P.has('dark') || P.has('warm') || P.has('glitchy')) need('filter', P.has('dark') ? '"dark"' : P.has('warm') ? '"warm"' : '"glitchy"');
    if (P.has('warm') || P.has('distorted')) need('distortion', P.has('distorted') ? '"distorted"' : '"warm"');
    if (P.has('dreamlike')) { need('reverb', '"dreamlike"'); need('modulation', '"dreamlike"'); }
    if (P.has('spacious')) { need('reverb', '"spacious"'); need('delay', '"spacious"'); }
    if (P.has('metallic')) need('reverb', '"metallic"');
    if (!C.size && !P.size) { C.add('reverb'); notes.push('nothing chosen yet, so it starts with a reverb.'); }
    if (C.has('modulation')) notes.push('"modulation": the ep–2350 has no chorus block, so this is a HARMONY voice with an lfo on its pitch.');
    if (P.has('glitchy')) notes.push('"glitchy": there\'s no glitch or stutter block, so a fast random lfo chops the filter instead.');

    const slot = F.newSlot(slotIndex || 0), chain = slot.chain; // starts with SAMPLE
    const add = e => { const b = F.newBlock(e); chain.push(b); return b; };
    const by = {};
    if (C.has('filter')) { by.hp = add('HIGHPASS'); put(by.hp, 'cutoff', lerp(0.02, 0.18, tone) * (P.has('metallic') ? 1.4 : 1)); }
    if (C.has('distortion')) {
      by.dist = add('DIST');
      const heavy = P.has('distorted');
      put(by.dist, 'amount', heavy ? lerp(10, 30, drv) * lerp(0.6, 1, I) : lerp(1.5, 8, drv) * lerp(0.5, 1, I));
      put(by.dist, 'lowpass-cutoff', lerp(0.4, 0.85, tone)); put(by.dist, 'highpass-cutoff', 0.05);
      put(by.dist, 'mix', heavy ? lerp(0.45, 0.8, I) : lerp(0.2, 0.45, I));
    }
    if (C.has('modulation')) {
      by.harm = add('HARMONY');
      const pitch = P.has('dreamlike') ? 1.5 : P.has('dark') ? 0.5 : 1.0;
      put(by.harm, 'pitch', pitch); put(by.harm, 'dry-level', pitch === 1.0 ? 0.85 : 0.7);
      if (pitch === 0.5) notes.push('"dark" with modulation: the harmony voice sits an octave down.');
      if (pitch === 1.5) notes.push('"dreamlike" with modulation: the harmony voice sits a fifth up.');
    }
    if (P.has('metallic')) { by.ring = add('RING'); put(by.ring, 'frequency', lerp(300, 1200, tone)); put(by.ring, 'mix', lerp(0.12, 0.35, I)); }
    if (C.has('filter')) { by.lp = add('LOWPASS'); put(by.lp, 'cutoff', P.has('dark') ? lerp(0.22, 0.5, tone) : lerp(0.45, 0.92, tone)); }
    if (C.has('delay')) {
      by.dly = add('DELAY');
      put(by.dly, 'time', lerp(0.22, 0.6, sp)); put(by.dly, 'lowpass-cutoff', lerp(0.3, 0.7, tone)); put(by.dly, 'highpass-cutoff', 0.15);
      put(by.dly, 'wet-level', lerp(0.12, 0.4, sp) * lerp(0.6, 1, I)); put(by.dly, 'dry-level', 1.0); put(by.dly, 'echo', lerp(0.2, 0.6, sp));
      put(by.dly, 'cross-feed', 0.3); put(by.dly, 'balance', 0.5);
    }
    if (C.has('reverb')) {
      by.rev = add('REVERB');
      put(by.rev, 'dry-level', 0.9); put(by.rev, 'wet-level', lerp(0.15, 0.55, sp) * lerp(0.6, 1, I));
      put(by.rev, 'time', lerp(0.45, 0.9, sp) + (P.has('dreamlike') ? 0.08 : 0)); put(by.rev, 'spring-mix', P.has('metallic') ? 0.6 : 0.0); put(by.rev, 'highpass-cutoff', 0.1);
    }

    // performance: the handle moves the "main" thing, shake the next one
    const pick = list => list.map(([k, param]) => by[k] && { b: by[k], param }).find(Boolean) || null;
    const main = pick(P.has('distorted') ? [['dist', 'amount'], ['rev', 'wet-level'], ['lp', 'cutoff']] :
      [['rev', 'wet-level'], ['lp', 'cutoff'], ['dist', 'amount'], ['dly', 'wet-level'], ['ring', 'mix'], ['harm', 'dry-level']]);
    if (Q.has('handleUp') && Q.has('handleDown')) conflicts.push('the handle can only push in one direction, so it increases intensity. untick one to choose.');
    if ((Q.has('handleUp') || Q.has('handleDown')) && main) {
      const down = Q.has('handleDown') && !Q.has('handleUp');
      Object.assign(slot.handle, { on: true, target: 'row', ref: main.b.id, param: main.param, invert: down });
      slot.handle.amount = F.roundTo(F.modRoom(slot, 'handle').max * 0.85, R[main.b.effect].params[main.param].step);
      if (!slot.handle.amount) { slot.handle.invert = !down; slot.handle.amount = F.roundTo(F.modRoom(slot, 'handle').max * 0.85, R[main.b.effect].params[main.param].step); conflicts.push(`${main.b.effect} ${main.param} was already at its limit, so the handle moves it the other way.`); }
    }
    if (Q.has('shakeUp')) {
      const s = pick([['ring', 'mix'], ['dist', 'amount'], ['dly', 'echo'], ['rev', 'wet-level'], ['lp', 'cutoff'], ['harm', 'dry-level']].filter(([k, p]) => !(main && by[k] === main.b && p === main.param))) || main;
      if (s) { Object.assign(slot.shake, { on: true, ref: s.b.id, param: s.param, invert: false }); slot.shake.amount = F.roundTo(F.modRoom(slot, 'shake').max * 0.7, R[s.b.effect].params[s.param].step); }
    }
    if (Q.has('lfo') || P.has('glitchy') || C.has('modulation')) {
      if (P.has('glitchy') && !Q.has('lfo')) notes.push('"glitchy" switched the lfo on.');
      let t = P.has('glitchy') && by.lp ? { b: by.lp, param: 'cutoff', shape: 'random', speed: lerp(4, 8, mot) }
        : by.harm ? { b: by.harm, param: 'pitch', shape: 'sine', speed: lerp(0.15, 1.5, mot), fixed: 0.015 }
        : by.lp ? { b: by.lp, param: 'cutoff', shape: 'sine', speed: lerp(0.1, 3, mot) }
        : by.rev ? { b: by.rev, param: 'wet-level', shape: 'sine', speed: lerp(0.1, 2, mot) }
        : by.dly ? { b: by.dly, param: 'dry-level', shape: 'square', speed: lerp(0.5, 4, mot) }
        : by.dist ? { b: by.dist, param: 'mix', shape: 'sine', speed: lerp(0.1, 3, mot) } : null;
      if (t) {
        Object.assign(slot.lfo, { on: true, ref: t.b.id, param: t.param, shape: t.shape, speed: F.roundTo(t.speed, F.LFO_SPEED.step) });
        const room = F.modRoom(slot, 'lfo').max;
        slot.lfo.depth = F.roundTo(t.fixed ? Math.min(t.fixed, room) : room * lerp(0.25, 0.6, I), R[t.b.effect].params[t.param].step);
        if (!slot.lfo.depth) { slot.lfo.on = false; conflicts.push(`the lfo has no room to move ${t.b.effect} ${t.param} at this setting.`); }
      }
    }

    const words = [...P].slice(0, 2);
    slot.name = F.ascii((words.length ? words.join(' ') : [...C][0] || 'quick fx').toUpperCase(), F.PRESET_NAME_MAX);
    const parts = [`Quick Forge: ${chain.map(b => b.effect).join(' > ')}.`];
    if (slot.handle.on) parts.push(`Handle ${slot.handle.invert ? 'lowers' : 'raises'} ${F.blockOf(slot, slot.handle.ref).effect} ${slot.handle.param}.`);
    if (slot.shake.on) parts.push(`Shake hits ${F.blockOf(slot, slot.shake.ref).effect} ${slot.shake.param}.`);
    if (slot.lfo.on) parts.push(`LFO ${slot.lfo.shape} on ${F.blockOf(slot, slot.lfo.ref).effect} ${slot.lfo.param}.`);
    slot.comment = F.ascii(parts.join(' '), F.COMMENT_MAX);
    F.settle(slot);
    slot.quick = { personality: [...P].filter(x => PERSONALITIES[x]), components: [...(opts.components || [])], perf: [...Q], intensity: I, space: sp, tone, drive: drv, motion: mot };
    return { slot, notes, conflicts };
  }
  return { build, PERSONALITIES, COMPONENTS, PERFORMANCE };
});
