/* FX-MIC INSTALLATION ASSISTANT · interface
 * Needs: forge/forge-core.js (NDForge), assistant/assistant-core.js (NDAssist), assistant/collections.js (ND_COLLECTIONS)
 * Optional: the Vocal Character Library (characters/library-core.js + data, characters/bridge.js) for the vocal characters category
 * Optional: assistant/usb-core.js (NDUsb) for usb direct install and mobile zip install
 * Mounts into <div id="asst-app"> inside <section id="assistant">.
 *
 * Three ways to install, chosen at the start (only the ones this browser can do are offered):
 *   usb     USB DIRECT INSTALL  connect → pack → inspect → back up → validate → review → install → eject → verify
 *           the browser writes config.json and 1.wav–4.wav straight onto the fx-mic disk (File System Access API)
 *   mobile  MOBILE ZIP INSTALL  connect → pack → prepare → backup → check → install → verify
 *           phones can't write to a usb drive from a web page: the files app does the copying
 *   manual  MANUAL INSTALL      choose → check → prepare → install → test (the original five steps)
 *
 * Three kinds of "done" are kept apart everywhere:
 *   FILE VERIFIED   this page opened and read the files
 *   USER CONFIRMED  you ticked it
 *   HARDWARE        a web page can't talk to the EP-2350, so the mic itself is never "verified" here
 */
(() => {
  'use strict';
  const app = document.getElementById('asst-app');
  if (!app || !window.NDAssist || !window.ND_COLLECTIONS) return;
  const A = window.NDAssist, CAT = window.ND_COLLECTIONS, KEY = 'nd_fxmic_assistant_v1';
  const U = window.NDUsb || null;
  const CAPS = U ? U.capabilities() : { direct: false, os: 'desktop', mobile: false, why: 'no-api' };
  const AVAIL = U ? U.methods(CAPS) : ['manual'];

  // ------------------------------------------------------------- state
  const fresh = () => ({ method: null, type: null, coll: null, pack: null, source: null, step: 1, max: 1, unsure: false, check: null, manual: {}, ack: false, ticks: {}, tested: {}, mticks: {}, vc: null, vcFam: null, vcSnd: true });
  let S = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') {
      // progress saved before there was a choice of method was the manual flow
      if (!('method' in s) && s.step > 1) s.method = 'manual';
      S = Object.assign(fresh(), s);
    }
  } catch (_) {}
  if (S.method && !AVAIL.includes(S.method)) { S.method = null; S.step = 1; S.max = 1; }
  // the drive and the files can't be kept across a reload, so usb and mobile pick up at the pack again
  if (S.method === 'usb' && S.step > 1) { S.step = 1; S.max = 2; }
  if (S.method === 'mobile' && S.step > 2) { S.step = 2; S.max = 2; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} };
  // live, never saved: the files themselves
  let live = { entries: null, sets: [], set: 0, report: null, zips: [], err: null, busy: false, drive: null };
  // usb + mobile: the chosen drive, what's on it, the backup, the install. never saved.
  const usbFresh = () => ({ dir: null, insp: null, conn: {}, bk: null, approve: false, warnAck: false, inst: null, rs: null, ver: null, mzip: null, mver: null });
  let X = usbFresh();

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lc = s => String(s || '').toLowerCase();
  const kb = n => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const coll = () => CAT.find(c => c.id === S.coll) || null;
  const pack = () => { const c = coll(); return c && c.packs.find(p => p.id === S.pack) || null; };
  const today = new Date().toISOString().slice(0, 10);

  const TYPES = {
    collection: { ico: '📦', name: 'fx collection', desc: 'a complete pack from one of the hub\'s collections: effects and samples.' },
    config: { ico: '🎛️', name: 'custom fx configuration', desc: 'a pack you made with ND FX Maker or ND Custom FX Forge.' },
    characters: { ico: '◈', name: 'vocal characters', desc: 'give your voice another identity: one of twenty characters, or one you customised and saved.' },
    samples: { ico: '🔊', name: 'sample pack', desc: 'four sounds only, for example from Sample Forge. your effects stay as they are.' },
    custom: { ico: '🧪', name: 'custom build', desc: 'files you put together yourself, edited, or got from somewhere else.' },
    unsure: { ico: '❓', name: 'i\'m not sure', desc: 'answer one quick question and the assistant works it out with you.' }
  };
  const SOURCES = { fxmaker: 'ND FX Maker', forge: 'ND Custom FX Forge', sampleforge: 'Sample Forge', characters: 'Vocal Character Library', workshop: 'My Workshop' };
  const MODES = { oneshot: 'one-shot: plays once', hold: 'hold: plays while you hold grey', startstop: 'start/stop: press grey to start, again to stop' };

  // what a pack changes on the mic, by type (and by what the check found)
  function changes() {
    const r = S.check;
    if (S.type === 'samples') return { cfg: false, wav: true };
    if (r && r.mode === 'files') return { cfg: !!r.hasConfig, wav: r.wavCount > 0 };
    if (S.type === 'config' && (S.source === 'forge' || S.source === 'characters' || S.source === 'workshop')) return { cfg: true, wav: null };
    return { cfg: true, wav: true };
  }

  // ------------------------------------------------------------- what is this file?
  function whatIs(kind, name) {
    const n = lc(name);
    const W = {
      config: ['configuration file', 'controls the fx‑mic\'s effect setup: the four effects on the orange button, what the handle, shake and lfo do, and how each sample plays. it goes on the top level of the drive.'],
      slot: ['sample', `an audio file the fx‑mic plays. ${esc(name)} is the sound for white-button slot ${n[0]}. it goes on the top level of the drive.`],
      'config-misnamed': ['configuration file, wrong name', 'this looks like a config, but the mic only reads a file named exactly config.json. computers often add " 2" or "copy" when a file already exists.'],
      'slot-misnamed': ['sample, wrong name', `the mic only looks for 1.wav, 2.wav, 3.wav and 4.wav. rename this to ${n[0]}.wav.`],
      'json-other': ['single effect (reference)', 'one effect on its own, kept so you can read or reuse it (for example in ND FX Maker). the mic doesn\'t read it: leave it on your computer.'],
      'wav-other': ['named copy of a sound', 'the same kind of audio file, with a descriptive name so you know what it is. the mic only reads 1.wav–4.wav, so this one stays on your computer.'],
      'audio-other': ['audio, not a WAV', 'the mic only plays WAV files. Sample Forge can convert this into a mic-ready 1.wav–4.wav.'],
      doc: ['documentation', 'instructions, notes or a licence. worth reading, not for the mic.'],
      tool: ['script', 'a helper script the pack\'s author used. not for the mic.'],
      system: ['hidden system file', 'your computer made this (for example .DS_Store or a __MACOSX folder). it does nothing on the mic and only takes up space. don\'t copy it.'],
      zip: ['zip inside a zip', 'a compressed folder. open it to see what\'s inside.'],
      other: ['not an fx‑mic file', 'the mic doesn\'t use this. leave it off the drive.'],
      dir: ['folder', 'a folder from the download. the mic only reads files at the top level of its drive, so you copy the files inside, not the folder.']
    };
    return W[kind] || W.other;
  }

  // ------------------------------------------------------------- shell
  function flow() {
    if (S.method === 'usb') return { steps: ['connect', 'pack', 'inspect', 'back up', 'validate', 'review', 'install', 'eject', 'verify'], bodies: [uConnect, uPack, uInspect, uBackup, () => uValidate('05 · validate'), uReview, uInstall, uEject, uVerify], done: finish };
    if (S.method === 'mobile') return { steps: ['connect', 'pack', 'prepare', 'backup', 'check', 'install', 'verify'], bodies: [mConnect, mPack, mPrepare, mBackup, () => uValidate('05 · check compatibility'), mInstall, mVerify], done: finish };
    return { steps: ['choose', 'check', 'prepare', 'install', 'test'], bodies: [step1, step2, step3, step4, step5], done };
  }
  const busyNow = () => !!(X.inst && X.inst.running) || !!(X.rs && X.rs.running);
  function go(n, focus) {
    if (busyNow()) return;
    const len = flow().steps.length;
    S.step = n; S.max = Math.max(S.max, Math.min(n, len)); save(); render();
    if (focus !== false) { const h = app.querySelector('.a-head h3'); if (h) h.focus({ preventScroll: true }); app.closest('section').querySelector('.asst').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  function progress() {
    const st = flow().steps, len = st.length, fin = S.step > len, lock = busyNow();
    const cur = Math.min(S.step, len);
    const list = `<ol class="a-prog n${len}" aria-label="progress">${st.map((n, i) => {
      const k = i + 1, on = S.step === k, done = fin || k < S.step || (k <= S.max && !on);
      return `<li><button type="button" data-go="${k}" ${(k > S.max && !fin) || lock ? 'disabled' : ''} class="${on ? 'on' : done ? 'done' : ''}" ${on ? 'aria-current="step"' : ''}><b>0${k}</b>${n}</button></li>`;
    }).join('')}</ol>`;
    // phones: one line and a bar instead of nine tiny buttons
    const compact = len > 5 ? `<div class="a-progm"><span>${fin ? 'all done' : `step ${cur} of ${len} · <b>${st[cur - 1]}</b>`}</span><i style="--p:${fin ? 1 : (cur - 1) / len}"></i></div>` : '';
    return list + compact;
  }
  const MDESC = {
    usb: ['🔌', 'usb direct install', 'connect your fx‑mic. choose your pack. send it straight to your microphone.'],
    mobile: CAPS.mobile ? ['📱', 'mobile zip install', 'get a zip with only the files the mic needs, then copy them across in your files app.']
      : ['🗜️', 'zip install', 'get a zip with only the files the mic needs, back up and check the drive from this page, and drag the files across.'],
    manual: ['🗂️', 'manual install', 'download your pack, unzip it, and copy the files to the root of the fx‑mic disk.']
  };
  function methodBar() {
    if (!S.method) return '';
    const m = MDESC[S.method];
    return `<div class="a-mbar"><span><span aria-hidden="true">${m[0]}</span> ${m[1]}</span>${AVAIL.length > 1 ? `<button type="button" class="a-link" data-act="method-change">change method</button>` : ''}<a class="a-link" href="recovery.html?from=assistant#wizard">🛟 recovery</a></div>`;
  }
  function ctx() {
    if (!S.type || S.type === 'unsure') return '';
    const p = pack(), c = coll();
    if (S.type === 'auto') return '<div class="a-ctx">🔍 installing: <b>whatever you\'ve got</b> · the checker will work out what it is</div>';
    let t = TYPES[S.type].ico + ' ';
    if (S.type === 'collection') t += c ? `installing: <b>${esc(p ? p.name : c.name)}</b>${p ? ' · ' + esc(c.name) : ''}` : 'installing: <b>an fx collection</b>';
    else if (S.type === 'config') t += `installing: <b>your ${esc(SOURCES[S.source] || 'custom fx')} build</b>${live.handoff ? ` · <b>${esc(live.handoff.name)}</b> · sent from ${esc(SOURCES[live.handoff.source] || 'the forge')}` : ''}`;
    else if (S.type === 'samples') t += `installing: <b>a sample pack</b>${S.source ? ' from ' + esc(SOURCES[S.source]) : ''}`;
    else t += 'installing: <b>a custom build</b>';
    return `<div class="a-ctx">${t}</div>`;
  }
  const head = (label, title, sub) => `<div class="a-head"><p class="a-label">${label}</p><h3 tabindex="-1">${title}</h3>${sub ? `<p class="a-mute">${sub}</p>` : ''}</div>`;

  function render() {
    if (!S.method) { app.innerHTML = `<div class="asst" role="region" aria-label="installation assistant"><div class="a-step" aria-live="polite">${methodPick()}</div>${trouble()}</div>`; return; }
    const fl = flow(), body = S.step > fl.steps.length ? fl.done() : fl.bodies[S.step - 1]();
    app.innerHTML = `<div class="asst m-${S.method}" role="region" aria-label="installation assistant">${methodBar()}${progress()}<div class="a-step" aria-live="polite">${body}</div>${trouble()}</div>`;
  }

  // ------------------------------------------------------------- 01 choose
  function step1() {
    if (S.unsure) return unsure();
    return head('01 · choose', 'what are you installing?', 'pick the closest match. you can change it later without losing anything.') + choosePanel() +
      `<div class="a-bar"><button type="button" class="a-btn pri" data-go="2" ${chosen() ? '' : 'disabled'}>check my files →</button>${S.type ? '<button type="button" class="a-link" data-act="reset">start over</button>' : ''}</div>`;
  }
  const chosen = () => !!(S.type && S.type !== 'unsure' && (S.type !== 'collection' || pack()) && (!(S.type === 'config' && S.source === 'characters') || S.vc || live.files));
  const isVoice = () => S.type === 'config' && S.source === 'characters';
  const typeOn = k => k === 'characters' ? isVoice() : k === 'config' ? (S.type === 'config' && !isVoice()) : S.type === k;
  function choosePanel() {
    let h =
      `<div class="a-cards types" role="group" aria-label="what are you installing">${Object.entries(TYPES).map(([k, t]) =>
        `<button type="button" class="a-card" data-type="${k}" aria-pressed="${typeOn(k)}"><span class="ico" aria-hidden="true">${t.ico}</span><span><strong>${t.name}</strong><small>${t.desc}</small></span></button>`).join('')}</div>`;
    if (S.type === 'collection') {
      h += `<div class="a-sub"><p class="a-label">which collection?</p><div class="a-cards colls" role="radiogroup" aria-label="collection">${CAT.map(c =>
        `<button type="button" role="radio" class="a-card" data-coll="${c.id}" aria-checked="${S.coll === c.id}"><span><strong>${esc(c.name)}</strong><small>${esc(c.tagline)} · ${c.packs.length} pack${c.packs.length === 1 ? '' : 's'}</small></span></button>`).join('')}</div></div>`;
      const c = coll();
      if (c) h += `<div class="a-sub" id="a-packs"><p class="a-label">which pack? only one fits on the mic at a time</p><div class="a-cards packs" role="radiogroup" aria-label="pack">${c.packs.map(p =>
        `<button type="button" role="radio" class="a-card" data-pack="${p.id}" aria-checked="${S.pack === p.id}"><span><strong>${esc(p.name)}</strong><span class="fx">${p.presets.map(esc).join(' · ')}</span></span></button>`).join('')}</div>
        <p class="a-mute" style="margin-top:10px;font-size:13.5px">not sure which one you downloaded? pick either. the checker recognises every pack and will tell you.</p></div>`;
    }
    if (S.type === 'config' || S.type === 'samples') {
      const opts = S.type === 'config' ? ['fxmaker', 'forge', 'characters'] : ['sampleforge', null];
      h += `<div class="a-sub"><p class="a-label">made with</p><div class="a-sets">${opts.map(o =>
        `<button type="button" class="a-chip" data-source="${o || ''}" aria-pressed="${S.source === o}">${o ? esc(SOURCES[o]) : 'something else'}</button>`).join('')}</div></div>`;
    }
    if (isVoice()) h += voicePanel();
    return h;
  }
  function unsure() {
    const Q = [
      ['collection', 'the download button on a collection card or collection page', '📦'],
      ['config', 'ND FX Maker or ND Custom FX Forge', '🎛️'],
      ['samples', 'Sample Forge, or it\'s just sounds', '🔊'],
      ['custom', 'i made or edited it, or someone sent it to me', '🧪'],
      ['auto', 'no idea at all', '🌫️']
    ];
    return head('01 · choose', 'no problem. where did it come from?', 'you don\'t need to know file types. the assistant will look at the files with you.') +
      `<div class="a-cards types">${Q.map(([k, t, i]) => `<button type="button" class="a-card" data-unsure="${k}"><span class="ico" aria-hidden="true">${i}</span><span><strong>${t}</strong></span></button>`).join('')}</div>
      <div class="a-sub"><p class="a-label">what's in an fx‑mic pack, anyway?</p>
      <div class="a-tree" aria-label="an fx-mic pack"><ul>
        <li class="dir"><span aria-hidden="true">💽</span><span class="nm">fx-mic disk <span class="a-mute">(the mic, plugged into a computer)</span></span></li>
        <li><span class="br">├── </span><span aria-hidden="true">🎛️</span><span class="nm">config.json <span class="a-mute">· the effects: orange button, handle, shake</span></span></li>
        <li><span class="br">├── </span><span aria-hidden="true">🔊</span><span class="nm">1.wav  2.wav  3.wav <span class="a-mute">· the sounds</span></span></li>
        <li><span class="br">└── </span><span aria-hidden="true">🔊</span><span class="nm">4.wav <span class="a-mute">· white picks one, grey plays it</span></span></li>
      </ul></div><p class="a-mute" style="margin-top:10px;font-size:13.5px">that's all a pack is: up to five files, copied to the top level of the mic's drive. everything else in a download (readmes, folders of named sounds, single effects) stays on your computer.</p></div>
      <div class="a-bar"><button type="button" class="a-link" data-act="unsure-back">← back to the list</button></div>`;
  }

  // ------------------------------------------------------------- 02 check
  function step2() {
    const c = coll(), p = pack();
    const byo = S.type === 'collection' && c && c.byo;
    const dl = byo ? c.byo.builder : S.type === 'collection' && c ? (p && p.download) || c.download : null;
    const dlText = byo ? 'build the samples from your ep–1320 ↗' : S.type === 'collection' && c ? (p && p.download ? `download ${esc(p.name)} ↓` : `download ${esc(c.name)} ↓`) : null;
    const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const canDir = !isApple && 'webkitdirectory' in document.createElement('input');
    let h = head('02 · check', 'check your files', 'drop in the zip you downloaded, or the files themselves. the assistant opens them and checks the names, structure and contents against the ep–2350 guide.') + ctx();
    if (S.check && S.check.mode === 'manual') return h + manual();
    h += dropZone(canDir, dl, dlText);
    if (live.err) h += `<div class="a-rec"><b>couldn't open that</b>${esc(live.err)}</div>`;
    if (live.report) h += report();
    else if (S.check && S.check.mode === 'files') h += `<div class="a-rec"><b>checked earlier on this device</b>${esc(S.check.label)}: ${statusWord(S.check.status)}. add the files again to see the full report.</div>`;
    h += `<div class="a-bar">${(live.report || S.check) ? `${(live.report || S.check).guardBlocked ? '' : `<button type="button" class="a-btn pri" data-go="3">${(live.report || S.check).status === 'fail' ? 'continue anyway →' : 'prepare to install →'}</button>`}` : ''}
      <button type="button" class="a-btn ghost" data-act="manual">no files on this device? use the checklist</button>
      <button type="button" class="a-link" data-go="1">← back</button></div>`;
    return h;
  }
  function dropZone(canDir, dl, dlText) {
    const c = coll(), p = pack();
    return `<label class="a-drop" id="a-drop"><input class="a-vh" type="file" id="a-files" multiple accept=".zip,.json,.wav,.WAV,application/zip,application/json,audio/wav,audio/x-wav,audio/*">
      <span class="big" aria-hidden="true">⌁</span><strong>${live.busy ? 'opening…' : 'drop your zip or files here'}</strong><small>or tap to choose · zip, config.json, wavs</small></label>
      <div class="a-pick">${canDir ? `<label class="a-btn ghost small"><input class="a-vh" type="file" id="a-dir" webkitdirectory multiple>choose a whole folder</label>` : ''}
      ${dl ? `<a class="a-btn ghost small" href="${esc(dl)}" data-goatcounter-click="assistant-download" data-goatcounter-title="Assistant download: ${esc(p ? p.name : c ? c.name : '')}">${dlText}</a>` : ''}</div>
      <p class="a-privacy">🔒 your files stay on this device. nothing is uploaded.</p>`;
  }
  const statusWord = s => ({ ok: 'COMPATIBLE', warn: 'REVIEW', fail: 'NOT READY' }[s] || s);
  const icon = s => ({ ok: '✅', warn: '⚠️', fail: '❌', info: 'ℹ️' }[s]);

  function report() {
    const r = live.report, set = live.sets[live.set], p = pack();
    const pname = r.recognised ? r.recognised.pack.name : r.config && r.config.name ? lc(r.config.name) : set.config ? 'your config' : 'loose samples';
    const rule = '━'.repeat(60);
    const required = r.rows.some(x => x.state === 'fail' && /missing|configuration|file names/.test(x.label)) ? 'missing' : 'present';
    const unexpected = Object.entries(r.extras).filter(([k, v]) => v && ['system', 'audio', 'other'].includes(k)).reduce((a, [, v]) => a + v, 0);
    const notCopied = r.extras.docs + r.extras.fx + r.extras.sources + r.extras.otherSets;
    const st = { ok: ['🟢', 'COMPATIBLE', 'file structure verified. ready to install.'], warn: ['🟠', 'REVIEW', 'the pack may work, but something deserves a look.'], fail: ['🔴', 'NOT READY', 'required files or structure are missing.'] }[r.status];
    let h = '';
    if (live.sets.length > 1) h += `<div class="a-sub"><p class="a-label">this download holds ${live.sets.length} ${live.sets.some(s => s.test) ? 'configs' : 'packs'}. only one fits on the mic at a time: which one?</p>
      <div class="a-sets">${live.sets.map((s, i) => { return `<button type="button" class="a-chip" data-set="${i}" aria-pressed="${i === live.set}">${esc(setName(s))}${s.test ? ' (test)' : ''}</button>`; }).join('')}</div></div>`;
    h += `<div class="a-report" role="status"><div class="a-rule" aria-hidden="true">${rule}</div><h4>compatibility report</h4>
      <dl class="a-meta"><dt>pack</dt><dd>${esc(pname)}</dd>
      <dt>effects</dt><dd>${r.presets.length ? r.presets.length + ' detected' : r.usesBuiltIn ? '—' : set.config ? 'none readable' : 'not included'}</dd>
      <dt>samples</dt><dd>${set.wavs.length} detected${r.usesBuiltIn ? ' · uses built-in sounds' : ''}</dd>
      <dt>configuration</dt><dd>${set.config ? (r.config ? 'detected' : 'unreadable') : S.type === 'samples' ? 'not needed' : 'not found'}</dd>
      <dt>required files</dt><dd>${required}</dd>
      <dt>unexpected files</dt><dd>${unexpected ? unexpected + ' (see below)' : 'none'}${notCopied ? ` · ${notCopied} extra${notCopied > 1 ? 's' : ''} that stay on your computer` : ''}</dd>
      <dt>size on the mic</dt><dd>${r.storage ? kb(r.storage.used) + ' of ~' + kb(A.CAP) : '—'}</dd></dl>
      <h4>status</h4><div class="a-status ${r.status}"><span>${st[0]} ${st[1]}</span><span class="a-tag file">file verified</span></div><p class="a-mute" style="font:13px var(--sans);margin:0">${st[2]}</p>
      <div class="a-rule" aria-hidden="true">${rule}</div>
      <ul class="a-rows">${r.rows.map(x => `<li class="${x.state}"><span aria-hidden="true">${icon(x.state)}</span><span><b>${esc(x.label)}</b>${esc(x.msg)}</span></li>`).join('')}</ul>
      ${r.recs.length ? `<div class="a-rec"><b>recommendation</b>${r.recs.map(esc).join(' ')}</div>` : ''}
      <p class="a-honest"><span class="a-tag file">file verified</span> this page opened and read these files on your device. <span class="a-tag hw">hardware: not verified</span> a web page can't talk to the fx‑mic, so nothing here can promise the mic will accept it. you'll hear that for yourself when you test it.</p></div>`;
    h += `<div class="a-sub"><p class="a-label">what you've got · tap ❓ on any file</p>${tree()}</div>`;
    return h;
  }
  function setName(s) {
    if (s.config && s.cfgName) { const id = A.identify({ name: s.cfgName, presets: [] }, CAT); return id ? id.pack.name : lc(s.cfgName); }
    const d = s.dir.split('/').filter(x => !/^fx-mic-disk$/i.test(x)).pop();
    return lc(d || (s.config ? 'config at the top' : 'loose wavs'));
  }

  // the download as a tree; files that go on the mic are marked
  function tree() {
    const set = live.sets[live.set], go = new Set([set.config, ...set.wavs].filter(Boolean));
    const ents = live.entries.slice().sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
    const nodes = [], seen = new Set();
    for (const e of ents) {
      const parts = e.path.split('/');
      for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join('/'); if (!seen.has(d)) { seen.add(d); nodes.push({ dir: true, path: d, depth: i - 1, name: parts[i - 1] }); } }
      nodes.push({ e, path: e.path, depth: parts.length - 1, name: parts[parts.length - 1] });
    }
    // fold system junk folders; keep the list short on phones
    const shown = nodes.filter(n => !(n.dir && /^__MACOSX/.test(n.path)) && !(n.e && /^__MACOSX\//.test(n.path)));
    const hiddenSys = nodes.length - shown.length;
    const LIMIT = 60, list = shown.slice(0, LIMIT);
    const ico = k => ({ config: '🎛️', slot: '🔊', 'slot-misnamed': '🔊', 'config-misnamed': '🎛️', 'json-other': '📄', 'wav-other': '🎵', 'audio-other': '🎵', doc: '📝', system: '👻', zip: '🗜️', tool: '⚙️' }[k] || '📄');
    let h = `<div class="a-tree"><ul>${list.map((n, i) => {
      const pad = n.depth ? '│  '.repeat(n.depth - 1) + '├─ ' : '';
      if (n.dir) return `<li class="dir"><span class="br">${pad}</span><span aria-hidden="true">📁</span><span class="nm">${esc(n.name)}</span><button type="button" class="q" data-what="dir" data-name="${esc(n.name)}" data-i="${i}" aria-expanded="false" aria-label="what is this folder?">?</button></li>`;
      const k = n.e.kind, role = go.has(n.e) ? ['go', 'to mic'] : ['system', 'audio-other', 'other', 'config-misnamed', 'slot-misnamed'].includes(k) ? ['no', 'don\'t copy'] : ['stay', 'keep'];
      return `<li><span class="br">${pad}</span><span aria-hidden="true">${ico(k)}</span><span class="nm">${esc(n.name)}</span><span class="sz">${kb(n.e.size)}</span><span class="role ${role[0]}">${role[1]}</span><button type="button" class="q" data-what="${k}" data-name="${esc(n.name)}" data-i="${i}" aria-expanded="false" aria-label="what is ${esc(n.name)}?">?</button></li>`;
    }).join('')}</ul>${shown.length > LIMIT ? `<p class="more">…and ${shown.length - LIMIT} more</p>` : ''}${hiddenSys ? `<p class="more">+ ${hiddenSys} hidden __MACOSX entries (don't copy)</p>` : ''}</div>`;
    return h;
  }

  function manual() {
    const t = S.type, c = coll();
    const nola = c && c.layout === 'samples-sub';
    const items = [
      ['unzip', 'i unzipped the download', 'on a computer: double-click it. on a phone: open it in the files app.'],
      t === 'samples' ? null : ['cfg', 'i can see config.json', nola ? 'in the pack folder (01_THE_HOLLOW_SAINT etc.).' : 'in the pack folder' + (c && c.layout === 'disk-folder' ? ' (inside its fx-mic-disk folder in the whole-collection zip).' : '.')],
      ['wav', 'i can see 1.wav, 2.wav, 3.wav and 4.wav', nola ? 'in the pack\'s samples folder.' : t === 'config' ? 'only needed if your build has its own sounds.' : 'next to config.json.'],
      ['names', 'the names are exact', 'no "config 2.json", "1 (1).wav" or "1.wav.wav".'],
      ['one', 'i\'m installing one pack', 'only one pack fits on the mic at a time.']
    ].filter(Boolean);
    const done = items.filter(i => S.manual[i[0]]).length;
    return `<div class="a-rec" style="margin:0 0 12px"><b>manual checklist mode</b>nothing is being inspected here: these are things you confirm yourself, so they're marked <span class="a-tag user">user confirmed</span>. when you're at a computer with the files, the file checker can do this for you.</div>
      <ul class="a-check">${items.map(([id, t1, t2]) => `<li class="${S.manual[id] ? 'on' : ''}"><label><input type="checkbox" data-manual="${id}" ${S.manual[id] ? 'checked' : ''}><span><span class="t">${t1}</span><small>${t2}</small></span></label></li>`).join('')}</ul>
      <p class="a-count">${done} of ${items.length} confirmed</p>
      <div class="a-bar"><button type="button" class="a-btn pri" data-go="3" ${done === items.length ? '' : 'disabled'}>prepare to install →</button><button type="button" class="a-btn ghost" data-act="files">check real files instead</button><button type="button" class="a-link" data-go="1">← back</button></div>`;
  }

  async function takeFiles(files, given) {
    if (!given && (!files || !files.length)) return;
    live = Object.assign(live, { busy: true, err: null, report: null }); if (!given) live.handoff = null; render();
    try {
      const { entries, zips } = given || await A.entriesFromFiles([...files]);
      if (!entries.length) throw new Error('there were no files in that.');
      const sets = await A.locate(entries);
      for (const s of sets) if (s.config) { try { s.cfgName = JSON.parse(new TextDecoder().decode(await s.config.bytes())).name; } catch (_) {} }
      live.entries = entries; live.zips = zips; live.sets = sets;
      if (!sets.length) {
        const any = entries.filter(e => e.kind !== 'system');
        const audio = any.some(e => e.kind === 'audio-other' || e.kind === 'wav-other');
        throw new Error(audio ? 'no config.json or 1.wav–4.wav in there. your sounds need to become 1.wav–4.wav first: Sample Forge can do that.' : `no config.json or 1.wav–4.wav in there (${any.length} file${any.length === 1 ? '' : 's'}). is this the right download?`);
      }
      // pick the set that matches what the user said they're installing
      let pick = 0;
      const p = pack();
      if (p) { const i = sets.findIndex(s => s.cfgName && lc(s.cfgName) === lc(p.configName)); if (i >= 0) pick = i; }
      await analyse(pick);
    } catch (e) {
      const m = e && e.message;
      live.err = m === 'NOT_ZIP' ? 'that zip seems damaged or incomplete. download it again.' : m === 'ZIP64' ? 'this zip is in a format the checker can\'t read. unzip it and choose the files instead.' : m === 'BAD_ZIP' ? 'that zip seems damaged. download it again.' : m || 'something went wrong reading that.';
      live.report = null;
    }
    live.busy = false; render();
  }
  async function analyse(i) {
    live.set = i;
    const set = live.sets[i];
    const expect = { type: S.type === 'unsure' ? 'auto' : S.type, pack: S.type === 'collection' ? pack() : null };
    const r = await A.checkSet(set, live.entries, expect, CAT);
    live.report = r;
    // the exact bytes that would go on the mic (usb and mobile installs write or zip these)
    live.files = null;
    if (U) { try { live.files = await U.packFiles(set); } catch (_) { live.files = null; } }
    X.approve = false; X.warnAck = false; X.inst = null; X.ver = null; X.mzip = null; X.mver = null;
    // adopt a recognised pack so later steps can be specific
    if (r.recognised && (S.type === 'auto' || S.type === 'custom' || (S.type === 'collection' && !pack()))) { if (S.type !== 'custom') { S.type = 'collection'; } S.coll = r.recognised.collection.id; S.pack = r.recognised.pack.id; }
    if (S.type === 'auto') S.type = set.config ? 'custom' : 'samples';
    const files = [set.config, ...set.wavs.slice().sort((a, b) => a.path.localeCompare(b.path))].filter(Boolean).map(e => ({ from: e.path, to: e.path.split('/').pop().toLowerCase(), size: e.size }));
    S.check = { mode: 'files', status: r.status, label: setName(set), hasConfig: !!set.config, wavCount: set.wavs.length, usesBuiltIn: r.usesBuiltIn,
      presets: r.presets, playmodes: r.playmodes, files, sizes: Object.fromEntries(files.map(f => [f.to, f.size])) };
    save();
  }

  // ------------------------------------------------------------- 03 prepare
  function plan() {
    const ch = changes(), r = S.check, filesOK = r && r.mode === 'files';
    const it = [];
    if (ch.cfg) it.push(['bcfg', 'back up your current fx configuration', 'copy config.json from the fx-mic disk to your computer.']);
    if (ch.wav !== false) it.push(['bwav', 'back up your existing samples', 'copy 1.wav–4.wav from the fx-mic disk to your computer.']);
    it.push(['conf', 'confirm your downloaded files', filesOK ? `checked in step 02: ${statusWord(r.status).toLowerCase()} <span class="a-tag file">file verified</span>` : r && r.mode === 'manual' ? 'confirmed in step 02 <span class="a-tag user">user confirmed</span>' : 'go back to step 02 to check them.']);
    it.push(['fw', 'update the fx‑mic firmware if it\'s old', 'reloading a pack by ejecting needs firmware 1.0.5 or newer. downloads: teenage.engineering/downloads/ep-2350.']);
    it.push(['conn', 'connect your ep‑2350', 'remove the lower lid, plug usb‑c into your computer, press the handle to power on.']);
    it.push(['copy', 'transfer the required files', 'to the top level of the fx-mic disk.']);
    it.push(['eject', 'safely eject / disconnect', 'the mic restarts and loads the pack.']);
    it.push(['test', 'test your new effects', 'step 05 walks you through it.']);
    return it;
  }
  const pkey = () => [S.type, S.coll, S.pack, S.source].join(':');
  const ticks = () => (S.ticks[pkey()] = S.ticks[pkey()] || {});
  function checklist(items) {
    const t = ticks(), n = items.filter(i => t[i[0]]).length;
    return `<ul class="a-check">${items.map(([id, a, b]) => `<li class="${t[id] ? 'on' : ''}"><label><input type="checkbox" data-tick="${id}" ${t[id] ? 'checked' : ''}><span><span class="t">${a}</span><small>${b}</small></span></label></li>`).join('')}</ul><p class="a-count">${n} of ${items.length} done <span class="a-tag user">user confirmed</span> · saved on this device</p>`;
  }
  function step3() {
    const ch = changes(), what = [ch.cfg && 'configuration', ch.wav !== false && 'samples'].filter(Boolean).join(' and/or ');
    const open = !!live.showBackup;
    let h = head('03 · prepare', 'before you install', '') + ctx();
    h += `<div class="a-warncard"><h4>⚠️ before you install</h4><p>your current fx‑mic ${what || 'setup'} ${ch.cfg && ch.wav !== false ? 'may' : 'will'} be replaced by this installation. back up anything you want to keep first.</p>
      <p style="margin:0">you're probably fine. just make a backup before experimenting: it takes a minute and it's the only way back.</p>
      <div class="a-bar" style="margin-top:12px"><button type="button" class="a-btn small" data-act="backup" aria-expanded="${open}">${open ? 'hide' : 'show me what to back up'}</button></div>
      ${open ? `<div class="a-backup">
        ${ch.cfg ? `<div><b>config.json</b>your current effects: the four on the orange button and what the handle and shake do. installing a pack replaces it.</div>` : ''}
        ${ch.wav !== false ? `<div><b>1.wav · 2.wav · 3.wav · 4.wav</b>your current sounds on the white button. ${ch.wav ? 'this pack replaces them.' : 'if your build brings its own sounds, these get replaced.'}</div>` : ''}
        ${!ch.cfg ? `<div><b>config.json stays</b>a sample pack doesn't touch it, but copying it too costs nothing.</div>` : ''}
        <div><b>how</b>with the mic connected, select everything on the <span class="files">fx-mic disk</span> and copy it into a folder on your computer, e.g. <span class="files">fx-mic backup ${today}</span>.</div>
        <div><b>why it matters</b>teenage engineering doesn't publish the mic's factory config file, so your own copy is the reliable way back. to restore, copy it back to the top level and eject.</div>
      </div>` : ''}</div>`;
    h += `<p class="a-label">your installation plan</p>${checklist(plan())}`;
    h += `<div class="a-bar"><button type="button" class="a-btn pri" data-act="ack">${S.ack ? 'backup acknowledged · continue →' : 'i\'ve backed up, or don\'t need to →'}</button><button type="button" class="a-link" data-go="2">← back</button></div>`;
    return h;
  }

  // ------------------------------------------------------------- 04 install
  function mapFiles() {
    const r = S.check, c = coll(), p = pack();
    if (r && r.mode === 'files' && r.files && r.files.length) return r.files.map(f => [f.from, f.to]);
    const ch = changes();
    const out = [];
    let pre = '', wpre = '';
    if (S.type === 'collection' && p) {
      if (c.layout === 'samples-sub') { pre = (p.download ? '' : '<pack folder>/'); wpre = pre + 'samples/'; }
      else pre = '<pack folder>/';
      wpre = wpre || pre;
    } else pre = wpre = '<your download>/';
    if (ch.cfg) out.push([pre + 'config.json', 'config.json']);
    if (ch.wav !== false) for (let i = 1; i <= 4; i++) out.push([wpre + i + '.wav', i + '.wav' + (ch.wav === null ? ' (if your build has its own sounds)' : '')]);
    return out;
  }
  function step4() {
    const c = coll(), p = pack(), ch = changes();
    const title = { collection: 'installing a complete fx collection', config: `installing your ${SOURCES[S.source] || 'custom fx'} build`, samples: 'installing a sample pack', custom: 'installing a custom build' }[S.type] || 'installing';
    const files = mapFiles(), n = files.length;
    const what = ch.cfg && ch.wav !== false ? `config.json${ch.wav === null ? ' (plus 1.wav–4.wav if your build has its own sounds)' : ' and 1.wav–4.wav'}` : ch.cfg ? 'config.json' : '1.wav–4.wav';
    const steps = [];
    if (S.type === 'collection' && c && c.byo) steps.push(['dl', 'build the pack', `the sounds aren't included. <a href="${esc(c.byo.builder)}">make them from your own ep–1320 ↗</a>: the builder hands you the pack zip.`]);
    else if (S.type === 'collection') steps.push(['dl', 'download the pack', p && (p.download || c.download) ? `<a href="${esc(p.download || c.download)}">${p.download ? 'download ' + esc(p.name) : 'download the ' + esc(c.name)} ↓</a>` : 'from its collection card above.']);
    steps.push(['unzip', 'unzip it', 'double-click it on a computer. on a phone, the files app opens zips (but you\'ll need a computer or usb‑c adapter for the mic).']);
    steps.push(['conn', 'connect the ep‑2350', 'remove the lower lid, connect usb‑c to your computer and press the handle to power on. the <span class="files">fx-mic disk</span> drive appears.']);
    steps.push(['find', 'locate the files', S.check && S.check.mode === 'files' ? `the file map shows exactly which ${n} file${n > 1 ? 's' : ''} from your download go on the mic.` : `you need ${what}. ${c && c.layout === 'samples-sub' ? 'in this collection the wavs sit in the pack\'s samples folder.' : ''}`]);
    steps.push(['bk', 'back up existing files', S.ack ? 'done in step 03 <span class="a-tag user">user confirmed</span>' : 'copy everything on the drive to a folder on your computer.']);
    steps.push(['copy', 'copy the new files', `copy ${what} to the <b>top level</b> of the drive, replacing what's there. copy the files, not the folder they came in. skip hidden files like .DS_Store.`]);
    steps.push(['eject', 'safely disconnect', 'eject first: finder → eject on a mac, "safely remove" on windows. the mic restarts with the pack.']);
    steps.push(['test', 'test the fx‑mic', 'step 05 has a quick test for this pack.']);
    const notes = (c && S.type === 'collection' && c.notes ? c.notes.slice() : []);
    if (S.type === 'samples') notes.push('your config.json stays as it is, so how each sound plays (one-shot, hold, start/stop) comes from the config already on the mic.');
    if (S.type === 'config' && S.source === 'characters') notes.push('a vocal character brings 1.wav–4.wav only when you chose its signature sounds. without them, it uses the mic\'s built-in sounds.');
    if (S.type === 'config' && S.source === 'forge') notes.push('ND Custom FX Forge only adds 1.wav–4.wav when your build has its own sounds. without them, it uses the mic\'s built-in sounds.');
    const t = ticks();
    const tick = id => ({ dl: 'dl', unzip: 'unzip', conn: 'conn', find: 'find', bk: 'bcfg', copy: 'copy', eject: 'eject', test: 'test' })[id];
    let h = head('04 · install', esc(title), 'only the steps for what you\'re installing.') + ctx();
    h += `<div class="a-two"><div><ul class="a-check">${steps.map(([id, a, b], i) => { const k = tick(id); return `<li class="${t[k] ? 'on' : ''}"><label><input type="checkbox" data-tick="${k}" ${t[k] ? 'checked' : ''}><span><span class="t">${i + 1}. ${a}</span><small>${b}</small></span></label></li>`; }).join('')}</ul></div>
      <div><p class="a-label">on your mic after installing</p><div class="a-map"><div class="disk">💽 fx-mic disk (top level)</div>${files.map(([f, to]) => `<div class="r"><span class="from">${esc(f)}</span><span class="to">${esc(to)}</span></div>`).join('')}</div>
      ${notes.length ? `<div class="a-notes">${notes.map(x => `<div class="a-note">${x}</div>`).join('')}</div>` : ''}
      </div></div>`;
    h += `<div class="a-bar"><button type="button" class="a-btn pri" data-go="5">i've installed it · test →</button><button type="button" class="a-link" data-go="3">← back</button></div>`;
    return h;
  }

  // ------------------------------------------------------------- 05 test
  function step5() {
    const p = pack(), r = S.check;
    const presets = (r && r.presets && r.presets.length ? r.presets : p ? p.presets : []).map(lc);
    const modes = (r && r.playmodes && r.playmodes.some(Boolean) ? r.playmodes : p ? p.playmodes : []);
    const builtIn = r && r.usesBuiltIn;
    let h = head('05 · test', 'make some noise', 'the only real test is the mic itself. here\'s what should happen.') + ctx();
    h += `<div class="a-buttons">
      <div><span class="dotb o"></span><span><b>orange</b> steps through the effects${presets.length ? ':' : '.'}${presets.length ? `<span class="a-seq"><span>clean</span>${presets.map(x => `<span>${esc(x)}</span>`).join('')}</span>` : ''}</span></div>
      <div><span class="dotb w"></span><span><b>white</b> picks a sound${S.type === 'samples' ? ' (your new 1.wav–4.wav)' : builtIn ? ' (this config uses the mic\'s built-in sounds)' : ''}.</span></div>
      <div><span class="dotb g"></span><span><b>grey</b> plays it${modes.some(Boolean) ? ':' : '.'}${modes.some(Boolean) ? `<span class="a-seq">${modes.map((m, i) => m ? `<span>${i + 1} · ${esc(MODES[m] || m)}</span>` : '').join('')}</span>` : ''}</span></div>
      <div><span class="dotb h"></span><span><b>handle</b>: push it to move each effect. <b>shake</b> the mic for a momentary hit. clean has no effect, so they do nothing there.</span></div></div>`;
    const T = [['fx', 'the orange button steps through my new effects', presets.length ? `you should see/hear: ${presets.slice(0, 2).map(esc).join(', ')}…` : 'each press changes the effect on your voice.'],
      ['snd', 'white and grey play my sounds', 'if you hear a horn, applause or a beep, those are built-in sounds: the wavs weren\'t found.'],
      ['mod', 'the handle and shake change the sound', 'try a loud, sustained note.']];
    if (S.type === 'samples') T.shift();
    const t = S.tested, n = T.filter(x => t[x[0]]).length;
    h += `<ul class="a-check">${T.map(([id, a, b]) => `<li class="${t[id] ? 'on' : ''}"><label><input type="checkbox" data-test="${id}" ${t[id] ? 'checked' : ''}><span><span class="t">${a}</span><small>${b}</small></span></label></li>`).join('')}</ul>
      <p class="a-count">${n} of ${T.length} heard <span class="a-tag user">user confirmed</span> · this is you confirming the hardware: the page can't hear the mic.</p>`;
    // optional drive check
    const canDir = !(/iPhone|iPad|iPod/.test(navigator.userAgent)) && 'webkitdirectory' in document.createElement('input');
    if (canDir) {
      h += `<div class="a-sub"><p class="a-label">optional · check what landed on the drive</p><p class="a-mute" style="font-size:14px">before ejecting, choose the <span class="files">fx-mic disk</span> folder itself. the assistant looks at its top level and compares it with the files you checked. your browser may ask you to confirm the folder: nothing is uploaded.</p>
        <label class="a-btn ghost small"><input class="a-vh" type="file" id="a-drive" webkitdirectory multiple>choose the fx-mic disk</label>`;
      if (live.drive) h += `<div class="a-report" role="status"><div class="a-status ${live.drive.status}"><span>${icon(live.drive.status === 'warn' ? 'warn' : live.drive.status)} ${{ ok: 'FILES ON THE DRIVE LOOK RIGHT', warn: 'REVIEW THE DRIVE', fail: 'NOT ON THE DRIVE YET' }[live.drive.status]}</span><span class="a-tag file">file verified</span></div>
        <ul class="a-rows">${live.drive.rows.map(x => `<li class="${x.state}"><span aria-hidden="true">${icon(x.state)}</span><span><b>${esc(x.label)}</b>${esc(x.msg)}</span></li>`).join('')}</ul>
        <p class="a-honest">this checked the files on the drive. whether the mic loads them is something only the mic can tell you.</p></div>`;
      h += `</div>`;
    }
    h += `<div class="a-bar"><button type="button" class="a-btn pri" data-go="6">finish →</button><button type="button" class="a-btn ghost" data-act="trouble">something's not right</button><button type="button" class="a-link" data-go="4">← back</button></div>`;
    return h;
  }

  // ------------------------------------------------------------- final
  function done() {
    const r = S.check, t = ticks(), steps = ['conn', 'copy', 'eject'].filter(k => t[k]).length;
    const heard = Object.values(S.tested).filter(Boolean).length;
    const c = coll();
    const L = [
      ['files checked', r ? (r.mode === 'files' ? '<span class="a-tag file">file verified</span>' : '<span class="a-tag user">user confirmed</span>') : '<span class="a-tag hw">skipped</span>', !!r],
      ['compatibility reviewed', r && r.mode === 'files' ? statusWord(r.status).toLowerCase() : r ? 'checklist' : '—', !!r],
      ['backup reminder acknowledged', '<span class="a-tag user">user confirmed</span>', S.ack],
      ['installation steps completed', `${steps} of 3 key steps <span class="a-tag user">user confirmed</span>`, steps === 3],
      ['heard it on the mic', heard ? '<span class="a-tag user">user confirmed</span>' : '<span class="a-tag hw">hardware not verified</span>', heard > 0]
    ];
    return `<div class="a-final"><div class="heart" aria-hidden="true">🖤</div><div class="a-head" style="margin:0"><h3 tabindex="-1">ready to make some noise</h3></div>
      <p class="a-mute">your installation checklist is complete.</p>
      <ul class="sum">${L.map(([a, b, ok]) => `<li><span aria-hidden="true">${ok ? '☑️' : '◻️'}</span><span>${a}</span><span>${b}</span></li>`).join('')}</ul>
      <div class="a-bar"><button type="button" class="a-btn pri" data-go="5">test my fx</button><a class="a-btn" href="build.html">build another pack</a><a class="a-btn ghost" href="#nola" data-act="collections">back to collections</a></div>
      ${c && S.type === 'collection' ? `<p class="a-mute" style="margin-top:12px;font-size:14px">every effect in ${esc(c.name)} is explained on <a href="${esc(c.page)}">its collection page</a>.</p>` : ''}
      <p class="strange">☾ now go make something strange ☾</p>
      <div class="a-bar"><button type="button" class="a-link" data-act="reset">install something else</button><a class="a-link" href="recovery.html?from=assistant#wizard">something went wrong →</a></div></div>`;
  }

  // ============================================================= method choice
  function methodPick() {
    let h = head('00 · how', 'how do you want to install?', CAPS.mobile ? 'these are the ways that work on this phone or tablet.' : 'pick one. you can switch later without losing your pack.');
    if (live.handoff) h += `<div class="a-ctx">🎛️ <b>${esc(live.handoff.name)}</b> is loaded and waiting</div>`;
    h += `<div class="a-cards types" role="group" aria-label="installation method">${AVAIL.map((k, i) => {
      const [ico, name, desc] = MDESC[k];
      const extra = k === 'usb' && CAPS.os === 'android' ? ' not tested on android yet: if your drive doesn\'t appear in the picker, use mobile zip install.' : '';
      return `<button type="button" class="a-card" data-method="${k}"><span class="ico" aria-hidden="true">${ico}</span><span><strong>${name}${i === 0 ? ' <span class="a-tag file">best here</span>' : ''}</strong><small>${desc}${extra}</small></span></button>`;
    }).join('')}</div>`;
    if (!CAPS.direct) {
      const why = CAPS.os === 'ios' ? 'iphone and ipad browsers can\'t write to a usb drive from a web page. mobile zip install gets the files ready, and the files app does the copying.'
        : CAPS.why === 'frame' ? 'this page is open inside another page, which blocks drive access. open the hub on its own to use usb direct install.'
        : CAPS.why === 'insecure' ? 'drive access only works on a secure (https) page. open the hub at its normal address to use usb direct install.'
        : CAPS.os === 'android' ? 'this browser can\'t write to a usb drive from a web page, so mobile zip install is the way: the files app does the copying.'
        : 'usb direct install needs a browser that can save straight into a folder you choose (chrome or edge). this one can\'t write to drives, so <b>zip install</b> does everything else for you: it reads your fx‑mic disk to back it up, checks the pack, gives you just the files to drag across, then checks the drive again. switch to chrome or edge any time for one-click installs.';
      h += `<div class="a-rec"><b>why there's no usb direct install here</b>${why}</div>`;
    }
    return h;
  }

  // ============================================================= shared bits for usb + mobile
  const tagF = '<span class="a-tag file">file verified</span>', tagU = '<span class="a-tag user">user confirmed</span>', tagH = '<span class="a-tag hw">hardware not verified</span>';
  const packLabel = () => { const r = live.report, p = pack(); return r && r.recognised ? r.recognised.pack.name : p ? p.name : r && r.config && r.config.name ? lc(r.config.name) : live.handoff ? live.handoff.name : 'your pack'; };
  const collLabel = () => { const r = live.report, c = coll(); return r && r.recognised ? r.recognised.collection.name : c ? c.name : S.source ? SOURCES[S.source] || 'your own build' : 'your own build'; };
  const driveOk = () => !!(X.insp && (X.insp.looks === 'likely' || X.conn.confirmed));
  const sig = insp => insp ? insp.present.map(n => n + ':' + insp.pack[n].size).join('|') : '';
  const backupOk = () => !!(X.insp && (X.insp.empty || (X.bk && X.bk.ok && X.bk.sig === sig(X.insp))));
  const bar = (inner, stick) => `<div class="a-bar${stick ? ' a-stick' : ''}">${inner}</div>`;
  function save$(bytes, name, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type: type || 'application/zip' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
    return url;
  }
  function driveLine() {
    if (!X.dir) return `<div class="a-drive off"><span class="dot" aria-hidden="true"></span><span><b>no drive selected</b>nothing is connected to this page yet</span></div>`;
    if (X.conn.lost) return `<div class="a-drive lost"><span class="dot" aria-hidden="true"></span><span><b>drive not reachable</b>it was unplugged, ejected or went to sleep</span><button type="button" class="a-btn small" data-act="connect">reconnect</button></div>`;
    const ok = driveOk();
    return `<div class="a-drive ${ok ? 'on' : 'maybe'}"><span class="dot" aria-hidden="true"></span><span><b>${esc(X.insp ? X.insp.name || 'drive' : 'drive')}</b>${ok ? (X.insp.looks === 'likely' ? 'selected · looks like the fx‑mic disk' : 'selected · you confirmed it\'s the fx‑mic disk') : 'selected · not confirmed as the fx‑mic yet'}</span></div>`;
  }
  const fileIco = k => ({ config: '🎛️', slot: '🔊', system: '👻', 'slot-misnamed': '🔊', 'config-misnamed': '🎛️' }[k] || '📄');
  function fileCards(insp) {
    const rows = insp.files.map(f => {
      const isPack = insp.present.some(n => insp.pack[n] === f);
      const role = isPack ? ['go', 'pack file'] : f.kind === 'system' ? ['stay', 'hidden · left alone'] : ['stay', 'left alone'];
      return `<li><span aria-hidden="true">${fileIco(f.kind)}</span><span class="nm">${esc(f.name)}</span><span class="sz">${f.size == null ? '?' : kb(f.size)}</span><span class="role ${role[0]}">${role[1]}</span></li>`;
    }).concat(insp.dirs.map(d => `<li><span aria-hidden="true">📁</span><span class="nm">${esc(d.name)}</span><span class="sz">folder</span><span class="role stay">left alone</span></li>`));
    return rows.length ? `<ul class="a-files">${rows.join('')}</ul>` : `<p class="a-mute">the drive is empty.</p>`;
  }
  function needDrive(label) {
    return head(label, 'connect your fx‑mic first', 'this step reads the drive, and no drive is selected (a reload or an unplug clears it).') + bar('<button type="button" class="a-btn pri" data-go="1">go to connect →</button>');
  }
  function needPack(label, to) {
    return head(label, 'choose your pack first', 'this step needs the pack\'s files, and none are loaded (a reload clears them: they\'re never stored).') + bar(`<button type="button" class="a-btn pri" data-go="${to}">go to the pack →</button>`);
  }

  // ============================================================= usb 01 connect
  function uConnect() {
    let h = head('01 · connect', 'connect your fx‑mic', 'your browser asks you to choose the mic\'s drive. this page can only see the folder you pick, and only while it\'s open.');
    h += `<ol class="a-guide">
      <li><span class="n">1</span><span>remove the <b>lower cover</b> from the ep‑2350.</span></li>
      <li><span class="n">2</span><span>connect <b>usb‑c</b> to your computer (a data cable, not charge‑only).</span></li>
      <li><span class="n">3</span><span><b>hold the handle</b> to power the fx‑mic on normally.</span></li>
      <li><span class="n">4</span><span>wait for the <span class="files">fx-mic disk</span> drive to appear on your computer.</span></li>
      <li><span class="n">5</span><span>press <b>connect my fx‑mic</b> and choose that drive itself (not a folder on it). allow <b>edit files</b> when asked.</span></li></ol>`;
    h += driveLine();
    if (X.conn.err) h += `<div class="a-rec"><b>${X.conn.code === 'cancelled' ? 'not connected' : 'couldn\'t connect'}</b>${esc(X.conn.err)}</div>`;
    const I = X.insp;
    if (X.dir && I && !X.conn.lost) {
      h += `<div class="a-report" role="status"><h4>is this the fx‑mic?</h4><ul class="a-rows">
        ${I.signs.map(s => `<li class="ok"><span aria-hidden="true">✅</span><span>${esc(s)}</span></li>`).join('')}
        ${I.doubts.map(s => `<li class="warn"><span aria-hidden="true">⚠️</span><span>${esc(s)}</span></li>`).join('')}
        ${!I.signs.length && !I.doubts.length ? `<li class="warn"><span aria-hidden="true">⚠️</span><span>no clear sign either way: the folder is ${I.files.length ? 'not one the assistant recognises' : 'empty'}.</span></li>` : ''}</ul>
        ${I.looks !== 'likely' ? `<ul class="a-check" style="margin-top:10px"><li class="${X.conn.confirmed ? 'on' : ''}"><label><input type="checkbox" data-confirmdrive ${X.conn.confirmed ? 'checked' : ''}><span><span class="t">yes, "${esc(I.name || 'this folder')}" is my fx‑mic's drive</span><small>${I.looks === 'unlikely' ? 'this doesn\'t look like the mic. only tick this if you\'re sure: the install writes to the folder you chose.' : 'the browser can\'t tell for certain, so you confirm it.'}</small></span></label></li></ul>` : ''}
        <p class="a-honest">${tagF} read from the folder you chose. the page can't see usb devices, only the folder, so "looks like" is the best it can say.</p></div>`;
    }
    const next = driveOk() && !X.conn.lost;
    h += bar(`${X.dir && !X.conn.lost ? `<button type="button" class="a-btn pri" data-go="2" ${next ? '' : 'disabled'}>choose your pack →</button><button type="button" class="a-btn ghost" data-act="connect">choose a different drive</button><button type="button" class="a-link" data-act="disconnect">disconnect</button>`
      : `<button type="button" class="a-btn pri" data-act="connect">connect my fx‑mic</button>`}`, true);
    return h;
  }

  // ============================================================= usb 02 pack · mobile 02/03
  function loadPanel() {
    const c = coll(), p = pack();
    let h = '';
    if (live.report && live.files && live.files.length) {
      h += `<div class="a-loaded" role="status"><span aria-hidden="true">✓</span><span><b>${esc(packLabel())}</b>${live.files.map(f => `<span class="files">${esc(f.name)}</span>`).join(' ')} · ${kb(live.files.reduce((a, f) => a + f.bytes.length, 0))}${live.handoff ? ` · sent from ${esc(SOURCES[live.handoff.source] || 'a hub tool')}` : ''}</span><button type="button" class="a-link" data-act="unload">use other files</button></div>`;
      if (live.sets.length > 1) h += `<div class="a-sub"><p class="a-label">this download holds ${live.sets.length} packs. only one fits on the mic: which one?</p><div class="a-sets">${live.sets.map((s, i) => `<button type="button" class="a-chip" data-set="${i}" aria-pressed="${i === live.set}">${esc(setName(s))}${s.test ? ' (test)' : ''}</button>`).join('')}</div></div>`;
    } else {
      if (S.type === 'collection' && c && p && !c.byo) h += `<div class="a-bar" style="margin-top:0"><button type="button" class="a-btn pri" data-act="fetchpack" ${live.busy ? 'disabled' : ''}>${live.busy ? 'getting it…' : `get ${esc(p.name)} from the hub`}</button></div><p class="a-mute" style="font-size:13.5px">it downloads straight into this page, nothing to unzip. already downloaded it? drop the zip below instead.</p>`;
      if (S.type && S.type !== 'unsure') h += dropZone(false, null, null);
      else h += `<p class="a-mute">pick what you're installing above, then the files.</p>`;
    }
    if (live.err) h += `<div class="a-rec"><b>couldn't open that</b>${esc(live.err)}</div>`;
    return h;
  }
  function uPack() {
    if (S.unsure) return unsure();
    const ok = chosen() && live.report && live.files && live.files.length;
    return head('02 · pack', 'choose your pack', 'a collection pack from the hub, or a build from ND FX Maker, ND Custom FX Forge or Sample Forge.') + choosePanel() +
      `<div class="a-sub"><p class="a-label">the files</p>${loadPanel()}</div>` +
      bar(`<button type="button" class="a-btn pri" data-go="3" ${ok ? '' : 'disabled'}>inspect my fx‑mic →</button><button type="button" class="a-link" data-go="1">← back</button>`, true);
  }

  // ============================================================= usb 03 inspect
  function uInspect() {
    if (!X.dir || !X.insp) return needDrive('03 · inspect');
    if (!live.files) return needPack('03 · inspect', 2);
    const I = X.insp, pl = U.plan(I, live.files);
    let h = head('03 · inspect', 'what\'s on your fx‑mic now', 'read from the drive. nothing has been changed.') + driveLine();
    h += `<div class="a-sub" style="border:0;padding-top:4px"><p class="a-label">top level of "${esc(I.name || 'the drive')}" · about ${kb(I.used)} of ~${kb(A.CAP)} used</p>${fileCards(I)}</div>`;
    if (pl.replace.length) h += `<div class="a-warncard"><h4>⚠️ installing replaces what's there</h4><p>${esc(packLabel())} would replace <b>${pl.replace.map(w => w.name).join(', ')}</b>${pl.replace.some(w => w.name === 'config.json') ? ': your current effects' : ''}${pl.replace.some(w => w.name !== 'config.json') ? (pl.replace.some(w => w.name === 'config.json') ? ' and samples' : ': your current samples') : ''}.</p><p style="margin:0">nothing is overwritten silently: you'll make a backup next and approve every replacement on the review screen.</p></div>`;
    else h += `<div class="a-rec"><b>nothing to replace</b>${I.empty ? 'there\'s no config.json or 1.wav–4.wav on the drive, so the install only adds files.' : 'the pack only adds files that aren\'t on the drive yet.'}</div>`;
    if (pl.leaves.length) h += `<p class="a-mute" style="font-size:14px;margin-top:10px">stays as it is: ${pl.leaves.map(n => `<span class="files">${n}</span>`).join(' ')}${pl.leaves.includes('config.json') ? ' (a sample pack doesn\'t change your effects)' : ' (this build doesn\'t bring its own sounds)'}.</p>`;
    return h + bar(`<button type="button" class="a-btn pri" data-go="4">back up →</button><button type="button" class="a-btn ghost" data-act="rescan">scan again</button><button type="button" class="a-link" data-go="2">← back</button>`, true);
  }

  // ============================================================= usb 04 back up
  function backupResult() {
    const b = X.bk;
    if (!b) return '';
    if (b.busy) return `<div class="a-rec" role="status"><b>backing up</b>reading the files on the drive and checking the zip…</div>`;
    if (b.err) return `<div class="a-rec" role="alert"><b>backup failed: nothing is backed up</b>${esc(b.err)}</div>`;
    const stale = X.insp && b.sig !== sig(X.insp) && !(X.inst && X.inst.result);
    return `<div class="a-okcard" role="status"><b>✓ backup made and checked ${tagF}</b><span class="files">${esc(b.name)}</span> · ${b.files.map(f => esc(f.name)).join(', ')} · ${kb(b.bytes)}
      <small>the zip was built from the files just read off the drive, then opened again to make sure every file is in it, byte for byte. your browser saved it ${CAPS.os === 'ios' ? 'to files › downloads' : CAPS.os === 'android' ? 'to your downloads folder' : 'to your downloads folder'}. <a href="${b.url}" download="${esc(b.name)}">save it again</a></small>
      ${stale ? '<small style="color:var(--a-warn)">the drive has changed since this backup. make a new one.</small>' : ''}</div>`;
  }
  function uBackup() {
    if (!X.dir || !X.insp) return needDrive('04 · back up');
    const I = X.insp;
    let h = head('04 · back up', 'back up your fx‑mic', 'teenage engineering doesn\'t publish the mic\'s factory files, so your own copy is the reliable way back.') + driveLine();
    if (I.empty) h += `<div class="a-rec"><b>nothing to back up</b>the drive has no config.json or 1.wav–4.wav, so there's nothing an install could replace.</div>`;
    else {
      h += `<p class="a-label" style="margin-top:14px">goes in the backup</p><ul class="a-files">${I.present.map(n => `<li><span aria-hidden="true">${n === 'config.json' ? '🎛️' : '🔊'}</span><span class="nm">${esc(I.pack[n].name)}</span><span class="sz">${kb(I.pack[n].size || 0)}</span></li>`).join('')}</ul>`;
      if (I.other.length) h += `<p class="a-mute" style="font-size:13.5px;margin-top:8px">the other ${I.other.length} file${I.other.length > 1 ? 's' : ''} on the drive ${I.other.length > 1 ? 'aren\'t' : 'isn\'t'} touched by the install, so ${I.other.length > 1 ? 'they stay' : 'it stays'} where ${I.other.length > 1 ? 'they are' : 'it is'}.</p>`;
      h += backupResult();
      if (!X.bk || X.bk.err || !backupOk()) h += bar(`<button type="button" class="a-btn ${X.bk && X.bk.ok ? '' : 'pri'}" data-act="backup" ${X.bk && X.bk.busy ? 'disabled' : ''}>${X.bk && X.bk.ok ? 'make a new backup' : 'make my backup zip'}</button>`);
    }
    return h + bar(`<button type="button" class="a-btn pri" data-go="5" ${backupOk() ? '' : 'disabled'}>validate the pack →</button><button type="button" class="a-link" data-go="3">← back</button>`, true);
  }

  // ============================================================= 05 validate (usb + mobile)
  function uValidate(label) {
    const packStep = S.method === 'mobile' ? 3 : 2;
    if (!live.report) return needPack(label, packStep);
    const r = live.report, n = s => r.rows.filter(x => x.state === s).length;
    let h = head(label, 'check the pack', 'structure, effects, samples, names and size, checked against the ep–2350 guide before anything goes near the mic.') + ctx();
    h += `<div class="a-badges"><span class="ok">PASS ${n('ok')}</span><span class="warn">WARNING ${n('warn')}</span><span class="fail">ERROR ${n('fail')}</span></div>`;
    h += report();
    if (r.status === 'fail') h += `<div class="a-warncard" role="alert"><h4>❌ this pack won't be installed</h4><p style="margin:0">an invalid pack can stop the mic from starting, so the assistant won't ${S.method === 'mobile' ? 'package' : 'write'} it. fix the errors above, then load it again: the <a href="forge.html">forge</a> imports and repairs a config.json, <a href="sample-forge.html">sample forge</a> fixes sounds, and the <a href="recovery.html?from=assistant#config">config checker</a> finds the broken line.</p></div>`;
    const next = S.method === 'mobile' ? 6 : 6;
    return h + bar(`<button type="button" class="a-btn pri" data-go="${next}" ${r.status === 'fail' ? 'disabled' : ''}>${S.method === 'mobile' ? 'install or download →' : 'review →'}</button><button type="button" class="a-link" data-go="${S.step - 1}">← back</button>`, true);
  }

  // ============================================================= usb 06 review
  function uReview() {
    if (!X.dir || !X.insp) return needDrive('06 · review');
    if (!live.files) return needPack('06 · review', 2);
    const I = X.insp, pl = U.plan(I, live.files), r = live.report;
    const block = [];
    if (!driveOk() || X.conn.lost) block.push(['connect and confirm your fx‑mic', 1]);
    if (!r || r.status === 'fail') block.push(['the pack didn\'t pass validation', 5]);
    if (!backupOk()) block.push(['make a backup of what\'s on the drive', 4]);
    if (!pl.fits) block.push([`the drive would need about ${kb(pl.after)}, more than the mic's ~${kb(pl.cap)}${pl.hiddenUsed ? ` (${kb(pl.hiddenUsed)} of that is hidden files: see "not enough disk space" in the recovery center)` : ''}`, 0]);
    const needApprove = pl.replace.length > 0, needWarn = r && r.status === 'warn';
    const can = !block.length && (!needApprove || X.approve) && (!needWarn || X.warnAck);
    const li = w => `<li><span class="nm">${esc(w.name)}</span><span class="sz">${kb(w.size)}${w.old ? ` · replaces ${kb(w.old.size || 0)}` : ' · new'}</span></li>`;
    let h = head('06 · review', 'review the installation', 'nothing has been written yet. this is exactly what will happen.');
    h += `<div class="a-review"><dl>
      <dt>pack name</dt><dd>${esc(packLabel())}</dd>
      <dt>collection</dt><dd>${esc(collLabel())}</dd>
      <dt>device</dt><dd>${esc(I.name || 'chosen drive')} · ${I.looks === 'likely' ? 'looks like the fx‑mic disk' : 'you confirmed it'}</dd>
      <dt>files to install</dt><dd><ul>${pl.write.map(li).join('')}</ul><small>written one at a time, samples first and config.json last, each read back to check it.</small></dd>
      <dt>files to replace</dt><dd>${pl.replace.length ? pl.replace.map(w => `<span class="files">${esc(w.old.name)}</span>`).join(' ') : 'none'}</dd>
      ${pl.leaves.length ? `<dt>left as they are</dt><dd>${pl.leaves.map(n => `<span class="files">${n}</span>`).join(' ')}</dd>` : ''}
      <dt>backup status</dt><dd>${I.empty ? 'nothing to back up' : backupOk() ? `made and checked · <span class="files">${esc(X.bk.name)}</span> ${tagF}` : '<span class="bad">not made</span>'}</dd>
      <dt>validation status</dt><dd>${r ? `<span class="${r.status === 'fail' ? 'bad' : ''}">${statusWord(r.status)}</span> ${tagF}` : '—'}</dd>
      <dt>space after install</dt><dd>about ${kb(pl.after)} of ~${kb(pl.cap)}${pl.fits ? '' : ' <span class="bad">too much</span>'}</dd></dl></div>`;
    if (block.length) h += `<div class="a-rec" role="alert"><b>can't install yet</b>${block.map(([t, s]) => s ? `${esc(t)} (<button type="button" class="a-link" data-go="${s}">step 0${s}</button>)` : esc(t)).join('<br>')}</div>`;
    else {
      const ticks = [];
      if (needApprove) ticks.push(`<li class="${X.approve ? 'on' : ''}"><label><input type="checkbox" data-approve ${X.approve ? 'checked' : ''}><span><span class="t">replace ${pl.replace.map(w => esc(w.old.name)).join(', ')} on my fx‑mic</span><small>${I.empty ? '' : 'they\'re in your backup zip. '}this can't be undone from the mic itself.</small></span></label></li>`);
      if (needWarn) ticks.push(`<li class="${X.warnAck ? 'on' : ''}"><label><input type="checkbox" data-warnack ${X.warnAck ? 'checked' : ''}><span><span class="t">i've read the warnings in the validation report</span><small>the pack may still work: warnings are things worth a look, not errors.</small></span></label></li>`);
      if (ticks.length) h += `<ul class="a-check" style="margin-top:14px">${ticks.join('')}</ul>`;
    }
    return h + bar(`<button type="button" class="a-btn pri big" data-act="install" ${can ? '' : 'disabled'}>install to my fx‑mic</button><button type="button" class="a-link" data-go="5">← back</button>`, true);
  }

  // ============================================================= usb 07 install
  function uInstall() {
    const I = X.inst;
    if (!I) return head('07 · install', 'nothing written yet', 'installing starts from the review screen, after you approve it.') + bar('<button type="button" class="a-btn pri" data-go="6">go to review →</button>');
    const names = Object.keys(I.states), n = names.filter(k => I.states[k] === 'written').length;
    const ico = { pending: '◻️', writing: '⏳', written: '✅', failed: '❌' }, word = { pending: 'waiting', writing: 'writing…', written: 'written and read back', failed: 'failed' };
    let h = head('07 · install', I.running ? 'writing to your fx‑mic…' : I.result && I.result.ok ? 'all files written' : 'installation stopped', I.running ? 'keep the mic plugged in and this page open.' : '');
    h += `<div class="a-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${names.length}" aria-valuenow="${n}" aria-label="files written"><i style="width:${Math.round(n / names.length * 100)}%"></i></div>`;
    h += `<ul class="a-write" aria-live="polite">${names.map(k => `<li class="${I.states[k]}"><span aria-hidden="true">${ico[I.states[k]]}</span><span class="nm">${esc(k)}</span><span>${word[I.states[k]]}</span></li>`).join('')}</ul>`;
    const R = I.result;
    if (R && !R.ok) {
      const cfgSafe = names.includes('config.json') && !R.done.includes('config.json');
      h += `<div class="a-warncard" role="alert"><h4>❌ stopped at ${esc(R.failed)}</h4><p>${esc(R.error.msg)}</p>
        <p><b>written and checked:</b> ${R.done.length ? R.done.map(esc).join(', ') : 'nothing'}<br><b>not written:</b> ${R.remaining.map(esc).join(', ')}</p>
        ${cfgSafe ? '<p style="margin:0">config.json hasn\'t been touched, so the mic keeps its current effects. config.json is always written last for exactly this reason.</p>' : ''}</div>`;
      h += bar(`${R.error.code === 'disconnected' ? '<button type="button" class="a-btn pri" data-act="reconnect-retry">reconnect and retry</button>' : '<button type="button" class="a-btn pri" data-act="retry">retry</button>'}<button type="button" class="a-link" data-go="6">← review</button>`);
      h += restorePanel();
    } else if (R && R.ok) h += bar('<button type="button" class="a-btn pri" data-go="8">next: eject →</button>', true);
    return h;
  }
  function restorePanel() {
    if (!X.bk || !X.bk.ok || !X.dir) return '';
    const added = X.inst ? X.inst.added.filter(n => !X.bk.files.some(f => f.name === n)) : [];
    const rs = X.rs;
    let h = `<div class="a-sub"><p class="a-label">changed your mind?</p>`;
    if (rs && rs.running) h += `<p role="status">restoring your backup…</p>`;
    else if (rs && rs.result && rs.result.ok) h += `<div class="a-okcard" role="status"><b>✓ your backup is back on the drive ${tagF}</b>${rs.result.done.map(esc).join(', ')} restored${rs.result.removed && rs.result.removed.length ? `; removed ${rs.result.removed.map(esc).join(', ')} (added by the install)` : ''}. eject to load it.</div>`;
    else if (rs && rs.result) h += `<div class="a-rec" role="alert"><b>restore stopped at ${esc(rs.result.failed)}</b>${esc(rs.result.error.msg)} your backup zip is still in your downloads: copy its files to the drive by hand, or try again.</div>` + bar('<button type="button" class="a-btn small" data-act="restore-go">try again</button>');
    else if (rs && rs.confirm) h += `<div class="a-warncard"><p>write <b>${X.bk.files.map(f => esc(f.name)).join(', ')}</b> from your backup back to the drive${added.length ? ` and remove <b>${added.map(esc).join(', ')}</b>, which the install added` : ''}? nothing else is touched.</p>${bar('<button type="button" class="a-btn pri small" data-act="restore-go">restore now</button><button type="button" class="a-link" data-act="restore-cancel">cancel</button>')}</div>`;
    else h += bar('<button type="button" class="a-btn ghost small" data-act="restore">restore my backup</button>') ;
    return h + '</div>';
  }

  // ============================================================= usb 08 eject
  function presetSeq() {
    const r = live.report, p = pack();
    const presets = (r && r.presets && r.presets.length ? r.presets : p ? p.presets : []).map(lc);
    return presets.length ? `<span class="a-seq"><span>clean</span>${presets.map(x => `<span>${esc(x)}</span>`).join('')}</span>` : '';
  }
  function uEject() {
    if (!X.inst || !X.inst.result || !X.inst.result.ok) return head('08 · eject', 'nothing installed yet', '') + bar('<button type="button" class="a-btn pri" data-go="6">go to review →</button>');
    const mac = /Mac/.test(navigator.platform || navigator.userAgent), win = /Win/.test(navigator.platform || navigator.userAgent);
    let h = `<div class="a-big" role="status"><p class="a-label">08 · eject</p><h3 tabindex="-1">your files are installed.</h3><p class="a-mute">${X.inst.result.done.map(n => `<span class="files">${esc(n)}</span>`).join(' ')} written and read back ${tagF}</p></div>`;
    h += `<ol class="a-guide">
      <li><span class="n">1</span><span><b>close any open file handles.</b> this page has already closed every file it wrote. close any other app that has the drive open.</span></li>
      <li><span class="n">2</span><span><b>eject the drive</b> the normal way: ${mac ? 'in finder, press ⏏ next to the fx‑mic disk (or drag it to the trash).' : win ? 'in file explorer, right‑click the drive → eject, or use "safely remove hardware" in the taskbar.' : 'finder → ⏏ on a mac, "safely remove" / eject on windows and linux.'}</span></li>
      <li><span class="n">3</span><span><b>wait for the drive to disappear.</b></span></li>
      <li><span class="n">4</span><span><b>let the fx‑mic restart.</b> it loads its new configuration (firmware 1.0.5 or newer; on older firmware, switch it off and on).</span></li>
      <li><span class="n">5</span><span><b>test it.</b> the <span class="dotb o"></span> orange button steps through the effects${presetSeq() ? ':' + presetSeq() : '.'} the <span class="dotb w"></span> white button picks a sound, grey plays it.</span></li></ol>`;
    h += `<p class="a-honest">ejecting and restarting are things you do: a web page can't eject a drive or see the mic restart. ${tagH}</p>`;
    h += restorePanel();
    return h + bar('<button type="button" class="a-btn pri" data-go="9">verify →</button>', true);
  }

  // ============================================================= usb 09 verify
  function testTicks() {
    const T = [['fx', 'the orange button steps through my new effects', 'each press changes the effect on your voice.'], ['snd', 'white and grey play my sounds', 'a horn, applause or a beep means the mic is using its built-in sounds: the wavs weren\'t found.']];
    if (live.files && !live.files.some(f => f.name === 'config.json')) T.shift();
    const t = S.tested, n = T.filter(x => t[x[0]]).length;
    return `<p class="a-label" style="margin-top:16px">on the mic itself</p><ul class="a-check">${T.map(([id, a, b]) => `<li class="${t[id] ? 'on' : ''}"><label><input type="checkbox" data-test="${id}" ${t[id] ? 'checked' : ''}><span><span class="t">${a}</span><small>${b}</small></span></label></li>`).join('')}</ul><p class="a-count">${n} of ${T.length} heard ${tagU} · only you can hear the mic</p>`;
  }
  function verifyBox(v) {
    if (!v) return '';
    if (v.err) return `<div class="a-rec" role="alert"><b>couldn't check</b>${esc(v.err)}</div>`;
    return `<div class="a-report" role="status"><div class="a-status ${v.status}"><span>${v.ok ? '🟢 FILES ON THE DRIVE MATCH THE PACK' : '🔴 THE DRIVE DOESN\'T MATCH YET'}</span>${tagF}</div>
      <ul class="a-rows">${v.rows.map(x => `<li class="${x.state}"><span aria-hidden="true">${icon(x.state)}</span><span><b>${esc(x.label)}</b>${esc(x.msg)}</span></li>`).join('')}</ul>
      <p class="a-honest">${tagF} this compared the files on the drive with your pack. ${tagH} whether the mic loaded them is something only the mic can show: test it below.</p></div>`;
  }
  function uVerify() {
    if (!live.files) return needPack('09 · verify', 2);
    let h = head('09 · verify', 'check what landed on the drive', 'after the mic restarts, plug it in again. when the fx‑mic disk shows up, check it here.');
    h += verifyBox(X.ver);
    h += bar(`<button type="button" class="a-btn ${X.ver && X.ver.ok ? 'ghost' : 'pri'}" data-act="verify">${X.ver ? 'check again' : 'check the drive'}</button>`);
    h += testTicks();
    if (X.ver && !X.ver.ok && !X.ver.err) h += restorePanel();
    return h + bar(`<button type="button" class="a-btn pri" data-go="10">finish →</button><button type="button" class="a-link" data-go="8">← back</button>`, true);
  }

  // ============================================================= finish (usb + mobile)
  function finish() {
    const heard = Object.values(S.tested).filter(Boolean).length;
    const usb = S.method === 'usb';
    const L = usb ? [
      ['drive chosen', X.insp ? esc(X.insp.name || 'drive') + ' ' + tagU : '—', !!X.insp],
      ['backup', X.insp && X.insp.empty ? 'nothing to back up' : X.bk && X.bk.ok ? tagF : '—', backupOk()],
      ['pack validated', live.report ? statusWord(live.report.status).toLowerCase() + ' ' + tagF : '—', !!live.report && live.report.status !== 'fail'],
      ['written and read back', X.inst && X.inst.result && X.inst.result.ok ? tagF : '—', !!(X.inst && X.inst.result && X.inst.result.ok)],
      ['drive re-checked after restart', X.ver && X.ver.ok ? tagF : 'skipped', !!(X.ver && X.ver.ok)],
      ['heard it on the mic', heard ? tagU : tagH, heard > 0]
    ] : [
      ['backup', X.bk && X.bk.ok ? tagF : S.mticks.bk ? tagU : S.mticks.empty ? 'nothing to keep' : '—', !!(X.bk && X.bk.ok) || !!S.mticks.bk || !!S.mticks.empty],
      ['pack checked', live.report ? statusWord(live.report.status).toLowerCase() + ' ' + tagF : '—', !!live.report],
      ['install zip made', X.mzip ? tagF : '—', !!X.mzip],
      ['files on the drive', X.mver && X.mver.ok ? tagF : 'not checked', !!(X.mver && X.mver.ok)],
      ['heard it on the mic', heard ? tagU : tagH, heard > 0]
    ];
    return `<div class="a-final"><div class="heart" aria-hidden="true">🖤</div><div class="a-head" style="margin:0"><h3 tabindex="-1">back to making music.</h3></div>
      <ul class="sum">${L.map(([a, b, ok]) => `<li><span aria-hidden="true">${ok ? '☑️' : '◻️'}</span><span>${a}</span><span>${b}</span></li>`).join('')}</ul>
      <div class="a-bar"><button type="button" class="a-btn pri" data-act="another">install another pack</button><a class="a-btn" href="build.html">build a pack</a><a class="a-btn ghost" href="academy.html">learn to play it</a></div>
      <p class="strange">☾ now go make something strange ☾</p>
      <div class="a-bar"><a class="a-link" href="recovery.html?from=assistant#wizard">something went wrong →</a></div></div>`;
  }

  // ============================================================= mobile
  const OSN = () => CAPS.os;
  const PLAT = (navigator.platform || '') + ' ' + navigator.userAgent;
  const FM = () => /Mac/.test(PLAT) ? 'finder' : /Win/.test(PLAT) ? 'file explorer' : 'your file manager';
  const canFolder = 'webkitdirectory' in document.createElement('input');
  // a computer: pick the whole fx-mic disk folder (safari, firefox, chrome and edge all allow it)
  const drivePick = (id, label, pri) => canFolder && OSN() === 'desktop' ? `<div class="a-pick"><label class="a-btn ${pri ? 'pri' : 'ghost'}"><input class="a-vh" type="file" id="${id}-dir" webkitdirectory multiple>${label}</label><label class="a-btn ghost small"><input class="a-vh" type="file" id="${id}" multiple>or choose the files</label></div><p class="a-mute" style="font-size:13px;margin-top:8px">your browser may ask you to confirm sharing the folder: nothing is uploaded, the page only reads it.</p>` : `<label class="a-btn ${pri ? 'pri' : 'ghost'}"><input class="a-vh" type="file" id="${id}" multiple>${label.replace('the fx‑mic disk', 'the files on the fx‑mic')}</label>`;
  function desktopConnect() {
    const fm = FM();
    let h = head('01 · connect', 'connect your fx‑mic', `${fm} does the copying. first, check your computer can see the mic.`);
    h += `<ol class="a-guide">
      <li><span class="n">1</span><span>remove the <b>lower cover</b> from the ep‑2350.</span></li>
      <li><span class="n">2</span><span>connect <b>usb‑c</b> to your computer (a data cable, not charge‑only).</span></li>
      <li><span class="n">3</span><span><b>hold the handle</b> to power the fx‑mic on.</span></li>
      <li><span class="n">4</span><span>the <span class="files">fx-mic disk</span> appears ${/Mac/.test(PLAT) ? 'on the desktop and in finder\'s sidebar' : /Win/.test(PLAT) ? 'in file explorer under <b>this pc</b>' : 'in your file manager (it mounts like a usb stick)'}.</span></li></ol>`;
    h += `<details class="a-more"><summary>the drive doesn't show up</summary><p>try another cable (some only charge) and another usb port, and press the handle so the mic is awake. it switches itself off after a while without use. still nothing? the <a href="recovery.html?from=assistant#wizard">recovery center</a> walks through it.</p></details>`;
    const t = S.mticks;
    h += `<ul class="a-check" style="margin-top:14px"><li class="${t.seen ? 'on' : ''}"><label><input type="checkbox" data-mtick="seen" ${t.seen ? 'checked' : ''}><span><span class="t">i can see the fx‑mic disk on my computer</span><small>${tagU} this browser can't see usb devices, so you check this.</small></span></label></li></ul>`;
    return h + bar(`<button type="button" class="a-btn pri" data-go="2">choose your pack →</button>`, true);
  }
  function mConnect() {
    if (OSN() === 'desktop') return desktopConnect();
    const ios = OSN() === 'ios';
    let h = head('01 · connect', 'connect your fx‑mic', 'your phone\'s files app does the copying. first, check it can see the mic.');
    h += `<ol class="a-guide">
      <li><span class="n">1</span><span>remove the <b>lower cover</b> from the ep‑2350.</span></li>
      <li><span class="n">2</span><span>${ios ? 'connect it with a <b>usb‑c data cable</b> (iphone 15 or newer, and usb‑c ipads). a lightning iphone needs a lightning‑to‑usb adapter, and some need the powered kind.' : 'connect it with a <b>usb‑c data cable</b> (or a usb otg adapter).'}</span></li>
      <li><span class="n">3</span><span><b>hold the handle</b> to power the fx‑mic on.</span></li>
      <li><span class="n">4</span><span>open the <b>files</b> app${ios ? ' → <b>browse</b> → under locations, look for the fx‑mic drive.' : '. the drive shows up as <b>usb storage</b> (you may get a notification to tap).'}</span></li></ol>`;
    h += `<details class="a-more"><summary>the drive doesn't show up</summary><p>${ios ? 'some setups don\'t expose the fx‑mic\'s drive to the files app, or need more power than the phone gives.' : 'not every android phone can read usb drives, and some need usb otg switched on in settings.'} if it never appears, install from a computer instead: your pack and its install zip work there too (manual install, or usb direct install in chrome or edge).</p></details>`;
    const t = S.mticks;
    h += `<ul class="a-check" style="margin-top:14px"><li class="${t.seen ? 'on' : ''}"><label><input type="checkbox" data-mtick="seen" ${t.seen ? 'checked' : ''}><span><span class="t">i can see the fx‑mic drive in my files app</span><small>${tagU} a web page can't see usb devices, so you check this.</small></span></label></li></ul>`;
    return h + bar(`<button type="button" class="a-btn pri" data-go="2">choose your pack →</button>${t.seen ? '' : '<span class="a-mute" style="font-size:13px">not connected yet? you can still prepare everything.</span>'}`, true);
  }
  function mPack() {
    if (S.unsure) return unsure();
    return head('02 · pack', 'choose your pack', 'a collection pack, or something you made with ND FX Maker, ND Custom FX Forge or Sample Forge.') + choosePanel() +
      bar(`<button type="button" class="a-btn pri" data-go="3" ${chosen() ? '' : 'disabled'}>prepare my files →</button><button type="button" class="a-link" data-go="1">← back</button>`, true);
  }
  function mPrepare() {
    if (!chosen()) return head('03 · prepare', 'choose your pack first', '') + bar('<button type="button" class="a-btn pri" data-go="2">go to the pack →</button>');
    const ok = live.report && live.files && live.files.length;
    return head('03 · prepare', 'prepare your files', 'the assistant gets the pack and picks out only the files the mic reads.') + ctx() + loadPanel() +
      bar(`<button type="button" class="a-btn pri" data-go="4" ${ok ? '' : 'disabled'}>back up →</button><button type="button" class="a-link" data-go="2">← back</button>`, true);
  }
  function mBackup() {
    const ios = OSN() === 'ios', t = S.mticks;
    let h = head('04 · backup', 'create a backup', 'copy what\'s on the fx‑mic now, so you can always go back.');
    const desk = OSN() === 'desktop';
    h += `<div class="a-sub" style="border:0;padding-top:0"><p class="a-label">easiest: let this page make a backup zip</p>
      <p class="a-mute" style="font-size:14px">${desk ? 'choose the <span class="files">fx-mic disk</span> itself. the page reads' : `tap below, ${ios ? 'go to <b>browse</b>, open the fx‑mic drive' : 'open the usb drive'} and select`} <span class="files">config.json</span> and <span class="files">1.wav</span>–<span class="files">4.wav</span>${desk ? ' from its top level' : ''}. the page copies them into a zip, checks it and saves it.</p>
      ${drivePick('a-bkfiles', 'choose the fx‑mic disk', true)}</div>`;
    h += backupResult();
    h += `<details class="a-more"><summary>where does the backup go?</summary><p>${desk ? 'into your <b>downloads</b> folder, like any download.' : ios ? 'safari saves downloads to <b>files › downloads</b> (on my iphone or icloud drive, whichever safari is set to). chrome on iphone asks where to save it.' : 'into your <b>downloads</b> folder: files app › downloads.'} keep it there, or move it into a folder like <span class="files">fx-mic backups</span>.</p></details>`;
    h += desk ? `<details class="a-more"><summary>or back up by hand in ${FM()}</summary><ol><li>open the fx‑mic disk and select config.json and 1.wav–4.wav.</li><li>copy them (${/Mac/.test(PLAT) ? '⌘C' : 'ctrl+C'}).</li><li>make a folder on your computer called <span class="files">fx-mic backup ${today}</span> and paste them in.</li></ol></details>`
      : `<details class="a-more"><summary>or back up by hand in the files app</summary><ol><li>open the fx‑mic drive, tap ${ios ? '<b>select</b>' : 'and hold a file, then select all'}.</li><li>select config.json and 1.wav–4.wav, then <b>copy</b>.</li><li>make a folder on your phone called <span class="files">fx-mic backup ${today}</span> and paste them in.</li></ol></details>`;
    h += `<ul class="a-check" style="margin-top:14px">
      <li class="${t.bk ? 'on' : ''}"><label><input type="checkbox" data-mtick="bk" ${t.bk ? 'checked' : ''}><span><span class="t">i copied my files by hand</span><small>${tagU}</small></span></label></li>
      <li class="${t.empty ? 'on' : ''}"><label><input type="checkbox" data-mtick="empty" ${t.empty ? 'checked' : ''}><span><span class="t">nothing on the mic to keep</span><small>the drive is empty, or i don't need what's on it.</small></span></label></li></ul>`;
    const ok = (X.bk && X.bk.ok) || t.bk || t.empty;
    return h + bar(`<button type="button" class="a-btn pri" data-go="5" ${ok ? '' : 'disabled'}>check compatibility →</button><button type="button" class="a-link" data-go="3">← back</button>`, true);
  }
  function mInstall() {
    if (!live.files) return needPack('06 · install', 3);
    if (live.report && live.report.status === 'fail') return head('06 · install', 'fix the pack first', 'the compatibility check found errors, so there\'s nothing safe to install yet.') + bar('<button type="button" class="a-btn pri" data-go="5">see the report →</button>');
    const ios = OSN() === 'ios', desk = OSN() === 'desktop', mac = /Mac/.test(PLAT), win = /Win/.test(PLAT), z = X.mzip;
    let h = head('06 · install', 'install or download', desk ? `this browser can't write to a drive itself, so: download the install zip, then drag its files onto the fx‑mic disk in ${FM()}.` : 'a phone browser can\'t write to a usb drive itself, so: download the install zip, then copy its files across in the files app.');
    h += z ? `<div class="a-okcard" role="status"><b>✓ ${esc(z.name)} saved ${tagF}</b>${z.files.map(n => `<span class="files">${esc(n)}</span>`).join(' ')} · only the files the mic reads, checked in step 05. <a href="${z.url}" download="${esc(z.name)}">save it again</a></div>`
      : bar('<button type="button" class="a-btn pri big" data-act="mzip">download my install zip</button>');
    const S2 = desk ? [
      ['unzip', 'unzip it', mac ? 'double-click the zip in <b>downloads</b>. safari may already have unzipped it into a folder.' : win ? 'in <b>downloads</b>, right‑click the zip → <b>extract all</b>.' : 'open it from <b>downloads</b> and extract it.'],
      ['select', `select the ${live.files.length} files`, `open the new folder and select ${live.files.map(f => `<span class="files">${esc(f.name)}</span>`).join(' ')}.`],
      ['paste', 'drag them onto the fx‑mic disk', `drop them on the <b>top level</b> of the drive, not into a folder. choose <b>replace</b> when asked.`],
      ...(mac ? [['dot', 'optional: clear mac hidden files', 'finder adds small hidden "._" files to drives like this one. they\'re harmless but use space: if the drive says it\'s full, run <span class="files">dot_clean "/Volumes/fx-mic disk"</span> in terminal.']] : []),
      ['unplug', 'eject the drive', mac ? 'in finder, press ⏏ next to the fx‑mic disk, wait for it to disappear, then unplug.' : win ? 'right‑click the drive → <b>eject</b> (or "safely remove hardware"), then unplug.' : 'use eject / unmount in your file manager, then unplug.'],
      ['restart', 'let the fx‑mic restart', 'it loads the pack when it starts (firmware 1.0.5 or newer).']
    ] : [
      ['unzip', 'unzip it', ios ? 'files app → <b>downloads</b> → tap the zip. it unzips into a folder.' : 'files app → <b>downloads</b> → tap the zip → <b>extract</b>.'],
      ['select', `select the ${live.files.length} files`, `open the new folder and select ${live.files.map(f => `<span class="files">${esc(f.name)}</span>`).join(' ')}.`],
      ['copy', 'copy them', ios ? 'tap <b>⋯</b> (or press and hold) → <b>copy</b>.' : 'tap <b>⋮</b> → <b>copy to</b>, or copy.'],
      ['paste', 'paste onto the fx‑mic', `${ios ? 'browse → the fx‑mic drive → press and hold an empty space → <b>paste</b>.' : 'choose the usb drive and paste.'} choose <b>replace</b> if asked. they go on the top level, not into a folder.`],
      ['unplug', 'disconnect', ios ? 'wait a few seconds after the copy finishes, then unplug.' : 'if your phone offers <b>eject</b> for the usb drive (notification or settings › storage), use it. then unplug.'],
      ['restart', 'let the fx‑mic restart', 'it loads the pack when it starts (firmware 1.0.5 or newer).']
    ];
    const t = S.mticks, n = S2.filter(x => t[x[0]]).length;
    h += `<p class="a-label" style="margin-top:16px">then, in ${desk ? FM() : 'the files app'}</p><ul class="a-check">${S2.map(([id, a, b], i) => `<li class="${t[id] ? 'on' : ''}"><label><input type="checkbox" data-mtick="${id}" ${t[id] ? 'checked' : ''}><span><span class="t">${i + 1}. ${a}</span><small>${b}</small></span></label></li>`).join('')}</ul><p class="a-count">${n} of ${S2.length} done ${tagU}</p>`;
    if (!desk) h += `<details class="a-more"><summary>the drive isn't in the files app</summary><p>then this phone can't install it, and a computer is the way. the install zip is everything you need: send it to your computer (airdrop, email, cloud drive), connect the mic there and copy the ${live.files.length} files to the top level of the fx‑mic disk. nothing needs rebuilding.</p></details>`;
    return h + bar(`<button type="button" class="a-btn pri" data-go="7">verify my files →</button><button type="button" class="a-link" data-go="5">← back</button>`, true);
  }
  function mVerify() {
    if (!live.files) return needPack('07 · verify', 3);
    const ios = OSN() === 'ios';
    const desk = OSN() === 'desktop';
    let h = head('07 · verify', 'verify your files', desk ? 'plug the mic back in after it restarts and choose the fx‑mic disk. the page compares its top level with your pack, byte for byte.' : `tap below, ${ios ? 'browse to the fx‑mic drive' : 'open the usb drive'} and select the files there. the page compares them with your pack, byte for byte.`);
    h += drivePick('a-vfiles', 'choose the fx‑mic disk', !(X.mver && X.mver.ok));
    h += verifyBox(X.mver);
    h += testTicks();
    return h + bar(`<button type="button" class="a-btn pri" data-go="8">finish →</button><button type="button" class="a-link" data-go="6">← back</button>`, true);
  }

  // ============================================================= usb actions
  async function doConnect(keep) {
    X.conn = { busy: true };
    try {
      const h = await U.connect(window);
      const same = X.dir && typeof X.dir.isSameEntry === 'function' ? await X.dir.isSameEntry(h).catch(() => false) : false;
      X.dir = h;
      X.insp = await U.inspect(h);
      X.conn = { confirmed: same && keep ? true : false };
      if (!keep && !same) { X.bk = null; X.inst = null; X.ver = null; X.rs = null; X.approve = false; }
      return true;
    } catch (e) {
      const x = U.explain(e);
      X.conn = Object.assign({}, X.conn, { busy: false, err: x.msg, code: x.code });
      if (X.dir && x.code !== 'cancelled') X.conn.lost = x.code === 'disconnected';
      return false;
    }
  }
  async function rescan() {
    try { X.insp = await U.inspect(X.dir); X.conn.lost = false; }
    catch (e) { const x = U.explain(e); X.conn.lost = x.code === 'disconnected'; X.conn.err = x.msg; }
  }
  async function doBackup(files) {
    X.bk = { busy: true }; render();
    try {
      const got = files || await U.readBackup(X.insp);
      if (!got.length) throw Object.assign(new Error(S.method === 'mobile' ? (OSN() === 'desktop' ? 'no config.json or 1.wav–4.wav at the top of that folder. choose the fx‑mic disk itself, or tick "nothing on the mic to keep" if it\'s empty.' : 'none of those are config.json or 1.wav–4.wav. choose the files on the fx‑mic drive.') : 'nothing to back up'), { name: 'EmptyBackup' });
      const b = await U.makeBackup(got, { drive: X.insp && X.insp.name, pack: packLabel() });
      b.url = save$(b.zip, b.name);
      b.ok = true; b.sig = sig(X.insp);
      X.bk = b;
    } catch (e) {
      X.bk = { err: e.name === 'EmptyBackup' ? e.message : U.explain(e).msg };
      if (U.explain(e).code === 'disconnected') X.conn.lost = true;
    }
    render();
  }
  async function runInstall(resume) {
    if (busyNow()) return;
    const pl = U.plan(X.insp, live.files);
    const prev = resume && X.inst && X.inst.result ? X.inst.result.done : [];
    X.inst = { running: true, result: null, added: resume && X.inst ? X.inst.added : pl.add.map(w => w.name), states: Object.fromEntries(U.order(live.files).map(f => [f.name, prev.includes(f.name) ? 'written' : 'pending'])) };
    X.rs = null; X.ver = null;
    S.step = 7; S.max = Math.max(S.max, 7); save(); render();
    const r = await U.writePack(X.dir, live.files, { done: prev, freeSpace: !!(X.bk && X.bk.ok), replacing: pl.replace.map(w => w.name), onProgress: p => { X.inst.states[p.name] = p.state; render(); } });
    X.inst.running = false; X.inst.result = r;
    if (!r.ok && r.error.code === 'disconnected') X.conn.lost = true;
    if (r.ok) { try { X.insp = await U.inspect(X.dir); } catch (_) {} go(8); }
    else render();
  }
  async function runRestore() {
    X.rs = { running: true }; render();
    const added = X.inst ? X.inst.added : [];
    const r = await U.restore(X.dir, X.bk.files, added);
    X.rs = { result: r };
    if (r.ok) { try { X.insp = await U.inspect(X.dir); } catch (_) {} X.ver = null; }
    render();
  }
  async function runVerify() {
    let ok = false;
    if (X.dir) { try { await U.probe(X.dir); ok = (await U.permission(X.dir, true)) === 'granted'; } catch (_) { ok = false; } }
    if (!ok) { if (!(await doConnect(true))) { X.ver = { err: X.conn.err }; return render(); } }
    try { X.ver = await U.verify(X.dir, live.files); X.conn.lost = false; }
    catch (e) { X.ver = { err: U.explain(e).msg }; }
    render();
  }
  window.addEventListener('beforeunload', e => { if (busyNow()) { e.preventDefault(); e.returnValue = ''; } });

  // ------------------------------------------------------------- troubleshooting
  const PROBS = [
    ['usb', 'usb direct install isn\'t working', [
      'it needs <b>chrome or edge on a computer</b>. other browsers get manual install (or mobile zip install on a phone) instead.',
      'when the picker opens, choose the <span class="files">fx-mic disk</span> drive itself, not a folder on it. on a mac it\'s under <b>locations</b> in the picker\'s sidebar.',
      'when the browser asks, allow it to <b>edit files</b>. said no by mistake? press connect again.',
      '"drive not reachable": the mic was unplugged, ejected or switched itself off. press the handle, wait for the drive, then <b>reconnect</b>. a stopped install can be retried: config.json is always written last, so the mic keeps its old effects until the end.',
      '"the drive is full": the mic holds about 1 MB. hidden files left by computers can eat it: see <a href="recovery.html#disk">not enough disk space</a>.']],
    ['fx', 'my fx aren\'t showing up', [
      'the files are at the <b>top level</b> of the fx-mic disk, not inside a pack folder.',
      'the name is exactly <span class="files">config.json</span>. if your computer kept the old file and saved yours as "config 2.json", delete the old one and rename.',
      'you <b>ejected</b> before unplugging. the mic loads the pack when it restarts.',
      'firmware 1.0.5 or newer is needed to reload by ejecting. on older firmware, switch the mic off and on, then update.',
      'still nothing? run the files through the checker in step 02.']],
    ['snd', 'my samples aren\'t playing', [
      'a horn, applause, a bell or a beep means the mic is using its <b>built-in</b> sounds: it didn\'t find the wavs, or the config has no "samples" block.',
      'the names are exactly <span class="files">1.wav</span>–<span class="files">4.wav</span>, at the top level.',
      'check the play mode: <b>hold</b> only plays while you hold grey, <b>start/stop</b> needs a second press to stop, <b>one-shot</b> plays once.',
      'every wav must be WAV (mono or stereo, 8/16/24-bit or 32-bit float, up to 96 kHz) and all four together about 1 MB. the checker tests this.']],
    ['resp', 'the fx‑mic isn\'t responding correctly', [
      'won\'t start or freezes after copying: the config.json can\'t be read. connect the mic and <b>hold white + grey while it powers on</b>, then copy a good config.json back.',
      'switches itself off: that\'s power saving, about 5 minutes after you let go of the handle, off after about 20. press the handle.',
      'the led blinks and it won\'t power on: the batteries are too low. replace them with the same type.',
      'far too loud or distorted: the output is line level, meant for a mixer or a ko ii. turn down the volume knob under the lid.',
      'howling: that\'s feedback from your speakers. turn away and lower the volume.']],
    ['old', 'the installation changed my old setup', [
      'that\'s expected: installing replaces the config.json and/or 1.wav–4.wav on the drive.',
      'to go back, copy your backup to the top level of the drive, replacing the pack, and eject.',
      'no backup? teenage engineering doesn\'t publish the factory config file, so the hub can\'t restore it for you. teenage engineering support can help with the mic\'s own setup.']],
    ['which', 'i don\'t know which files i need', [
      'a pack is at most five files: <span class="files">config.json</span> (the effects) and <span class="files">1.wav</span>–<span class="files">4.wav</span> (the sounds).',
      'they go on the top level of the fx-mic disk. nothing else from the download goes on the mic.',
      'easiest: <button type="button" class="a-link" data-act="auto">drop your download into the checker</button> and it marks every file "to mic" or "keep".']],
    ['diff', 'my download looks different', [
      'a <b>whole-collection</b> zip holds several packs, each in its own folder (sometimes inside an <span class="files">fx-mic-disk</span> folder). pick one pack.',
      'in the Nola Drift fx collection, the wavs sit in each pack\'s <span class="files">samples</span> folder, next to its config.json.',
      '<span class="files">FX</span> and <span class="files">Samples</span> folders with long names (like 1-dream-pad.wav) are reference copies. they stay on your computer.',
      'a <span class="files">Testing</span> folder holds a test config that uses built-in sounds. not the one to install.',
      'safari on a mac may unzip automatically, so you\'ll see a folder instead of a zip. that\'s fine: choose the folder in the checker.']]
  ];
  function trouble() {
    const o = live.prob;
    return `<div class="a-trouble" id="a-trouble"><h4>something not right?</h4><div class="a-probs">${PROBS.map(([id, q, list]) =>
      `<button type="button" data-prob="${id}" aria-expanded="${o === id}" aria-controls="a-diag-${id}">${q}</button>${o === id ? `<div class="a-diag" id="a-diag-${id}"><ol>${list.map(x => `<li>${x}</li>`).join('')}</ol><p class="src">from teenage engineering's ep–2350 guide and the hub's packs · more in <a href="#help">not working?</a></p></div>` : ''}`).join('')}</div>
      <p class="a-mute" style="margin:12px 0 0;font-size:14px">🛟 <b>something went wrong?</b> the <a href="recovery.html?from=assistant#wizard">recovery &amp; safety center</a> has a step-by-step recovery path for each problem, a config checker that finds the broken line, and the white + grey recovery start-up. your progress here is kept.</p></div>`;
  }

  // ------------------------------------------------------------- events
  app.addEventListener('click', async e => {
    const b = e.target.closest('button,a');
    if (!b || !app.contains(b)) return;
    const d = b.dataset;
    if (d.go) {
      const n = +d.go;
      if (!S.method || S.method === 'manual') { if (n === 2 && S.step === 1 && !S.type) return; }
      return go(n);
    }
    if (d.method) { S.method = d.method; S.step = 1; S.max = Math.max(1, S.method === 'usb' && live.files ? 2 : 1); save(); return go(1); }
    if (d.type) {
      if (d.type === 'unsure') { S.unsure = true; S.type = 'unsure'; }
      else if (d.type === 'characters') { if (!isVoice()) { S.coll = null; S.pack = null; S.check = null; live.report = null; live.entries = null; live.files = null; } S.type = 'config'; S.source = 'characters'; voiceMine(); }
      else { if (d.type === 'config' && isVoice()) S.source = null; if (S.type !== d.type) { S.coll = d.type === 'collection' ? S.coll : null; S.pack = d.type === 'collection' ? S.pack : null; S.source = null; S.check = null; live.report = null; live.entries = null; live.files = null; } S.type = d.type; }
      save(); return render();
    }
    if (d.unsure) {
      S.unsure = false;
      if (d.unsure === 'auto') { S.type = 'auto'; save(); return go(2); }
      S.type = d.unsure; save(); return render();
    }
    if (d.coll) { if (S.coll !== d.coll) { S.pack = null; S.check = null; live.report = null; live.files = null; } S.coll = d.coll; save(); render(); const pk = document.getElementById('a-packs'); if (pk) pk.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (d.pack) { if (S.pack !== d.pack) { S.check = null; if (S.method && S.method !== 'manual') { live.report = null; live.files = null; live.sets = []; } } S.pack = d.pack; save(); return render(); }
    if ('source' in d) { S.source = d.source || null; if (isVoice()) voiceMine(); save(); return render(); }
    if (d.vc) { S.vc = S.vc === d.vc ? null : d.vc; live.vcErr = null; save(); render(); const x = document.getElementById('a-vcd'); if (x && S.vc) x.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if ('vcfam' in d) { S.vcFam = d.vcfam || null; save(); return render(); }
    if ('vcsnd' in d) { S.vcSnd = d.vcsnd === '1'; save(); return render(); }
    if (d.set) { await analyse(+d.set); return render(); }
    if (d.prob) { live.prob = live.prob === d.prob ? null : d.prob; return render(); }
    if (d.what) {
      const li = b.closest('li'), next = li.nextElementSibling;
      if (next && next.classList.contains('a-whatli')) { next.remove(); b.setAttribute('aria-expanded', 'false'); return; }
      app.querySelectorAll('.a-whatli').forEach(x => { x.previousElementSibling.querySelector('.q').setAttribute('aria-expanded', 'false'); x.remove(); });
      const [t, m] = whatIs(d.what, d.name);
      li.insertAdjacentHTML('afterend', `<li class="a-whatli" style="display:block"><div class="a-what"><b>${esc(d.name)} · ${t}</b>${m}</div></li>`);
      b.setAttribute('aria-expanded', 'true'); return;
    }
    const act = d.act;
    if (!act) return;
    if (act === 'reset' || act === 'another') {
      if (busyNow()) return;
      const keep = S.ticks, m = S.method; S = fresh(); S.ticks = keep; S.method = m;
      live = { entries: null, sets: [], set: 0, report: null, zips: [], err: null, busy: false, drive: null };
      const dir = X.dir, insp = X.insp, conn = X.conn; X = usbFresh();
      if (act === 'another' && dir) { X.dir = dir; X.insp = insp; X.conn = conn; try { await rescan(); } catch (_) {} }
      save(); return go(1);
    }
    if (act === 'method-change') { if (busyNow()) return; S.method = null; save(); return render(); }
    if (U && act === 'connect') { await doConnect(false); return render(); }
    if (act === 'disconnect') { X = Object.assign(usbFresh(), { bk: X.bk }); return render(); }
    if (U && act === 'rescan') { await rescan(); return render(); }
    if (U && act === 'fetchpack') {
      const c = coll(), p = pack(); if (!c || !p || c.byo) return;
      live.busy = true; live.err = null; render();
      try { const got = await U.fetchZip(p.download || c.download); live.busy = false; await takeFiles(null, { entries: got.entries, zips: got.zips }); }
      catch (err) { live.busy = false; live.err = `couldn't fetch it right now (${err.message}). download it here instead and drop the zip in: ${p.download || c.download}`; render(); }
      return;
    }
    if (act === 'unload') { live = Object.assign(live, { entries: null, sets: [], set: 0, report: null, files: null, err: null, handoff: null }); S.check = null; X.inst = null; save(); return render(); }
    if (U && act === 'backup') return doBackup();
    if (U && act === 'install') return runInstall(false);
    if (U && act === 'retry') return runInstall(true);
    if (U && act === 'reconnect-retry') { if (await doConnect(true)) return runInstall(true); return render(); }
    if (act === 'restore') { X.rs = { confirm: true }; return render(); }
    if (act === 'restore-cancel') { X.rs = null; return render(); }
    if (U && act === 'restore-go') return runRestore();
    if (U && act === 'verify') return runVerify();
    if (U && act === 'mzip') {
      const z = U.installZip(live.files, packLabel());
      try { await U.verifyZip(z.zip, live.files); } catch (_) { live.err = 'the install zip didn\'t check out. try again.'; return render(); }
      X.mzip = { name: z.name, url: save$(z.zip, z.name), files: U.order(live.files).map(f => f.name) };
      return render();
    }
    if (act === 'vc-install') return voiceInstall();
    if (act === 'vc-zip') return voiceZip();
    if (act === 'unsure-back') { S.unsure = false; S.type = null; save(); return render(); }
    if (act === 'manual') { S.check = { mode: 'manual', status: 'ok', label: 'checklist' }; save(); return render(); }
    if (act === 'files') { S.check = null; save(); return render(); }
    if (act === 'backup') { live.showBackup = !live.showBackup; return render(); }
    if (act === 'ack') { S.ack = true; save(); return go(4); }
    if (act === 'trouble') { document.getElementById('a-trouble').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (act === 'auto') { e.preventDefault(); S.type = 'auto'; S.unsure = false; save(); return go(2); }
    if (act === 'collections') { e.preventDefault(); const t = document.getElementById('nola'); if (t) t.closest('section').scrollIntoView({ behavior: 'smooth' }); }
  });
  app.addEventListener('change', async e => {
    const x = e.target;
    if (x.id === 'a-files' || x.id === 'a-dir') return takeFiles(x.files);
    if ('confirmdrive' in x.dataset) { X.conn.confirmed = x.checked; return render(); }
    if ('approve' in x.dataset) { X.approve = x.checked; return render(); }
    if ('warnack' in x.dataset) { X.warnAck = x.checked; return render(); }
    if (x.dataset.mtick) { S.mticks[x.dataset.mtick] = x.checked; save(); return render(); }
    if (U && /^a-(bkfiles|vfiles)(-dir)?$/.test(x.id) && x.files && x.files.length) {
      const folder = x.id.endsWith('-dir');
      // a folder pick lists everything on the drive as "fx-mic disk/…": keep only its top level, which is all the mic reads
      const picked = folder ? [...x.files].filter(f => (f.webkitRelativePath || '').split('/').length === 2) : [...x.files];
      let ents;
      try { ents = (await A.entriesFromFiles(picked)).entries; } catch (err) { (x.id.startsWith('a-bkfiles') ? (X.bk = { err: 'couldn\'t read those files.' }) : (X.mver = { err: 'couldn\'t read those files.' })); return render(); }
      if (x.id.startsWith('a-bkfiles')) return doBackup(await U.backupFromEntries(ents));
      try { X.mver = await U.compare(ents.map(en => ({ name: en.path.split('/').pop(), size: en.size, bytes: en.bytes })), live.files, null); }
      catch (err) { X.mver = { err: 'couldn\'t read those files.' }; }
      return render();
    }
    if (x.id === 'a-drive') {
      const ents = [...x.files].map(f => ({ path: (f.webkitRelativePath || f.name), size: f.size }));
      const exp = S.check && S.check.files ? { files: S.check.files.map(f => f.to), sizes: S.check.sizes } : null;
      live.drive = A.driveCheck(ents, exp); return render();
    }
    if (x.dataset.tick) { ticks()[x.dataset.tick] = x.checked; save(); return render(); }
    if (x.dataset.manual) { S.manual[x.dataset.manual] = x.checked; save(); return render(); }
    if (x.dataset.test) { S.tested[x.dataset.test] = x.checked; save(); return render(); }
  });
  // drag and drop (files and, where the browser supports it, folders)
  app.addEventListener('dragover', e => { const z = e.target.closest('#a-drop'); if (!z) return; e.preventDefault(); z.classList.add('over'); });
  app.addEventListener('dragleave', e => { const z = e.target.closest('#a-drop'); if (z) z.classList.remove('over'); });
  app.addEventListener('drop', async e => {
    const z = e.target.closest('#a-drop'); if (!z) return;
    e.preventDefault(); z.classList.remove('over');
    const items = [...(e.dataTransfer.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if (!items.length) return takeFiles(e.dataTransfer.files);
    const out = [];
    const walk = (ent, path) => new Promise(res => {
      if (ent.isFile) ent.file(f => { f._path = path + f.name; out.push(f); res(); }, () => res());
      else if (ent.isDirectory) { const r = ent.createReader(), all = []; const rd = () => r.readEntries(async es => { if (!es.length) { for (const c of all) await walk(c, path + ent.name + '/'); res(); } else { all.push(...es); rd(); } }, () => res()); rd(); }
      else res();
    });
    for (const it of items) await walk(it, '');
    takeFiles(out);
  });

  // ------------------------------------------------------------- entry points
  // ?assist=<collection>[&pack=<id>] · ?assist=fxmaker|forge|sampleforge|custom|check
  const loadStep = () => S.method === 'mobile' ? 3 : 2;
  function openWith(kind, packId, scroll) {
    if (kind === 'easy') {
      // the "easy install" button: the best method this browser can do, straight to its first step
      S.method = AVAIL[0]; S.step = 1; S.max = Math.max(1, S.max); S.unsure = false;
      save(); render();
      if (scroll) document.getElementById('assistant').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return true;
    }
    const c = CAT.find(x => x.id === kind);
    if (c) { if (S.coll !== c.id) S.check = null; S.type = 'collection'; S.coll = c.id; S.pack = packId && c.packs.some(p => p.id === packId) ? packId : (S.coll === c.id ? S.pack : null); S.unsure = false; S.step = 1; }
    else if (kind === 'fxmaker' || kind === 'forge') { S = Object.assign(fresh(), { method: S.method, ticks: S.ticks, type: 'config', source: kind, step: loadStep(), max: loadStep() }); }
    else if (kind === 'sampleforge') { S = Object.assign(fresh(), { method: S.method, ticks: S.ticks, type: 'samples', source: 'sampleforge', step: loadStep(), max: loadStep() }); }
    else if (kind === 'custom') { S = Object.assign(fresh(), { method: S.method, ticks: S.ticks, type: 'custom', step: loadStep(), max: loadStep() }); }
    else if (kind === 'check') { S = Object.assign(fresh(), { method: S.method || 'manual', ticks: S.ticks, type: 'auto', step: 2, max: 2 }); }
    else if (kind === 'handoff') { receiveHandoff(scroll); return true; }
    else if (kind === 'characters') { S = Object.assign(fresh(), { method: S.method, ticks: S.ticks, type: 'config', source: 'characters', vc: packId && voiceLib(packId) ? packId : null, step: S.method === 'usb' ? (X.dir ? 2 : 1) : 1, max: S.method === 'usb' ? 2 : 1 }); voiceMine(); }
    else return false;
    if (c && S.pack) { S.step = loadStep(); S.max = Math.max(S.max, S.step); }
    if (c && S.method === 'usb') { S.step = X.dir ? 2 : 1; S.max = Math.max(S.max, 2); }
    live.report = null; live.entries = null; live.drive = null;
    save(); render();
    if (scroll) document.getElementById('assistant').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  const loadStepFor = m => m === 'mobile' ? 3 : 2;
  // a build handed over by ND Custom FX Forge, ND FX Maker or Sample Forge through assistant/handoff.js
  async function receiveHandoff(scroll) {
    const item = window.NDHandoff ? await window.NDHandoff.get() : null;
    const m = S.method;
    if (!item) { S = Object.assign(fresh(), { method: m, ticks: S.ticks, type: 'config', source: 'forge', step: loadStepFor(m), max: loadStepFor(m) }); save(); render(); live.err = 'nothing was handed over (it may have expired, or this browser blocks storage). download the zip from the tool and drop it in here.'; render(); return; }
    // usb: the build is loaded, so start at connect with the pack step already open
    S = Object.assign(fresh(), { method: m, ticks: S.ticks, type: item.source === 'sampleforge' ? 'samples' : 'config', source: item.source || 'forge', step: m === 'usb' ? (X.dir ? 3 : 1) : loadStepFor(m), max: loadStepFor(m) + (m === 'usb' && X.dir ? 1 : 0) });
    if (item.source === 'characters' && item.meta && item.meta.character) { const k = item.meta.character; S.vc = voiceLib(k) ? k : 'u:' + k; }
    await loadItem(item);
    if (scroll !== false) requestAnimationFrame(() => document.getElementById('assistant').scrollIntoView({ block: 'start' }));
  }
  // load a finished build (config.json + any wavs) into the assistant: the same checks as a dropped zip
  async function loadItem(item) {
    live = Object.assign(live, { handoff: { name: item.name, source: item.source }, drive: null });
    const folder = (item.folder || 'FORGE_PACK');
    const entries = item.files.map(f => ({ path: folder + '/' + f.name, size: f.bytes.length, bytes: async () => f.bytes }));
    save(); await takeFiles(null, { entries, zips: [] });
  }

  // ============================================================= vocal characters
  // The library's characters come from characters/data through NDVoice; nothing about them is written here.
  // "install this character" builds config.json (+ 1.wav–4.wav) with NDVoice, which validates it, then loads it
  // through loadItem, so it meets exactly the same checks, backup and install steps as any other pack.
  const VV = () => window.NDVoice || null, VB = () => window.NDVoiceBridge || null, VS = () => window.ND_VOICE_SOUNDS || [];
  const voiceLib = id => { const V = VV(); return V && V.get(id); };
  function voiceMine() {
    if (live.vcMine || !VB() || !VV()) return;
    live.vcMine = [];
    VB().loadMine(VV()).then(m => { live.vcMine = m; if (isVoice()) render(); }).catch(() => {});
  }
  function voiceChar(key) {
    if (!key) return null;
    if (key.startsWith('u:')) { const m = (live.vcMine || []).find(x => x.key === key); return m ? m.character : null; }
    return voiceLib(key);
  }
  function voicePanel() {
    const V = VV(), B = VB();
    if (!V || !B || !V.characters.length) return `<div class="a-rec"><b>the character library didn't load</b>reload the page, or open the <a href="characters.html">vocal character library</a> and use its install button.</div>`;
    const mine = live.vcMine || [];
    const fams = V.families.map(f => [f.id, f.name.replace(/^the\s+/i, '').replace(/\s+collection$/i, '')]);
    if (mine.length) fams.push(['mine', 'my characters']);
    const list = S.vcFam === 'mine' ? mine.map(m => [m.key, m.character]) : V.characters.filter(c => !S.vcFam || c.family === S.vcFam).map(c => [c.id, c]);
    let h = `<div class="a-sub"><p class="a-label">vocal characters · give your voice another identity</p>
      <p class="a-mute" style="font-size:13.5px;margin:0 0 6px">each character is one pack: four orange-button presets and four white-button sounds. pick one to see everything in it before installing. <a href="characters.html">open the full library ↗</a></p>
      <div class="a-sets" role="group" aria-label="character family"><button type="button" class="a-chip" data-vcfam="" aria-pressed="${!S.vcFam}">all</button>${fams.map(([id, n]) => `<button type="button" class="a-chip" data-vcfam="${id}" aria-pressed="${S.vcFam === id}">${esc(n)}</button>`).join('')}</div>
      <div class="a-cards packs a-vcs" role="list">${list.map(([key, c]) =>
        `<button type="button" role="listitem" class="a-card" data-vc="${esc(key)}" aria-expanded="${S.vc === key}" aria-pressed="${S.vc === key}"><span class="ico" aria-hidden="true">◈</span><span><strong>${esc(c.name)}</strong><small>${esc(c.tagline || '')}</small><span class="fx">${c.presets.map(p => esc(p.name)).join(' · ')}</span></span></button>`).join('') || '<p class="a-mute">nothing saved yet. characters you save in the library appear here.</p>'}</div></div>`;
    const ch = voiceChar(S.vc);
    if (ch) h += voiceDetail(ch);
    return h;
  }
  function voiceDetail(ch) {
    const V = VV(), B = VB(), snd = B.soundFor(VS(), ch), withS = !!(snd && S.vcSnd), fam = V.family(ch.family), P = ch.performance || {};
    const v = withS ? { ok: true } : V.check(ch);
    const roles = ['i', 'ii', 'iii', 'iv'];
    let h = `<div class="a-sub a-vcd" id="a-vcd" role="region" aria-label="${esc(ch.name)}">
      <p class="a-label">${esc(fam ? fam.name : 'my characters')}${ch.stage && ch.stage !== 'origin' ? ' · ' + esc(ch.stage) : ''}${ch.uid ? ' · saved in my characters' : ''}</p>
      <h4>${esc(ch.name)}</h4>${ch.tagline ? `<p class="a-vtl">${esc(ch.tagline)}</p>` : ''}
      ${ch.description ? `<p>${esc(ch.description)}</p>` : ''}
      <dl class="a-vkv">${(ch.traits || []).length ? `<dt>sonic personality</dt><dd>${ch.traits.map(esc).join(' · ')}</dd>` : ''}${(ch.genres || []).length ? `<dt>genres</dt><dd>${ch.genres.map(esc).join(' · ')}</dd>` : ''}${ch.difficulty ? `<dt>difficulty</dt><dd>${esc(ch.difficulty)}</dd>` : ''}</dl>
      ${P.approach || P.handle || P.shake ? `<p class="a-label">how to perform it</p><ul class="a-vperf">${[['approach', P.approach], ['handle', P.handle], ['shake', P.shake], ['switching', P.switching], ['first time', P.beginner]].filter(x => x[1]).map(([k, x]) => `<li><b>${k}</b> ${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="a-label">orange button · four fx presets</p>
      <ol class="a-vlist">${ch.presets.map((p, i) => `<li><b>${esc(p.name)}</b> <span class="a-mute">${roles[i]} · ${esc(p.role || V.SLOT_ROLES[i])}</span><span class="fx">${esc(V.chainWords(p))}</span>${p.comment ? `<small>${esc(p.comment)}</small>` : ''}</li>`).join('')}</ol>
      <p class="a-label">white button · four sounds</p>`;
    if (snd) h += `<div class="a-sets" role="group" aria-label="white button sounds"><button type="button" class="a-chip" data-vcsnd="1" aria-pressed="${withS}">signature sounds</button><button type="button" class="a-chip" data-vcsnd="0" aria-pressed="${!withS}">the mic's built-in sounds</button></div>
      <ol class="a-vlist">${snd.micReady.map((u, i) => `<li><b>${i + 1}.wav</b> ${esc(['', 'a short hit from it', 'reversed', 'an octave down'][i] || snd.sound)}${i === 0 ? ' ' + esc(snd.sound) : ''} <span class="a-mute">${esc(snd.playmodes[i])} · ${snd.seconds[i]} s · ${kb(snd.bytes[i])}</span><audio controls preload="none" src="${esc(u)}" aria-label="preview ${i + 1}.wav"></audio></li>`).join('')}</ol>
      <p class="a-mute" style="font-size:13px">generated in code, not recorded and never a voice. how they sound through these presets on a real mic hasn't been checked.</p>`;
    else h += `<p class="a-mute" style="font-size:13.5px">this character has no signature sounds, so it uses the mic's built-in sounds. make your own 1.wav–4.wav in <a href="sample-forge.html">Sample Forge</a>.</p>`;
    if (!v.ok) h += `<div class="a-rec"><b>this character doesn't pass the ep–2350 checks</b>${esc(v.errors.map(e => e.msg).join('; '))}. it can't be installed.</div>`;
    if (live.vcErr) h += `<div class="a-rec"><b>couldn't prepare it</b>${esc(live.vcErr)}</div>`;
    const fxm = ch.uid ? `build.html${B.fxmakerHash(B.fxmakerState(V, VS(), ch, 'vu:' + ch.uid))}` : ch.kind === 'library' ? `build.html${B.fxmakerHash(B.fxmakerState(V, VS(), ch, 'vc:' + ch.id))}` : 'build.html?c=voice';
    h += `<div class="a-bar" style="margin-top:12px"><button type="button" class="a-btn pri" data-act="vc-install" ${v.ok && !live.busy ? '' : 'disabled'}>${live.busy ? 'preparing…' : 'install this character →'}</button>
      <button type="button" class="a-btn ghost" data-act="vc-zip" ${v.ok ? '' : 'disabled'}>download character pack ↓</button>
      <a class="a-link" href="${esc(fxm)}">customize in ND FX Maker ↗</a><a class="a-link" href="characters.html${ch.uid ? '#/u/' + encodeURIComponent(ch.uid) : '#/c/' + encodeURIComponent(ch.id)}">open in the library ↗</a></div>
      <p class="a-mute" style="font-size:13px">installs ${withS ? 'config.json and 1.wav–4.wav' : 'config.json only (your 1.wav–4.wav stay as they are)'}. the files are built and checked in this browser, then go through the same checks and backup as every other pack.</p></div>`;
    return h;
  }
  async function voiceInstall() {
    const ch = voiceChar(S.vc), V = VV(), B = VB(); if (!ch || !V || !B || live.busy) return;
    live.busy = true; live.vcErr = null; render();
    let item;
    try { item = await B.handoffItem(V, VS(), ch, S.vcSnd); }
    catch (e) { live.busy = false; live.vcErr = e.message; return render(); }
    live.busy = false;
    const keep = S.vc;
    await loadItem(item);
    S.vc = keep;
    // manual: on to the check report · usb: the files sit in the pack step, ready to inspect the drive · mobile: on to prepare
    if (S.method === 'manual' && S.step < 2) S.step = 2;
    if (S.method === 'mobile' && S.step < 3) S.step = 3;
    S.max = Math.max(S.max, S.step);
    save(); render();
    const a = document.getElementById('assistant'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function voiceZip() {
    const ch = voiceChar(S.vc), V = VV(), B = VB(); if (!ch || !V || !B) return;
    try { const z = await B.packageZip(V, VS(), ch, S.vcSnd); save$(z.bytes, z.name, 'application/zip'); }
    catch (e) { live.vcErr = e.message; render(); }
  }

  // "install / check" on every collection card that has data
  CAT.forEach(c => {
    const cta = document.querySelector(`article.coll#${CSS.escape(c.id)} .cta`);
    if (!cta || cta.querySelector('.asst-cardbtn')) return;
    const a = document.createElement('a');
    a.className = 'button asst-cardbtn'; a.href = `?assist=${encodeURIComponent(c.id)}#assistant`; a.textContent = 'install / check ✓';
    a.setAttribute('data-goatcounter-click', 'assistant-open-' + c.id);
    a.addEventListener('click', ev => { ev.preventDefault(); openWith(c.id, null, true); history.replaceState(null, '', location.pathname + '#assistant'); });
    const dl = cta.querySelector('a.button:not(.primary)');
    dl ? dl.after(a) : cta.appendChild(a);
  });
  document.querySelectorAll('[data-easyinstall]').forEach(b => b.addEventListener('click', ev => { ev.preventDefault(); openWith('easy', null, true); history.replaceState(null, '', location.pathname + '#assistant'); }));
  // a link opens the assistant once; the parameter is then dropped so a reload keeps your progress
  const q = new URLSearchParams(location.search);
  const viaLink = q.get('assist') && openWith(q.get('assist'), q.get('pack'), false);
  if (!viaLink) render();
  if (q.has('assist')) {
    q.delete('assist'); q.delete('pack');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + '#assistant');
    requestAnimationFrame(() => document.getElementById('assistant').scrollIntoView({ block: 'start' }));
  }
  if (S.step === 1 && S.type === 'unsure' && !S.unsure) { S.type = null; render(); }
})();
