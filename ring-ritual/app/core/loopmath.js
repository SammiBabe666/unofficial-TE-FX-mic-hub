// Nola Drift Ring Ritual · the loop arithmetic.
// Everything here is pure and tested in Node (tests/loopmath.test.mjs).
//
// These are Ring Ritual's own rules, written for this project. The only outside facts used are about the device:
// the K.O.-AMP 35 looper works with loops of 5 to 20 seconds, and the saved file must say its tempo, beats, time
// signature and loop end (see core/wav.js). How bars are counted, which looper length is suggested and how a
// prepared file's own data is trusted are decided here, in plain musical terms.

export const LOOP_MIN_SEC = 5;    // the looper's comfortable range…
export const LOOP_MAX_SEC = 20;   // …and its limit: longer loops can't be saved
export const MIN_FILE_SEC = LOOP_MIN_SEC; // a track must hold at least one shortest loop
export const MAX_BARS = 999;      // the bars display has three digits
export const MIN_BPM = 30, MAX_BPM = 300; // half / double stays inside a tempo range that still means something
const TARGET_LOOP_SEC = Math.sqrt(LOOP_MIN_SEC * LOOP_MAX_SEC); // the middle of 5..20 s on a log scale (10 s)
const PHRASES = new Set([1, 2, 4, 8, 16, 32, 64, 128]); // bar counts that musical phrases usually come in

export const barSeconds = (bpm, meter) => 60 * meter / bpm;
const beatSeconds = (bpm) => 60 / bpm;

/**
 * How many bars a track lasts. Every bar that has started counts, unless what's left over is shorter than one beat:
 * that's a tail (a decay, a breath of reverb), not another bar.
 */
export function countBars(durationSec, bpm, meter) {
  const exact = durationSec / barSeconds(bpm, meter);
  const whole = Math.floor(exact), leftoverBeats = (exact - whole) * meter;
  return Math.min(MAX_BARS, Math.max(1, leftoverBeats >= 1 ? whole + 1 : whole));
}

/**
 * Suggests a looper length in bars. Among the lengths that fit the looper (5..20 s), it prefers, in this order:
 * one that repeats a whole number of times across the track, one that's a usual phrase length (1, 2, 4, 8… bars),
 * then the one nearest the middle of the looper's range. If no length fits, it takes the nearest one that can be saved.
 */
export function suggestLoopBars(bars, barSec) {
  const fits = [];
  for (let n = 1; n <= bars; n++) {
    const sec = n * barSec;
    if (sec >= LOOP_MIN_SEC && sec <= LOOP_MAX_SEC) fits.push(n);
  }
  if (!fits.length) return Math.max(1, Math.min(bars, Math.floor(LOOP_MAX_SEC / barSec)));
  const rank = (n) => [bars % n === 0 ? 0 : 1, PHRASES.has(n) ? 0 : 1, Math.abs(Math.log(n * barSec / TARGET_LOOP_SEC))];
  return fits.sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2];
  })[0];
}

/** Total bars for a track and a suggested looper length. `forcedBars` sets the count instead of measuring it. */
export function barsFor(durationSec, bpm, meter, forcedBars) {
  const bars = forcedBars ? Math.min(MAX_BARS, Math.max(1, Math.round(forcedBars))) : countBars(durationSec, bpm, meter);
  return { bars, loopBars: suggestLoopBars(bars, barSeconds(bpm, meter)) };
}

/**
 * First settings after a file loads.
 * info: the parsed WAV (at its final sample rate), maybe with bpm / beats / meter / loopStart / loopEnd of its own.
 * detectedBpm: the tempo found by listening, used only when the file doesn't carry one.
 */
export function initialSettings(info, detectedBpm, currentMeter = 4) {
  const sr = info.sampleRate, duration = info.totalSamples / sr;
  const fileBpm = info.bpm > 0 && info.bpm < 1000 ? info.bpm : null;
  const bpm = fileBpm ?? (detectedBpm > 0 ? detectedBpm : 120);
  const source = fileBpm ? 'from file' : detectedBpm > 0 ? 'detected' : 'default';

  // beats per bar: the file's own if it says 3 or 4; otherwise keep the current choice, unless the file's beat
  // count only divides by the other one
  let meter = currentMeter;
  if (info.meter === 3 || info.meter === 4) meter = info.meter;
  else if (info.beats > 0 && info.beats % currentMeter !== 0 && info.beats % (7 - currentMeter) === 0) meter = 7 - currentMeter;

  // total bars: the file's own beat count, when it's whole bars and the audio is that long (to within a beat)
  let forced;
  if (fileBpm && info.beats > 0 && info.beats % meter === 0 && Math.abs(info.beats * beatSeconds(bpm) - duration) < beatSeconds(bpm)) forced = info.beats / meter;
  const { bars, loopBars: suggested } = barsFor(duration, bpm, meter, forced);

  // looper length: the file's own loop, when the file has a tempo and the loop is whole bars (to within a sixteenth
  // note) and fits the looper; otherwise the suggestion
  let loopBars = suggested;
  if (fileBpm && info.loopEnd > 0) {
    const loopSec = (info.loopEnd - (info.loopStart || 0)) / sr, inBars = loopSec / barSeconds(bpm, meter), k = Math.round(inBars);
    const sixteenth = beatSeconds(bpm) / 4;
    if (k >= 1 && k <= bars && Math.abs(loopSec - k * barSeconds(bpm, meter)) <= sixteenth
      && loopSec >= LOOP_MIN_SEC - sixteenth && loopSec <= LOOP_MAX_SEC) loopBars = k;
  }
  return { bpm, baseBpm: bpm, source, meter, bars, loopBars };
}

/** Everything the display and the save button need, from the current settings. */
export function derive({ sampleRate, totalSamples, bpm, meter, bars, loopBars }) {
  const loopSamples = Math.round(loopBars * barSeconds(bpm, meter) * sampleRate); // the loop must be whole samples…
  const loopSec = loopSamples / sampleRate;
  const effectiveBpm = loopBars * meter * 60 / loopSec;                           // …so the tempo is restated to match
  const repeats = bars / loopBars, even = Number.isInteger(repeats);
  // a track that holds a whole number of loops is saved as exactly that many (silence added or a tail trimmed);
  // otherwise it's saved as it is
  const outSamples = even ? repeats * loopSamples : totalSamples;
  let warning = null;
  if (loopSec > LOOP_MAX_SEC) warning = { level: 'error', title: 'too long for the looper', message: `keep the loop under ${LOOP_MAX_SEC} seconds to save` };
  else if (loopSec < LOOP_MIN_SEC) warning = { level: 'warn', title: 'a very short loop', message: `under ${LOOP_MIN_SEC} seconds can feel cramped` };
  else if (!even) warning = { level: 'warn', title: "the loops don't line up", message: 'the track isn’t a whole number of loops, so the looper will slip' };
  return { loopSamples, loopSec, even, outSamples, outSec: outSamples / sampleRate, effectiveBpm, warning, canSave: loopSamples >= 1 && loopSec <= LOOP_MAX_SEC };
}

// ----- the four controls -----
export const changeBpm = (s, duration, bpm) => ({ ...s, bpm, ...barsFor(duration, bpm, s.meter) });
export const changeMeter = (s, duration, meter) => ({ ...s, meter, ...barsFor(duration, s.bpm, meter) });
export const changeBars = (s, bars) => {
  const b = Math.min(MAX_BARS, Math.max(1, bars));
  return { ...s, bars: b, loopBars: Math.min(b, Math.max(1, s.loopBars)) };
};
export const changeLoopBars = (s, n) => ({ ...s, loopBars: Math.min(s.bars, Math.max(1, n)) });
// half or double the tempo as often as you like, as long as it stays between MIN_BPM and MAX_BPM
export const canHalve = (s) => s.bpm / 2 >= MIN_BPM;
export const canDouble = (s) => s.bpm * 2 <= MAX_BPM;

const OLD_SUFFIX = /_\d+(?:\.\d+)?bpm_\d+(?:bars?|bar-loop)$/i;
const AUDIO_EXT = /\.(?:wav|wave|aif|aiff|aifc|mp3|flac|ogg|m4a)$/i;
/** night walk.wav -> "night walk_120bpm_4bar-loop.wav"; a suffix from an earlier save is replaced, not stacked. */
export function outputName(name, effectiveBpm, loopBars) {
  const base = String(name || '').replace(AUDIO_EXT, '').replace(OLD_SUFFIX, '').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'ring-ritual-loop';
  return `${base}_${Math.round(effectiveBpm)}bpm_${loopBars}bar-loop.wav`;
}
