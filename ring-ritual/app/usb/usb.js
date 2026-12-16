// Nola Drift Ring Ritual · stage 2, the K.O.-AMP 35 USB Configurator.
// Independent of the audio tool (stage 1): it shares only the look, the version number and the WAV reader used to
// recognise prepared loops in the optional track list.
import { VERSION } from '../version.js';
import { parseWav } from '../core/wav.js';
import {
  DEFAULTS, KEYS, FILE_NAME, validate, parseVolumeInput, toJson, describe, parseImported, isExpectedFileName, isDefault,
} from '../core/usbconfig.js';

const $ = (s) => document.querySelector(s);
const desktop = window.ndDesktop || null;
const els = {
  autoplay: $('#autoplay'), shuffle: $('#shuffle'), vAutoplay: $('#v-autoplay'), vShuffle: $('#v-shuffle'),
  eAutoplay: $('#e-autoplay'), eShuffle: $('#e-shuffle'), ePlaymode: $('#e-playmode'),
  range: $('#volume'), num: $('#volume-num'), errVol: $('#err-volume'),
  modes: [...document.querySelectorAll('[data-mode]')],
  summary: $('#summary'), json: $('#json'), valid: $('#valid-led'), message: $('#message'),
  fileLabels: [...document.querySelectorAll('[data-file-name]')],
  save: $('#save-btn'), copy: $('#copy-btn'), open: $('#open-btn'), reset: $('#reset-btn'),
  jsonInput: $('#json-input'), tracksInput: $('#tracks-input'), addTracks: $('#add-tracks'),
  trackList: $('#track-list'), tracksEmpty: $('#tracks-empty'), tracksFoot: $('#tracks-foot'),
  led: $('#offline-led'), ledText: $('#offline-text'), update: $('#update-btn'),
};

// The state is exactly what the person chose. `volumeText` is what they typed; it only becomes the volume when valid.
const state = { config: { ...DEFAULTS }, volumeText: String(DEFAULTS.volume), tracks: [] };

$('#version').textContent = `v${VERSION}`;
$('#about-version').textContent = `v${VERSION}`;
for (const el of els.fileLabels) el.textContent = FILE_NAME;

// ---------------- reading the current choices ----------------
function currentErrors() {
  const errors = {};
  const vol = parseVolumeInput(state.volumeText);
  if (vol.error) errors.volume = vol.error;
  const v = validate(state.config);
  for (const [k, m] of Object.entries(v.errors)) if (!errors[k]) errors[k] = m;
  return errors;
}

// ---------------- render ----------------
function render() {
  const c = state.config, errors = currentErrors();
  const configOk = !errors.volume && validate(c).ok;

  els.autoplay.setAttribute('aria-checked', String(c.autoplay));
  els.shuffle.setAttribute('aria-checked', String(c.shuffle));
  els.vAutoplay.textContent = c.autoplay ? 'on' : 'off';
  els.vShuffle.textContent = c.shuffle ? 'on' : 'off';
  els.eAutoplay.textContent = c.autoplay
    ? 'on → plug the drive in and it plays straight away.'
    : 'off → plug the drive in and it waits; press the amp’s mode button once to start playback.';
  els.eShuffle.textContent = c.shuffle
    ? 'on → the track order is randomized across both usb sides, the a side and the b side.'
    : 'off → the amp plays the tracks in their normal order.';
  els.ePlaymode.textContent = {
    loop: 'loop → the track that’s playing repeats. it keeps repeating until you change tracks yourself with the amp’s mode button.',
    oneshot: 'oneshot → the track that’s playing plays once, and when it finishes, playback stops.',
    normal: 'normal → the track that’s playing finishes, then the next track starts automatically.',
  }[c.playmode];
  for (const b of els.modes) b.setAttribute('aria-checked', String(b.dataset.mode === c.playmode));

  if (!errors.volume) els.range.value = String(c.volume);
  if (document.activeElement !== els.num) els.num.value = state.volumeText;
  showError(els.errVol, els.num, errors.volume);

  els.summary.replaceChildren(...(configOk ? describe(c) : [`Fix the volume first: ${errors.volume}.`]).map((line) => {
    const li = document.createElement('li'); li.textContent = line; return li;
  }));
  els.summary.classList.toggle('bad', !configOk);
  els.json.textContent = configOk ? toJson(c) : `// not valid yet: ${errors.volume}`;
  els.json.classList.toggle('bad', !configOk);
  els.valid.dataset.ok = String(configOk);
  els.valid.textContent = configOk ? 'valid json' : 'not valid';
  els.reset.disabled = isDefault(c) && !errors.volume;
  renderTracks(configOk);
}

function showError(box, input, msg) {
  box.hidden = !msg; box.textContent = msg || '';
  input.setAttribute('aria-invalid', String(!!msg));
}

function say(text, bad = false) { els.message.textContent = text; els.message.classList.toggle('bad', bad); }

// ---------------- the optional track list ----------------
const chip = (c) => `${c.playmode} · shuffle ${c.shuffle ? 'on' : 'off'} · vol ${c.volume} · autoplay ${c.autoplay ? 'on' : 'off'}`;
const AUDIO_OK = /\.(wav|wave|aif|aiff|aifc|mp3)$/i;

function renderTracks(configOk) {
  els.tracksEmpty.hidden = state.tracks.length > 0;
  els.trackList.replaceChildren(...state.tracks.map((t, i) => {
    const li = document.createElement('li');
    const name = document.createElement('span'); name.className = 'track-name'; name.textContent = t.name;
    const info = document.createElement('span'); info.className = 'track-info'; info.textContent = t.info;
    if (t.warn) info.classList.add('warn');
    const follows = document.createElement('span'); follows.className = 'track-follows';
    follows.textContent = configOk ? `follows the shared settings: ${chip(state.config)}` : 'follows the shared settings';
    const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'track-rm'; rm.textContent = '✕';
    rm.setAttribute('aria-label', `remove ${t.name} from this list`);
    rm.addEventListener('click', () => { state.tracks.splice(i, 1); render(); });
    li.append(name, rm, info, follows);
    return li;
  }));
  els.tracksFoot.hidden = state.tracks.length === 0;
  els.tracksFoot.textContent = state.tracks.length === 1
    ? 'this track uses the one shared set of settings. any other track on the drive uses the same set.'
    : `all ${state.tracks.length} tracks use the same one set of settings. there's no way in this file to give any of them a different playmode, shuffle or volume.`;
}

async function describeTrack(file) {
  if (!AUDIO_OK.test(file.name)) return { name: file.name, info: 'teenage engineering lists mp3, wav and aiff for the drive; this file type may not play', warn: true };
  if (/\.(wav|wave)$/i.test(file.name)) {
    try {
      const w = parseWav(await file.arrayBuffer());
      const sec = w.totalSamples / w.sampleRate;
      const base = `wav · ${(w.sampleRate / 1000).toFixed(w.sampleRate % 1000 ? 1 : 0)} kHz · ${sec.toFixed(1)} s`;
      if (w.bpm && w.loopEnd && w.meter) {
        const loopBars = Math.round(w.loopEnd / w.sampleRate * w.bpm / 60 / w.meter);
        return { name: file.name, info: `${base} · prepared loop: ${+w.bpm.toFixed(2)} bpm, ${loopBars}-bar looper` };
      }
      return { name: file.name, info: `${base} · no loop information (not prepared in stage 1)` };
    } catch (e) {
      return { name: file.name, info: `couldn't read this wav: ${e.message}`, warn: true };
    }
  }
  return { name: file.name, info: `${file.name.split('.').pop().toLowerCase()} · ${(file.size / 1048576).toFixed(1)} mb` };
}

async function addTracks(files) {
  for (const f of files) state.tracks.push(await describeTrack(f));
  render();
  say(`${files.length} track${files.length === 1 ? '' : 's'} added to the list. they all follow the same settings.`);
}

// ---------------- changing settings ----------------
function set(key, value) { state.config = { ...state.config, [key]: value }; render(); }
els.autoplay.addEventListener('click', () => set('autoplay', !state.config.autoplay));
els.shuffle.addEventListener('click', () => set('shuffle', !state.config.shuffle));
for (const b of els.modes) b.addEventListener('click', () => set('playmode', b.dataset.mode));
// arrow keys move between the playmode choices, like any radio group
$('.modes').addEventListener('keydown', (e) => {
  const order = els.modes.map((b) => b.dataset.mode), i = order.indexOf(state.config.playmode);
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  const next = order[(i + d + order.length) % order.length];
  set('playmode', next); els.modes[order.indexOf(next)].focus();
});
els.range.addEventListener('input', () => { state.volumeText = els.range.value; set('volume', Number(els.range.value)); });
els.num.addEventListener('input', () => {
  state.volumeText = els.num.value;
  const v = parseVolumeInput(state.volumeText);
  if (!v.error) state.config = { ...state.config, volume: v.value };
  render();
});
els.num.addEventListener('blur', render);

els.reset.addEventListener('click', () => {
  state.config = { ...DEFAULTS }; state.volumeText = String(DEFAULTS.volume);
  render();
  say('settings reset to the defaults from teenage engineering’s guide: autoplay on, shuffle off, loop, volume 90.');
});

// ---------------- output ----------------
function ready() {
  const errors = currentErrors();
  if (errors.volume) { say(`can't save yet: ${errors.volume}.`, true); els.num.focus(); return null; }
  return { text: toJson(state.config), name: FILE_NAME };
}

async function saveJson() {
  const r = ready();
  if (!r) return;
  try {
    const res = await writeFile(r.name, r.text);
    if (!res.saved) { say('not saved.'); return; }
    const where = res.where === 'downloads' ? 'your downloads folder' : res.where === 'shared' ? 'the share sheet' : res.where;
    const base = String(res.where).split(/[\\/]/).pop();
    const renamed = res.where !== 'downloads' && res.where !== 'shared' && !isExpectedFileName(base);
    say(renamed
      ? `saved as ${base}, but the amp looks for ${FILE_NAME}. rename it to exactly ${FILE_NAME} before you copy it to the drive.`
      : `saved ${FILE_NAME} to ${where}. next: put it in the top level (root) of the usb drive, not inside a folder. `
        + `if your computer named it something like "playback (1).json", rename it to ${FILE_NAME} first.`, renamed);
  } catch (e) {
    say(`couldn't save: ${e && e.message ? e.message : e}`, true);
  }
}

async function writeFile(name, text) {
  if (desktop && desktop.saveJson) {
    const where = await desktop.saveJson(name, text);
    return where ? { saved: true, where } : { saved: false };
  }
  const blob = new Blob([text], { type: 'application/json' });
  if (window.showSaveFilePicker) {
    try {
      const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'JSON settings', accept: { 'application/json': ['.json'] } }] });
      const w = await h.createWritable(); await w.write(blob); await w.close();
      return { saved: true, where: h.name };
    } catch (e) {
      if (e && e.name === 'AbortError') return { saved: false };
    }
  }
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (coarse && navigator.canShare) {
    const file = new File([blob], name, { type: 'application/json' });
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

async function copyJson() {
  const errors = currentErrors();
  if (errors.volume) { say(`can't copy yet: ${errors.volume}.`, true); els.num.focus(); return; }
  const text = toJson(state.config);
  try { await navigator.clipboard.writeText(text); say(`json copied. paste it into ${FILE_NAME} in the root of your drive, replacing everything in it.`); }
  catch {
    const r = document.createRange(); r.selectNodeContents(els.json);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    say('your browser blocked copying, so the json is selected: press ctrl/⌘ + c.');
  }
}

function openJson() {
  els.jsonInput.value = '';
  els.jsonInput.click();
}
els.jsonInput.addEventListener('change', async () => {
  const f = els.jsonInput.files && els.jsonInput.files[0];
  if (!f) return;
  if (f.size > 64 * 1024) { say(`${f.name} is too big to be the settings file, so nothing was loaded.`, true); return; }
  const r = parseImported(await f.text());
  if (r.error) { say(`${f.name}: ${r.error}.`, true); return; }
  state.config = r.config; state.volumeText = String(r.config.volume);
  render();
  const nameNote = isExpectedFileName(f.name) ? ''
    : ` note: this file is called ${f.name}. the amp looks for ${FILE_NAME}, so the file you download from here is named ${FILE_NAME}.`;
  say((r.notes.length
    ? `opened ${f.name}. please check before saving: ${r.notes.join('; ')}.`
    : `opened ${f.name}. its settings are shown above, ready to inspect or change.`) + nameNote, r.notes.length > 0 || !!nameNote);
});

els.save.addEventListener('click', saveJson);
els.copy.addEventListener('click', copyJson);
els.open.addEventListener('click', openJson);
els.addTracks.addEventListener('click', () => { els.tracksInput.value = ''; els.tracksInput.click(); });
els.tracksInput.addEventListener('change', () => { const fs = [...(els.tracksInput.files || [])]; if (fs.length) addTracks(fs); });
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.open).showModal()));

// drop a .json to open it, audio files to list them
addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', (e) => {
  const files = [...((e.dataTransfer && e.dataTransfer.files) || [])];
  if (!files.length) return;
  e.preventDefault();
  const json = files.find((f) => /\.json$/i.test(f.name));
  if (json) {
    const dt = new DataTransfer(); dt.items.add(json); els.jsonInput.files = dt.files;
    els.jsonInput.dispatchEvent(new Event('change'));
  }
  const audio = files.filter((f) => !/\.json$/i.test(f.name));
  if (audio.length) addTracks(audio);
});

addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || desktop) return; // the desktop app does these in its menu
  const k = e.key.toLowerCase();
  if (k === 's') { e.preventDefault(); saveJson(); }
  else if (k === 'o') { e.preventDefault(); openJson(); }
});
if (desktop && desktop.onMenu) desktop.onMenu((a) => {
  if (document.querySelector('dialog[open]') && a !== 'help') return;
  if (a === 'save') saveJson(); else if (a === 'open') openJson(); else if (a === 'help') $('#guide').showModal();
});

// ---------------- offline (same service worker as stage 1, one folder up) ----------------
function setLed(st, text) { els.led.dataset.state = st; els.ledText.textContent = text; }
async function setupOffline() {
  if (desktop) { setLed('ready', 'desktop · fully offline'); return; }
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) { setLed('off', 'online only here'); return; }
  setLed('busy', 'saving for offline…');
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'offline-status') setLed(e.data.ready ? 'ready' : 'busy', e.data.ready ? 'offline ready' : 'saving for offline…');
  });
  try {
    const reg = await navigator.serviceWorker.register('../sw.js', { scope: '../' });
    // A newer version waiting (found now, or already downloaded on an earlier visit): offer it, one tap to switch.
    const offer = (nw) => {
      if (!nw || !navigator.serviceWorker.controller) return;
      els.update.hidden = false;
      els.update.onclick = () => nw.postMessage({ type: 'skip-waiting' });
    };
    offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => { if (nw.state === 'installed') offer(nw); });
    });
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!els.update.hidden && !reloading) { reloading = true; location.reload(); } });
    reg.update().catch(() => {}); // look for a newer version straight away, not only on the browser's own schedule
    await navigator.serviceWorker.ready;
    const sw = navigator.serviceWorker.controller || reg.active;
    if (sw) sw.postMessage({ type: 'offline-status?' });
  } catch { setLed('off', 'offline mode unavailable'); }
}

setupOffline();
render();
// for the desktop smoke test and anyone curious: the exact text that would be saved
window.ndUsbConfig = { get json() { return toJson(state.config); }, get keys() { return [...KEYS]; } };
