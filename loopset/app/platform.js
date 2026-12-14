// Nola Drift Offline Loopset · opening and saving files, in the browser and in the desktop app.
// The desktop app (Electron) exposes window.ndDesktop from its preload script; the browser uses web APIs.

export const desktop = typeof window !== 'undefined' ? window.ndDesktop || null : null;

export const ACCEPT = '.wav,.wave,.aif,.aiff,.aifc,.mp3,.flac,.ogg,.m4a,audio/*';

/** Asks for one audio file. Resolves { name, buffer } or null when cancelled. */
export async function pickFile(input) {
  if (desktop) {
    const r = await desktop.openAudio();
    return r ? { name: r.name, buffer: r.bytes.buffer.slice(r.bytes.byteOffset, r.bytes.byteOffset + r.bytes.byteLength) } : null;
  }
  return new Promise((resolve) => {
    input.value = '';
    input.onchange = async () => {
      const f = input.files && input.files[0];
      resolve(f ? { name: f.name, buffer: await f.arrayBuffer() } : null);
    };
    input.click();
  });
}

/**
 * Saves bytes as `name`. Returns { saved: true, where } or { saved: false } when cancelled.
 * Desktop: native save dialog. Chrome/Edge: the system save picker (you can pick the EP-plug drive).
 * Phones: the share sheet. Anything else: a normal download.
 */
export async function saveFile(name, bytes) {
  if (desktop) {
    const r = await desktop.saveAudio(name, bytes);
    return r ? { saved: true, where: r } : { saved: false };
  }
  const blob = new Blob([bytes], { type: 'audio/wav' });
  if (window.showSaveFilePicker) {
    try {
      const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'WAV audio', accept: { 'audio/wav': ['.wav'] } }] });
      const w = await h.createWritable(); await w.write(blob); await w.close();
      return { saved: true, where: h.name };
    } catch (e) {
      if (e && e.name === 'AbortError') return { saved: false };
      // fall through to a download if the picker isn't allowed here
    }
  }
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (coarse && navigator.canShare) {
    const file = new File([blob], name, { type: 'audio/wav' });
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return { saved: true, where: 'shared' }; }
      catch (e) { if (e && e.name === 'AbortError') return { saved: false }; }
    }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { saved: true, where: 'downloads' };
}

/** Decodes formats the WAV/AIFF readers don't handle (mp3, flac, ogg ...) with the platform's own decoder. */
export async function decodeWithBrowser(buffer) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new OAC(1, 1, 48000);
  const b = await ctx.decodeAudioData(buffer.slice(0));
  const channels = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => Float32Array.from(b.getChannelData(i)));
  return { channels, sampleRate: b.sampleRate };
}
