// Nola Drift Offline Loopset · preview player.
// Plays the prepared audio on a loop so you can hear where the looper will wrap around.
// Output chain: source -> volume -> limiter -> speakers. The limiter keeps the preview from ever clipping hard.

export class Player {
  constructor() {
    this.ctx = null; this.buffer = null; this.src = null;
    this.loopEnd = 0; this.startedAt = 0; this.volume = 0.8; this.onState = () => {};
  }

  ensure() {
    if (this.ctx && this.ctx.state !== 'closed') return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    try { this.ctx = new AC({ sampleRate: 48000, latencyHint: 'playback' }); } catch { this.ctx = new AC(); }
    this.gain = this.ctx.createGain();
    this.gain.gain.value = this.volume;
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.5; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002; this.limiter.release.value = 0.12;
    this.gain.connect(this.limiter).connect(this.ctx.destination);
    // recover if the device sleeps or the output changes underneath us
    this.ctx.onstatechange = () => { if (this.ctx.state === 'interrupted' || this.ctx.state === 'suspended') this.onState(this.playing); };
    return this.ctx;
  }

  load(channels, sampleRate) {
    this.stop();
    const ctx = this.ensure();
    const b = ctx.createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach((c, i) => b.copyToChannel(c, i));
    this.buffer = b;
  }

  unload() { this.stop(); this.buffer = null; }

  setLoop(seconds) {
    this.loopEnd = Math.max(0.05, seconds);
    if (this.src) this.src.loopEnd = this.loopEnd;
  }

  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.gain) this.gain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  get playing() { return !!this.src; }

  async play() {
    if (!this.buffer) return;
    const ctx = this.ensure();
    if (ctx.state !== 'running') await ctx.resume();
    this.stop(true);
    const s = ctx.createBufferSource();
    s.buffer = this.buffer; s.loop = true; s.loopStart = 0; s.loopEnd = this.loopEnd || this.buffer.duration;
    s.connect(this.gain);
    s.start();
    this.src = s; this.startedAt = ctx.currentTime;
    s.onended = () => { if (this.src === s) { this.src = null; this.onState(false); } };
    this.onState(true);
  }

  stop(quiet) {
    if (!this.src) return;
    const s = this.src; this.src = null;
    try { s.stop(); } catch { /* already stopped */ }
    s.disconnect();
    if (!quiet) this.onState(false);
  }

  /** Playhead in seconds within the loop, or -1 when stopped. Audio played past the buffer is silence. */
  position() {
    if (!this.src || !this.ctx) return -1;
    const t = this.ctx.currentTime - this.startedAt, len = this.src.loopEnd || this.buffer.duration;
    return len > 0 ? t % len : 0;
  }
}
