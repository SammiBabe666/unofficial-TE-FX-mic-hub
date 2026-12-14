// Nola Drift Ring Ritual · turning whatever was loaded into a 48 kHz WAV ready for the looper.
// Used by the worker (dsp-worker.js) and directly when workers aren't available.

import { parseWav, isPassThrough, outputBits, decodePcm, encodePcmWav, isAiff, decodeAiff, TARGET_RATE } from './wav.js';
import { resampleChannels } from './resample.js';
import { detectBpm } from './bpm.js';
import { MIN_FILE_SEC } from './loopmath.js';

const isWav = (buf) => {
  if (buf.byteLength < 12) return false;
  const dv = new DataView(buf);
  return dv.getUint32(0) === 0x52494646 && dv.getUint32(8) === 0x57415645;
};

/**
 * input: { buffer: ArrayBuffer } for WAV/AIFF, or { decoded: { channels, sampleRate } } for formats the
 * browser decoded (mp3, flac ...). Returns { buffer, info, channels, converted, detectedBpm, bpmError }.
 */
export function prepare(input, onProgress = () => {}) {
  let buffer, info, channels, converted = false, carried = null;

  if (input.buffer && isWav(input.buffer)) {
    const src = parseWav(input.buffer);
    if (src.totalSamples < 1) throw new Error('there’s no sound in this file');
    if (src.totalSamples / src.sampleRate < MIN_FILE_SEC) throw new Error(`this track is only ${(src.totalSamples / src.sampleRate).toFixed(1)} seconds; it needs at least ${MIN_FILE_SEC} to hold one loop`);
    if (isPassThrough(src)) {
      buffer = input.buffer; info = src;
      channels = decodePcm(buffer, info);
    } else {
      onProgress('converting to 48k');
      const decoded = decodePcm(input.buffer, src);
      channels = resampleChannels(decoded, src.sampleRate, TARGET_RATE);
      buffer = encodePcmWav(channels, TARGET_RATE, outputBits(src));
      const scale = (v) => v == null ? null : Math.round(v * TARGET_RATE / src.sampleRate);
      carried = { bpm: src.bpm, beats: src.beats, meter: src.meter, loopStart: scale(src.loopStart), loopEnd: scale(src.loopEnd) };
      converted = src.sampleRate !== TARGET_RATE ? `converted ${src.sampleRate / 1000}k → 48k` : `converted to ${outputBits(src)}-bit pcm`;
    }
  } else {
    let dec;
    if (input.buffer && isAiff(input.buffer)) dec = { ...decodeAiff(input.buffer) };
    else if (input.decoded) dec = { ...input.decoded, bits: 16 };
    else throw new Error('this file type could not be read');
    if (dec.channels[0].length / dec.sampleRate < MIN_FILE_SEC) throw new Error(`this track is only ${(dec.channels[0].length / dec.sampleRate).toFixed(1)} seconds; it needs at least ${MIN_FILE_SEC} to hold one loop`);
    onProgress(dec.sampleRate !== TARGET_RATE ? 'converting to 48k' : 'converting to wav');
    channels = dec.sampleRate === TARGET_RATE ? dec.channels : resampleChannels(dec.channels, dec.sampleRate, TARGET_RATE);
    if (channels.length > 2) channels = [channels[0], channels[1]];
    buffer = encodePcmWav(channels, TARGET_RATE, dec.bits >= 24 ? 24 : 16);
    converted = 'converted to 48k wav';
  }

  if (!info) info = { ...parseWav(buffer), ...(carried || {}) };
  if (!(info.bpm > 0 && info.bpm < 1000)) info.bpm = null;

  let detectedBpm = null, bpmError = null;
  if (info.bpm == null) {
    onProgress('finding the tempo');
    try { detectedBpm = detectBpm(channels, TARGET_RATE); } catch (e) { bpmError = e.message; }
  }
  return { buffer, info, channels, converted, detectedBpm, bpmError };
}

export function redetect(channels, sampleRate) {
  return detectBpm(channels, sampleRate);
}
