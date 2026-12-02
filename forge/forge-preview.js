/* ND CUSTOM FX FORGE 2.0 · audition
 * A Web Audio sketch of one slot, so you can hear roughly where a build is going.
 * It is NOT the EP-2350's DSP: teenage engineering doesn't publish its algorithms or what the
 * 0–1 values mean in hertz or seconds, so every mapping here is a guess, and the page says so.
 * Blocks that can't be sketched honestly (HARMONY's pitch shift, SSB, BUS routing) are passed
 * through untouched and listed as "not simulated" — never faked.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge-core.js'));
  else root.NDPreview = factory(root.NDForge);
})(typeof self !== 'undefined' ? self : this, function (F) {
  'use strict';
  const R = F.REGISTRY;
  const hz = v => 20 * Math.pow(1000, Math.min(1, Math.max(0, v)));   // 0–1 → 20 Hz–20 kHz (assumed curve)
  const STATUS = {
    LOWPASS: ['approx', 'filter cutoff mapped 20 Hz–20 kHz (the mic\'s curve isn\'t published)'],
    HIGHPASS: ['approx', 'filter cutoff mapped 20 Hz–20 kHz (the mic\'s curve isn\'t published)'],
    EQUALISER: ['approx', 'one bell band; width and gain mapped by ear'],
    DIST: ['approx', 'a generic soft-clip drive with its two filters and mix'],
    DELAY: ['approx', 'time, echo, filters and levels; cross-feed and balance not simulated'],
    REVERB: ['approx', 'a generated room; spring mix not simulated'],
    RING: ['approx', 'true ring modulation with a sine carrier'],
    SAMPLE: ['approx', 'your audio stands in for the mic input; the grey-button sound isn\'t played'],
    HARMONY: ['not', 'pitch shifting isn\'t simulated: you hear the chain without it'],
    SSB: ['not', 'frequency shifting isn\'t simulated: you hear the chain without it']
  };
  const shapeAt = (shape, ph, seed) => {
    const p = ((ph % 1) + 1) % 1;
    if (shape === 'square') return p < 0.5 ? 1 : -1;
    if (shape === 'sawtooth') return 1 - 2 * p;
    if (shape === 'random') { const i = Math.floor(ph); const x = Math.sin((i + seed) * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }
    return Math.sin(p * 2 * Math.PI);
  };

  class Audition {
    constructor() { this.ctx = null; this.src = null; this.buf = null; this.stream = null; this.mode = 'fx'; this.handle = 0; this.shakeUntil = 0; this.slot = null; this.nodes = []; this.raf = 0; this.ph = 0; this.last = 0; }
    ensure() {
      if (this.ctx) return this.ctx;
      const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('this browser has no Web Audio.');
      const ctx = this.ctx = new C();
      this.out = ctx.createGain(); this.out.gain.value = 0.8;
      this.limit = ctx.createDynamicsCompressor(); this.limit.threshold.value = -6; this.limit.ratio.value = 20; // protects ears from runaway echo
      this.dry = ctx.createGain(); this.wet = ctx.createGain(); this.inp = ctx.createGain();
      this.dry.connect(this.out); this.wet.connect(this.out); this.out.connect(this.limit); this.limit.connect(ctx.destination);
      this.inp.connect(this.dry); this.setMode(this.mode);
      return ctx;
    }
    async loadArrayBuffer(ab) { const ctx = this.ensure(); this.buf = await ctx.decodeAudioData(ab.slice(0)); }
    async loadUrl(url) { const r = await fetch(url); if (!r.ok) throw new Error('couldn\'t fetch that sound'); await this.loadArrayBuffer(await r.arrayBuffer()); }
    async useMic() {
      const ctx = this.ensure(); this.stop();
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      this.src = ctx.createMediaStreamSource(this.stream); this.src.connect(this.inp); await ctx.resume(); this.rebuild(); this.loop();
    }
    async play() {
      const ctx = this.ensure(); if (!this.buf) throw new Error('choose a sound first');
      this.stop(); const s = ctx.createBufferSource(); s.buffer = this.buf; s.loop = true; s.connect(this.inp); s.start(); this.src = s;
      await ctx.resume(); this.rebuild(); this.loop();
    }
    stop() {
      if (this.src) { try { this.src.stop && this.src.stop(); } catch (_) {} try { this.src.disconnect(); } catch (_) {} this.src = null; }
      if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
      cancelAnimationFrame(this.raf); this.raf = 0;
    }
    get playing() { return !!this.src; }
    setMode(m) { this.mode = m; if (!this.ctx) return; const t = this.ctx.currentTime; this.dry.gain.setTargetAtTime(m === 'dry' ? 1 : 0, t, 0.02); this.wet.gain.setTargetAtTime(m === 'dry' ? 0 : 1, t, 0.02); }
    setSlot(slot) { this.slot = F.clone(slot); if (this.playing) this.rebuild(); }
    setHandle(p) { this.handle = Math.min(1, Math.max(0, p)); }
    shake() { this.shakeUntil = (this.ctx ? this.ctx.currentTime : 0) + 0.35; }
    // what each block in the slot will sound like here
    report(slot) {
      const live = F.liveChain(slot || this.slot || { chain: [] });
      const rows = live.map(b => ({ effect: b.effect, status: STATUS[b.effect][0], note: STATUS[b.effect][1] }));
      if ((slot || this.slot) && (slot || this.slot).routing && live.some(b => b.bus)) rows.push({ effect: 'BUS', status: 'not', note: 'parallel BUS routing isn\'t simulated: everything plays in series' });
      return rows;
    }
    rebuild() {
      const ctx = this.ctx; if (!ctx) return;
      this.nodes.forEach(n => n.kill()); this.nodes = [];
      try { this.inp.disconnect(); } catch (_) {} this.inp.connect(this.dry);
      let prev = this.inp;
      for (const b of this.slot ? F.liveChain(this.slot) : []) { const n = this.block(b); prev.connect(n.input); prev = n.output; this.nodes.push(n); }
      prev.connect(this.wet); this.apply();
    }
    block(b) {
      const ctx = this.ctx, P = b.params, G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
      const input = G(1), output = G(1), killers = [], n = { id: b.id, effect: b.effect, input, output, set: () => {}, kill: () => { killers.forEach(k => { try { k(); } catch (_) {} }); try { input.disconnect(); output.disconnect(); } catch (_) {} } };
      const filt = (type, v) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz(v); return f; };
      switch (b.effect) {
        case 'LOWPASS': case 'HIGHPASS': {
          const f = filt(b.effect.toLowerCase(), P.cutoff); input.connect(f); f.connect(output);
          n.set = (k, v) => f.frequency.setTargetAtTime(hz(v), ctx.currentTime, 0.01); break;
        }
        case 'EQUALISER': {
          const f = ctx.createBiquadFilter(); f.type = 'peaking'; input.connect(f); f.connect(output);
          n.set = (k, v) => { if (k === 'CUTOFF') f.frequency.setTargetAtTime(hz(v), ctx.currentTime, 0.01); if (k === 'Q') f.Q.value = 0.3 + (1 - v) * 9.7; if (k === 'GAIN') f.gain.setTargetAtTime(v * 15, ctx.currentTime, 0.01); };
          ['CUTOFF', 'Q', 'GAIN'].forEach(k => n.set(k, P[k])); break;
        }
        case 'DIST': {
          const hp = filt('highpass', P['highpass-cutoff']), sh = ctx.createWaveShaper(), lp = filt('lowpass', P['lowpass-cutoff']), wet = G(P.mix), dry = G(1 - P.mix);
          sh.oversample = '2x'; let lastK = -1;
          const curve = k => { if (Math.abs(k - lastK) < 0.25) return; lastK = k; const c = new Float32Array(1024), d = 1 + k; for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(d * x) / Math.tanh(d); } sh.curve = c; };
          curve(P.amount); input.connect(hp); hp.connect(sh); sh.connect(lp); lp.connect(wet); wet.connect(output); input.connect(dry); dry.connect(output);
          n.set = (k, v) => { if (k === 'amount') curve(v); if (k === 'mix') { wet.gain.value = v; dry.gain.value = 1 - v; } if (k === 'lowpass-cutoff') lp.frequency.value = hz(v); if (k === 'highpass-cutoff') hp.frequency.value = hz(v); }; break;
        }
        case 'DELAY': {
          const d = ctx.createDelay(1.5), lp = filt('lowpass', P['lowpass-cutoff']), hp = filt('highpass', P['highpass-cutoff']), fb = G(P.echo * 0.92), wet = G(P['wet-level']), dry = G(P['dry-level']);
          d.delayTime.value = Math.max(0.005, P.time); input.connect(d); d.connect(lp); lp.connect(hp); hp.connect(wet); wet.connect(output); hp.connect(fb); fb.connect(d); input.connect(dry); dry.connect(output);
          n.set = (k, v) => { const t = ctx.currentTime; if (k === 'time') d.delayTime.setTargetAtTime(Math.max(0.005, v), t, 0.05); if (k === 'echo') fb.gain.value = v * 0.92; if (k === 'wet-level') wet.gain.value = v; if (k === 'dry-level') dry.gain.value = v; if (k === 'lowpass-cutoff') lp.frequency.value = hz(v); if (k === 'highpass-cutoff') hp.frequency.value = hz(v); };
          killers.push(() => fb.disconnect()); break;
        }
        case 'REVERB': {
          const cv = ctx.createConvolver(), hp = filt('highpass', P['highpass-cutoff']), wet = G(P['wet-level']), dry = G(P['dry-level']); let lastT = -1;
          const ir = t => { if (Math.abs(t - lastT) < 0.05) return; lastT = t; const len = Math.floor(ctx.sampleRate * (0.25 + t * 4.5)), buf = ctx.createBuffer(2, len, ctx.sampleRate);
            for (let c = 0; c < 2; c++) { const a = buf.getChannelData(c); for (let i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5 + (1 - t) * 3); } cv.buffer = buf; };
          ir(P.time); input.connect(hp); hp.connect(cv); cv.connect(wet); wet.connect(output); input.connect(dry); dry.connect(output);
          n.set = (k, v) => { if (k === 'time') ir(v); if (k === 'wet-level') wet.gain.value = v; if (k === 'dry-level') dry.gain.value = v; if (k === 'highpass-cutoff') hp.frequency.value = hz(v); }; break;
        }
        case 'RING': {
          const rm = G(0), osc = ctx.createOscillator(), wet = G(P.mix), dry = G(1 - P.mix);
          osc.frequency.value = P.frequency; osc.connect(rm.gain); osc.start(); input.connect(rm); rm.connect(wet); wet.connect(output); input.connect(dry); dry.connect(output);
          n.set = (k, v) => { if (k === 'frequency') osc.frequency.setTargetAtTime(v, ctx.currentTime, 0.01); if (k === 'mix') { wet.gain.value = v; dry.gain.value = 1 - v; } };
          killers.push(() => osc.stop()); break;
        }
        default: input.connect(output); // SAMPLE, HARMONY, SSB: pass through (see STATUS)
      }
      return n;
    }
    // modulation: handle + shake + lfo on top of the base values, like the mic
    apply(dt) {
      const s = this.slot; if (!s || !this.ctx) return;
      const vals = new Map(), add = (ref, param, d) => { const b = F.blockOf(s, ref); if (!b || !(param in b.params)) return; const k = ref + '|' + param; const p = R[b.effect].params[param]; vals.set(k, Math.min(p.max, Math.max(p.min, (vals.has(k) ? vals.get(k) : b.params[param]) + d))); };
      const h = s.handle, k = s.shake, l = s.lfo;
      let speed = l.speed;
      if (h.on && h.target === 'lfo') speed += h.amount * this.handle;
      else if (h.on && h.ref && h.param) add(h.ref, h.param, (h.invert ? -1 : 1) * h.amount * this.handle);
      if (k.on && k.ref && k.param && this.ctx.currentTime < this.shakeUntil) add(k.ref, k.param, (k.invert ? -1 : 1) * k.amount);
      if (l.on && l.ref && l.param && l.depth) { this.ph += (dt || 0) * speed; add(l.ref, l.param, l.depth * shapeAt(l.shape, this.ph, 7)); }
      for (const n of this.nodes) { const b = F.blockOf(s, n.id); if (!b) continue; for (const p of Object.keys(b.params)) { const v = vals.get(b.id + '|' + p); n.set(p, v === undefined ? b.params[p] : v); } }
    }
    loop() { const tick = now => { if (!this.playing) return; const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; this.last = now; this.apply(dt); this.raf = requestAnimationFrame(tick); }; this.last = 0; this.raf = requestAnimationFrame(tick); }
  }
  return { Audition, STATUS, hz };
});
