// Nola Drift Offline Loopset · sample-rate conversion to 48 kHz.
// Kaiser-windowed sinc interpolation with a polyphase table. Good quality, no dependencies.

function bessel0(x) {
  let sum = 1, term = 1, k = 1;
  const q = (x / 2) ** 2;
  while (term > 1e-12 * sum) { term *= q / (k * k); sum += term; k++; }
  return sum;
}

const tables = new Map();
function kernel(fc, half, phases, beta) {
  const key = `${fc}|${half}|${phases}`;
  if (tables.has(key)) return tables.get(key);
  const taps = 2 * half, t = new Float32Array((phases + 1) * taps), i0b = bessel0(beta);
  for (let p = 0; p <= phases; p++) {
    const frac = p / phases;
    let sum = 0;
    for (let k = 0; k < taps; k++) {
      const x = k - (half - 1) - frac;           // distance from the output point, in input samples
      const r = x / half;
      const win = Math.abs(r) >= 1 ? 0 : bessel0(beta * Math.sqrt(1 - r * r)) / i0b;
      const s = x === 0 ? 1 : Math.sin(Math.PI * fc * x) / (Math.PI * fc * x);
      t[p * taps + k] = fc * s * win; sum += t[p * taps + k];
    }
    for (let k = 0; k < taps; k++) t[p * taps + k] /= sum; // unity gain at DC
  }
  const out = { t, taps };
  tables.set(key, out);
  return out;
}

/** Converts one channel from `fromRate` to `toRate`. Returns a new Float32Array. */
export function resampleChannel(input, fromRate, toRate, onProgress) {
  if (fromRate === toRate) return Float32Array.from(input);
  const ratio = toRate / fromRate, fc = 0.97 * Math.min(1, ratio);
  const half = Math.ceil(24 / Math.min(1, ratio)), phases = 1024;
  const { t, taps } = kernel(fc, half, phases, 8.6);
  const n = Math.max(1, Math.round(input.length * ratio)), out = new Float32Array(n), last = input.length - 1;
  const step = fromRate / toRate;
  for (let j = 0; j < n; j++) {
    const pos = j * step, i = Math.floor(pos), frac = pos - i;
    const row = Math.round(frac * phases) * taps, start = i - (half - 1);
    let acc = 0;
    if (start >= 0 && start + taps - 1 <= last) {
      for (let k = 0; k < taps; k++) acc += input[start + k] * t[row + k];
    } else {
      for (let k = 0; k < taps; k++) { const s = start + k; if (s >= 0 && s <= last) acc += input[s] * t[row + k]; }
    }
    out[j] = acc;
    if (onProgress && (j & 0xffff) === 0) onProgress(j / n);
  }
  return out;
}

export function resampleChannels(channels, fromRate, toRate, onProgress) {
  return channels.map((c, i) => resampleChannel(c, fromRate, toRate,
    onProgress && ((p) => onProgress((i + p) / channels.length))));
}
