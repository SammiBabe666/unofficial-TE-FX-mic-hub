// Nola Drift Ring Ritual · tempo detection.
// Onset envelope -> autocorrelation with harmonic weighting -> fine comb search.
// Looks at up to 60 seconds from the middle of the track.

const ENV_RATE_TARGET = 11025;

function onsetEnvelope(mono, sampleRate) {
  const dec = Math.max(1, Math.floor(sampleRate / ENV_RATE_TARGET)), rate = sampleRate / dec;
  const n = Math.floor(mono.length / dec), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < dec; k++) s += mono[i * dec + k]; x[i] = s / dec; }
  const hop = 64, win = 512, frames = Math.max(0, Math.floor((n - win) / hop));
  const low = new Float32Array(frames), high = new Float32Array(frames);
  let lp = 0;
  for (let f = 0; f < frames; f++) {
    let el = 0, eh = 0, prev = x[f * hop];
    for (let k = 0; k < win; k++) {
      const v = x[f * hop + k];
      lp += 0.08 * (v - lp);                 // rough low band (kick, bass)
      el += lp * lp;
      const d = v - prev; prev = v; eh += d * d; // rough high band (hats, snares, transients)
    }
    low[f] = Math.log1p(1000 * el / win); high[f] = Math.log1p(1000 * eh / win);
  }
  const env = new Float32Array(frames);
  for (let f = 1; f < frames; f++) env[f] = Math.max(0, low[f] - low[f - 1]) + Math.max(0, high[f] - high[f - 1]);
  let mean = 0; for (const v of env) mean += v; mean /= frames || 1;
  for (let f = 0; f < frames; f++) env[f] = Math.max(0, env[f] - mean);
  return { env, fps: rate / hop };
}

const at = (a, i) => { const k = Math.floor(i), f = i - k; return k + 1 < a.length ? a[k] * (1 - f) + a[k + 1] * f : 0; };

function autocorr(env, maxLag) {
  const ac = new Float32Array(maxLag + 2);
  for (let l = 0; l <= maxLag + 1; l++) { let s = 0; for (let i = 0; i + l < env.length; i++) s += env[i] * env[i + l]; ac[l] = s / (env.length - l || 1); }
  return ac;
}

function combScore(env, fps, bpm) {
  const period = fps * 60 / bpm, phases = 24;
  let best = 0;
  for (let p = 0; p < phases; p++) {
    let s = 0, n = 0;
    for (let t = (p / phases) * period; t < env.length - 1; t += period) { s += at(env, t); n++; }
    if (n) best = Math.max(best, s / n);
  }
  return best;
}

/**
 * Returns the detected tempo in BPM (two decimals), or throws when no beat is found.
 * channels: Float32Array per channel. Prefers tempos around 80..160.
 */
export function detectBpm(channels, sampleRate) {
  const len = channels[0].length, take = Math.min(len, 60 * sampleRate), from = Math.floor((len - take) / 2);
  const mono = new Float32Array(take);
  for (const c of channels) for (let i = 0; i < take; i++) mono[i] += c[from + i] / channels.length;
  const { env, fps } = onsetEnvelope(mono, sampleRate);
  if (env.length < fps * 4) throw new Error('not enough audio to find a beat');
  let energy = 0; for (const v of env) energy += v;
  if (energy < 1e-6) throw new Error('couldn’t hear a steady beat');

  const maxLag = Math.ceil(fps * 60 / 40 * 4), ac = autocorr(env, maxLag);
  let best = 0, bestScore = -Infinity;
  for (let bpm = 60; bpm <= 200; bpm += 0.1) {
    const lag = fps * 60 / bpm;
    let s = at(ac, lag) + 0.5 * at(ac, 2 * lag) + 0.25 * at(ac, 4 * lag) + 0.25 * at(ac, lag / 2);
    s *= Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2); // gentle preference for the middle tempos
    if (s > bestScore) { bestScore = s; best = bpm; }
  }
  if (!(bestScore > 0)) throw new Error('couldn’t hear a steady beat');

  // refine on the comb, then settle on a clean number when it's within reach
  let fine = best, fineScore = -Infinity;
  for (let bpm = best * 0.985; bpm <= best * 1.015; bpm += 0.01) {
    const s = combScore(env, fps, bpm);
    if (s > fineScore) { fineScore = s; fine = bpm; }
  }
  const whole = Math.round(fine);
  if (Math.abs(fine - whole) < 0.12) fine = whole;
  return Math.round(fine * 100) / 100;
}
