/* ND CUSTOM FX FORGE 2.5 · studio
 * The 2.0 interface around the original editor. It never owns the pack: every change goes
 * through window.NDFXForge (snap → change → update), so undo/redo, autosave and validation
 * keep working exactly as before. Engine pieces live in their own files:
 *   forge-core.js (blocks, rules, serializer, validator) · forge-quick.js (quick forge recipes)
 *   forge-help.js (explanations) · forge-repair.js (import) · forge-library.js (my builds)
 *   forge-preview.js (audition) · ../assistant/handoff.js (send to installation assistant)
 */
(() => {
  'use strict';
  const X = window.NDFXForge, F = window.NDForge, Q = window.NDQuick, H = window.NDHelp, L = window.NDLibrary, RP = window.NDRepair, PV = window.NDPreview;
  if (!X || !F) return;
  const R = F.REGISTRY, $ = id => document.getElementById(id), esc = X.esc, toast = X.toast;
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };

  // ---------------------------------------------------------------- choice bar (never overwrite silently)
  const NDStudio = window.NDStudio = {};
  NDStudio.ask = (msg, buttons, extraHTML) => {
    const c = $('choice');
    c.innerHTML = `<p>${msg}</p>${extraHTML || ''}<div class="row">${buttons.map(([t, , cls], i) => `<button class="btn ${cls || ''}" data-choice="${i}">${esc(t)}</button>`).join('')}</div>`;
    c.hidden = false; c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    c.onclick = e => { const b = e.target.closest('[data-choice]'); if (!b) return; c.hidden = true; c.innerHTML = ''; buttons[+b.dataset.choice][1](); };
    const first = c.querySelector('button'); if (first) first.focus({ preventScroll: true });
  };

  // ---------------------------------------------------------------- unsaved work
  let dirty = false;
  window.addEventListener('nd-forge-dirty', () => { dirty = true; flow(); });
  const clean = () => { dirty = false; };
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------- modes
  let mode = store.get('nd-forge-mode', 'quick');
  // FX Forge 2.5 navigation links straight to a mode (forge.html?mode=quick / ?mode=advanced)
  { const qm = new URLSearchParams(location.search).get('mode'); if (qm === 'quick' || qm === 'advanced') { mode = qm; history.replaceState(null, '', location.pathname + location.hash); } }
  function setMode(m) {
    mode = m === 'advanced' ? 'advanced' : 'quick'; store.set('nd-forge-mode', mode);
    document.body.classList.toggle('mode-quick', mode === 'quick'); document.body.classList.toggle('mode-adv', mode === 'advanced');
    document.querySelectorAll('[data-mode]').forEach(b => { b.classList.toggle('on', b.dataset.mode === mode); b.setAttribute('aria-selected', b.dataset.mode === mode); });
    renderQuick();
    document.querySelectorAll('[data-f25]').forEach(a => { if (a.dataset.f25 === mode) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-f25]'); if (a) { e.preventDefault(); setMode(a.dataset.f25); $('forge').scrollIntoView({ behavior: 'smooth' }); } });

  // ---------------------------------------------------------------- quick forge
  const QDEF = { personality: [], components: ['reverb'], perf: ['handleUp'], intensity: 0.6, space: 0.5, tone: 0.5, drive: 0.4, motion: 0.4 };
  const sig = sl => JSON.stringify(F.buildPreset(sl, 0));
  const isBlank = sl => sl.chain.length === 1 && sl.chain[0].effect === 'SAMPLE' && !sl.handle.on && !sl.shake.on && !sl.lfo.on;
  let qOpts = null, qLast = null, qSnapT = 0;
  function quickOwned(sl) { return isBlank(sl) || (sl.quick && sl.quickSig && sl.quickSig === sig(sl)); }
  function renderQuick() {
    const box = $('quick'); if (!box) return;
    if (mode !== 'quick') { box.innerHTML = ''; return; }
    const sl = X.slot(), i = X.cur, owned = quickOwned(sl);
    qOpts = Object.assign({}, QDEF, sl.quick || {});
    const r = Q.build(qOpts, i); qLast = r;
    const chip = (group, k, label, title) => `<label class="qchip ${qOpts[group].includes(k) ? 'on' : ''}" title="${esc(title || '')}"><input type="checkbox" data-q="${group}" value="${k}" ${qOpts[group].includes(k) ? 'checked' : ''}><span>${label}</span></label>`;
    const sld = (k, label, lo, hi, help) => `<div class="qsl"><label for="q-${k}">${label} <span class="mute" data-qv="${k}">${Math.round(qOpts[k] * 100)}%</span></label><input type="range" id="q-${k}" data-qs="${k}" min="0" max="100" value="${Math.round(qOpts[k] * 100)}" aria-describedby="qh-${k}"><div class="r" id="qh-${k}"><span>${lo}</span><span>${help}</span><span>${hi}</span></div></div>`;
    const res = r.slot;
    box.innerHTML = `<div class="ph"><h2>⚡ quick forge · SLOT 0${i + 1}</h2><button class="btn" data-mode="advanced">open in advanced forge →</button></div><div class="pb">
      ${owned ? '' : `<div class="qwarn">SLOT 0${i + 1} has hand-made changes from advanced forge. quick forge would replace them. <button class="btn" data-qact="take">replace with a quick forge build</button> <button class="btn" data-qact="next">use an empty slot</button></div>`}
      <div class="qgrid ${owned ? '' : 'locked'}">
      <div><p class="lab">create your effect · personality</p><div class="qchips">${Object.entries(Q.PERSONALITIES).map(([k, t]) => chip('personality', k, k, t)).join('')}</div>
        <p class="small">personalities are recipes, not hardware features: each one becomes ordinary block settings.</p>
        <p class="lab">effect components</p><div class="qchips">${Object.entries(Q.COMPONENTS).map(([k, t]) => chip('components', k, k, t)).join('')}</div>
        <p class="lab">performance</p><div class="qchips">${Object.entries(Q.PERFORMANCE).map(([k, t]) => chip('perf', k, t, '')).join('')}</div></div>
      <div>${sld('intensity', 'intensity', 'subtle', 'extreme', 'how hard everything works')}${sld('space', 'space', 'close', 'vast', 'room size, echo length')}${sld('tone', 'tone', 'dark', 'bright', 'filter colour')}${sld('drive', 'drive', 'warm', 'wrecked', 'distortion strength')}${sld('motion', 'movement', 'slow', 'fast', 'lfo speed')}</div>
      </div>
      <div class="qout"><p class="lab">what quick forge wrote${owned ? '' : ' (preview, not applied)'}</p>
        <div class="qchain"><span class="io">MIC</span>${F.liveChain(res).map(b => `<span class="arr">→</span><span class="chip2" title="${esc(R[b.effect].desc)}">${b.effect}</span>`).join('')}<span class="arr">→</span><span class="io">OUT</span></div>
        <ul class="qsay">${[res.handle.on ? `handle: pushing ${res.handle.invert ? 'lowers' : 'raises'} the ${R[F.blockOf(res, res.handle.ref).effect].name} ${R[F.blockOf(res, res.handle.ref).effect].params[res.handle.param].label}.` : 'handle: does nothing in this slot.',
          res.shake.on ? `shake: kicks the ${R[F.blockOf(res, res.shake.ref).effect].name} ${R[F.blockOf(res, res.shake.ref).effect].params[res.shake.param].label}.` : '',
          res.lfo.on ? `lfo: ${res.lfo.shape} on the ${R[F.blockOf(res, res.lfo.ref).effect].name} ${R[F.blockOf(res, res.lfo.ref).effect].params[res.lfo.param].label}, ${res.lfo.speed}× a second.` : ''].filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}
          ${r.notes.map(x => `<li class="n">${esc(x)}</li>`).join('')}${r.conflicts.map(x => `<li class="c">⚠ ${esc(x)}</li>`).join('')}</ul>
      </div></div>`;
  }
  function quickChange() {
    const sl = X.slot(); if (!quickOwned(sl)) return renderQuick();
    const r = Q.build(qOpts, X.cur); r.slot.quickSig = sig(r.slot);
    const now = Date.now(); if (now - qSnapT > 1200) X.snap(); qSnapT = now; // one undo step per burst of changes
    X.setSlot(X.cur, r.slot); X.update();
  }
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.q) { const g = qOpts[t.dataset.q]; const k = t.value; qOpts[t.dataset.q] = t.checked ? [...new Set([...g, k])] : g.filter(x => x !== k); const s = X.slot(); s.quick = Object.assign({}, qOpts); quickChange(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.qs) { qOpts[t.dataset.qs] = +t.value / 100; const v = document.querySelector(`[data-qv="${t.dataset.qs}"]`); if (v) v.textContent = t.value + '%'; const s = X.slot(); s.quick = Object.assign({}, qOpts); clearTimeout(quickChange.t); quickChange.t = setTimeout(quickChange, 120); }
  });

  // ---------------------------------------------------------------- explain this control
  function explain(key, btn) {
    const box = $('explain'); let title = '', body = '';
    const [a, b] = key.split('|');
    if (a === 'mod') { const h = H.MODS[b]; title = b; body = `<p>${esc(h.hear)}</p><p class="tech">${esc(h.tech)}</p>`; if (b === 'lfo') body += `<ul>${Object.entries(H.SHAPES).map(([k, v]) => `<li><b>${k}</b> ${esc(v)}</li>`).join('')}</ul><p class="tech">these are the four shapes the guide documents. there is no triangle.</p>`; }
    else if (a === 'routing') { title = 'advanced routing'; body = `<p>${esc(H.ROUTING)}</p>`; }
    else if (a === 'start') { title = 'starting points'; body = `<p><b>starter architectures</b> are signal-path ideas (vocal space, dark transmission, dub chamber, industrial voice, dream eater). <b>collection templates</b> come from the Nola Drift packs. <b>a Nola Drift effect</b> loads one real effect from the hub.</p><p class="tech">if the slot already has work in it, you choose: load into an empty slot or replace (undo brings it back).</p>`; }
    else if (a === 'modinfo') {
      const r = R[b], cat = F.CATEGORIES.find(c => c[2].includes(b));
      title = b; body = `<p>${esc(r.desc)}</p><p class="tech">category: ${cat ? cat[1] : '—'} · ${r.once ? 'once per chain' : 'can be used more than once'} · routing: ${r.sample ? 'main chain only' : 'main chain, or BUS 1 / BUS 2 with advanced routing'}</p>
        <table class="mini"><tr><th>parameter</th><th>range</th><th>default</th></tr>${Object.entries(r.params).map(([k, p]) => `<tr><td>${esc(p.label)}</td><td>${p.min} – ${p.max}${p.unit ? ' ' + p.unit : ''}</td><td>${p.def}</td></tr>`).join('')}</table>
        <p class="tech">handle, shake and lfo can move any of these${r.sample ? ' (once "set sample tone" is on)' : ''}, as long as base + depth stays inside the range.</p>`;
    } else { const h = H.param(a, b); const p = R[a] && R[a].params[b]; title = `${a} · ${p ? p.label : b}`; body = h ? `<p>${esc(h.hear)}</p><p class="tech">${esc(h.tech)}</p>` : '<p>no notes for this one yet.</p>'; }
    box.innerHTML = `<div class="eh"><b>${esc(title)}</b><button class="ib" data-xclose aria-label="close">×</button></div>${body}`;
    box.hidden = false;
    const r = btn.getBoundingClientRect();
    if (innerWidth > 760) { box.style.left = Math.min(innerWidth - 360, Math.max(12, r.left - 150)) + 'px'; box.style.top = Math.min(innerHeight - box.offsetHeight - 12, r.bottom + 8) + 'px'; }
    else { box.style.left = ''; box.style.top = ''; }
    box.querySelector('[data-xclose]').focus();
  }
  document.addEventListener('click', e => {
    const t = e.target, x = t.closest('[data-explain],[data-modinfo]');
    if (x) { e.preventDefault(); e.stopPropagation(); return explain(x.dataset.explain || 'modinfo|' + x.dataset.modinfo, x); }
    if (t.closest('[data-xclose]') || (!t.closest('#explain') && !$('explain').hidden)) $('explain').hidden = true;
    const m = t.closest('[data-mode]'); if (m) setMode(m.dataset.mode);
    const qa = t.closest('[data-qact]');
    if (qa) {
      if (qa.dataset.qact === 'take') { X.snap(); const r = Q.build(Object.assign({}, QDEF, X.slot().quick || {}), X.cur); r.slot.quickSig = sig(r.slot); X.setSlot(X.cur, r.slot); X.update(); toast('quick forge took over SLOT 0' + (X.cur + 1) + '. undo brings your changes back.'); }
      if (qa.dataset.qact === 'next') { const i = X.state().slots.findIndex(isBlank); if (i < 0) toast('no empty slot. use "reset chain" or replace this one.'); else X.select(i); }
    }
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('explain').hidden) $('explain').hidden = true;
    const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
    if (mod && k === 'z' && !e.target.closest('input[type=text],textarea')) { e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click(); }
    if (mod && k === 'y' && !e.target.closest('input[type=text],textarea')) { e.preventDefault(); $('redo').click(); }
  });

  // ---------------------------------------------------------------- audition
  let aud = null, audSrc = store.get('nd-forge-audsrc', 'whisper');
  const SOURCES = { whisper: ['whispers · witch house fx (Nola Drift\'s voice)', 'https://sammibabe666.github.io/WitchHouseFXforep2350/vol-1-witch-house/1.wav'], groove: ['groove loop · house music', 'house-music/house-of-motion/1.wav'], breath: ['sleep breath · dream eater', 'dream-eater/lucid-dreams/3.wav'] };
  function renderAudition() {
    const box = $('audition'); if (!box) return;
    const sl = X.slot(), rep = (PV ? new PV.Audition().report(sl) : []);
    const playing = aud && aud.playing;
    box.innerHTML = `<div class="ph"><h2>🎧 audition · SLOT 0${X.cur + 1}</h2><span class="approx">browser approximation</span></div><div class="pb">
      <p class="small">a rough sketch in your browser to hear where a build is going. it is <b>not</b> the ep‑2350's sound engine: teenage engineering doesn't publish its algorithms, so the real mic will sound different.</p>
      <div class="field"><label for="audsrc">source</label><select id="audsrc">${Object.entries(SOURCES).map(([k, [n]]) => `<option value="${k}" ${audSrc === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="file" ${audSrc === 'file' ? 'selected' : ''}>your own file…</option><option value="mic" ${audSrc === 'mic' ? 'selected' : ''}>your microphone (wear headphones)</option></select></div>
      <div class="audrow"><button class="btn o" id="audplay">${playing ? '■ stop' : '▶ play'}</button><div class="seg2" role="group" aria-label="compare"><button class="btn ${!aud || aud.mode === 'fx' ? 'on' : ''}" data-ab="fx">forged</button><button class="btn ${aud && aud.mode === 'dry' ? 'on' : ''}" data-ab="dry">dry</button></div><button class="btn" id="audshake" ${sl.shake.on ? '' : 'disabled'}>≋ shake</button></div>
      <div class="field"><label for="audh">handle <span class="mute" id="audhv">${aud ? Math.round(aud.handle * 100) : 0}%</span></label><input type="range" id="audh" min="0" max="100" value="${aud ? Math.round(aud.handle * 100) : 0}" ${sl.handle.on ? '' : 'disabled'}></div>
      <ul class="audrep">${rep.map(x => `<li class="${x.status}"><b>${x.effect}</b> ${x.status === 'not' ? 'not simulated' : 'approximated'} · <span>${esc(x.note)}</span></li>`).join('') || '<li>add an effect to hear it.</li>'}</ul>
      <p class="small" id="audmsg"></p></div>`;
  }
  async function audToggle() {
    try {
      if (!PV) throw new Error('audition isn\'t available here.');
      aud = aud || new PV.Audition();
      if (aud.playing) { aud.stop(); return renderAudition(); }
      aud.setSlot(X.slot());
      if (audSrc === 'mic') { if (!navigator.mediaDevices) throw new Error('this browser can\'t open the microphone here.'); await aud.useMic(); }
      else if (audSrc === 'file') { if (!aud.buf) { $('audfile').click(); return; } await aud.play(); }
      else { if (aud.bufKey !== audSrc) { $('audmsg').textContent = 'loading…'; await aud.loadUrl(SOURCES[audSrc][1]); aud.bufKey = audSrc; } await aud.play(); }
      renderAudition();
    } catch (e) { renderAudition(); $('audmsg').textContent = 'couldn\'t play: ' + (e.message || e); }
  }
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.id === 'audplay') return audToggle();
    if (t.id === 'audshake' && aud) { aud.shake(); const ic = $('shakeico'); if (ic) { ic.classList.remove('shaking'); void ic.offsetWidth; ic.classList.add('shaking'); } }
    const ab = t.closest('[data-ab]'); if (ab) { aud = aud || (PV && new PV.Audition()); if (aud) { aud.setMode(ab.dataset.ab); renderAudition(); } }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'audsrc') { audSrc = t.value; store.set('nd-forge-audsrc', audSrc); if (aud) { aud.stop(); if (audSrc !== 'file') aud.buf = aud.bufKey === audSrc ? aud.buf : null; } if (audSrc === 'file') $('audfile').click(); renderAudition(); }
    if (t.id === 'audfile' && t.files[0]) { aud = aud || new PV.Audition(); t.files[0].arrayBuffer().then(b => aud.loadArrayBuffer(b)).then(() => { aud.bufKey = 'file'; aud.setSlot(X.slot()); return aud.play(); }).then(renderAudition).catch(er => { $('audmsg').textContent = 'couldn\'t read that file: ' + er.message; }); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'audh') { aud = aud || (PV && new PV.Audition()); if (aud) aud.setHandle(+e.target.value / 100); $('audhv').textContent = e.target.value + '%'; } });

  // ---------------------------------------------------------------- my builds
  let curBuild = store.get('nd-forge-current-build', null), libCat = '';
  const fmtDate = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  function renderBuilds() {
    const box = $('mybuilds'); if (!box || !L) return;
    const all = L.list(), list = libCat ? all.filter(b => b.category === libCat) : all, curB = curBuild && L.get(curBuild), p = X.state();
    box.innerHTML = `<div class="ph"><h2>💾 my builds</h2><span class="small">saved in this browser only</span></div><div class="pb">
      <div class="saverow"><input type="text" id="bname" maxlength="40" placeholder="${esc(p.name || 'my build')}" value="${esc(curB ? curB.name : (p.name || ''))}" aria-label="build name"><select id="bcat" aria-label="category">${L.CATS.map(c => `<option ${curB && curB.category === c || (!curB && c === 'personal favorites') ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <button class="btn o" id="bsave">${curB ? 'update' : 'save'}</button>${curB ? '<button class="btn" id="bsaveas">save as new</button>' : ''}</div>
      ${curB ? `<p class="small">editing <b>${esc(curB.name)}</b> · saved ${fmtDate(curB.updated)}${dirty ? ' · <span style="color:var(--warn)">unsaved changes</span>' : ''}</p>` : ''}
      <div class="cats"><button class="btn ${libCat ? '' : 'on'}" data-bcat="">all ${all.length}</button>${L.CATS.filter(c => all.some(b => b.category === c)).map(c => `<button class="btn ${libCat === c ? 'on' : ''}" data-bcat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <ul class="blist">${list.map(b => `<li class="${b.id === curBuild ? 'cur' : ''}"><div><b>${esc(b.name)}</b><small>${esc(b.category)} · ${fmtDate(b.updated)} · ${b.pack.slots.map(s => esc(s.name)).join(' / ')}${b.uploadsLeftOut ? ` · ${b.uploadsLeftOut} uploaded sound${b.uploadsLeftOut > 1 ? 's' : ''} not stored` : ''}</small></div>
        <span class="bacts"><button class="btn" data-bopen="${b.id}">open</button><button class="ib" data-bren="${b.id}" aria-label="rename ${esc(b.name)}" title="rename">✎</button><button class="ib" data-bdup="${b.id}" aria-label="duplicate ${esc(b.name)}" title="duplicate">⧉</button><button class="ib" data-bexp="${b.id}" aria-label="export ${esc(b.name)}" title="export backup">↓</button><button class="ib" data-bdel="${b.id}" aria-label="delete ${esc(b.name)}" title="delete">×</button></span></li>`).join('') || '<li class="empty small">nothing saved yet. your current work is autosaved in this browser, but saving it here keeps it as a build you can come back to.</li>'}</ul>
      <div class="row2"><button class="btn" id="bimport">import…</button><button class="btn" id="bexpall" ${all.length ? '' : 'disabled'}>export all builds</button></div>
      <p class="small">import reads a backup, a config.json or a single effect. builds aren't synced between devices: export a backup to move them.</p></div>`;
  }
  function saveBuild(asNew) {
    const name = ($('bname').value || X.state().name || 'my build').trim(), cat = $('bcat').value;
    const b = L.save(X.state(), { id: asNew ? null : curBuild, name, category: cat });
    if (!b) return toast('couldn\'t save: this browser\'s storage is full or blocked.');
    curBuild = b.id; store.set('nd-forge-current-build', curBuild); clean(); renderBuilds(); flow();
    toast(`saved "${b.name}"${b.uploadsLeftOut ? `. note: ${b.uploadsLeftOut} uploaded sound${b.uploadsLeftOut > 1 ? 's' : ''} aren't stored in builds` : ''}`);
  }
  function openBuild(id) {
    const b = L.get(id); if (!b) return;
    const go = () => { X.setPack(F.clone(b.pack), `opened "${b.name}"`); curBuild = b.id; store.set('nd-forge-current-build', curBuild); clean(); renderBuilds(); if (b.uploadsLeftOut) toast(`opened "${b.name}". add its ${b.uploadsLeftOut} uploaded sound${b.uploadsLeftOut > 1 ? 's' : ''} again.`); };
    if (dirty) NDStudio.ask(`opening "${esc(b.name)}" replaces what's in the forge now. undo can bring it back.`, [['open it', go, 'o'], ['save mine first', () => { saveBuild(!curBuild); go(); }], ['cancel', () => {}]]);
    else go();
  }
  const download = (text, name, type) => X.dl(new Blob([text], { type: type || 'application/json' }), name);
  const safe = n => String(n || 'build').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'build';
  document.addEventListener('click', e => {
    const t = e.target, d = (t.closest('button') || {}).dataset || {};
    if (t.id === 'bsave') return saveBuild(false);
    if (t.id === 'bsaveas') return saveBuild(true);
    if (d.bcat !== undefined && t.closest('#mybuilds')) { libCat = d.bcat; return renderBuilds(); }
    if (d.bopen) return openBuild(d.bopen);
    if (d.bren) { const b = L.get(d.bren); const n = prompt('rename build', b.name); if (n && n.trim()) { L.patch(b.id, { name: n.trim().slice(0, 40) }); renderBuilds(); } return; }
    if (d.bdup) { const c = L.duplicate(d.bdup); if (c) toast(`duplicated as "${c.name}"`); return renderBuilds(); }
    if (d.bexp) { const b = L.get(d.bexp); return download(L.exportBuilds([b.id]), safe(b.name) + '.ndforge.json'); }
    if (d.bdel) { const b = L.get(d.bdel); return NDStudio.ask(`delete "${esc(b.name)}" from my builds? this can't be undone (export a backup first if you might want it).`, [['delete', () => { L.remove(b.id); if (curBuild === b.id) { curBuild = null; store.set('nd-forge-current-build', null); } renderBuilds(); toast('deleted'); }, 'o'], ['keep it', () => {}]]); }
    if (t.id === 'bexpall') return download(L.exportBuilds(), 'nd-forge-builds-' + new Date().toISOString().slice(0, 10) + '.json');
    if (t.id === 'bimport') { $('importfile').value = ''; return $('importfile').click(); }
  });
  document.addEventListener('change', e => {
    if (e.target.id !== 'importfile' || !e.target.files[0]) return;
    const f = e.target.files[0];
    f.text().then(text => {
      lastImport = text;
      let j = null; try { j = JSON.parse(text); } catch (_) {}
      if (j && j.ndforge && (j.builds || j.pack)) {
        if (j.kind === 'project' && j.pack) return reviewImport({ kind: 'backup', pack: j.pack, changes: [], title: j.title || j.pack.name });
        const added = L.importBuilds(text); if (!added) return toast('couldn\'t import that backup.');
        renderBuilds(); return toast(`imported ${added.length} build${added.length === 1 ? '' : 's'} into my builds`);
      }
      try { reviewImport(RP.importText(text, f.name)); } catch (er) { NDStudio.ask(`couldn't import <b>${esc(f.name)}</b>: ${esc(er.message)}`, [['ok', () => {}]]); }
    });
  });
  // FX Share Studio hands a recipe's config.json over in sessionStorage (same tab, nothing in the URL)
  // and it goes through the same review as a file import: nothing loads without a choice.
  setTimeout(() => {
    const src = /[?&]from=(share|chain|voice|workshop)\b/.exec(location.search); if (!src) return;
    // the Signal Chain Designer hands over an effect or a pack the same way, under its own key
    const key = src[1] === 'chain' ? 'nd-chain-to-forge' : src[1] === 'voice' ? 'nd-voice-to-forge' : src[1] === 'workshop' ? 'nd-workshop-to-forge' : 'nd-share-to-forge';
    let h = null; try { h = JSON.parse(sessionStorage.getItem(key) || 'null'); sessionStorage.removeItem(key); } catch (_) {}
    history.replaceState(null, '', location.pathname + location.hash);
    // My Workshop sends a Forge build as it was saved (lossless), or a config / single effect as text
    if (h && src[1] === 'workshop' && h.pack && Array.isArray(h.pack.slots)) { lastImport = null; return reviewImport({ kind: 'backup', pack: h.pack, changes: [], title: String(h.name || 'my workshop creation') }); }
    if (!h || typeof h.text !== 'string') return;
    lastImport = h.text;
    try { reviewImport(RP.importText(h.text, String(h.name || (src[1] === 'chain' ? 'signal chain' : src[1] === 'voice' ? 'vocal character' : 'shared recipe')))); } catch (er) { NDStudio.ask(`couldn't import the ${src[1] === 'chain' ? 'signal chain' : src[1] === 'voice' ? 'vocal character' : 'shared recipe'}: ${esc(er.message)}`, [['ok', () => {}]]); }
  }, 0);
  // every import is untrusted: the guard checks the file as it arrived, then the pack after the Forge's corrections
  let lastImport = null;
  function guardLine(r) {
    if (!window.NDGuard || !window.NDGuardUI) return '';
    let before = null, after = null;
    try { if (lastImport) before = NDGuard.importReport(lastImport).report; } catch (_) {}
    try { after = NDGuard.check(F.serialize(F.buildConfig(r.pack))); } catch (_) {}
    lastImport = null;
    if (!after) return '';
    return `<div class="ndg-panel ${after.outcome}" style="margin-top:10px"><b>fx stability guard</b> · ${before ? 'the file as it arrived: ' + NDGuardUI.badge(before) + ' · ' : ''}after loading: ${NDGuardUI.badge(after)}<p class="small" style="margin:6px 0 0">${esc(after.summary)}${before && before.outcome === 'blocked' && after.outcome !== 'blocked' ? ' the problems in the file are among the corrections listed above.' : ''}</p>${after.outcome !== 'pass' ? NDGuardUI.issueList(after, false) : ''}</div>`;
  }
  function reviewImport(r) {
    const ch = r.changes, gl = guardLine(r);
    const list = (ch.length ? `<ul class="changes">${ch.map(c => `<li><i>${esc(c.where)}</i> ${c.before !== undefined ? `<s>${esc(c.before)}</s> → ` : ''}${c.after !== undefined ? `<b>${esc(c.after)}</b> ` : ''}<span>${esc(c.why)}</span></li>`).join('')}</ul>` : '<p class="small">no changes needed: it loads exactly as written.</p>') + gl;
    const head = `<b>${esc(r.kind === 'effect' ? 'single effect' : r.kind === 'backup' ? 'forge backup' : 'config.json')}: ${esc(r.title)}</b> · ${ch.length ? ch.length + ' correction' + (ch.length > 1 ? 's' : '') + ' before it can load:' : ''}`;
    if (r.kind === 'effect') {
      const sl = r.pack.slots[0], empty = X.state().slots.findIndex(isBlank);
      return NDStudio.ask(head, [empty >= 0 ? [`load into empty SLOT 0${empty + 1}`, () => { X.snap(); X.setSlot(empty, F.copySlot(sl, empty)); X.select(empty); toast('effect imported'); }, 'o'] : null,
        [`replace SLOT 0${X.cur + 1}`, () => { X.snap(); X.setSlot(X.cur, F.copySlot(sl, X.cur)); X.update(); toast('effect imported. undo brings the old one back.'); }], ['cancel', () => {}]].filter(Boolean), list);
    }
    NDStudio.ask(head, [['load into the forge (undo brings your current pack back)', () => { X.setPack(r.pack, 'imported. check the sounds panel if it used custom sounds.'); curBuild = null; store.set('nd-forge-current-build', null); renderBuilds(); }, 'o'], ['save to my builds instead', () => { const b = L.save(r.pack, { name: r.title, category: 'personal favorites' }); renderBuilds(); toast(b ? `saved "${b.name}" to my builds` : 'couldn\'t save'); }], ['cancel', () => {}]], list);
  }

  // ---------------------------------------------------------------- export summary, fixes, effect export, backup, send
  let exported = store.get('nd-forge-exported', false), sent = false;
  function summary() {
    const box = $('summary'); if (!box) return;
    const v = X.validate(), text = X.config(); let cfg = null; try { cfg = JSON.parse(text); } catch (_) {}
    const P = cfg ? cfg.presets : [], count = k => P.filter(p => p[k]).length;
    const busSlots = X.state().slots.map((s, i) => s.routing && F.liveChain(s).some(b => b.bus) ? 'SLOT 0' + (i + 1) : null).filter(Boolean);
    const real = v.warnings.filter(w => !/handle does nothing/.test(w.msg)).length;
    const st = !v.ok ? ['bad', 'invalid configuration'] : (real || busSlots.length) ? ['warn', 'review required'] : ['ok', 'ready to export'];
    box.innerHTML = `<dl><dt>build name</dt><dd>${esc(cfg ? cfg.name : '—')}</dd><dt>effect modules</dt><dd>${P.reduce((a, p) => a + p.list.length, 0)} across ${P.length} slots</dd>
      <dt>handle assignments</dt><dd>${count('handle')}</dd><dt>shake assignments</dt><dd>${count('shake')}</dd><dt>lfo assignments</dt><dd>${count('lfo')}</dd>
      <dt>routing</dt><dd>${busSlots.length ? 'BUS in ' + busSlots.join(', ') : 'serial in every slot'}</dd><dt>sounds</dt><dd>${cfg && cfg.samples ? 'custom 1.wav–4.wav' : 'the mic\'s built-in sounds'}</dd>
      <dt>validation</dt><dd class="${st[0]}">${st[1]}</dd></dl>`;
    fixes(v);
  }
  // one-click fixes for errors the editor can repair; each says what it changes
  function fixes(v) {
    const box = $('fixes'); if (!box) return;
    const out = [], seen = new Set(), p = X.state();
    for (const e of v.errors) {
      const m = /slot 0(\d)/.exec(e.where), si = m ? +m[1] - 1 : null;
      if (/no SAMPLE block/.test(e.msg) && !seen.has('s' + si)) { seen.add('s' + si); out.push([`add a SAMPLE block at the top of SLOT 0${si + 1}`, () => { p.slots[si].chain.unshift(F.newBlock('SAMPLE')); }]); }
      if (/handle → lfo needs an lfo/.test(e.msg) && !seen.has('h' + si)) { seen.add('h' + si); out.push([`point SLOT 0${si + 1}'s handle at an effect instead of lfo speed`, () => { Object.assign(p.slots[si].handle, { target: 'row', on: false, amount: 0 }); }]); }
      if (/no WAV file chosen/.test(e.msg) && !seen.has('w')) { seen.add('w'); out.push(['switch to the mic\'s built-in sounds (keeps your effects)', () => { p.sampleMode = 'builtin'; }]); }
      if (/bigger than the mic can hold/.test(e.msg) && !seen.has('z')) { seen.add('z'); box.dataset.big = 1; }
    }
    box.innerHTML = out.length || box.dataset.big ? `<p class="lab">automatic corrections</p>${out.map(([t], i) => `<button class="btn fix" data-fix="${i}">fix: ${esc(t)}</button>`).join('')}${box.dataset.big ? '<p class="small">too big for the mic: shorten your sounds with <a href="sample-forge.html">sample forge</a>.</p>' : ''}` : '';
    delete box.dataset.big;
    box.onclick = e => { const b = e.target.closest('[data-fix]'); if (!b) return; X.snap(); out[+b.dataset.fix][1](); X.update(); toast('fixed: ' + out[+b.dataset.fix][0] + '. undo reverses it.'); };
  }
  function flow() {
    const el = $('flow2'); if (!el) return;
    const p = X.state(), v = X.validate(), done = { create: p.slots.some(s => !isBlank(s)), edit: p.slots.some(s => !isBlank(s)) && !!(p.name || dirty || curBuild), validate: !!(v && v.ok), export: exported, install: sent };
    let curSet = false;
    el.querySelectorAll('li').forEach(li => { const k = li.dataset.st, d = done[k]; li.classList.toggle('done', !!d); const c = !d && !curSet; if (c) curSet = true; li.classList.toggle('now', c); });
  }
  $('dlfx') && ($('dlfx').onclick = async () => {
    const sl = X.slot(), v = X.validate(), bad = v.errors.filter(e => e.where.startsWith('slot 0' + (X.cur + 1)));
    if (bad.length) return toast(`fix SLOT 0${X.cur + 1} first: ${bad[0].msg}`);
    const pr = F.buildPreset(sl, X.cur);
    const g = await X.guardGo('export', pr); if (!g) return;
    const name = `0${X.cur + 1}-${pr.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'effect'}.json`;
    download(F.serialize(pr), name); toast(`${name}: one effect, same format as the FX folders in the collections`);
  });
  // open the current slot in the Signal Chain Designer (2.5): same preset, through its import preview
  $('tochain') && ($('tochain').onclick = () => {
    const pr = F.buildPreset(X.slot(), X.cur);
    try { sessionStorage.setItem('nd-forge-to-chain', JSON.stringify({ name: pr.name.toLowerCase() + '.json', text: F.serialize(pr) })); } catch (_) { return toast('this browser blocked the hand-off. export this effect (.json) and import it in the designer.'); }
    location.href = 'chain.html?from=forge';
  });
  $('dlbackup') && ($('dlbackup').onclick = () => {
    const { pack, uploadsLeftOut } = L.portable(X.state());
    download(JSON.stringify({ ndforge: 2, kind: 'project', title: pack.name || 'forge project', saved: new Date().toISOString(), note: 'ND Custom FX Forge project backup. Import it in "my builds". Uploaded WAVs are not included.', pack }, null, 2), safe(pack.name || 'forge-project') + '.ndforge.json');
    clean(); toast('backup saved' + (uploadsLeftOut ? ` (without ${uploadsLeftOut} uploaded sound${uploadsLeftOut > 1 ? 's' : ''})` : ''));
  });
  ['buildzip', 'dlzip', 'dljson', 'dockbuild'].forEach(id => { const b = $(id); if (b) b.addEventListener('click', () => { if (X.validate().ok) { exported = true; store.set('nd-forge-exported', true); clean(); flow(); } }); });
  $('sendasst') && ($('sendasst').onclick = async () => {
    X.renderOut(); const v = X.validate();
    if (!v.ok) { toast('fix the issues first: the assistant only takes a valid build'); return $('export').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (!window.NDHandoff) return toast('the hand-off isn\'t available here: download the zip and open the installation assistant.');
    const g = await X.guardGo('install'); if (!g) return;
    const text = X.config(), cfg = JSON.parse(text), enc = new TextEncoder(), files = [{ name: 'config.json', bytes: enc.encode(text) }];
    $('expmsg').textContent = 'packing your build…';
    try {
      if (cfg.samples) for (let i = 0; i < 4; i++) { const b = await X.sampleBytes(i); if (!b) throw new Error(`sound ${i + 1} is missing: add it again`); files.push({ name: `${i + 1}.wav`, bytes: b }); }
      files.push({ name: 'README.txt', bytes: enc.encode(X.readme(cfg)) });
      await window.NDHandoff.put({ source: 'forge', name: cfg.name, folder: X.folder(), files, guardAck: g.mode !== 'normal', meta: { presets: cfg.presets.map(p => p.name), sounds: cfg.samples ? 'custom' : 'builtin' } });
      sent = true; clean(); X.countForged(cfg, true);
      location.href = 'index.html?assist=handoff#assistant';
    } catch (e) { $('expmsg').textContent = 'couldn\'t hand it over: ' + e.message + '. you can still download the zip and drop it into the assistant.'; }
  });

  // ✦ save to my workshop: the build as the Forge holds it (lossless), its config.json and its sounds
  $('tows') && ($('tows').onclick = async () => {
    if (!window.NDWorkshopSave) return toast('my workshop isn\'t loaded: reload the page');
    X.renderOut();
    let text = X.config(), cfg;
    try { cfg = JSON.parse(text); } catch (_) { return toast('the forge couldn\'t write this build yet: ' + ((X.validate().errors[0] || {}).msg || 'check the export panel')); }
    const st = X.state(), sounds = [];
    if (cfg.samples) for (let i = 0; i < 4; i++) {
      const x = st.samples[i]; if (!x) { sounds.push(null); continue; }
      if (x.src === 'library') sounds.push({ name: x.name, mode: x.mode, url: x.url, size: x.bytes, ref: x.id });
      else { const b = await X.sampleBytes(i).catch(() => null); sounds.push(b ? { name: x.name, mode: x.mode, bytes: b } : { name: x.name, mode: x.mode }); }
    }
    await NDWorkshopSave.open({ kind: 'fx-config', tool: 'forge', name: (st.name || cfg.name || 'my forge pack').toLowerCase(), payload: { config: cfg, forge: L ? L.portable(st).pack : st, sounds: cfg.samples ? sounds : undefined }, source: { kind: 'tool', tool: 'forge', title: 'ND Custom FX Forge 2.5' } });
  });

  // the recovery & safety center runs its own (guide-based) checks, so it takes the build as it is
  $('sendrec') && ($('sendrec').onclick = async () => {
    X.renderOut();
    if (!window.NDHandoff) { location.href = 'recovery.html?from=forge#config'; return; }
    let text;
    try { text = X.config(); } catch (e) { return toast('couldn\'t write the config: ' + e.message); }
    const enc = new TextEncoder(), files = [{ name: 'config.json', bytes: enc.encode(text) }];
    $('expmsg').textContent = 'handing your build to the recovery center…';
    try {
      const cfg = JSON.parse(text);
      if (cfg.samples) for (let i = 0; i < 4; i++) { const b = await X.sampleBytes(i); if (b) files.push({ name: `${i + 1}.wav`, bytes: b }); }
      // purpose 'check': the recovery center only inspects it; the assistant re-runs the guard before any install
      await window.NDHandoff.put({ source: 'forge', purpose: 'check', name: cfg.name, folder: X.folder(), files, meta: { presets: (cfg.presets || []).map(p => p.name), sounds: cfg.samples ? 'custom' : 'builtin' } });
      location.href = 'recovery.html?from=handoff#config';
    } catch (e) { $('expmsg').textContent = 'couldn\'t hand it over: ' + e.message + '. download config.json and open it in the recovery center.'; }
  });

  // ---------------------------------------------------------------- keep everything in step with the editor
  let lastSlot = -1;
  window.addEventListener('nd-forge-change', () => {
    if (mode === 'quick') renderQuick();
    if (aud) { aud.setSlot(X.slot()); }
    if (X.cur !== lastSlot || !aud || !aud.playing) renderAudition(); lastSlot = X.cur;
    summary(); flow();
  });
  const af = document.createElement('input'); af.type = 'file'; af.id = 'audfile'; af.accept = 'audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac,.ogg'; af.hidden = true; document.body.appendChild(af);
  setMode(mode); renderAudition(); renderBuilds(); summary(); flow();
})();
