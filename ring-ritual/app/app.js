// Nola Drift Ring Ritual · the creative audio tool.
import { VERSION } from './version.js';
import { buildLoopWav } from './core/wav.js';
import {
  initialSettings, derive, changeBpm, changeMeter, changeBars, changeLoopBars, canHalve, canDouble, outputName,
} from './core/loopmath.js';
import { prepare as prepareInline, redetect as redetectInline } from './core/prepare.js';
import { Player } from './player.js';
import { pickFile, saveFile, decodeWithBrowser, desktop, ACCEPT } from './platform.js';

const $ = (s) => document.querySelector(s);
const els = {
  device: $('#device'), load: $('#load-btn'), file: $('#file'), fileName: $('#file-name'), fileMeta: $('#file-meta'), close: $('#close-btn'),
  vLoop: $('#v-loop'), vMeter: $('#v-meter'), vTempo: $('#v-tempo'), vBars: $('#v-bars'), detect: $('#detect-btn'),
  empty: $('#empty'), readout: $('#readout'), rLoopSec: $('#r-loop-sec'), rLoopBars: $('#r-loop-bars'), rBarsWord: $('#r-bars-word'), rOut: $('#r-out'),
  wave: $('#wave'), warning: $('#warning'), wTitle: $('#w-title'), wMsg: $('#w-msg'), message: $('#message'), dropzone: $('#dropzone'),
  play: $('#play-btn'), save: $('#save-btn'), vol: $('#vol'), input: $('#file-input'), glass: document.querySelector('.glass'),
  led: $('#offline-led'), ledText: $('#offline-text'), update: $('#update-btn'),
};
els.input.accept = ACCEPT;
$('#version').textContent = `v${VERSION}`;
$('#about-version').textContent = `v${VERSION}${desktop ? ` · desktop (${desktop.platform})` : ' · browser'}`;

const player = new Player();
const state = { file: null, s: null, detected: null, busy: false, hear: 'track', token: 0, previewLen: 0 };

// ---------------- messages ----------------
let msgTimer;
function say(text, ms = 0, bad = false) {
  clearTimeout(msgTimer);
  els.message.textContent = text; els.message.classList.toggle('bad', bad);
  if (ms) msgTimer = setTimeout(() => { els.message.textContent = ''; }, ms);
}

// ---------------- worker ----------------
let worker = null, jobs = 0;
const pending = new Map();
try {
  worker = new Worker(new URL('./core/dsp-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    if (e.data.progress) { p.progress(e.data.progress); return; }
    pending.delete(e.data.id);
    e.data.error ? p.reject(new Error(e.data.error)) : p.resolve(e.data.result);
  };
  worker.onerror = () => { worker = null; };
} catch { worker = null; }

function runJob(kind, payload, transfer, progress = () => {}) {
  if (!worker) {
    return new Promise((resolve, reject) => setTimeout(() => {
      try {
        resolve(kind === 'prepare' ? prepareInline(payload.input, progress) : { bpm: redetectInline(payload.channels, payload.sampleRate) });
      } catch (err) { reject(err); }
    }, 30));
  }
  const id = ++jobs;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, progress });
    worker.postMessage({ id, kind, ...payload }, transfer);
  });
}

// ---------------- loading ----------------
const looksLike = (buf, a, b) => {
  if (buf.byteLength < 12) return false;
  const t = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, 12));
  return t.slice(0, 4) === a && b.includes(t.slice(8, 12));
};

async function loadFile(f) {
  if (!f) return;
  const token = ++state.token;
  const mine = () => state.token === token;
  closeFile(true);
  state.busy = true; render();
  say('opening…');
  setLed('busy');
  try {
    let input;
    if (looksLike(f.buffer, 'RIFF', ['WAVE']) || looksLike(f.buffer, 'FORM', ['AIFF', 'AIFC'])) input = { buffer: f.buffer };
    else {
      say('decoding…');
      try { input = { decoded: await decodeWithBrowser(f.buffer) }; }
      catch { throw new Error('this file type can\'t be read here. try a wav file'); }
    }
    const transfer = input.buffer ? [input.buffer] : input.decoded.channels.map((c) => c.buffer);
    const r = await runJob('prepare', { input }, transfer, (step) => mine() && say(`${step}…`));
    if (!mine()) return;
    state.file = { name: f.name, ...r };
    state.detected = r.detectedBpm;
    state.s = initialSettings(r.info, r.detectedBpm, state.s ? state.s.meter : 4);
    player.load(r.channels, r.info.sampleRate);
    state.previewLen = r.channels[0].length;
    const how = r.info.bpm ? 'the file knew its own tempo' : r.detectedBpm ? 'tempo found by listening' : 'no steady beat heard, so set the tempo by ear';
    say(`opened: ${how}.${r.converted ? ` ${r.converted}.` : ''}`, 5000, !r.info.bpm && !r.detectedBpm);
  } catch (err) {
    if (mine()) { closeFile(true); say(`this track won’t open: ${err.message}`, 0, true); }
  } finally {
    if (mine()) { state.busy = false; render(); }
    refreshLed();
  }
}

function closeFile(quiet) {
  player.unload();
  state.file = null; state.detected = null; state.previewLen = 0;
  if (state.s) state.s = { meter: state.s.meter };
  if (!quiet) { state.token++; state.busy = false; say(''); }
  render();
}

// ---------------- controls ----------------
const duration = () => state.file.info.totalSamples / state.file.info.sampleRate;
function act(name) {
  if (!state.file || state.busy) return;
  const s = state.s;
  switch (name) {
    case 'loop-down': state.s = changeLoopBars(s, s.loopBars - 1); break;
    case 'loop-up': state.s = changeLoopBars(s, s.loopBars + 1); break;
    case 'meter-3': if (s.meter !== 3) state.s = changeMeter(s, duration(), 3); break;
    case 'meter-4': if (s.meter !== 4) state.s = changeMeter(s, duration(), 4); break;
    case 'bpm-half': if (canHalve(s)) state.s = changeBpm(s, duration(), s.bpm / 2); break;
    case 'bpm-double': if (canDouble(s)) state.s = changeBpm(s, duration(), s.bpm * 2); break;
    case 'bars-down': state.s = changeBars(s, s.bars - 1); break;
    case 'bars-up': state.s = changeBars(s, s.bars + 1); break;
    default: return;
  }
  say('');
  render();
}

async function detectTempo() {
  if (!state.file || state.busy) return;
  const token = state.token;
  let bpm = state.detected;
  if (bpm == null) {
    state.busy = true; render(); say('finding the tempo…');
    try {
      const r = await runJob('detect', { channels: state.file.channels, sampleRate: state.file.info.sampleRate }, []);
      bpm = r.bpm;
    } catch (err) {
      if (state.token === token) say(`tempo detection failed: ${err.message}`, 4000, true);
      return;
    } finally { if (state.token === token) { state.busy = false; render(); } }
    if (state.token !== token) return;
    state.detected = bpm;
  }
  state.s = { ...changeBpm(state.s, duration(), bpm), baseBpm: bpm };
  say(`detected ${bpm.toFixed(2)} bpm.`, 2500);
  render();
}

async function save() {
  if (!state.file || state.busy) return;
  const f = state.file, s = state.s, d = derive({ sampleRate: f.info.sampleRate, totalSamples: f.info.totalSamples, ...s });
  if (!d.canSave) { say(`the loop is over ${20} seconds, so it can’t be saved. press ◀ beside looper length.`, 4000, true); return; }
  try {
    const bytes = buildLoopWav(f.buffer, f.info, { loopEndSample: d.loopSamples, totalSamples: d.outSamples, bpm: d.effectiveBpm, beats: s.bars * s.meter, meter: s.meter });
    const name = outputName(f.name, d.effectiveBpm, s.loopBars);
    say('saving…');
    const r = await saveFile(name, bytes);
    if (r.saved) say(`saved ${name}: a ${s.loopBars}-bar loop at ${+d.effectiveBpm.toFixed(3)} bpm, across ${s.bars} bars`, 6000);
    else say('save cancelled.', 2500);
  } catch (err) {
    say(`the file wasn’t saved: ${err.message}`, 0, true);
  }
}

async function togglePlay() {
  if (!state.file) return;
  if (player.playing) { player.stop(); return; }
  try { await player.play(); } catch (err) { say(`could not play: ${err.message}`, 4000, true); }
}

// ---------------- render ----------------
function render() {
  const f = state.file, s = state.s, on = !!f && !!s && !state.busy;
  els.device.classList.toggle('loaded', !!f);
  els.glass.classList.toggle('loaded', !!f);
  els.empty.hidden = !!f;
  els.readout.hidden = !f;
  els.file.hidden = !f;
  els.load.hidden = !!f;
  document.querySelectorAll('.row').forEach((r) => r.classList.toggle('off', !f));
  for (const b of document.querySelectorAll('[data-act]')) b.disabled = !on;
  els.detect.disabled = !on || (state.detected != null && s && s.bpm === state.detected);
  els.play.disabled = !f;
  els.save.disabled = !on;
  if (!f || !s) {
    els.warning.hidden = true;
    for (const e of [els.vLoop, els.vMeter, els.vTempo, els.vBars]) e.textContent = '';
    drawWave();
    return;
  }
  const info = f.info, d = derive({ sampleRate: info.sampleRate, totalSamples: info.totalSamples, ...s });
  els.fileName.textContent = f.name;
  els.fileName.title = `${f.name} · load another file`;
  els.fileMeta.textContent = `${Math.round(info.totalSamples / info.sampleRate)} sec · ${info.channels === 1 ? 'mono' : 'stereo'} 48k · ${info.bitsPerSample} bit`;
  els.vLoop.textContent = `${s.loopBars} ${s.loopBars === 1 ? 'bar' : 'bars'}`;
  els.vMeter.textContent = `${s.meter}/4`;
  els.vTempo.textContent = s.bpm.toFixed(2);
  els.vBars.textContent = String(s.bars);
  q('loop-down').disabled ||= s.loopBars <= 1;
  q('loop-up').disabled ||= s.loopBars >= s.bars;
  q('meter-3').disabled ||= s.meter === 3;
  q('meter-4').disabled ||= s.meter === 4;
  q('bpm-half').disabled ||= !canHalve(s);
  q('bpm-double').disabled ||= !canDouble(s);
  q('bars-down').disabled ||= s.bars <= 1;
  q('bars-up').disabled ||= s.bars >= 999;
  els.save.disabled ||= !d.canSave;
  els.rLoopSec.textContent = d.loopSec.toFixed(3);
  els.rLoopBars.textContent = String(s.loopBars);
  els.rBarsWord.textContent = s.loopBars === 1 ? 'bar looper' : 'bars looper';
  els.rOut.textContent = d.outSec.toFixed(1);
  els.warning.hidden = !d.warning;
  if (d.warning) {
    els.warning.classList.toggle('warn', d.warning.level === 'warn');
    els.wTitle.textContent = `${d.warning.title}!`; els.wMsg.textContent = d.warning.message;
  }
  // the preview loops the whole saved file (padding included), or just the first loop
  if (d.outSamples > state.previewLen && f.channels[0].length < d.outSamples) {
    const wasPlaying = player.playing;
    player.load(f.channels.map((c) => { const p = new Float32Array(d.outSamples); p.set(c); return p; }), info.sampleRate);
    state.previewLen = d.outSamples;
    if (wasPlaying) player.play();
  }
  player.setLoop(state.hear === 'loop' ? d.loopSec : d.outSec);
  drawWave(d);
}
const q = (a) => document.querySelector(`[data-act="${a}"]`);

// ---------------- waveform ----------------
let peaks = null, peaksFor = null, lastDerived = null;
function computePeaks(width) {
  const ch = state.file.channels, n = ch[0].length, out = new Float32Array(width * 2);
  const per = n / width;
  for (let x = 0; x < width; x++) {
    let lo = 1, hi = -1;
    const a = Math.floor(x * per), b = Math.min(n, Math.floor((x + 1) * per)), stride = Math.max(1, Math.floor((b - a) / 400));
    for (let i = a; i < b; i += stride) for (const c of ch) { const v = c[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    out[2 * x] = lo > hi ? 0 : lo; out[2 * x + 1] = lo > hi ? 0 : hi;
  }
  return out;
}
function drawWave(d = lastDerived) {
  lastDerived = d;
  const c = els.wave, f = state.file;
  if (!f || !d) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(10, Math.floor(c.clientWidth * dpr)), h = Math.max(10, Math.floor(c.clientHeight * dpr));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'), total = Math.max(f.info.totalSamples, d.outSamples), x = (smp) => smp / total * w;
  const fileW = Math.round(x(f.info.totalSamples));
  if (!peaks || peaksFor !== `${f.name}|${fileW}|${state.token}`) { peaks = computePeaks(Math.max(1, fileW)); peaksFor = `${f.name}|${fileW}|${state.token}`; }
  g.clearRect(0, 0, w, h);
  const mid = h / 2, amp = h * 0.42, loopX = x(d.loopSamples), outX = x(d.outSamples);
  // first loop glow
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, 'rgba(181,140,255,0.05)'); grd.addColorStop(0.5, 'rgba(181,140,255,0.18)'); grd.addColorStop(1, 'rgba(181,140,255,0.05)');
  g.fillStyle = grd; g.fillRect(0, 0, Math.min(loopX, w), h);
  // the part that gets cut off
  if (outX < fileW) { g.fillStyle = 'rgba(255,91,74,0.12)'; g.fillRect(outX, 0, w - outX, h); }
  // silence that gets added
  if (outX > fileW) {
    g.save(); g.beginPath(); g.rect(fileW, 0, outX - fileW, h); g.clip();
    g.strokeStyle = 'rgba(157,255,176,0.18)'; g.lineWidth = 1 * dpr;
    for (let i = fileW - h; i < outX; i += 8 * dpr) { g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
    g.restore();
    g.fillStyle = 'rgba(157,255,176,0.6)'; g.font = `${11 * dpr}px ui-monospace, Menlo, monospace`;
    if (outX - fileW > 70 * dpr) g.fillText('silence added', fileW + 6 * dpr, h - 8 * dpr);
  }
  // waveform
  for (let px = 0; px < fileW; px++) {
    const lo = peaks[2 * px], hi = peaks[2 * px + 1];
    g.fillStyle = px < loopX ? '#c9b3ff' : px < outX ? '#9dffb0' : 'rgba(255,91,74,0.55)';
    g.fillRect(px, mid - hi * amp, 1, Math.max(1, (hi - lo) * amp));
  }
  // loop starts
  g.setLineDash([4 * dpr, 5 * dpr]); g.lineWidth = 1 * dpr;
  for (let k = 1; d.loopSamples * k < Math.min(d.outSamples, total); k++) {
    const lx = Math.round(x(d.loopSamples * k)) + 0.5;
    g.strokeStyle = k === 1 ? 'rgba(181,140,255,0.95)' : 'rgba(157,255,176,0.35)';
    g.beginPath(); g.moveTo(lx, 0); g.lineTo(lx, h); g.stroke();
    if (k > 60) break;
  }
  g.setLineDash([]);
  // end of the saved file
  g.strokeStyle = 'rgba(236,226,200,0.7)'; g.lineWidth = 2 * dpr;
  g.beginPath(); g.moveTo(Math.min(w - 1, outX), 0); g.lineTo(Math.min(w - 1, outX), h); g.stroke();
  // labels
  g.font = `${11 * dpr}px ui-monospace, Menlo, monospace`; g.fillStyle = '#c9b3ff';
  g.fillText('loop', 6 * dpr, 14 * dpr);
  // playhead
  const p = player.position();
  if (p >= 0) {
    const px = x(p * f.info.sampleRate);
    g.fillStyle = '#ece2c8'; g.shadowColor = '#ece2c8'; g.shadowBlur = 10 * dpr;
    g.fillRect(px - dpr, 0, 2 * dpr, h); g.shadowBlur = 0;
  }
}
function frame() { if (player.playing) drawWave(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
new ResizeObserver(() => drawWave()).observe(els.wave);

// ---------------- volume knob ----------------
function setVol(v) {
  v = Math.min(1, Math.max(0, v)); player.setVolume(v);
  els.vol.style.setProperty('--a', `${-135 + v * 270}deg`);
  els.vol.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  try { localStorage.setItem('nd-ringritual-vol', String(v)); } catch { /* storage may be off */ }
}
let stored = 0.8;
try { const v = parseFloat(localStorage.getItem('nd-ringritual-vol')); if (v >= 0 && v <= 1) stored = v; } catch { /* ignore */ }
setVol(stored);
let drag = null;
els.vol.addEventListener('pointerdown', (e) => { drag = { y: e.clientY, v: player.volume }; els.vol.setPointerCapture(e.pointerId); });
els.vol.addEventListener('pointermove', (e) => { if (drag) setVol(drag.v + (drag.y - e.clientY) / 160); });
els.vol.addEventListener('pointerup', () => { drag = null; });
els.vol.addEventListener('dblclick', () => setVol(0.8));
els.vol.addEventListener('wheel', (e) => { e.preventDefault(); setVol(player.volume - Math.sign(e.deltaY) * 0.04); }, { passive: false });
els.vol.addEventListener('keydown', (e) => {
  const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.2, PageDown: -0.2 }[e.key];
  if (step) { e.preventDefault(); e.stopPropagation(); setVol(player.volume + step); }
  if (e.key === 'Home') setVol(0); if (e.key === 'End') setVol(1);
});

// ---------------- wiring ----------------
player.onState = (on) => {
  els.play.setAttribute('aria-pressed', String(on));
  els.play.querySelector('.glyph').textContent = on ? '■' : '▶';
  els.play.querySelector('.txt').textContent = on ? 'stop' : 'play';
  drawWave();
};
const openPicker = async () => { if (state.busy) return; const f = await pickFile(els.input); if (f) loadFile(f); };
els.load.addEventListener('click', openPicker);
els.fileName.addEventListener('click', openPicker);
els.close.addEventListener('click', () => closeFile(false));
els.detect.addEventListener('click', detectTempo);
els.play.addEventListener('click', togglePlay);
els.save.addEventListener('click', save);
document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
document.querySelectorAll('[data-hear]').forEach((b) => b.addEventListener('click', () => setHear(b.dataset.hear)));
function setHear(v) {
  state.hear = v;
  document.querySelectorAll('[data-hear]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.hear === v)));
  render();
}
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.open).showModal()));

// drag and drop anywhere
let depth = 0;
const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; els.dropzone.hidden = false; } });
addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; els.dropzone.hidden = true; } });
addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', async (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault(); depth = 0; els.dropzone.hidden = true;
  const file = e.dataTransfer.files[0];
  if (file) loadFile({ name: file.name, buffer: await file.arrayBuffer() });
});

// keyboard
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !desktop && ['o', 's'].includes(e.key.toLowerCase())) {
    e.preventDefault(); (e.key.toLowerCase() === 'o' ? openPicker : save)(); return; // desktop handles these in its menu
  }
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat && e.key === ' ') return;
  if (document.querySelector('dialog[open]')) return;
  const t = e.target;
  if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
  const k = e.key.toLowerCase();
  const map = { '[': 'loop-down', ']': 'loop-up', '-': 'bars-down', '=': 'bars-up', '+': 'bars-up', 3: 'meter-3', 4: 'meter-4', h: 'bpm-half', d: 'bpm-double' };
  if (k === ' ') { if (t instanceof HTMLButtonElement && t !== els.play) return; e.preventDefault(); togglePlay(); }
  else if (k === 'o') openPicker();
  else if (k === 's') save();
  else if (k === 't') detectTempo();
  else if (k === 'l') setHear(state.hear === 'track' ? 'loop' : 'track');
  else if (k === 'escape' && state.file) closeFile(false);
  else if (k === '?') document.getElementById('help').showModal();
  else if (map[k]) act(map[k]);
});

// desktop: files opened from the dock / explorer
if (desktop && desktop.onMenu) desktop.onMenu((a) => {
  if (document.querySelector('dialog[open]') && a !== 'help') return;
  if (a === 'open') openPicker(); else if (a === 'save') save(); else if (a === 'help') document.getElementById('help').showModal();
});
if (desktop && desktop.onOpenFile) desktop.onOpenFile((f) => loadFile({ name: f.name, buffer: f.bytes.buffer.slice(f.bytes.byteOffset, f.bytes.byteOffset + f.bytes.byteLength) }));

// ---------------- offline readiness ----------------
function setLed(st, text) { els.led.dataset.state = st; if (text) els.ledText.textContent = text; }
let offlineReady = false;
function refreshLed() {
  if (desktop) setLed('ready', 'desktop · fully offline');
  else if (offlineReady) setLed('ready', 'offline ready');
  else if (!('serviceWorker' in navigator)) setLed('off', 'online only in this browser');
  else setLed('busy', 'saving for offline…');
}
async function setupOffline() {
  if (desktop) { refreshLed(); return; }
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    setLed('off', 'online only here'); return;
  }
  refreshLed();
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'offline-status') { offlineReady = !!e.data.ready; refreshLed(); }
  });
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const ask = () => navigator.serviceWorker.controller
      ? navigator.serviceWorker.controller.postMessage({ type: 'offline-status?' })
      : reg.active && reg.active.postMessage({ type: 'offline-status?' });
    if (reg.waiting && navigator.serviceWorker.controller) {
      const w = reg.waiting;
      els.update.hidden = false;
      els.update.onclick = () => w.postMessage({ type: 'skip-waiting' });
    }
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          els.update.hidden = false;
          els.update.onclick = () => nw.postMessage({ type: 'skip-waiting' });
        }
        if (nw.state === 'activated') ask();
      });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!els.update.hidden && !reloading) { reloading = true; location.reload(); } });
    await navigator.serviceWorker.ready;
    ask();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch {
    setLed('off', 'offline mode unavailable');
  }
}
setupOffline();
render();
