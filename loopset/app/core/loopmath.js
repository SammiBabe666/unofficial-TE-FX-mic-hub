// Nola Drift Offline Loopset · the loop arithmetic.
// Everything here is pure and tested in Node (tests/loopmath.test.mjs).

export const MIN_FILE_SEC = 10;   // shorter files are refused
export const LOOP_MIN_SEC = 5;    // the looper works best with loops of 5..20 seconds
export const LOOP_MAX_SEC = 20;   // longer loops can't be saved
export const MAX_BARS = 999;
const SNAP = 0.05;                // up to 5% of a bar past a whole bar still counts as that bar
const MATCH = 0.02;               // tolerance when trusting a file's own loop/tempo data

export const barSeconds = (bpm, meter) => 60 * meter / bpm;

/** Picks a looper length (in bars) for a track of `bars` bars, each `barSec` seconds long. */
export function chooseLoopBars(bars, barSec) {
  let best = 1, bestCost = Infinity;
  for (let n = 1; n <= bars; n++) {
    const len = n * barSec, inRange = Math.min(LOOP_MAX_SEC, Math.max(LOOP_MIN_SEC, len));
    let cost = len === inRange ? 0 : 10 + 10 * Math.abs(Math.log2(len / inRange)); // stay inside 5..20 s
    if (bars % n !== 0) cost += 1;          // prefer lengths that divide the track evenly
    if (n & (n - 1)) cost += 0.5;           // prefer 1, 2, 4, 8, 16 ...
    cost += Math.abs(Math.log2(len / 10));  // and loops near ten seconds
    if (cost < bestCost) { bestCost = cost; best = n; }
  }
  return best;
}

/** Total bars for a track, and a suggested looper length. `forcedBars` overrides the count. */
export function barsFor(durationSec, bpm, meter, forcedBars) {
  const raw = durationSec * bpm / 60 / meter, whole = Math.floor(raw);
  const counted = Math.max(1, raw - whole <= SNAP ? whole : Math.ceil(raw));
  const bars = Math.min(MAX_BARS, forcedBars ?? counted);
  return { bars, loopBars: chooseLoopBars(bars, barSeconds(bpm, meter)) };
}

/** The best loop length that divides the track evenly and stays in 5..20 s (aiming for ~4 loops). */
function evenLoopBars(bars, barSec) {
  let pick = 0;
  for (let n = 1; n <= bars; n++) {
    const len = n * barSec;
    if (bars % n || len < LOOP_MIN_SEC || len > LOOP_MAX_SEC) continue;
    if (!pick || Math.abs(bars / n - 4) < Math.abs(bars / pick - 4)) pick = n;
  }
  return pick;
}

/**
 * First settings after a file loads.
 * info: parsed WAV (at its final sample rate) with optional bpm / beats / meter / loopStart / loopEnd from the file.
 * detectedBpm: result of tempo detection, used only when the file has no tempo of its own.
 */
export function initialSettings(info, detectedBpm, currentMeter = 4) {
  const sr = info.sampleRate, duration = info.totalSamples / sr;
  const fileBpm = info.bpm > 0 && info.bpm < 1000 ? info.bpm : null;
  const bpm = fileBpm ?? (detectedBpm > 0 ? detectedBpm : 120);
  const source = fileBpm ? 'from file' : detectedBpm > 0 ? 'detected' : 'default';
  const loopSec = info.loopEnd == null ? 0 : (info.loopEnd - (info.loopStart ?? 0)) / sr;
  const loopBeats = fileBpm && loopSec > 0 ? loopSec * fileBpm / 60 : 0;

  // time signature: the file's own, else the current one; switch to the other if the file's beats only fit that
  const first = info.meter === 3 || info.meter === 4 ? info.meter : currentMeter;
  const fits = (m, strict) => {
    if (!fileBpm || !(info.beats > 0) || info.beats % m) return false;
    if (!strict || loopBeats <= 0) return true;
    const bars = Math.round(loopBeats / m);
    return bars >= 1 && Math.abs(loopBeats / m - bars) <= MATCH * bars;
  };
  const meter = [first, 7 - first].find((m) => fits(m, true)) ?? [first, 7 - first].find((m) => fits(m, false)) ?? first;
  const barSec = barSeconds(bpm, meter);

  // total bars: trust the file's beat count when it agrees with the length of the audio
  let forced;
  if (fileBpm && info.beats > 0 && info.beats % meter === 0) {
    const b = info.beats / meter;
    if (Math.abs(b * barSec / duration - 1) <= MATCH) forced = b;
  }
  const { bars, loopBars: suggested } = barsFor(duration, bpm, meter, forced);
  const okLen = (n) => n * barSec >= LOOP_MIN_SEC && n * barSec <= LOOP_MAX_SEC;

  // looper length: the file's own loop if it is a whole number of bars, else an even split, else the suggestion
  let loopBars = 0;
  if (loopSec > 0) {
    const inBars = loopSec / barSec, k = Math.round(inBars);
    if (fileBpm && k >= 1 && k <= bars && Math.abs(inBars - k) <= MATCH * k && okLen(k)) loopBars = k;
    if (!loopBars && !fileBpm) {
      const w = Math.max(1, Math.round(loopSec * bpm / 60 / meter)), implied = w * meter * 60 / loopSec;
      if (Math.abs(implied / bpm - 1) <= 0.1 && w <= bars && okLen(w)) loopBars = w;
    }
  }
  if (!loopBars) loopBars = evenLoopBars(bars, barSec) || suggested;
  return { bpm, baseBpm: bpm, source, meter, bars, loopBars };
}

/** Everything the display and the save button need, from the current settings. */
export function derive({ sampleRate, totalSamples, bpm, meter, bars, loopBars }) {
  const loopSamples = Math.round(loopBars * meter * 60 / bpm * sampleRate);
  const loopSec = loopSamples / sampleRate;
  const even = bars % loopBars === 0;
  const outSamples = even ? (bars / loopBars) * loopSamples : totalSamples;
  const effectiveBpm = loopBars * meter * 60 * sampleRate / loopSamples;
  let warning = null;
  if (loopSec > LOOP_MAX_SEC) warning = { level: 'error', title: 'loop too long', message: `max ${LOOP_MAX_SEC} seconds` };
  else if (loopSec < LOOP_MIN_SEC) warning = { level: 'warn', title: 'loop too short', message: `recommended min ${LOOP_MIN_SEC} seconds` };
  else if (!even) warning = { level: 'warn', title: 'uneven section', message: 'loop will drift' };
  return { loopSamples, loopSec, even, outSamples, outSec: outSamples / sampleRate, effectiveBpm, warning, canSave: loopSec <= LOOP_MAX_SEC && loopSamples >= 1 };
}

// ----- the four controls -----
export const changeBpm = (s, duration, bpm) => ({ ...s, bpm, ...barsFor(duration, bpm, s.meter) });
export const changeMeter = (s, duration, meter) => ({ ...s, meter, ...barsFor(duration, s.bpm, meter) });
export const changeBars = (s, bars) => {
  const b = Math.min(MAX_BARS, Math.max(1, bars));
  return { ...s, bars: b, loopBars: chooseLoopBars(b, barSeconds(s.bpm, s.meter)) };
};
export const changeLoopBars = (s, n) => ({ ...s, loopBars: Math.min(s.bars, Math.max(1, n)) });
// tempo can be halved or doubled once each way from the detected / file tempo
export const MAX_BPM = 999;
export const canHalve = (s) => s.bpm > s.baseBpm / 2 + 1e-9;
export const canDouble = (s) => s.bpm < s.baseBpm * 2 - 1e-9 && s.bpm * 2 <= MAX_BPM;

const SUFFIX = /(_[\d.]+bpm(_\d+-4)?_\d+bars(_loop\d+)?)?\.(wav|wave|aif|aiff|aifc|mp3|flac|ogg|m4a)$/i;
/** my_track.wav -> my_track_120bpm_4bars.wav (an earlier suffix is replaced, not stacked). */
export function outputName(name, effectiveBpm, loopBars) {
  const base = (name || 'output.wav').replace(SUFFIX, '').replace(/[\\/:*?"<>|]+/g, '_') || 'output';
  return `${base}_${Math.round(effectiveBpm)}bpm_${loopBars}bars.wav`;
}
