// Nola Drift Offline Loopset · WAV and AIFF reading/writing.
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
const looksLikeId = (dv, at) => {
  if (at + 4 > dv.byteLength) return false;
  for (let i = 0; i < 4; i++) { const c = dv.getUint8(at + i); if (c < 32 || c > 126) return false; }
  return dv.getUint8(at) !== 32;
};

// RIFF chunks are padded to even sizes, but some writers forget the pad byte.
// Skip it only when what follows doesn't already look like the next chunk id.
function nextChunk(dv, bodyAt, size) {
  const end = bodyAt + size;
  if (size % 2 === 1 && !looksLikeId(dv, end)) return end + 1;
  return end;
}

/** Reads a WAV file's layout and any loop/tempo metadata. Throws on anything that isn't a usable WAV. */
export function parseWav(buffer) {
  const dv = new DataView(buffer);
  if (dv.byteLength < 12 || dv.getUint32(0) !== RIFF || dv.getUint32(8) !== WAVE) throw new Error('not a wav file');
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
    at = nextChunk(dv, body, size);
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

/**
 * Builds the file that goes onto the EP-plug drive.
 *  - keeps every chunk of the source except old smpl/acid chunks
 *  - resizes the audio to totalSamples (silence is added at the end, or the tail is cut)
 *  - appends a smpl chunk looping 0..loopEndSample and an acid chunk with tempo, beats and meter
 */
export function buildLoopWav(buffer, info, { loopEndSample, totalSamples, bpm, beats, meter }) {
  if (!(loopEndSample >= 1 && totalSamples >= 1 && bpm > 0 && meter >= 1)) throw new Error('bad loop settings');
  const src = new Uint8Array(buffer), dv = new DataView(buffer), parts = [src.subarray(0, 12)];
  const silence = info.bitsPerSample === 8 ? 128 : 0, want = totalSamples * info.blockAlign;
  for (const c of info.chunks) {
    if (c.id === 'smpl' || c.id === 'acid') continue;
    const body = c.offset + 8;
    if (c.id === 'data') {
      const head = new Uint8Array(8), h = new DataView(head.buffer);
      h.setUint32(0, DATA); h.setUint32(4, want, true);
      const audio = new Uint8Array(want + (want % 2)).fill(silence, 0, want);
      audio.set(src.subarray(body, body + Math.min(want, c.available)));
      if (want % 2) audio[want] = 0;
      parts.push(head, audio);
    } else {
      const head = new Uint8Array(8);
      head.set(src.subarray(c.offset, c.offset + 4));
      new DataView(head.buffer).setUint32(4, c.available, true);
      parts.push(head, src.subarray(body, body + c.available));
      if (c.available % 2) parts.push(new Uint8Array(1));
    }
  }
  // smpl: 36-byte header + one 24-byte loop
  const smpl = new Uint8Array(68), s = new DataView(smpl.buffer);
  s.setUint32(0, SMPL); s.setUint32(4, 60, true);
  s.setUint32(16, Math.round(1e9 / info.sampleRate), true); // sample period in ns
  s.setUint32(20, 60, true);                                  // unity note (unused by the looper)
  s.setUint32(36, 1, true);                                   // one loop
  // loop: cue id @44, type @48 (0 = forward), start @52, end @56, fraction @60, play count @64
  s.setUint32(52, 0, true); s.setUint32(56, loopEndSample, true);
  // acid: flags, root note, beats, meter, tempo
  const acid = new Uint8Array(32), a = new DataView(acid.buffer);
  a.setUint32(0, ACID); a.setUint32(4, 24, true);
  a.setUint32(8, 8, true); a.setUint16(12, 60, true);
  a.setUint32(20, beats, true); a.setUint16(24, 4, true); a.setUint16(26, meter, true);
  a.setFloat32(28, bpm, true);
  parts.push(smpl, acid);
  const total = parts.reduce((n, p) => n + p.byteLength, 0), out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  new DataView(out.buffer).setUint32(4, total - 8, true);
  void dv;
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
