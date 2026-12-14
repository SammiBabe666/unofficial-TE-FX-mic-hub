// Nola Drift Ring Ritual · WAV and AIFF reading/writing.
// Pure functions, no DOM: the same file runs in the browser, in Electron and in Node tests.
//
// A prepared loop is an ordinary PCM WAV at 48 kHz with two extra chunks the
// K.O.-AMP 35 looper understands:
//   smpl  one sample loop, from sample 0 to the end of the looper length
//   acid  tempo (float), total beats and time signature
// Every other chunk of the source file is kept as it was.

const id = (s) => (s.charCodeAt(0) << 24 | s.charCodeAt(1) << 16 | s.charCodeAt(2) << 8 | s.charCodeAt(3)) >>> 0;
export const RIFF = id('RIFF'), WAVE = id('WAVE'), FMT = id('fmt '), DATA = id('data'), ACID = id('acid'), SMPL = id('smpl');
const FORM = id('FORM'), AIFF = id('AIFF'), AIFC = id('AIFC'), COMM = id('COMM'), SSND = id('SSND');

export const TARGET_RATE = 48000;

const fourcc = (v) => String.fromCharCode(v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);

// RIFF rule: a chunk with an odd size is followed by one pad byte.
const after = (bodyAt, size) => bodyAt + size + (size & 1);

/** Reads a WAV file's layout and any loop/tempo metadata. Throws on anything that isn't a usable WAV. */
export function parseWav(buffer) {
  const dv = new DataView(buffer);
  if (dv.byteLength < 12 || dv.getUint32(0) !== RIFF || dv.getUint32(8) !== WAVE) throw new Error("this isn't a wav file");
  const out = {
    format: 0, channels: 0, sampleRate: 0, bitsPerSample: 0, blockAlign: 0,
    dataOffset: -1, dataLength: 0, totalSamples: 0, chunks: [],
    bpm: null, beats: null, meter: null, loopStart: null, loopEnd: null,
  };
  let at = 12;
  while (at + 8 <= dv.byteLength) {
    const cid = dv.getUint32(at), size = dv.getUint32(at + 4, true), body = at + 8;
    const avail = Math.max(0, Math.min(size, dv.byteLength - body));
    out.chunks.push({ id: fourcc(cid), offset: at, size, available: avail });
    if (cid === FMT && avail >= 16) {
      out.format = dv.getUint16(body, true);
      out.channels = dv.getUint16(body + 2, true);
      out.sampleRate = dv.getUint32(body + 4, true);
      out.blockAlign = dv.getUint16(body + 12, true);
      out.bitsPerSample = dv.getUint16(body + 14, true);
      if (out.format === 0xfffe && avail >= 40) out.format = dv.getUint16(body + 24, true); // WAVE_FORMAT_EXTENSIBLE sub-format
      if (!out.blockAlign) out.blockAlign = out.channels * Math.ceil(out.bitsPerSample / 8);
    } else if (cid === DATA) {
      out.dataOffset = body; out.dataLength = avail;
    } else if (cid === ACID && avail >= 24) {
      // flags u32, root note u16, u16, float, beats u32, meter denominator u16, numerator u16, tempo f32
      out.beats = dv.getUint32(body + 12, true);
      out.meter = dv.getUint16(body + 18, true);
      out.bpm = dv.getFloat32(body + 20, true);
    } else if (cid === SMPL && avail >= 60 && dv.getUint32(body + 28, true) > 0) {
      out.loopStart = dv.getUint32(body + 44, true);
      out.loopEnd = dv.getUint32(body + 48, true);
    }
    at = after(body, size);
  }
  if (out.channels < 1 || out.sampleRate < 1 || out.blockAlign < 1) throw new Error('unsupported wav format');
  if (out.dataOffset < 0) throw new Error('no audio data in file');
  if (![1, 3].includes(out.format)) throw new Error('compressed wav files are not supported, save it as plain pcm');
  out.totalSamples = Math.floor(out.dataLength / out.blockAlign);
  if (!(out.bpm > 0 && out.bpm < 1000)) out.bpm = null;
  return out;
}

/** True when the file can go to the looper byte-for-byte (48 kHz integer PCM, 16 or 24 bit). */
export function isPassThrough(info) {
  return info.format === 1 && info.sampleRate === TARGET_RATE && (info.bitsPerSample === 16 || info.bitsPerSample === 24);
}

/** Depth a converted file is written at: 24-bit when the source had 24 bits or more, else 16-bit. */
export function outputBits(info) {
  return info.bitsPerSample >= 24 ? 24 : 16;
}

/** Decodes the data chunk to one Float32Array per channel, values in -1..1. */
export function decodePcm(buffer, info) {
  const dv = new DataView(buffer), n = info.totalSamples, ch = info.channels;
  const bytes = info.bitsPerSample / 8, out = Array.from({ length: ch }, () => new Float32Array(n));
  let p = info.dataOffset;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      let v;
      if (info.format === 3) v = bytes === 8 ? dv.getFloat64(p, true) : dv.getFloat32(p, true);
      else if (bytes === 1) v = (dv.getUint8(p) - 128) / 128;
      else if (bytes === 2) v = dv.getInt16(p, true) / 32768;
      else if (bytes === 3) { const b = dv.getUint8(p) | dv.getUint8(p + 1) << 8 | dv.getInt8(p + 2) << 16; v = b / 8388608; }
      else v = dv.getInt32(p, true) / 2147483648;
      out[c][i] = Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
      p += bytes;
    }
    p += info.blockAlign - ch * bytes;
  }
  return out;
}

/** Writes plain PCM WAV (16 or 24 bit). 16-bit output gets light TPDF dither. */
export function encodePcmWav(channels, sampleRate, bits) {
  const ch = channels.length, n = channels[0].length, bytes = bits / 8, block = ch * bytes;
  const dataLen = n * block, buf = new ArrayBuffer(44 + dataLen + (dataLen % 2)), dv = new DataView(buf);
  dv.setUint32(0, RIFF); dv.setUint32(4, buf.byteLength - 8, true); dv.setUint32(8, WAVE);
  dv.setUint32(12, FMT); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * block, true); dv.setUint16(32, block, true); dv.setUint16(34, bits, true);
  dv.setUint32(36, DATA); dv.setUint32(40, dataLen, true);
  const full = bits === 16 ? 32767 : 8388607;
  let p = 44, seed = 22222;
  const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      let x = channels[c][i];
      if (!Number.isFinite(x)) x = 0;
      let v = x * full + (bits === 16 ? rnd() - rnd() : 0);
      v = Math.max(-full - 1, Math.min(full, Math.round(v)));
      if (bits === 16) dv.setInt16(p, v, true);
      else { dv.setUint8(p, v & 255); dv.setUint8(p + 1, (v >> 8) & 255); dv.setUint8(p + 2, (v >> 16) & 255); }
      p += bytes;
    }
  }
  return buf;
}

// ---------- the loop file ----------
// The two chunks that tell the looper about the loop. Their layouts are the public RIFF ones:
//   smpl (Microsoft RIFF "sampler" chunk): manufacturer, product, sample period (ns), MIDI unity note, pitch fraction,
//        SMPTE format, SMPTE offset, number of loops, sampler data; then per loop: cue id, type, start, end,
//        fraction, play count.
//   acid (Sony ACID chunk): flags, root note, two reserved fields, number of beats, meter denominator,
//        meter numerator, tempo as a 32-bit float.
// Only the loop end, beats, meter and tempo carry this tool's settings; the rest hold plain default values.
const ACID_FLAG_DISK_BASED = 0x08; // "stream from disk", as a long backing loop is
const MIDDLE_C = 60;

function samplerChunk(sampleRate, loopEnd) {
  const fields = [
    0, 0, Math.round(1e9 / sampleRate), MIDDLE_C, 0, 0, 0, 1, 0, // header (9 × u32)
    0, 0, 0, loopEnd, 0, 0,                                      // the loop: id 0, forward, 0 → loopEnd, forever
  ];
  return chunk('smpl', fields.length * 4, (v) => fields.forEach((x, i) => v.setUint32(i * 4, x, true)));
}

function acidChunk({ beats, meter, bpm }) {
  return chunk('acid', 24, (v) => {
    v.setUint32(0, ACID_FLAG_DISK_BASED, true);
    v.setUint16(4, MIDDLE_C, true);
    v.setUint32(12, beats, true);
    v.setUint16(16, 4, true);      // the beat is a quarter note
    v.setUint16(18, meter, true);  // beats per bar
    v.setFloat32(20, bpm, true);
  });
}

/** One chunk: id, size, body written by `fill`, and the pad byte when the size is odd. */
function chunk(name, size, fill) {
  const bytes = new Uint8Array(8 + size + (size & 1)), v = new DataView(bytes.buffer);
  v.setUint32(0, id(name)); v.setUint32(4, size, true);
  if (fill) fill(new DataView(bytes.buffer, 8, size), bytes.subarray(8, 8 + size));
  return bytes;
}

/**
 * Builds the file that goes onto the USB drive, as a new file:
 *   RIFF/WAVE · fmt and the source's other chunks (titles, artist…) · the audio, made exactly `totalSamples` long
 *   (silence added at the end, or the tail trimmed) · smpl (loop 0 → loopEndSample) · acid (tempo, beats, meter).
 * Loop data already in the source is dropped, so a file can be prepared again.
 */
export function buildLoopWav(buffer, info, { loopEndSample, totalSamples, bpm, beats, meter }) {
  if (!(loopEndSample >= 1 && totalSamples >= 1 && bpm > 0 && meter >= 1 && beats >= 1)) throw new Error("the loop settings don't add up");
  const src = new Uint8Array(buffer);
  const keep = info.chunks.filter((c) => c.id !== 'data' && c.id !== 'smpl' && c.id !== 'acid');
  const audio = info.chunks.find((c) => c.id === 'data');
  const bytes = totalSamples * info.blockAlign, have = audio ? Math.min(bytes, audio.available) : 0;
  const silence = info.bitsPerSample === 8 ? 128 : 0; // 8-bit wav is unsigned: its silence is the middle value

  const pieces = [
    ...keep.map((c) => chunk(c.id, c.available, (_, body) => body.set(src.subarray(c.offset + 8, c.offset + 8 + c.available)))),
    chunk('data', bytes, (_, body) => { body.fill(silence); body.set(src.subarray(audio.offset + 8, audio.offset + 8 + have)); }),
    samplerChunk(info.sampleRate, loopEndSample),
    acidChunk({ beats, meter, bpm }),
  ];
  const size = 4 + pieces.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(8 + size), v = new DataView(out.buffer);
  v.setUint32(0, RIFF); v.setUint32(4, size, true); v.setUint32(8, WAVE);
  let at = 12;
  for (const p of pieces) { out.set(p, at); at += p.length; }
  return out;
}

// ---------- AIFF (read only; turned into WAV on import) ----------
function readExtended(dv, at) {
  const exp = dv.getUint16(at) & 0x7fff, hi = dv.getUint32(at + 2), lo = dv.getUint32(at + 6);
  if (!exp && !hi && !lo) return 0;
  return (hi * 2 ** -31 + lo * 2 ** -63) * 2 ** (exp - 16383);
}

export function isAiff(buffer) {
  if (buffer.byteLength < 12) return false;
  const dv = new DataView(buffer);
  return dv.getUint32(0) === FORM && (dv.getUint32(8) === AIFF || dv.getUint32(8) === AIFC);
}

/** Decodes uncompressed AIFF / AIFF-C ('NONE' or 'sowt') to { channels, sampleRate, bits }. */
export function decodeAiff(buffer) {
  const dv = new DataView(buffer);
  if (!isAiff(buffer)) throw new Error('not an aiff file');
  const aifc = dv.getUint32(8) === AIFC;
  let ch = 0, frames = 0, bits = 0, rate = 0, little = false, ssnd = -1, ssndLen = 0, at = 12;
  while (at + 8 <= dv.byteLength) {
    const cid = dv.getUint32(at), size = dv.getUint32(at + 4), body = at + 8;
    if (cid === COMM) {
      ch = dv.getUint16(body); frames = dv.getUint32(body + 2); bits = dv.getUint16(body + 6); rate = readExtended(dv, body + 8);
      if (aifc && size >= 22) {
        const comp = fourcc(dv.getUint32(body + 18));
        if (comp === 'sowt') little = true;
        else if (comp !== 'NONE') throw new Error(`compressed aiff (${comp.trim()}) is not supported`);
      }
    } else if (cid === SSND) {
      ssnd = body + 8 + dv.getUint32(body); ssndLen = Math.max(0, Math.min(size - 8, dv.byteLength - ssnd));
    }
    at = body + size + (size % 2);
  }
  if (!ch || !rate || ssnd < 0) throw new Error('unreadable aiff file');
  const bytes = Math.ceil(bits / 8), n = Math.min(frames, Math.floor(ssndLen / (bytes * ch)));
  const out = Array.from({ length: ch }, () => new Float32Array(n));
  let p = ssnd;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    let v = 0;
    if (bytes === 1) v = dv.getInt8(p) / 128;
    else if (bytes === 2) v = dv.getInt16(p, little) / 32768;
    else if (bytes === 3) v = little
      ? (dv.getUint8(p) | dv.getUint8(p + 1) << 8 | dv.getInt8(p + 2) << 16) / 8388608
      : (dv.getInt8(p) << 16 | dv.getUint8(p + 1) << 8 | dv.getUint8(p + 2)) / 8388608;
    else v = dv.getInt32(p, little) / 2147483648;
    out[c][i] = v; p += bytes;
  }
  return { channels: out, sampleRate: Math.round(rate), bits };
}
