/* FX-MIC INSTALLATION ASSISTANT · interface
 * Needs: forge/forge-core.js (NDForge), assistant/assistant-core.js (NDAssist), assistant/collections.js (ND_COLLECTIONS)
 * Mounts into <div id="asst-app"> inside <section id="assistant">.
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

  // ------------------------------------------------------------- state
  const fresh = () => ({ type: null, coll: null, pack: null, source: null, step: 1, max: 1, unsure: false, check: null, manual: {}, ack: false, ticks: {}, tested: {} });
  let S = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') S = Object.assign(fresh(), s); } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} };
  // live, never saved: the files themselves
  let live = { entries: null, sets: [], set: 0, report: null, zips: [], err: null, busy: false, drive: null };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lc = s => String(s || '').toLowerCase();
  const kb = n => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const coll = () => CAT.find(c => c.id === S.coll) || null;
  const pack = () => { const c = coll(); return c && c.packs.find(p => p.id === S.pack) || null; };
  const today = new Date().toISOString().slice(0, 10);

  const TYPES = {
    collection: { ico: '📦', name: 'fx collection', desc: 'a complete pack from one of the hub\'s collections: effects and samples.' },
    config: { ico: '🎛️', name: 'custom fx configuration', desc: 'a pack you made with ND FX Maker or ND Custom FX Forge.' },
    samples: { ico: '🔊', name: 'sample pack', desc: 'four sounds only, for example from Sample Forge. your effects stay as they are.' },
    custom: { ico: '🧪', name: 'custom build', desc: 'files you put together yourself, edited, or got from somewhere else.' },
    unsure: { ico: '❓', name: 'i\'m not sure', desc: 'answer one quick question and the assistant works it out with you.' }
  };
  const SOURCES = { fxmaker: 'ND FX Maker', forge: 'ND Custom FX Forge', sampleforge: 'Sample Forge' };
  const MODES = { oneshot: 'one-shot: plays once', hold: 'hold: plays while you hold grey', startstop: 'start/stop: press grey to start, again to stop' };

  // what a pack changes on the mic, by type (and by what the check found)
  function changes() {
    const r = S.check;
    if (S.type === 'samples') return { cfg: false, wav: true };
    if (r && r.mode === 'files') return { cfg: !!r.hasConfig, wav: r.wavCount > 0 };
    if (S.type === 'config' && S.source === 'forge') return { cfg: true, wav: null };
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
  const STEPS = ['choose', 'check', 'prepare', 'install', 'test'];
  function go(n, focus) {
    S.step = n; S.max = Math.max(S.max, Math.min(n, 5)); save(); render();
    if (focus !== false) { const h = app.querySelector('.a-head h3'); if (h) h.focus({ preventScroll: true }); app.closest('section').querySelector('.asst').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  function progress() {
    return `<ol class="a-prog" aria-label="progress">${STEPS.map((n, i) => {
      const k = i + 1, on = S.step === k, done = S.step === 6 || k < S.step || (k <= S.max && !on);
      return `<li><button type="button" data-go="${k}" ${k > S.max && S.step !== 6 ? 'disabled' : ''} class="${on ? 'on' : done ? 'done' : ''}" ${on ? 'aria-current="step"' : ''}><b>0${k}</b>${n}</button></li>`;
    }).join('')}</ol>`;
  }
  function ctx() {
    if (!S.type || S.type === 'unsure') return '';
    const p = pack(), c = coll();
    if (S.type === 'auto') return '<div class="a-ctx">🔍 installing: <b>whatever you\'ve got</b> · the checker will work out what it is</div>';
    let t = TYPES[S.type].ico + ' ';
    if (S.type === 'collection') t += c ? `installing: <b>${esc(p ? p.name : c.name)}</b>${p ? ' · ' + esc(c.name) : ''}` : 'installing: <b>an fx collection</b>';
    else if (S.type === 'config') t += `installing: <b>your ${esc(SOURCES[S.source] || 'custom fx')} build</b>${live.handoff ? ` · <b>${esc(live.handoff.name)}</b> · sent from the forge` : ''}`;
    else if (S.type === 'samples') t += `installing: <b>a sample pack</b>${S.source ? ' from ' + esc(SOURCES[S.source]) : ''}`;
    else t += 'installing: <b>a custom build</b>';
    return `<div class="a-ctx">${t}</div>`;
  }
  const head = (label, title, sub) => `<div class="a-head"><p class="a-label">${label}</p><h3 tabindex="-1">${title}</h3>${sub ? `<p class="a-mute">${sub}</p>` : ''}</div>`;

  function render() {
    const body = [step1, step2, step3, step4, step5, done][S.step - 1]();
    app.innerHTML = `<div class="asst" role="region" aria-label="installation assistant">${progress()}<div class="a-step" aria-live="polite">${body}</div>${trouble()}</div>`;
  }

  // ------------------------------------------------------------- 01 choose
  function step1() {
    if (S.unsure) return unsure();
    let h = head('01 · choose', 'what are you installing?', 'pick the closest match. you can change it later without losing anything.') +
      `<div class="a-cards types" role="group" aria-label="what are you installing">${Object.entries(TYPES).map(([k, t]) =>
        `<button type="button" class="a-card" data-type="${k}" aria-pressed="${S.type === k}"><span class="ico" aria-hidden="true">${t.ico}</span><span><strong>${t.name}</strong><small>${t.desc}</small></span></button>`).join('')}</div>`;
    if (S.type === 'collection') {
      h += `<div class="a-sub"><p class="a-label">which collection?</p><div class="a-cards colls" role="radiogroup" aria-label="collection">${CAT.map(c =>
        `<button type="button" role="radio" class="a-card" data-coll="${c.id}" aria-checked="${S.coll === c.id}"><span><strong>${esc(c.name)}</strong><small>${esc(c.tagline)} · ${c.packs.length} packs</small></span></button>`).join('')}</div></div>`;
      const c = coll();
      if (c) h += `<div class="a-sub" id="a-packs"><p class="a-label">which pack? only one fits on the mic at a time</p><div class="a-cards packs" role="radiogroup" aria-label="pack">${c.packs.map(p =>
        `<button type="button" role="radio" class="a-card" data-pack="${p.id}" aria-checked="${S.pack === p.id}"><span><strong>${esc(p.name)}</strong><span class="fx">${p.presets.map(esc).join(' · ')}</span></span></button>`).join('')}</div>
        <p class="a-mute" style="margin-top:10px;font-size:13.5px">not sure which one you downloaded? pick either. the checker recognises every pack and will tell you.</p></div>`;
    }
    if (S.type === 'config' || S.type === 'samples') {
      const opts = S.type === 'config' ? ['fxmaker', 'forge'] : ['sampleforge', null];
      h += `<div class="a-sub"><p class="a-label">made with</p><div class="a-sets">${opts.map(o =>
        `<button type="button" class="a-chip" data-source="${o || ''}" aria-pressed="${S.source === o}">${o ? esc(SOURCES[o]) : 'something else'}</button>`).join('')}</div></div>`;
    }
    const ready = S.type && S.type !== 'unsure' && (S.type !== 'collection' || pack());
    h += `<div class="a-bar"><button type="button" class="a-btn pri" data-go="2" ${ready ? '' : 'disabled'}>check my files →</button>${S.type ? '<button type="button" class="a-link" data-act="reset">start over</button>' : ''}</div>`;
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
    const dl = S.type === 'collection' && c ? (p && p.download) || c.download : null;
    const dlText = S.type === 'collection' && c ? (p && p.download ? `download ${esc(p.name)} ↓` : `download ${esc(c.name)} ↓`) : null;
    const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const canDir = !isApple && 'webkitdirectory' in document.createElement('input');
    let h = head('02 · check', 'check your files', 'drop in the zip you downloaded, or the files themselves. the assistant opens them and checks the names, structure and contents against the ep–2350 guide.') + ctx();
    if (S.check && S.check.mode === 'manual') return h + manual();
    h += `<label class="a-drop" id="a-drop"><input class="a-vh" type="file" id="a-files" multiple accept=".zip,.json,.wav,.WAV,application/zip,application/json,audio/wav,audio/x-wav,audio/*">
      <span class="big" aria-hidden="true">⌁</span><strong>${live.busy ? 'opening…' : 'drop your zip or files here'}</strong><small>or tap to choose · zip, config.json, wavs</small></label>
      <div class="a-pick">${canDir ? `<label class="a-btn ghost small"><input class="a-vh" type="file" id="a-dir" webkitdirectory multiple>choose a whole folder</label>` : ''}
      ${dl ? `<a class="a-btn ghost small" href="${esc(dl)}" data-goatcounter-click="assistant-download" data-goatcounter-title="Assistant download: ${esc(p ? p.name : c.name)}">${dlText}</a>` : ''}</div>
      <p class="a-privacy">🔒 your files stay on this device. nothing is uploaded.</p>`;
    if (live.err) h += `<div class="a-rec"><b>couldn't open that</b>${esc(live.err)}</div>`;
    if (live.report) h += report();
    else if (S.check && S.check.mode === 'files') h += `<div class="a-rec"><b>checked earlier on this device</b>${esc(S.check.label)}: ${statusWord(S.check.status)}. add the files again to see the full report.</div>`;
    h += `<div class="a-bar">${(live.report || S.check) ? `<button type="button" class="a-btn pri" data-go="3">${(live.report || S.check).status === 'fail' ? 'continue anyway →' : 'prepare to install →'}</button>` : ''}
      <button type="button" class="a-btn ghost" data-act="manual">no files on this device? use the checklist</button>
      <button type="button" class="a-link" data-go="1">← back</button></div>`;
    return h;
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
      <p class="a-honest"><span class="a-tag file">file verified</span> this page opened and read these files on your device. <span class="a-tag hw">hardware: not verified</span> a web page can't talk to the fx‑mic, so nothing here can promise the mic will accept it. you'll hear that for yourself in step 05.</p></div>`;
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
    if (S.type === 'collection') steps.push(['dl', 'download the pack', p && (p.download || c.download) ? `<a href="${esc(p.download || c.download)}">${p.download ? 'download ' + esc(p.name) : 'download the ' + esc(c.name)} ↓</a>` : 'from its collection card above.']);
    steps.push(['unzip', 'unzip it', 'double-click it on a computer. on a phone, the files app opens zips (but you\'ll need a computer or usb‑c adapter for the mic).']);
    steps.push(['conn', 'connect the ep‑2350', 'remove the lower lid, connect usb‑c to your computer and press the handle to power on. the <span class="files">fx-mic disk</span> drive appears.']);
    steps.push(['find', 'locate the files', S.check && S.check.mode === 'files' ? `the file map shows exactly which ${n} file${n > 1 ? 's' : ''} from your download go on the mic.` : `you need ${what}. ${c && c.layout === 'samples-sub' ? 'in this collection the wavs sit in the pack\'s samples folder.' : ''}`]);
    steps.push(['bk', 'back up existing files', S.ack ? 'done in step 03 <span class="a-tag user">user confirmed</span>' : 'copy everything on the drive to a folder on your computer.']);
    steps.push(['copy', 'copy the new files', `copy ${what} to the <b>top level</b> of the drive, replacing what's there. copy the files, not the folder they came in. skip hidden files like .DS_Store.`]);
    steps.push(['eject', 'safely disconnect', 'eject first: finder → eject on a mac, "safely remove" on windows. the mic restarts with the pack.']);
    steps.push(['test', 'test the fx‑mic', 'step 05 has a quick test for this pack.']);
    const notes = (c && S.type === 'collection' && c.notes ? c.notes.slice() : []);
    if (S.type === 'samples') notes.push('your config.json stays as it is, so how each sound plays (one-shot, hold, start/stop) comes from the config already on the mic.');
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

  // ------------------------------------------------------------- troubleshooting
  const PROBS = [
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
      if (n === 2 && S.step === 1 && !S.type) return;
      return go(n);
    }
    if (d.type) {
      if (d.type === 'unsure') { S.unsure = true; S.type = 'unsure'; }
      else { if (S.type !== d.type) { S.coll = d.type === 'collection' ? S.coll : null; S.pack = d.type === 'collection' ? S.pack : null; S.source = null; S.check = null; live.report = null; live.entries = null; } S.type = d.type; }
      save(); return render();
    }
    if (d.unsure) {
      S.unsure = false;
      if (d.unsure === 'auto') { S.type = 'auto'; save(); return go(2); }
      S.type = d.unsure; save(); return render();
    }
    if (d.coll) { if (S.coll !== d.coll) { S.pack = null; S.check = null; live.report = null; } S.coll = d.coll; save(); render(); const pk = document.getElementById('a-packs'); if (pk) pk.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    if (d.pack) { if (S.pack !== d.pack) { S.check = null; } S.pack = d.pack; save(); return render(); }
    if ('source' in d) { S.source = d.source || null; save(); return render(); }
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
    if (act === 'reset') { const keep = S.ticks; S = fresh(); S.ticks = keep; live = { entries: null, sets: [], set: 0, report: null, zips: [], err: null, busy: false, drive: null }; save(); return go(1); }
    if (act === 'unsure-back') { S.unsure = false; S.type = null; save(); return render(); }
    if (act === 'manual') { S.check = { mode: 'manual', status: 'ok', label: 'checklist' }; save(); return render(); }
    if (act === 'files') { S.check = null; save(); return render(); }
    if (act === 'backup') { live.showBackup = !live.showBackup; return render(); }
    if (act === 'ack') { S.ack = true; save(); return go(4); }
    if (act === 'trouble') { document.getElementById('a-trouble').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (act === 'auto') { e.preventDefault(); S.type = 'auto'; S.unsure = false; save(); return go(2); }
    if (act === 'collections') { e.preventDefault(); const t = document.getElementById('nola'); if (t) t.closest('section').scrollIntoView({ behavior: 'smooth' }); }
  });
  app.addEventListener('change', e => {
    const x = e.target;
    if (x.id === 'a-files' || x.id === 'a-dir') return takeFiles(x.files);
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
  function openWith(kind, packId, scroll) {
    const c = CAT.find(x => x.id === kind);
    if (c) { if (S.coll !== c.id) S.check = null; S.type = 'collection'; S.coll = c.id; S.pack = packId && c.packs.some(p => p.id === packId) ? packId : (S.coll === c.id ? S.pack : null); S.unsure = false; S.step = 1; }
    else if (kind === 'fxmaker' || kind === 'forge') { S = Object.assign(fresh(), { ticks: S.ticks, type: 'config', source: kind, step: 2, max: 2 }); }
    else if (kind === 'sampleforge') { S = Object.assign(fresh(), { ticks: S.ticks, type: 'samples', source: 'sampleforge', step: 2, max: 2 }); }
    else if (kind === 'custom') { S = Object.assign(fresh(), { ticks: S.ticks, type: 'custom', step: 2, max: 2 }); }
    else if (kind === 'check') { S = Object.assign(fresh(), { ticks: S.ticks, type: 'auto', step: 2, max: 2 }); }
    else if (kind === 'handoff') { receiveHandoff(scroll); return true; }
    else return false;
    if (c && S.pack) { S.step = 2; S.max = Math.max(S.max, 2); }
    live.report = null; live.entries = null; live.drive = null;
    save(); render();
    if (scroll) document.getElementById('assistant').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  // a build handed over by ND Custom FX Forge (or another hub tool) through assistant/handoff.js
  async function receiveHandoff(scroll) {
    const item = window.NDHandoff ? await window.NDHandoff.get() : null;
    if (!item) { S = Object.assign(fresh(), { ticks: S.ticks, type: 'config', source: 'forge', step: 2, max: 2 }); save(); render(); live.err = 'nothing was handed over (it may have expired, or this browser blocks storage). download the zip from the forge and drop it in here.'; render(); return; }
    S = Object.assign(fresh(), { ticks: S.ticks, type: item.source === 'sampleforge' ? 'samples' : 'config', source: item.source || 'forge', step: 2, max: 2 });
    live = Object.assign(live, { handoff: { name: item.name, source: item.source }, drive: null });
    const folder = (item.folder || 'FORGE_PACK');
    const entries = item.files.map(f => ({ path: folder + '/' + f.name, size: f.bytes.length, bytes: async () => f.bytes }));
    save(); await takeFiles(null, { entries, zips: [] });
    if (scroll !== false) requestAnimationFrame(() => document.getElementById('assistant').scrollIntoView({ block: 'start' }));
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
