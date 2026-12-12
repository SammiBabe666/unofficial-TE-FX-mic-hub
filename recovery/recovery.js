/* RECOVERY & SAFETY CENTER · interface
 * Needs: forge/forge-core.js (NDForge), assistant/assistant-core.js (NDAssist),
 *        assistant/collections.js (ND_COLLECTIONS), assistant/handoff.js (NDHandoff),
 *        recovery/recovery-core.js (NDRecover)
 *
 * Every result on this page says what kind of "checked" it is:
 *   file inspected / json syntax checked / checked against documented parameters  → the browser read the file
 *   you confirmed                                                                → you ticked it
 *   hardware not verified                                                        → only the mic can tell you
 * Files are read on this device. Nothing is uploaded and nothing is stored unless you save it.
 */
(() => {
  'use strict';
  const F = window.NDForge, A = window.NDAssist, R = window.NDRecover, CAT = window.ND_COLLECTIONS || [];
  if (!F || !R) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kb = R.kb;
  const today = () => new Date().toISOString().slice(0, 10);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }
  };
  const ICON = { ok: '✓', warn: '!', fail: '✕', info: 'i', syntax: '✕' };
  const canDir = !(/iPhone|iPad|iPod/.test(navigator.userAgent)) && 'webkitdirectory' in document.createElement('input');
  let toastT;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
  function download(data, name, type) {
    const url = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  const base = p => String(p).split('/').pop();
  const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

  // ---------------------------------------------------------------- picking files
  // buttons for files / a folder / a zip, plus drag and drop (folders too where the browser allows)
  function picker(id, opts) {
    const accept = opts.accept || '';
    return `<div class="drop" data-drop="${id}"><p style="margin:0 0 10px">${opts.prompt}</p>
      <div class="btns" style="justify-content:center;margin:0">
        <label class="btn filebtn">${opts.fileLabel || 'choose files'}<input type="file" data-pick="${id}" ${opts.multiple === false ? '' : 'multiple'} accept="${esc(accept)}"></label>
        ${opts.folder && canDir ? `<label class="btn filebtn">${opts.folderLabel || 'choose a folder'}<input type="file" data-pick="${id}" webkitdirectory multiple></label>` : ''}
        ${opts.extra || ''}
      </div><p class="tiny" style="margin:10px 0 0">${opts.note || 'or drop them here. read on this device, never uploaded.'}</p></div>`;
  }
  const handlers = {};
  function onPick(id, fn) { handlers[id] = fn; }
  document.addEventListener('change', e => {
    const inp = e.target.closest && e.target.closest('input[data-pick]');
    if (!inp || !handlers[inp.dataset.pick]) return;
    const files = [...inp.files];
    inp.value = '';
    if (files.length) handlers[inp.dataset.pick](files);
  });
  async function filesFromDrop(dt) {
    const items = [...(dt.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if (!items.length) return [...dt.files];
    const out = [];
    const walk = (entry, path) => new Promise(res => {
      if (entry.isFile) entry.file(f => { f._path = path + f.name; out.push(f); res(); }, () => res());
      else if (entry.isDirectory) {
        const r = entry.createReader(), all = [];
        const more = () => r.readEntries(async es => { if (!es.length) { for (const x of all) await walk(x, path + entry.name + '/'); res(); } else { all.push(...es); more(); } }, () => res());
        more();
      } else res();
    });
    for (const it of items) await walk(it, '');
    return out;
  }
  document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('[data-drop]'); if (d && !d.contains(e.relatedTarget)) d.classList.remove('over'); });
  document.addEventListener('drop', async e => {
    const d = e.target.closest && e.target.closest('[data-drop]');
    if (!d) return;
    e.preventDefault(); d.classList.remove('over');
    const files = await filesFromDrop(e.dataTransfer);
    if (files.length && handlers[d.dataset.drop]) handlers[d.dataset.drop](files);
  });
  async function entries(files) {
    if (!A) return { entries: files.map(f => ({ path: f._path || f.webkitRelativePath || f.name, size: f.size, bytes: async () => new Uint8Array(await f.arrayBuffer()) })), zips: [] };
    return A.entriesFromFiles(files);
  }
  function zipError(e) {
    const m = e && e.message;
    if (m === 'NOT_ZIP' || m === 'BAD_ZIP') return 'that zip couldn\'t be opened. it may be damaged: download it again.';
    if (m === 'ZIP64') return 'that zip is too big to open here. unzip it first and choose the folder.';
    if (m === 'NO_INFLATE') return 'this browser can\'t open compressed zips. unzip it first, then choose the folder or files.';
    return 'couldn\'t read that: ' + (m || 'unknown error');
  }
  const rowsHtml = rows => `<ul class="rows">${rows.map(x => `<li class="${x.state}"><span class="i" aria-hidden="true">${ICON[x.state] || '·'}</span><span><span class="vh">${x.state === 'fail' ? 'problem' : x.state === 'warn' ? 'check' : x.state === 'ok' ? 'ok' : 'note'}: </span>${x.where || x.label ? `<span class="w">${esc(x.where || x.label)}</span>` : ''}${esc(x.msg)}${x.fix ? `<span class="fx">✎ the corrected copy can fix this</span>` : ''}</span></li>`).join('')}</ul>`;
  const statusWord = { ok: 'looks good', warn: 'worth a look', fail: 'needs fixing', syntax: 'can\'t be read' };

  // ---------------------------------------------------------------- shared state between tools
  const shared = { cfgText: null, cfgFrom: null, wavEntries: null, handoff: null };

  // ================================================================ context: where did you come from?
  async function context() {
    const q = new URLSearchParams(location.search), from = q.get('from');
    const box = $('ctx');
    try { shared.handoff = window.NDHandoff ? await window.NDHandoff.get() : null; } catch (_) { shared.handoff = null; }
    const parts = [];
    if (from === 'assistant') {
      const S = store.get('nd_fxmic_assistant_v1', null);
      const c = S && CAT.find(x => x.id === S.coll), p = c && S.pack && c.packs.find(x => x.id === S.pack);
      if (S && S.type === 'collection' && c) {
        const dl = (p && p.download) || c.download;
        parts.push(`<p>🛠️ you came from the installation assistant, installing <b>${esc(p ? p.name : c.name)}</b>${p ? ' · ' + esc(c.name) : ''}. your progress there is kept.</p>
          <div class="row"><a class="btn" href="#wizard">what's going wrong?</a>${dl ? `<a class="btn" href="${esc(dl)}">download ${esc(p ? p.name : 'the collection')} again ↓</a>` : ''}<a class="btn ghost" href="${esc(c.page)}">collection page</a><a class="btn ghost" href="./#assistant">← back to the assistant</a></div>`);
      } else parts.push(`<p>🛠️ you came from the installation assistant. your progress there is kept.</p><div class="row"><a class="btn" href="#wizard">what's going wrong?</a><a class="btn ghost" href="./#assistant">← back to the assistant</a></div>`);
    }
    if (shared.handoff && (from === 'handoff' || from === 'forge')) {
      parts.push(`<p>🎛️ your build <b>${esc(shared.handoff.name || 'from the forge')}</b> is loaded into the <a href="#config">configuration checker</a>${shared.handoff.files.some(f => /\.wav$/i.test(f.name)) ? ' and the <a href="#samples">sample checker</a>' : ''}.</p>`);
    } else if (['forge', 'fxmaker', 'sampleforge'].includes(from)) {
      const n = { forge: 'ND Custom FX Forge', fxmaker: 'ND FX Maker', sampleforge: 'Sample Forge' }[from];
      parts.push(`<p>checking something from <b class="nd">${n}</b>? drop the zip you downloaded into the ${from === 'sampleforge' ? '<a href="#samples">sample checker</a>' : '<a href="#config">configuration checker</a>'}.</p>`);
    }
    if (parts.length) { box.innerHTML = parts.join(''); box.classList.add('on'); }
  }

  // ================================================================ wizard
  const L = (href, text) => `<a href="${href}">${text}</a>`;
  const PATHS = {
    'wont-start': {
      q: 'it won\'t start', title: 'the fx‑mic won\'t start',
      happened: ['a <b>config.json</b> it can\'t read: the guide says a json syntax error stops the unit from starting.', 'the <b>batteries are low</b>: the led blinks and it won\'t turn on.', 'a file was <b>only half copied</b> because the drive was unplugged too early.'],
      check: ['does an led blink? then it\'s batteries: fit two fresh aaa, or run it on usb‑c.', 'did it start fine before you copied or edited files? then it\'s the config.'],
      do: [`get a good config.json ready (your ${L('#backup', 'backup')}, the pack's zip, or a ${L('#config', 'corrected copy')}).`, `connect, <b>hold white + grey while it starts</b>, and replace config.json on the drive (${L('#wont-start', 'step by step')}).`, 'eject properly, then power on normally.'],
      dont: ['don\'t format the drive: one file is the problem.', 'don\'t start a firmware update to fix a config.', 'don\'t follow steps for the ep–2350 ting or other te products.'],
      verify: ['the mic starts, orange steps through your effects, white and grey play your sounds.'],
      fails: [`run your config through the ${L('#config', 'checker')}: it shows the exact line.`, 'try a pack from the hub, which passes the checker: if that loads, the problem is in your file.', `check you're on the latest ${L('#firmware', 'firmware')}: 1.1.2 fixed json parsing regressions.`, 'still nothing: teenage engineering support can help with the device.'],
      go: [['#wont-start', 'recovery start‑up'], ['#config', 'configuration checker']]
    },
    'freezes': {
      q: 'it freezes after installing a pack', title: 'it freezes after installing a pack',
      happened: ['the new <b>config.json</b> has an error, often from editing it by hand.', 'the files were <b>still copying</b> when the drive was unplugged.', 'older firmware with a <b>json parsing bug</b> (fixed in later versions).'],
      check: [`put the pack's config.json through the ${L('#config', 'configuration checker')}.`, 'compare its size with the one in the zip: a smaller file means a cut‑off copy.'],
      do: [`if the mic won't start at all, use the ${L('#wont-start', 'white + grey recovery start‑up')} to reach the drive.`, 'copy the pack\'s files again, straight from the zip, and wait for the copy to finish.', 'eject properly.'],
      dont: ['don\'t keep pulling the cable while it\'s stuck mid‑copy.', 'don\'t edit the config further until the checker is happy with it.'],
      verify: ['it starts and steps through all four effects without freezing.'],
      fails: ['restore your backup to confirm the mic itself is fine.', `update to the latest ${L('#firmware', 'firmware')}, then install the pack again.`, 'tell the pack\'s author which pack and what happened.'],
      go: [['#config', 'configuration checker'], ['#restore', 'restore a backup']]
    },
    'fx-gone': {
      q: 'my effects have disappeared', title: 'my effects have disappeared',
      happened: ['the mic <b>didn\'t find config.json</b>: wrong name ("config 2.json"), or inside a folder.', 'the drive <b>wasn\'t ejected</b>, so the mic never reloaded.', 'a config was <b>replaced</b> by another pack\'s config.'],
      check: [`look at the drive's top level with the ${L('#disk-space', 'drive inspector')}: is there exactly one config.json?`, 'firmware older than 1.0.5 doesn\'t reload on eject: switch off and on.'],
      do: ['rename the file to exactly config.json, at the top level. remove the old duplicate.', 'eject properly and let the mic restart.'],
      dont: ['don\'t copy the pack folder itself: copy the files inside it.'],
      verify: ['orange steps through clean plus your four effects.'],
      fails: [`check the config with the ${L('#config', 'configuration checker')}.`, `restore your ${L('#restore', 'backup')}.`],
      go: [['#disk-space', 'drive inspector'], ['#restore', 'restore']]
    },
    'samples-gone': {
      q: 'my samples have disappeared', title: 'my samples have disappeared',
      happened: ['you hear a horn, applause, a bell or a beep: those are the mic\'s <b>built‑in sounds</b>, so it didn\'t find your wavs.', 'the config has <b>no "samples" block</b>, so it uses the built‑in sounds on purpose.', 'the wavs are <b>misnamed</b>, in a folder, not real wavs, or too big together.'],
      check: [`put the four files through the ${L('#samples', 'sample checker')}.`, 'check config.json has a "samples" block that names 1.wav–4.wav.'],
      do: ['name them exactly 1.wav–4.wav, at the top level, next to config.json.', `anything too big or not a real wav: convert it with ${L('sample-forge.html', 'Sample Forge')}.`, 'eject and test.'],
      dont: ['don\'t rename an mp3 to .wav: it\'s still an mp3 inside.'],
      verify: ['white picks each of your sounds and grey plays it, in its play mode.'],
      fails: ['check the play mode: hold only plays while you hold grey, startstop needs a second press.', 'check the preset has a SAMPLE block: without it, grey makes no sound.'],
      go: [['#samples', 'sample checker'], ['sample-forge.html', 'Sample Forge']]
    },
    'cfg-not-loading': {
      q: 'my configuration is not loading', title: 'my configuration is not loading',
      happened: ['the mic is still running the <b>old config</b>: the new one wasn\'t picked up.', 'the file has an <b>error</b> the mic can\'t read past.', 'the name or location is wrong.'],
      check: [`run it through the ${L('#config', 'configuration checker')}.`, 'top level of the drive, named exactly config.json, only one of them.'],
      do: ['fix what the checker shows (or download its corrected copy, once you\'ve read the changes).', 'copy it over the old one, eject, let it restart.'],
      dont: ['don\'t keep several configs on the drive "just in case": the mic reads one file, config.json.'],
      verify: ['the effect names you expect play in order on the orange button.'],
      fails: [`if it passes the checker and still won't load, check your ${L('#firmware', 'firmware')} version.`, 'try a hub pack to rule out the mic.'],
      go: [['#config', 'configuration checker']]
    },
    'chain': {
      q: 'a signal chain won\'t import, export or install', title: 'a signal chain won\'t import, export or install',
      happened: ['the chain is <b>conceptual only</b>: it has a ◇ stage (chorus, bit‑crush, glitch, tremolo) the mic has no block for, so the designer won\'t export it as drawn.', 'the chain is <b>invalid</b>: no SAMPLE block, a once‑per‑chain block (delay, reverb, harmony, ssb) used twice, or nothing switched on.', 'the import <b>rejected</b> a chain because it names an effect that isn\'t one of the ten in the guide.', 'a chain on its own isn\'t a pack: the mic only loads a config.json with four effects.'],
      check: [`open it in the ${L('chain.html#designer', 'Signal Chain Designer')} and read the compatibility panel: every reason is listed.`, 'in the import preview, read the "not imported" lines: they say exactly which module stopped it.'],
      do: ['conceptual: translate each ◇ stage into real blocks, or choose "export without the ◇ stages" and read what it leaves out.', 'invalid: add SAMPLE from the source category, remove the second copy of a once‑per‑chain block, or switch a module back on.', `to install, pick it in <b>my signal chains</b> to make a pack and send that to the ${L('./#assistant', 'installation assistant')}, or open it in the ${L('forge.html', 'Forge')}.`, `already copied a config.json and the mic won't start? use the ${L('#wont-start', 'white + grey recovery start‑up')} and put your backup back.`],
      dont: ['don\'t hand‑edit the exported json to sneak a conceptual stage in: the mic has no such block, and an unknown effect can stop it from starting.', 'don\'t copy a single effect .json onto the mic as config.json: it isn\'t a pack.'],
      verify: ['the designer shows compatible (or needs attention, with notes you\'ve read), and the pack plays your chain on the orange button you expect.'],
      fails: [`run the pack's config.json through the ${L('#config', 'configuration checker')}.`, 'import the recipe again from your exported backup file (my signal chains › restore a backup file), or use restore local backup.'],
      go: [['chain.html#designer', 'signal chain designer'], ['#config', 'configuration checker']]
    },
    'disk-space': {
      q: 'my computer says there is not enough disk space', title: '“not enough disk space”',
      happened: ['<b>hidden files</b> your computer added are using the space.', 'files you deleted are still in the drive\'s <b>trash</b>.', 'your sounds are simply <b>bigger than ~1 MB</b> together.'],
      check: [`see everything on the drive with the ${L('#disk-space', 'drive inspector')}.`, `check the sounds' size with the ${L('#samples', 'sample checker')}.`],
      do: ['delete duplicates and anything that isn\'t config.json or 1.wav–4.wav.', 'empty the trash while the drive is still connected.', `shrink the sounds with ${L('sample-forge.html', 'Sample Forge')}.`],
      dont: ['don\'t format first. it\'s the last resort, and it erases everything on the drive.'],
      verify: ['the copy finishes without the message.'],
      fails: [`back up, then follow the ${L('#format', 'formatting steps')} from the guide (fat).`],
      go: [['#disk-space', 'disk space guide']]
    },
    'no-disk': {
      q: 'my fx‑mic disk isn\'t appearing', title: 'the fx‑mic disk isn\'t appearing',
      happened: ['the mic isn\'t <b>powered on</b> (press the handle).', 'the cable only <b>charges</b>, or a hub is in the way.', 'a broken config stops start‑up, so the drive never mounts.'],
      check: ['press the handle after plugging in.', 'try a cable you know carries data, straight into the computer.', 'newer macs may ask whether to allow the accessory to connect: choose allow.'],
      do: [`if it still won't appear, try the ${L('#wont-start', 'white + grey recovery start‑up')}.`],
      dont: ['don\'t confuse it with the firmware boot drive (INDEX.HTM and INFO_UF2.TXT inside): that\'s update mode. don\'t copy pack files onto it.'],
      verify: ['a drive named fx-mic disk (tingdisk on an ep‑2350 ting) shows up and you can open it.'],
      fails: ['check the batteries or run it on usb‑c.', 'on a phone or tablet, some devices don\'t mount external drives: use a computer.'],
      go: [['#wont-start', 'recovery start‑up']]
    },
    'deleted': {
      q: 'i accidentally deleted or replaced files', title: 'i deleted or replaced files by accident',
      happened: ['a new pack <b>overwrote</b> your config.json or wavs (that\'s what installing does).', 'files were <b>deleted</b> from the drive.'],
      check: ['look in your computer\'s trash first. on a mac, files deleted from the drive wait in its trash until you empty it.', 'do you have a backup folder or the original pack zip?'],
      do: ['stop copying new things onto the drive until you\'ve got your files back.', `put your backup back with the ${L('#restore', 'restore steps')}.`, 'own sounds? your originals are probably still on your computer (or in Sample Forge\'s source files). builds made in ND Custom FX Forge are saved in "my builds" in that browser.'],
      dont: ['don\'t empty the trash yet.', 'don\'t format the drive.'],
      verify: ['your effects and sounds are back.'],
      fails: ['re‑download the pack from its collection page.', 'without a backup the exact setup can\'t be recovered: rebuild it, and back up next time.'],
      go: [['#restore', 'restore'], ['#backup', 'back up for next time']]
    },
    'restore': {
      q: 'i want to restore my previous setup', title: 'restore my previous setup',
      happened: ['nothing\'s broken: you just want to go back.'],
      check: ['find the backup folder (or the pack zip) you want.', 'check it with the inspector in the restore section.'],
      do: ['copy its config.json and 1.wav–4.wav to the top level of the drive, replacing what\'s there.', 'eject and let the mic restart.'],
      dont: ['don\'t mix files from different backups unless you mean to.'],
      verify: ['orange, white and grey do what they did before.'],
      fails: [`run the backup's config through the ${L('#config', 'checker')}.`],
      go: [['#restore', 'restore assistant']]
    },
    'else': {
      q: 'something else', title: 'something else',
      happened: ['every problem on the fx‑mic comes down to power, files or firmware.'],
      check: [`power: ${L('#care', 'batteries and usb‑c')}.`, `files: the ${L('#config', 'configuration')} and ${L('#samples', 'sample')} checkers.`, `firmware: ${L('#firmware', 'the official version')}.`],
      do: [`the hub's ${L('./#help', 'not working?')} section covers loudness, feedback, the handle and shake.`],
      dont: ['don\'t try random fixes from forums that format, flash or downgrade.'],
      verify: ['the mic does what the pack\'s page says it should.'],
      fails: [`tell me what happened on ${L('https://github.com/SammiBabe666/unofficial-TE-FX-mic-hub/issues', 'github')}: which pack, what you did, what you saw.`, 'teenage engineering support can help with the mic itself.'],
      go: [['./#help', 'not working?']]
    }
  };
  function wizard() {
    const app = $('wiz-app');
    if (!app) return;
    const keys = Object.keys(PATHS);
    let cur = (() => { try { return sessionStorage.getItem('nd_recovery_issue'); } catch (_) { return null; } })();
    const q = new URLSearchParams(location.search).get('issue');
    if (q && PATHS[q]) cur = q;
    app.innerHTML = `<div class="wiz"><fieldset><legend>what is happening with your fx‑mic?</legend><div class="opts">${keys.map(k => `<label class="opt"><input type="radio" name="issue" value="${k}" ${cur === k ? 'checked' : ''}><span>${esc(PATHS[k].q)}</span></label>`).join('')}</div></fieldset><div id="wiz-path" aria-live="polite"></div></div>`;
    const show = (k, focus) => {
      const p = PATHS[k], out = $('wiz-path');
      if (!p) { out.innerHTML = ''; return; }
      const box = (cls, n, title, list, ordered) => `<div class="pbox ${cls}"><h4><span class="k">${n}</span>${title}</h4><${ordered ? 'ol' : 'ul'}>${list.map(x => `<li>${x}</li>`).join('')}</${ordered ? 'ol' : 'ul'}></div>`;
      out.innerHTML = `<div class="path"><h3 tabindex="-1" id="wiz-title">${esc(p.title)}</h3>
        <div class="pgrid">${box('', 1, 'what might have happened', p.happened)}${box('', 2, 'check first', p.check, true)}${box('wide', 3, 'what to do next', p.do, true)}${box('no', 4, 'what not to do', p.dont)}${box('yes', 5, 'how to know it\'s fixed', p.verify)}${box('wide', 6, 'if that didn\'t work', p.fails, true)}</div>
        <div class="btns">${p.go.map(([h, t], i) => `<a class="btn ${i ? '' : 'pri'}" href="${h}">${esc(t)} →</a>`).join('')}<a class="btn ghost" href="#backup">back up first</a></div>
        <p class="tiny" style="margin-top:10px"><span class="tl hw">hardware not verified</span> &nbsp;this path is advice from the official guide and the hub's packs. whether it fixed it is something only you and the mic can tell.</p></div>`;
      if (focus) { const h = $('wiz-title'); h && h.focus({ preventScroll: true }); }
    };
    app.addEventListener('change', e => {
      if (e.target.name !== 'issue') return;
      cur = e.target.value;
      try { sessionStorage.setItem('nd_recovery_issue', cur); } catch (_) {}
      show(cur, false);
    });
    if (cur) show(cur, false);
  }

  // ================================================================ backup
  const BK = 'nd_recovery_backup_v1';
  function backup() {
    const list = $('bk-check'); if (!list) return;
    const st = store.get(BK, {});
    const sync = () => {
      const boxes = [...list.querySelectorAll('input[data-bk]')];
      boxes.forEach(b => { b.checked = !!st[b.dataset.bk]; b.closest('li').classList.toggle('on', b.checked); });
      const n = boxes.filter(b => b.checked).length;
      $('bk-count').innerHTML = `${n} of ${boxes.length} done <span class="tl user">you confirmed</span>${n === boxes.length ? ' 🖤 safe to experiment.' : ''}${n ? ' <button type="button" class="btn ghost" id="bk-reset" style="min-height:30px;padding:4px 10px">start a new backup</button>' : ''}`;
    };
    list.addEventListener('change', e => { const b = e.target.closest('input[data-bk]'); if (!b) return; st[b.dataset.bk] = b.checked; store.set(BK, st); sync(); });
    document.addEventListener('click', e => { if (e.target.id === 'bk-reset') { for (const k of Object.keys(st)) delete st[k]; store.set(BK, st); sync(); } });
    sync();
    const insp = $('bk-insp');
    insp.innerHTML = `<h4 style="margin-top:18px">check a backup, or save one through your browser <span class="tl file">file inspected</span></h4>
      ${picker('bk', { prompt: canDir ? 'choose the <b>fx-mic disk</b> itself to see what\'s on it and save a copy, or choose a backup folder to check it.' : 'choose the files from the fx-mic disk or your backup (this device can\'t pick whole folders).', folder: true, folderLabel: 'choose the fx-mic disk / a folder', fileLabel: 'choose files', accept: '.json,.wav,.zip' })}
      <div id="bk-out" aria-live="polite"></div>`;
    let last = null;
    onPick('bk', async files => {
      const out = $('bk-out');
      out.innerHTML = '<p class="tiny">reading…</p>';
      let got;
      try { got = await entries(files); } catch (e) { out.innerHTML = `<div class="callout amber">${esc(zipError(e))}</div>`; return; }
      const r = await R.inspectBackup(got.entries);
      last = { r, src: files.length === 1 && /\.zip$/i.test(files[0].name) ? 'zip' : (files[0].webkitRelativePath ? 'folder' : 'files') };
      const name = r.cfgCheck && r.cfgCheck.config && typeof r.cfgCheck.config.name === 'string' ? r.cfgCheck.config.name : '';
      out.innerHTML = `<div class="status ${r.status}"><span>${{ ok: 'looks like a complete set', warn: 'worth a look', fail: 'something\'s missing' }[r.status]}</span><span class="tls"><span class="tl file">file inspected</span><span class="tl hw">hardware not verified</span></span></div>
        ${rowsHtml(r.rows)}
        <details class="more"><summary>every file in what you chose (${r.files.length})</summary><div class="in"><table class="ftable"><thead><tr><th>file</th><th>what it is</th><th class="r">size</th></tr></thead><tbody>${r.files.map(f => `<tr><td>${esc(f.path)}</td><td>${esc(kindWord(f.kind, f.top))}</td><td class="r">${kb(f.size)}</td></tr>`).join('')}</tbody></table></div></details>
        ${r.mic.length ? `<div class="fixbox"><h4>save these as a backup zip</h4><p class="small" style="margin:0 0 6px">${r.mic.map(e => `<span class="files">${esc(base(e.path))}</span>`).join(' ')} → <span class="files">fx-mic-backup-${today()}${name ? '-' + esc(slug(name)) : ''}.zip</span></p>
          <p class="small muted" style="margin:0">your browser builds the zip from the files it just read and saves it where downloads go. then open the zip to make sure it's all there, and tick <b>backup files verified</b> yourself.</p>
          <div class="btns"><button type="button" class="btn pri" id="bk-zip">download backup zip ↓</button></div></div>` : ''}`;
      const b = $('bk-zip');
      if (b) b.onclick = async () => {
        try {
          const files = [];
          for (const e of r.mic) files.push([base(e.path), await e.bytes()]);
          files.push(['BACKUP-README.txt', new TextEncoder().encode(`fx-mic backup · ${today()}${name ? ' · ' + name : ''}\n\nmade in your browser by the recovery & safety center on the nola drift fx-mic hub.\nto restore: copy ${files.map(f => f[0]).join(', ')} to the top level of the "fx-mic disk" drive, replacing what's there, then eject.\n\nthis zip holds copies of the files your browser read. it was not checked on the fx-mic itself.\n`)]);
          download(F.zip(files), `fx-mic-backup-${today()}${name ? '-' + slug(name) : ''}.zip`, 'application/zip');
          toast('backup zip saved to your downloads. open it to check it.');
        } catch (e) { toast('couldn\'t build the zip: ' + e.message); }
      };
    });
  }
  function kindWord(k, top) {
    return ({ config: top ? 'config.json · goes on the mic' : 'config.json (inside a folder)', slot: top ? 'sample slot · goes on the mic' : 'sample slot (inside a folder)', 'config-misnamed': 'config with the wrong name', 'slot-misnamed': 'sample with the wrong name', system: 'hidden system file', 'json-other': 'other json', 'wav-other': 'other wav', 'audio-other': 'audio, not wav', doc: 'document', tool: 'script', zip: 'zip', other: 'not an fx‑mic file' })[k] || k;
  }

  // ================================================================ restore
  function restore() {
    const app = $('restore-app'); if (!app) return;
    const C = {
      backup: ['restore my personal backup', 'a folder or zip you saved before.'],
      collection: ['reinstall a downloaded collection', 'a pack from this hub, fresh from its zip.'],
      known: ['restore a known‑good configuration', 'just the config.json that last worked.'],
      example: ['start from a verified example', 'a config from this hub that uses the built‑in sounds.']
    };
    let cur = null;
    const render = () => {
      let body = '';
      if (cur === 'backup') body = `<p>choose your backup in the inspector below. it checks the config.json reads, the four wavs are real wavs, and the names are right. then follow the seven steps.</p><p class="small">installed with <b>usb direct install</b>? your backup is the <span class="files">fx-mic-backup-…zip</span> in your downloads. on chrome or edge on a computer, the <a href="./#assistant">installation assistant</a> can write it back for you right after an install (“restore my backup”); otherwise copy the files out of the zip to the top level of the drive.</p><p class="small muted">no backup? “restore” isn't possible for your own custom setup: the mic and this site keep no copy. reinstall a pack instead, and back up from now on.</p>`;
      else if (cur === 'collection') body = `<p>each pack is one config.json and its four wavs, in one folder of the zip. the installation assistant walks through any of these step by step.</p><ul class="small" style="padding-left:18px">${CAT.map(c => `<li><b>${esc(c.name)}</b> · <a href="${esc(c.page)}">page</a> · <a href="${esc(c.download)}">download ↓</a> · <a href="./?assist=${encodeURIComponent(c.id)}#assistant">install with the assistant</a></li>`).join('')}</ul>`;
      else if (cur === 'known') body = `<p>only the effects changed? then only <span class="files">config.json</span> needs replacing. your wavs can stay.</p><ol class="small" style="padding-left:18px"><li>put the config you trust through the <a href="#config">configuration checker</a>.</li><li>if the mic won't start, use the <a href="#wont-start">white + grey recovery start‑up</a> to reach the drive.</li><li>copy it over the old one, eject, test.</li></ol>`;
      else if (cur === 'example') body = `<p>these configs are published on this hub and pass the checker here. they have no <code>"samples"</code> block, so the mic plays its built‑in sounds and you don't need any wavs. save one, rename it to <span class="files">config.json</span> and copy it to the drive.</p>
        <div class="btns"><button type="button" class="btn" data-ex="industrial/factory-of-the-damned/testing-config.json">factory of the damned · built‑in sounds ↓</button><button type="button" class="btn" data-ex="industrial/industrial-warfare/testing-config.json">industrial warfare · built‑in sounds ↓</button></div>
        <p class="tiny" style="margin-top:8px"><span class="tl file">checked here</span> <span class="tl hw">not a factory file</span> &nbsp;teenage engineering's pages don't offer the mic's factory configuration as a download, so this site doesn't offer one.</p>`;
      app.innerHTML = `<div class="choices" role="group" aria-label="what are you restoring?">${Object.entries(C).map(([k, [t, d]]) => `<button type="button" class="choice" data-choice="${k}" aria-pressed="${cur === k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>${cur ? `<div class="card" style="margin-top:10px">${body}</div>` : ''}
        <p class="tiny" style="margin-top:10px">there's no one‑click restore: a web page can't write files onto the fx‑mic. you copy them; this section helps you copy the right ones.</p>`;
    };
    app.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.choice) { cur = b.dataset.choice; render(); app.querySelector(`[data-choice="${cur}"]`).focus(); }
      if (b.dataset.ex) {
        try {
          const t = await (await fetch(b.dataset.ex, { cache: 'no-cache' })).text();
          const c = R.check(t);
          if (c.summary.fail) throw new Error('it didn\'t pass the checker');
          download(t, 'config.json', 'application/json'); toast('saved as config.json');
        } catch (err) { toast('couldn\'t fetch it: ' + err.message); }
      }
    });
    render();
    const tool = $('restore-tool');
    tool.innerHTML = picker('rs', { prompt: 'choose a backup folder, a pack folder or a downloaded zip.', folder: true, fileLabel: 'choose files or a zip', accept: '.zip,.json,.wav' }) + '<div id="rs-out" aria-live="polite"></div>';
    onPick('rs', async files => {
      const out = $('rs-out');
      out.innerHTML = '<p class="tiny">reading…</p>';
      if (!A) { out.innerHTML = '<div class="callout amber">the checker didn\'t load. reload the page.</div>'; return; }
      let got;
      try { got = await entries(files); } catch (e) { out.innerHTML = `<div class="callout amber">${esc(zipError(e))}</div>`; return; }
      const sets = await A.locate(got.entries);
      if (!sets.length) { out.innerHTML = `<div class="callout amber">no config.json or 1.wav–4.wav found in what you chose. pick the folder that holds them (in a collection zip, that's one pack's folder).</div>`; return; }
      const take = sets.slice(0, 4);
      const reports = [];
      for (const s of take) reports.push({ s, r: await A.checkSet(s, got.entries, { type: 'auto' }, CAT) });
      out.innerHTML = (sets.length > 1 ? `<p class="small" style="margin:12px 0 0">found ${sets.length} sets of files. only one goes on the mic at a time${sets.length > take.length ? `; showing the first ${take.length}` : ''}.</p>` : '') +
        reports.map(({ s, r }, i) => {
          const files = [s.config, ...[...s.wavs].sort((a, b) => base(a.path).localeCompare(base(b.path)))].filter(Boolean);
          const title = r.recognised ? `${r.recognised.pack.name} · ${r.recognised.collection.name}` : (r.config && r.config.name) || s.dir || 'your files';
          return `<div class="card" style="margin-top:12px"><h3>${esc(title.toLowerCase())}</h3>
            <div class="status ${r.status}"><span>${{ ok: 'ready to copy', warn: 'worth a look first', fail: 'fix this before restoring' }[r.status]}</span><span class="tls"><span class="tl file">file inspected</span><span class="tl hw">hardware not verified</span></span></div>
            ${rowsHtml(r.rows.map(x => ({ state: x.state, label: x.label, msg: x.msg })))}
            ${files.length ? `<p class="small" style="margin:10px 0 0">copy to the top level of the fx‑mic disk: ${files.map(f => `<span class="files" title="${esc(f.path)}">${esc(base(f.path).toLowerCase())}</span>`).join(' ')}${s.dir ? ` <span class="muted">(from ${esc(s.dir)})</span>` : ''}</p>` : ''}
            ${r.configText ? `<div class="btns"><button type="button" class="btn" data-tocfg="${i}">open its config.json in the checker</button></div>` : ''}</div>`;
        }).join('');
      out.querySelectorAll('[data-tocfg]').forEach(b => b.onclick = () => { const r = reports[+b.dataset.tocfg].r; cfgLoad(r.configText, 'from your restore check', reports[+b.dataset.tocfg].s.wavs.map(w => base(w.path))); });
    });
  }

  // ================================================================ samples
  let sampleState = { files: null, note: '' };
  function samples() {
    const tool = $('sample-tool'); if (!tool) return;
    tool.innerHTML = picker('sm', { prompt: 'choose your four wavs, the folder they\'re in, or a pack zip.', folder: true, fileLabel: 'choose files or a zip', accept: '.wav,.wave,.zip,audio/*,.json',
      extra: `<button type="button" class="btn" id="sm-handoff" hidden>check my latest build</button>` }) +
      `<label class="accept small" id="sm-usecfg-l" hidden><input type="checkbox" id="sm-usecfg" checked><span>compare with the config in the <a href="#config">configuration checker</a> (<span id="sm-cfgname"></span>)</span></label><div id="sm-out" aria-live="polite"></div>`;
    onPick('sm', async files => {
      let got;
      try { got = await entries(files); } catch (e) { $('sm-out').innerHTML = `<div class="callout amber">${esc(zipError(e))}</div>`; return; }
      await sampleRun(got.entries, null);
    });
    $('sm-usecfg').addEventListener('change', () => sampleState.files && sampleRender());
  }
  async function sampleRun(list, note) {
    // a whole collection holds several 1.wav: check the first pack, and say so
    let use = list, cfgText = null;
    const many = list.filter(e => /(^|\/)1\.wav$/i.test(e.path)).length > 1;
    if (A && (many || list.some(e => /(^|\/)config\.json$/i.test(e.path)))) {
      const sets = A.findSets(list);
      const s = sets.find(x => x.wavs.length) || sets[0];
      if (s) {
        use = [...s.wavs, ...list.filter(e => A.classify(e.path) === 'slot-misnamed' && e.path.startsWith(s.wavDir))];
        if (s.config) { try { cfgText = new TextDecoder().decode(await s.config.bytes()); } catch (_) {} }
        if (many) note = `this holds ${sets.length} packs. checked ${s.dir || 'the first one'}; choose one pack's folder to check another.`;
      }
    }
    sampleState = { files: use.filter(e => !A || A.classify(e.path) !== 'system').map(e => ({ name: base(e.path), size: e.size, bytes: e.bytes })), note: note || '', cfgText };
    await sampleRender();
    if (cfgText && !$('cfg-text').value.trim()) cfgLoad(cfgText, 'from the files you checked', sampleState.files.map(f => f.name), true);
  }
  async function sampleRender() {
    const out = $('sm-out');
    const cfgBox = $('cfg-text'), useL = $('sm-usecfg-l');
    const cfgHere = sampleState.cfgText || (cfgBox && cfgBox.value.trim() ? cfgBox.value : null);
    useL.hidden = !cfgHere;
    if (cfgHere) { const s = R.syntax(cfgHere); $('sm-cfgname').textContent = s.ok && s.value && s.value.name ? `"${s.value.name}"` : s.ok ? 'unnamed' : 'it isn\'t valid json yet'; }
    const cfg = cfgHere && $('sm-usecfg').checked ? cfgHere : null;
    const r = await R.inspectSamples(sampleState.files, cfg);
    const pct = Math.min(100, r.storage.used / r.storage.cap * 100);
    out.innerHTML = `${sampleState.note ? `<p class="small" style="margin:12px 0 0">${esc(sampleState.note)}</p>` : ''}
      <div class="status ${r.status}"><span>${{ ok: 'ready for the mic', warn: 'worth a look', fail: 'needs fixing' }[r.status]}</span><span class="tls"><span class="tl file">sample file inspected</span><span class="tl hw">hardware not verified</span></span></div>
      <div class="slots">${r.slots.map((s, k) => {
        const rows = r.rows.filter(x => x.slot === k + 1), st = rows.some(x => x.state === 'fail') ? 'fail' : rows.some(x => x.state === 'warn') ? 'warn' : s ? 'ok' : 'empty';
        return `<div class="slot ${st}"><b>${k + 1}.wav</b>${s ? `<span class="muted">${esc(s.name)}</span><br>${s.info && s.info.ok ? `${s.info.channels === 1 ? 'mono' : 'stereo'} · ${+(s.info.rate / 1000).toFixed(1)} kHz · ${s.info.duration.toFixed(1)} s` : '<span style="color:var(--bad)">not usable</span>'}<br><span class="muted">${kb(s.size)}</span>` : '<span class="muted">empty</span>'}</div>`;
      }).join('')}</div>
      <div class="meter" role="img" aria-label="${Math.round(pct)}% of about 1 MB used"><i class="${r.storage.used > R.CAP ? 'fail' : r.storage.free < 0 ? 'warn' : ''}" style="width:${pct}%"></i></div>
      <p class="tiny" style="margin:0">${kb(r.storage.used)} of ~1 MB on the drive${cfg ? ', config.json included' : ''} (files take up space in 4 KB blocks).</p>
      ${rowsHtml(r.rows.filter(x => x.label !== 'size' || x.state !== 'ok').map(x => ({ state: x.state, where: x.label, msg: x.msg })))}
      ${r.status !== 'ok' ? '<div class="btns"><a class="btn pri" href="sample-forge.html">fix them in Sample Forge →</a></div>' : ''}`;
  }

  // ================================================================ config
  let cfgRef = { files: null, from: null };
  function config() {
    const tool = $('config-tool'); if (!tool) return;
    tool.innerHTML = `<div class="btns" style="margin:0 0 10px">
        <label class="btn filebtn">open config.json or a pack zip<input type="file" data-pick="cf" accept=".json,.zip,.txt,application/json,application/zip"></label>
        <button type="button" class="btn" id="cf-handoff" hidden>load my latest build</button>
        <button type="button" class="btn ghost" id="cf-ex-good">try a working example</button>
        <button type="button" class="btn ghost" id="cf-ex-bad">try a broken one</button></div>
      <label for="cfg-text" class="tiny" style="display:block;margin-bottom:4px">config.json contents <span id="cf-src"></span></label>
      <div data-drop="cf"><textarea id="cfg-text" class="code" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder='paste your config.json here. it starts with { "name": …' aria-describedby="cf-help"></textarea></div>
      <p class="tiny" id="cf-help" style="margin:4px 0 0">your text stays in this box exactly as you typed it. nothing is changed or sent anywhere. ${navigator.platform && /Mac/.test(navigator.platform) ? '⌘' : 'ctrl'} + enter checks it.</p>
      <div class="btns"><button type="button" class="btn pri" id="cf-run">check my configuration</button><button type="button" class="btn ghost" id="cf-clear">clear</button></div>
      <div id="cf-out" aria-live="polite"></div>`;
    const ta = $('cfg-text');
    $('cf-run').onclick = () => cfgRun(true);
    $('cf-clear').onclick = () => { ta.value = ''; cfgRef = { files: null, from: null }; $('cf-src').textContent = ''; $('cf-out').innerHTML = ''; ta.focus(); };
    ta.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); cfgRun(true); } });
    ta.addEventListener('input', () => { cfgRef.files = null; });
    onPick('cf', async files => {
      const f = files.find(x => /\.zip$/i.test(x.name)) || files.find(x => /\.json$/i.test(x.name)) || files[0];
      if (/\.zip$/i.test(f.name) || files.length > 1 || files.some(x => x._path && x._path.includes('/'))) {
        let got;
        try { got = await entries(files); } catch (e) { $('cf-out').innerHTML = `<div class="callout amber">${esc(zipError(e))}</div>`; return; }
        const sets = A ? await A.locate(got.entries) : [];
        const s = sets.find(x => x.config);
        if (!s) { $('cf-out').innerHTML = '<div class="callout amber">no config.json in there. if the config was saved under another name, open it directly.</div>'; return; }
        const text = new TextDecoder().decode(await s.config.bytes());
        cfgLoad(text, `from ${f.name}${sets.filter(x => x.config).length > 1 ? ` (first of ${sets.filter(x => x.config).length} packs: ${s.dir})` : ''}`, s.wavs.map(w => base(w.path)));
        if (s.wavs.length) await sampleRun([...s.wavs, s.config], `the sounds that came with ${s.dir || f.name}.`);
        return;
      }
      if (f.size > 2 * 1024 * 1024) { $('cf-out').innerHTML = '<div class="callout amber">that file is far too big to be an fx‑mic config.</div>'; return; }
      cfgLoad(await f.text(), `from ${f.name}`, null);
    });
    $('cf-ex-good').onclick = async () => { try { cfgLoad(await (await fetch('house-music/house-of-motion/config.json')).text(), 'example: house of motion, as published', null); } catch (_) { toast('couldn\'t load the example'); } };
    $('cf-ex-bad').onclick = async () => {
      let t;
      try { t = await (await fetch('lofi/tape-culture/config.json')).text(); } catch (_) { toast('couldn\'t load the example'); return; }
      // three classic mistakes: a lowercase effect name, a number in quotes, an extra comma at the end
      t = t.replace(/"effect": "LOWPASS"/, '"effect": "lowpass"').replace(/"cutoff": (\d\.\d+)/, '"cutoff": "$1"').replace(/\}\s*\]\s*\}\s*$/, '},\n  ]\n}\n');
      cfgLoad(t, 'example: tape culture with three classic mistakes', null);
    };
  }
  function cfgLoad(text, from, files, quiet) {
    const ta = $('cfg-text'); if (!ta) return;
    ta.value = text; cfgRef = { files: files || null, from };
    $('cf-src').textContent = from ? '· ' + from : '';
    cfgRun(!quiet);
    if (!quiet) $('config').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (sampleState.files) sampleRender();
  }
  let lastCheck = null, cfgOriginal = null;
  // FX Stability Guard: the same eight-step import check every tool uses (untrusted file, checked from scratch)
  function guardHtml(text) {
    if (!window.NDGuard || !window.NDGuardUI) return '<div class="callout amber">the fx stability guard isn\'t loaded on this page, so stability can\'t be checked. reload the page.</div>';
    const ir = NDGuard.importReport(text), rep = ir.report, sym = { ok: '✓', warn: '▲', fail: '■' };
    return `<h4 style="margin:16px 0 4px">fx stability guard</h4>${NDGuardUI.panel(rep, { repair: false })}
      <ol class="ndg-list">${ir.steps.map(x => `<li class="${x.state === 'fail' ? 'block' : x.state === 'warn' ? 'review' : 'note'}"><b>${sym[x.state]} ${x.n}. ${esc(x.label)}</b> <span class="small muted">${esc(x.detail)}</span></li>`).join('')}</ol>
      <div class="btns">${rep.outcome !== 'pass' ? '<button type="button" class="btn" id="cf-grepair">repair with the stability guard…</button>' : ''}${cfgOriginal != null ? '<button type="button" class="btn ghost" id="cf-gorig">restore my original</button>' : ''}</div>`;
  }
  function cfgRun(focus) {
    const text = $('cfg-text').value, out = $('cf-out');
    const r = R.check(text, cfgRef.files ? { files: cfgRef.files } : {});
    lastCheck = { text, r };
    const s = r.summary;
    if (r.syntax.empty) { out.innerHTML = `<div class="callout">${esc(r.syntax.msg)} ${esc(r.syntax.hint)}</div>`; return; }
    const L = s.layers, lab = { ok: 'passed', warn: 'notes', fail: 'problems', skipped: 'not checked yet', none: 'nothing to check' };
    let h = `<div class="status ${s.status}" tabindex="-1" id="cf-status"><span>${statusWord[s.status]}${s.status === 'fail' ? ` · ${s.fail} problem${s.fail > 1 ? 's' : ''}` : s.status === 'warn' ? ` · ${s.warn} note${s.warn > 1 ? 's' : ''}` : ''}</span><span class="tls"><span class="tl file">json syntax ${r.syntax.ok ? 'checked' : 'failed'}</span>${r.syntax.ok ? '<span class="tl doc">checked against documented parameters</span>' : ''}<span class="tl hw">hardware behaviour not verified</span></span></div>
      <ol class="layers" aria-label="checks">${[['syntax', 'json syntax'], ['structure', 'structure'], ['effects', 'effects & parameters'], ['modulation', 'modulation rows'], ['samples', 'samples']].map(([k, n]) => `<li class="${L[k]}"><b>${n}</b>${lab[L[k]]}</li>`).join('')}</ol>`;
    if (!r.syntax.ok) {
      const sy = r.syntax;
      h += `<div class="synerr"><p><b>line ${sy.line}, character ${sy.col}:</b> ${esc(sy.msg)}</p><p class="muted">${esc(sy.hint || '')}</p>
        <div class="snip" role="img" aria-label="lines around line ${sy.line}">${sy.lines.map(l => `<div class="${l.here ? 'here' : ''}"><span class="n">${l.n}</span>${esc(l.text)}</div>${l.here ? `<div><span class="n"></span><span class="caret">${' '.repeat(Math.max(0, sy.col - 1))}^</span></div>` : ''}`).join('')}</div>
        <div class="btns"><button type="button" class="btn" id="cf-jump">show line ${sy.line} in the box</button></div>
        <p class="small muted" style="margin-top:8px">the rest of the checks run once the file can be read. fix this one first: often it's the only problem.</p></div>`;
    } else {
      const order = { fail: 0, warn: 1, info: 2, ok: 3 };
      const issues = r.items.filter(x => x.state !== 'ok').sort((a, b) => order[a.state] - order[b.state]);
      const good = r.items.filter(x => x.state === 'ok');
      if (issues.length) h += rowsHtml(issues);
      if (good.length) h += `<details class="more"><summary>what passed (${good.length})</summary><div class="in">${rowsHtml(good)}</div></details>`;
    }
    // corrections
    const canSyntax = !r.syntax.ok && r.repair && r.repair.ok;
    const fixable = r.syntax.ok ? r.items.filter(x => x.fix).length : 0;
    if (canSyntax || fixable) h += `<div class="fixbox" id="cf-fixbox"><h4>a corrected copy is possible</h4><p class="small" style="margin:0">${canSyntax ? 'the syntax problem has exactly one sensible fix' : `${fixable} of these have exactly one sensible fix`}. see every change before you decide. your original stays as it is.</p><div class="btns"><button type="button" class="btn" id="cf-prep">show the corrections</button></div><div id="cf-fix"></div></div>`;
    else if (!r.syntax.ok) h += `<div class="callout amber" style="margin-top:12px">this one needs you: the checker won't guess where a quote or bracket belongs, because a wrong guess could quietly change your effects. the line above is where it got stuck.</div>`;
    if (r.syntax.ok && s.status !== 'syntax') h += `<div class="btns"><a class="btn ghost" href="forge.html">edit it in ND Custom FX Forge (import) →</a>${s.fail ? '<a class="btn ghost" href="#wont-start">mic won\'t start? recovery start‑up →</a>' : ''}</div>`;
    if (r.syntax.ok) h += guardHtml(text);
    out.innerHTML = h;
    const gr = $('cf-grepair'); if (gr) gr.onclick = async () => { const x = await NDGuardUI.repairDialog(text); if (!x) return; cfgOriginal = cfgOriginal || text; $('cfg-text').value = x.text; cfgRun(); toast('the guard\'s repaired copy is in the box. your original is kept: "restore my original" brings it back.'); };
    const go = $('cf-gorig'); if (go) go.onclick = () => { if (cfgOriginal == null) return; $('cfg-text').value = cfgOriginal; cfgOriginal = null; cfgRun(); toast('your original is back in the box'); };
    if (focus) { const st = $('cf-status'); st && st.focus({ preventScroll: true }); }
    const j = $('cf-jump'); if (j) j.onclick = () => jump(text, r.syntax.at);
    const p = $('cf-prep'); if (p) p.onclick = () => prepare(text);
    if (sampleState.files) sampleRender();
  }
  function jump(text, at) {
    const ta = $('cfg-text');
    const start = text.lastIndexOf('\n', Math.max(0, at - 1)) + 1, end = text.indexOf('\n', at);
    ta.focus(); ta.setSelectionRange(start, end < 0 ? text.length : end);
    const line = text.slice(0, at).split('\n').length, lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
    ta.scrollTop = Math.max(0, (line - 4) * lh);
  }
  function prepare(text) {
    const c = R.correct(text), box = $('cf-fix');
    if (!c.ok) { box.innerHTML = `<div class="callout amber">couldn't make a safe copy: ${esc(c.stuck ? c.stuck.msg : 'unknown')} (line ${c.stuck ? c.stuck.line : '?'}). that part needs you.</div>`; return; }
    const sound = c.changes.filter(x => x.sound).length;
    const left = c.left;
    box.innerHTML = `<h4 style="margin-top:12px">the corrected copy would change ${c.changes.length} thing${c.changes.length === 1 ? '' : 's'}</h4>
      <ol>${c.changes.map(x => `<li class="${x.sound ? 'sound' : ''}"><span class="muted">${esc(x.where)}:</span> ${esc(x.what)}</li>`).join('')}</ol>
      ${sound ? `<p class="small" style="color:var(--warn);margin:0 0 6px">${sound} change${sound > 1 ? 's' : ''} bring${sound > 1 ? '' : 's'} a value back inside its documented range. that changes how the effect sounds.</p>` : ''}
      ${left.length ? `<p class="small" style="margin:0 0 4px"><b>still needs you</b> (no single safe fix, so left as is):</p>${rowsHtml(left)}` : '<p class="small" style="margin:0;color:var(--ok)">✓ the corrected copy passes every check here.</p>'}
      <p class="small muted" style="margin:6px 0 0">it's written in the same style as the forge's exports (2‑space indent, decimals on parameter values). your comments, names and order stay; spacing may change.</p>
      <details class="more"><summary>see the corrected config.json</summary><div class="in"><pre class="out">${esc(c.text)}</pre></div></details>
      <label class="accept"><input type="checkbox" id="cf-accept"><span>i've read these changes and want the corrected copy.</span></label>
      <div class="btns"><button type="button" class="btn pri" id="cf-dl" disabled>download corrected copy ↓</button><button type="button" class="btn" id="cf-copy" disabled>copy corrected text</button></div>
      <p class="tiny" style="margin-top:6px">saves as <span class="files">config.json</span>. keep your original somewhere safe too; the box above still holds it, unchanged.</p>`;
    const acc = $('cf-accept'), dl = $('cf-dl'), cp = $('cf-copy');
    acc.onchange = () => { dl.disabled = cp.disabled = !acc.checked; };
    dl.onclick = async () => { if (!acc.checked) return; if (window.NDGuardUI) { const g = await NDGuardUI.require(c.text, { action: 'export', onRepair: () => { const b = $('cf-grepair'); if (b) b.click(); } }); if (!g.allowed) return; } download(c.text, 'config.json', 'application/json'); toast('corrected copy saved as config.json'); };
    cp.onclick = async () => { if (!acc.checked) return; try { await navigator.clipboard.writeText(c.text); toast('corrected text copied'); } catch (_) { toast('couldn\'t copy: use the download instead'); } };
  }

  // ================================================================ disk
  function disk() {
    const tool = $('disk-tool'); if (!tool) return;
    tool.innerHTML = picker('dk', { prompt: canDir ? 'choose the <b>fx-mic disk</b> itself. you\'ll see every file on it, hidden ones included, and what each one costs.' : 'this device can\'t choose a whole drive. use a computer, or show hidden files in your file manager.', folder: true, folderLabel: 'choose the fx-mic disk', fileLabel: 'choose files', accept: '*/*' }) + '<div id="dk-out" aria-live="polite"></div>';
    onPick('dk', async files => {
      const list = files.map(f => ({ path: f._path || f.webkitRelativePath || f.name, size: f.size, bytes: async () => new Uint8Array(await f.arrayBuffer()) }));
      const d = R.diskReport(list);
      const G = [['mic', 'what the mic uses', 'config.json and 1.wav–4.wav at the top level.', 'ok'], ['system', 'hidden system files', 'made by your computer. safe to delete from the drive; empty the trash afterwards.', 'warn'], ['duplicate', 'duplicates and renamed copies', 'keep one of each with the exact name.', 'warn'], ['nested', 'mic files inside folders', 'the mic doesn\'t look in folders: move them to the top level.', 'warn'], ['other', 'everything else', 'the mic doesn\'t use these. move them to your computer.', 'warn']];
      const pct = Math.min(100, d.used / d.cap * 100);
      const drive = A && A.driveCheck ? A.driveCheck(list.map(e => Object.assign({}, e)), null) : null;
      $('dk-out').innerHTML = `<div class="status ${d.used > d.cap ? 'fail' : (d.groups.system.length + d.groups.duplicate.length + d.groups.other.length + d.groups.nested.length) ? 'warn' : 'ok'}"><span>${d.count} file${d.count === 1 ? '' : 's'} · ${kb(d.used)}</span><span class="tls"><span class="tl file">file inspected</span></span></div>
        <div class="meter" role="img" aria-label="about ${Math.round(pct)}% of 1 MB"><i class="${d.used > d.cap ? 'fail' : pct > 90 ? 'warn' : ''}" style="width:${pct}%"></i></div><p class="tiny" style="margin:0">files' own sizes, about ${Math.round(pct)}% of ~1 MB. the drive also loses a little to block sizes and its own bookkeeping.</p>
        ${G.filter(([k]) => d.groups[k].length).map(([k, t, why, st]) => `<div class="card" style="margin-top:10px"><h4 style="color:${st === 'ok' ? 'var(--ok)' : 'var(--warn)'}">${t} · ${d.groups[k].length} · ${kb(d.sizes[k])}</h4><p class="small muted" style="margin:0 0 6px">${why}</p><table class="ftable"><tbody>${d.groups[k].slice(0, 30).map(f => `<tr><td>${esc(f.path)}</td><td class="r">${kb(f.size)}</td></tr>`).join('')}${d.groups[k].length > 30 ? `<tr><td colspan="2" class="muted">…and ${d.groups[k].length - 30} more</td></tr>` : ''}</tbody></table></div>`).join('')}
        ${drive ? rowsHtml(drive.rows.map(x => ({ state: x.state, where: x.label, msg: x.msg }))) : ''}
        ${d.used > d.cap ? '<div class="callout amber">even without the extras, your files are bigger than ~1 MB. shrink the sounds with <a href="sample-forge.html">Sample Forge</a>.</div>' : ''}`;
    });
  }

  // ================================================================ handoff buttons
  function handoffButtons() {
    const h = shared.handoff; if (!h) return;
    const asEntries = () => h.files.map(f => ({ path: (h.folder || 'build') + '/' + f.name, size: f.bytes.length, bytes: async () => f.bytes }));
    const cfgFile = h.files.find(f => f.name.toLowerCase() === 'config.json');
    const wavs = h.files.filter(f => /\.wav$/i.test(f.name));
    const src = { forge: 'ND Custom FX Forge', fxmaker: 'ND FX Maker', sampleforge: 'Sample Forge' }[h.source] || 'a hub tool';
    const cb = $('cf-handoff');
    if (cb && cfgFile) { cb.hidden = false; cb.textContent = `load my latest build · ${h.name || src}`; cb.onclick = () => cfgLoad(new TextDecoder().decode(cfgFile.bytes), `your build from ${src}`, wavs.map(w => w.name)); }
    const sb = $('sm-handoff');
    if (sb && wavs.length) { sb.hidden = false; sb.onclick = () => sampleRun(asEntries(), `the sounds in your build from ${src}.`); }
    const from = new URLSearchParams(location.search).get('from');
    if (from === 'handoff' || from === 'forge') {
      if (cfgFile) cfgLoad(new TextDecoder().decode(cfgFile.bytes), `your build from ${src}`, wavs.map(w => w.name), true);
      if (wavs.length) sampleRun(asEntries(), `the sounds in your build from ${src}.`);
      requestAnimationFrame(() => { const t = $(cfgFile ? 'config' : 'samples'); t && t.scrollIntoView({ block: 'start' }); });
    }
  }

  // ================================================================ go
  wizard(); backup(); restore(); samples(); config(); disk();
  context().then(handoffButtons);
})();
