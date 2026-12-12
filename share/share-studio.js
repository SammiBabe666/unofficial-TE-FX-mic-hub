/* FX SHARE STUDIO · page
 * Create → QR card → import → export → my local recipes. Everything happens in this browser.
 * Configs come from ND FX Maker's generator (hub/fxmaker-core.js) or from a config.json the user
 * brings; recipes are validated by share/share-core.js; zips use the Forge's writer and the
 * installation assistant's reader. Nothing here sends a recipe anywhere.
 */
(() => {
  'use strict';
  const S = window.NDShare, F = window.NDForge, A = window.NDAssist, Q = window.NDQR, CARD = window.NDShareCard;
  const $ = id => document.getElementById(id), esc = S.esc;
  const BASE = new URL('./', location.href).href;
  const MB = 1024 * 1024, kb = b => Math.max(0, Math.round(b / 1024)).toLocaleString() + ' kb';
  let CAT = null, catErr = null;
  let src = null;            // {tool:'fxmaker', name, fx, sounds} | {tool:'config', configuration, label}
  let cur = null;            // S.normalize() result for the recipe on the bench
  let editing = null;        // local recipe id being edited
  let varBase = null, varEnv = null; // the recipe this is a variation of, and the variation's envelope
  let art = null;            // {blob, img (canvas), name}
  let link = null;           // {url, plan, checked}
  let linkTok = 0, viewing = null;
  const card = { theme: 'gothic', layout: 'portrait', bg: 'theme', accent: null, showArt: true, showCredit: true };

  // ------------------------------------------------------------ ui helpers
  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3200); }
  function ask(title, body, buttons) {
    return new Promise(done => {
      const m = $('modal'); $('mTitle').textContent = title; $('mBody').innerHTML = body || '';
      $('mBtns').innerHTML = ''; const prev = document.activeElement;
      buttons.forEach(([label, val, cls]) => { const b = document.createElement('button'); b.className = 'btn ' + (cls || ''); b.textContent = label; b.onclick = () => { m.hidden = true; if (prev && prev.focus) prev.focus(); done(val); }; $('mBtns').appendChild(b); });
      m.hidden = false; const first = $('mBody').querySelector('input') || $('mBtns').firstChild; if (first) first.focus();
      m.onkeydown = e => { if (e.key === 'Escape') { m.hidden = true; done(null); } };
    });
  }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }
  const jsonBlob = o => new Blob([JSON.stringify(o, null, 2) + '\n'], { type: 'application/json' });
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const canvasBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('couldn\'t draw the image')), type || 'image/png', q));

  // ------------------------------------------------------------ catalog (ND FX Maker's own, read from build.html)
  async function loadCatalog() {
    try {
      const r = await fetch('build.html', { cache: 'no-cache' }); if (!r.ok) throw new Error('http ' + r.status);
      const m = /<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(await r.text());
      if (!m) throw new Error('catalog block not found');
      CAT = JSON.parse(m[1]);
      // ND FX Maker adds the Vocal Character Library to this catalog in the page; do the same here so its ids resolve
      if (window.NDVoiceBridge && window.NDVoice) window.NDVoiceBridge.extendCatalog(CAT, window.NDVoice, window.ND_VOICE_SOUNDS || [], window.NDFXMaker);
    } catch (e) { catErr = e.message; }
  }

  // ------------------------------------------------------------ artwork (validated, re-drawn, never used raw)
  const IMG_TYPES = { png: [0x89, 0x50, 0x4E, 0x47], jpg: [0xFF, 0xD8, 0xFF], webp: [0x52, 0x49, 0x46, 0x46] };
  async function loadArtwork(blob, name) {
    if (!blob || blob.size > 8 * MB) throw new Error('artwork must be under 8 MB');
    const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    const kind = Object.entries(IMG_TYPES).find(([k, sig]) => sig.every((b, i) => head[i] === b) && (k !== 'webp' || String.fromCharCode(...head.slice(8, 12)) === 'WEBP'));
    if (!kind) throw new Error('artwork must be a png, jpeg or webp image');
    const typed = new Blob([blob], { type: kind[0] === 'jpg' ? 'image/jpeg' : 'image/' + kind[0] });
    let src;
    if (typeof createImageBitmap === 'function') { try { src = await createImageBitmap(typed); } catch (_) { src = null; } }
    if (!src) src = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(typed); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('that image couldn\'t be opened')); }; i.src = u; });
    const w = src.width, h = src.height; if (!w || !h) throw new Error('that image is empty');
    const sc = Math.min(1, 1200 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * sc); c.height = Math.round(h * sc);
    const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    if (src.close) src.close();
    return { blob: await canvasBlob(c, 'image/jpeg', 0.9), img: c, name: name || 'artwork' };
  }

  // ------------------------------------------------------------ local storage
  const KEY = 'nd-share-recipes', BKEY = 'nd-share-backup';
  const LS = {
    all() { try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); return Array.isArray(j.items) ? j.items : []; } catch (_) { return []; } },
    write(items) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, items })); return true; } catch (e) { toast('this browser refused to save (storage full or private browsing). export the json instead.'); return false; } },
    get(id) { return this.all().find(x => x.id === id) || null; }
  };
  const IDB = {
    db: null,
    open() { if (this.db) return this.db; this.db = new Promise((ok, no) => { try { const r = indexedDB.open('nd-share', 1); r.onupgradeneeded = () => r.result.createObjectStore('art'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }); return this.db; },
    async run(mode, fn) { const d = await this.open(); return new Promise((ok, no) => { const t = d.transaction('art', mode), q = fn(t.objectStore('art')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); },
    put(id, blob) { return this.run('readwrite', s => s.put(blob, id)).catch(() => toast('the artwork couldn\'t be saved in this browser')); },
    get(id) { return this.run('readonly', s => s.get(id)).catch(() => null); },
    del(id) { return this.run('readwrite', s => s.delete(id)).catch(() => {}); }
  };
  function backupState() { try { return JSON.parse(localStorage.getItem(BKEY) || 'null'); } catch (_) { return null; } }

  // ------------------------------------------------------------ the recipe on the bench
  function meta() {
    const refs = [...document.querySelectorAll('.refrow')].map(r => ({ label: r.querySelector('.rl').value, url: r.querySelector('.ru').value })).filter(r => r.label.trim() || r.url.trim());
    return {
      metadata: { title: $('fTitle').value, creator: $('fCreator').value, genre: $('fGenre').value, description: $('fDesc').value, license: $('fLicense').value },
      controls: { handle: $('fHandle').value, shake: $('fShake').value },
      references: { audio: refs, notes: $('fNotes').value },
      hardwareTested: $('fTested').checked
    };
  }
  function rebuild() {
    if (!src) { cur = null; return afterRebuild(); }
    const m = meta();
    const prev = varEnv || (editing && LS.get(editing) ? LS.get(editing).env : null);
    try { cur = S.create(CAT, src, m, prev); } catch (e) { cur = { env: null, errors: [e.message], warnings: [], unsupported: [], cleaned: [], notes: [] }; return afterRebuild(); }
    const needs = [];
    if (!cur.env.metadata.title) needs.push('give the recipe a name');
    if (!cur.env.metadata.creator) needs.push('add a creator name');
    const bad = m.references.audio.filter(r => r.url.trim() && !S.httpsUrl(r.url.trim())).length;
    if (bad) needs.push(`${bad} audio link${bad > 1 ? 's aren\'t' : ' isn\'t a'} plain https address${bad > 1 ? 'es' : ''}`);
    if (varBase) {
      if (!S.licenseOk(varBase.metadata.license, cur.env.metadata.license)) needs.push(`the original is "${S.LICENSES[varBase.metadata.license].label}", so a variation can't use a looser sharing preference`);
      const note = S.text($('fChanges').value, S.LIM.change);
      cur.env.attribution.changes = [...S.diff(varBase, cur.env, CAT), ...(note ? [note] : [])].slice(0, S.LIM.changes);
    }
    // FX Stability Guard: a blocked configuration can't become a link, a QR card, a file or a package
    if (window.NDGuard && cur.env.recipe && cur.env.recipe.configuration) {
      cur.guard = NDGuard.check(cur.env.recipe.configuration);
      if (cur.guard.outcome === 'blocked') needs.push('the fx stability guard blocked this configuration: ' + cur.guard.summary);
      else if (cur.guard.outcome === 'warning' && NDGuard.PROFILES[NDGuard.profile()].rank < NDGuard.PROFILES[cur.guard.minProfile].rank) needs.push(`the fx stability guard needs a review (${NDGuard.PROFILES[cur.guard.minProfile].label} profile): ${cur.guard.summary}`);
    } else if (!window.NDGuard) needs.push('the fx stability guard isn\'t loaded: reload the page');
    cur.needs = needs;
    cur.valid = !cur.errors.length && !cur.unsupported.length && !needs.length;
    if (art) cur.env.assets.artwork = { file: 'artwork.jpg' };
    afterRebuild();
  }
  const rebuildSoon = debounce(rebuild, 160);
  function afterRebuild() { renderPreview(); makeLink(); renderExport(); }

  function chainHTML(chain) { return `<div class="chain">${chain.map(c => `<span class="${c === 'sample' ? 's' : ''}">${esc(c)}</span>`).join('')}</div>`; }
  function msgList(r, extra) {
    const li = (c, t) => `<li class="${c}">${esc(t)}</li>`;
    return `<ul class="msgs">${(extra || []).map(([c, t]) => li(c, t)).join('')}${(r.needs || []).map(t => li('bad', t)).join('')}${r.errors.map(t => li('bad', 'won\'t work on the mic: ' + t)).join('')}${r.unsupported.map(t => li('bad', 'not supported: ' + t)).join('')}${r.warnings.map(t => li('warn', t)).join('')}${r.cleaned.map(t => li('info', t)).join('')}${r.notes.map(t => li('info', t)).join('')}</ul>`;
  }
  function soundsHTML(env) {
    const sm = env.recipe.samples;
    if (!sm.length) return '<p class="small">uses the mic\'s built‑in sounds (no "samples" block).</p>';
    return `<ul class="fxl">${sm.map(s => `<li><span class="n">${s.slot}</span><div><b>${esc(s.name || s.file)}</b> <small>${esc(s.playmode || '?')}${s.from ? ' · ' + esc(s.from) : ''}${s.ref === 'not-included' ? ' · not included: bring your own ' + esc(s.file) : s.ref === 'package' ? ' · in the package' : s.bytes ? ' · ' + kb(s.bytes) : ''}</small></div></li>`).join('')}</ul>`;
  }
  function fxHTML(env, params) {
    const cfg = env.recipe.configuration;
    return `<ul class="fxl">${env.recipe.effects.map((e, i) => {
      const p = cfg && cfg.presets && cfg.presets[i];
      const detail = params && p ? `<details><summary class="small">parameters</summary><div class="small">${(p.list || []).map((b, r) => `${r + 1}. ${esc(b.effect)} ${Object.entries(b).filter(([k]) => k !== 'effect').map(([k, v]) => esc(k) + ' ' + esc(v)).join(' · ')}`).join('<br>')}${['handle', 'shake', 'lfo'].filter(k => p[k]).map(k => { const x = p[k], row = (p.list || [])[x.row]; return `<br><b>${k}</b> → ${x.target === 'lfo' ? 'lfo speed' : esc(row ? row.effect : 'row ' + x.row) + ' ' + esc(x.param)} depth ${esc(x.depth)}${k === 'lfo' ? ' · ' + esc(x.shape) + ' speed ' + esc(x.speed) : ''}`; }).join('')}</div></details>` : '';
      return `<li><span class="n">${e.slot}</span><div><b>${esc(e.name || '—')}</b>${e.from ? `<small>${esc(e.from)}</small>` : ''}${chainHTML(e.chain)}${detail}</div></li>`;
    }).join('')}</ul>`;
  }
  function renderPreview() {
    const b = $('vBadge'), body = $('vBody');
    ['toCard', 'saveLocal', 'toFxm'].forEach(id => $(id).disabled = true);
    if (!cur) { b.className = 'badge'; b.textContent = catErr ? 'catalog didn\'t load' : 'no recipe yet'; body.innerHTML = catErr ? `<ul class="msgs"><li class="bad">the hub catalog didn't load (${esc(catErr)}), so ND FX Maker recipes can't be built. check your connection and reload. config.json recipes still work.</li></ul>` : '<p class="small">choose where the configuration comes from, then give your recipe a name and a creator.</p>'; return; }
    if (!cur.env) { b.className = 'badge bad'; b.textContent = 'not a recipe'; body.innerHTML = msgList(cur); return; }
    b.className = 'badge ' + (cur.valid ? 'ok' : 'bad'); b.textContent = cur.valid ? 'valid for the ep–2350 ✓' : 'not ready';
    const env = cur.env;
    body.innerHTML = `<div class="vgrid"><div><h3>orange button · effects</h3>${fxHTML(env, true)}</div><div><h3>white button · sounds</h3>${soundsHTML(env)}
      <dl class="kv" style="margin-top:12px"><dt>pack name</dt><dd>${esc((env.recipe.configuration || {}).name || '—')}</dd><dt>source</dt><dd>${env.recipe.source.tool === 'fxmaker' ? 'ND FX Maker (hub effects and sounds)' : 'config.json' + (src && src.label ? ' · ' + esc(src.label) : '')}</dd>
      <dt>attribution</dt><dd>${esc(S.LICENSES[env.metadata.license].label)}${env.attribution.originalCreator && env.attribution.originalCreator !== env.metadata.creator ? ' · original by ' + esc(env.attribution.originalCreator) : ''}${env.attribution.sourceRecipe ? ' · variation of "' + esc(env.attribution.sourceRecipe.title) + '"' : ''}</dd>
      ${env.attribution.changes.length ? `<dt>changes</dt><dd>${esc(env.attribution.changes.join('; '))}</dd>` : ''}</dl></div></div>
      ${msgList(cur, cur.valid ? [['ok', 'checked against the ep–2350 config rules. ' + (env.compatibility.hardwareTested ? 'you\'ve marked it as played on your mic.' : 'not marked as played on hardware: tick the box if you have.')]] : [])}`;
    $('saveLocal').disabled = !cur.valid; $('toCard').disabled = !cur.valid; $('toFxm').disabled = !cur.valid;
    $('editing').textContent = varBase ? `variation of "${varBase.metadata.title}"` : editing ? 'editing a saved recipe' : '';
  }

  // ------------------------------------------------------------ link + QR (validated before it is shown)
  async function makeLink() {
    const tok = ++linkTok; link = null; renderQR(); renderCard();
    if (!cur || !cur.valid) return;
    try {
      const payload = await S.encodePayload(cur.env), url = S.shareUrl(BASE, payload);
      const back = S.normalize(await S.decodePayload(S.payloadFrom(url)), CAT);
      const same = back.env.id === cur.env.id && back.env.metadata.title === cur.env.metadata.title && S.fingerprint(back.config) === S.fingerprint(cur.config) && !back.errors.length && !back.unsupported.length;
      if (tok !== linkTok) return;
      if (!same) throw new Error('the link didn\'t decode back to the same recipe');
      link = { url, plan: S.qrPlan(url), checked: true };
    } catch (e) { if (tok !== linkTok) return; link = { error: e.message }; }
    renderQR(); renderCard();
  }
  function renderQR() {
    const info = $('qrInfo'), badge = $('qrBadge'), ok = !!(link && link.url);
    ['copyLink', 'dlQR'].forEach(id => $(id).disabled = !(ok && (id !== 'dlQR' || link.plan.ok)));
    $('nativeShare').hidden = !navigator.share; $('nativeShare').disabled = !ok;
    if (!cur || !cur.valid) { badge.className = 'badge'; badge.textContent = '—'; info.innerHTML = '<p class="small">the link appears here once the recipe is valid.</p>'; return; }
    if (!link) { badge.className = 'badge'; badge.textContent = 'encoding…'; info.innerHTML = '<p class="small">encoding and checking the link…</p>'; return; }
    if (link.error) { badge.className = 'badge bad'; badge.textContent = 'error'; info.innerHTML = `<ul class="msgs"><li class="bad">${esc(link.error)}</li></ul>`; return; }
    const p = link.plan, pct = Math.min(100, p.bytes / p.limit * 100);
    const dest = `<details><summary class="small">destination: FX Share Studio on this hub, recipe ready to inspect</summary><div class="dest">${esc(link.url)}</div></details>`;
    if (!p.ok) {
      badge.className = 'badge warn'; badge.textContent = 'too big for a qr';
      info.innerHTML = `<div class="toobig"><b>this recipe is too large for a reliable qr code.</b> its link is ${p.bytes.toLocaleString()} bytes; the studio's limit is ${p.limit.toLocaleString()} (qr version ${S.QRL.maxVersion}). nothing has been cut to make it fit. share it as a file instead:<div class="btns"><button class="btn o" data-go="json">download .nolafx.json</button><button class="btn" data-go="zip">make a zip</button></div><p class="small">the link below still works when sent as text, but it's long. the card can still be made, without a qr.</p></div>${dest}`;
      return;
    }
    const words = { easy: 'easy to scan, even printed small', good: 'scans well on screens and print ≥ 5 cm', dense: 'dense: show it big on a screen, or print ≥ 7 cm' }[p.tier];
    badge.className = 'badge ' + (p.tier === 'dense' ? 'warn' : 'ok'); badge.textContent = `qr v${p.version} · ${p.tier}`;
    info.innerHTML = `<div class="small">qr version ${p.version} · ${p.modules} × ${p.modules} modules · error correction ${p.ecl} · link checked ✓</div>
      <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="${p.limit}" aria-valuenow="${p.bytes}" aria-label="qr capacity used"><i class="${p.tier}" style="width:${pct.toFixed(1)}%"></i></div>
      <div class="small">${p.bytes.toLocaleString()} of ${p.limit.toLocaleString()} bytes · ${esc(words)}</div>${dest}`;
  }
  function renderCard() {
    const c = $('cardCanvas'), ok = cur && cur.valid && link && link.url;
    ['dlCard', 'dlCardHi'].forEach(id => $(id).disabled = !ok);
    const canFiles = !!(navigator.canShare && typeof File === 'function' && (() => { try { return navigator.canShare({ files: [new File([''], 'x.png', { type: 'image/png' })] }); } catch (_) { return false; } })());
    $('shareCard').hidden = !canFiles; $('shareCard').disabled = !ok;
    if (!ok) { $('cardHint').textContent = cur && cur.valid ? 'drawing…' : 'make a valid recipe above to draw its card.'; const x = c.getContext('2d'); x.fillStyle = '#18171a'; x.fillRect(0, 0, c.width, c.height); return; }
    $('cardHint').textContent = link.plan.ok ? `the qr opens "${cur.env.metadata.title}" in FX Share Studio.` : 'too big for a qr: this card says it\'s shared as a file.';
    CARD.render(c, cur.env, cardOpts(1));
  }
  function cardOpts(scale) { return { theme: card.theme, layout: card.layout, accent: card.accent, background: card.bg, art: art && art.img, showArt: card.showArt, showCredit: card.showCredit, plan: link && link.plan, scale }; }

  // ------------------------------------------------------------ setting the source
  function setSource(s, opts) {
    src = s; opts = opts || {};
    if (s && s.tool === 'fxmaker') { const ix = S.catalogIndex(CAT); $('fxmNow').innerHTML = ix ? `<b>current:</b> ${esc(s.name || 'unnamed pack')} · ${s.fx.map(id => ix.FX[id] ? esc(ix.FX[id].name) : '<i>empty</i>').join(', ')}` : ''; }
    if (opts.radio) { document.querySelector(`input[name=src][value=${opts.radio}]`).checked = true; showPane(opts.radio); }
    rebuild();
  }
  function showPane(v) { document.querySelectorAll('.srcpane').forEach(p => p.hidden = p.dataset.pane !== v); }
  function fillForm(env) {
    $('fTitle').value = env.metadata.title; $('fCreator').value = env.metadata.creator; $('fGenre').value = env.metadata.genre;
    $('fDesc').value = env.metadata.description; $('fHandle').value = env.recipe.controls.handle; $('fShake').value = env.recipe.controls.shake;
    $('fLicense').value = env.metadata.license; $('fTested').checked = env.compatibility.hardwareTested; $('fNotes').value = env.recipe.references.notes || '';
    $('refs').innerHTML = ''; (env.recipe.references.audio || []).forEach(r => addRef(r.label, r.url || ''));
  }
  function sourceOf(env) {
    if (env.recipe.source.tool === 'fxmaker') return { tool: 'fxmaker', name: env.recipe.source.name, fx: env.recipe.source.fx.slice(), sounds: env.recipe.source.sounds.map(x => x && Object.assign({}, x)) };
    return { tool: 'config', configuration: JSON.parse(JSON.stringify(env.recipe.configuration)), label: env.metadata.title };
  }
  async function setArt(a) {
    art = a; $('artClear').hidden = !a; const p = $('artPrev');
    if (a) { p.src = a.img.toDataURL('image/jpeg', .7); p.hidden = false; } else { p.hidden = true; p.removeAttribute('src'); $('fArt').value = ''; }
    rebuild();
  }
  function resetBench(keepSource) {
    editing = null; varBase = null; varEnv = null; $('varBox').hidden = true; $('fChanges').value = '';
    ['fTitle', 'fGenre', 'fDesc', 'fHandle', 'fShake', 'fNotes'].forEach(id => $(id).value = ''); $('fLicense').value = 'remix'; $('fTested').checked = false; $('refs').innerHTML = '';
    if (!keepSource) src = null; setArt(null);
  }
  function addRef(label, url) {
    if (document.querySelectorAll('.refrow').length >= S.LIM.refs) return toast(`up to ${S.LIM.refs} links`);
    const d = document.createElement('div'); d.className = 'refrow';
    d.innerHTML = '<input type="text" class="rl" maxlength="80" placeholder="label (e.g. demo on SoundCloud)"><input type="text" class="ru" maxlength="300" placeholder="https://…" inputmode="url" autocomplete="off" spellcheck="false"><button class="btn" type="button" aria-label="remove link">×</button>';
    d.querySelector('.rl').value = label || ''; d.querySelector('.ru').value = url || '';
    d.querySelector('button').onclick = () => { d.remove(); rebuildSoon(); };
    $('refs').appendChild(d);
  }

  // ------------------------------------------------------------ opening recipes (link, json, zip)
  const MAX_JSON = S.LIM.jsonBytes, MAX_ZIP = 60 * MB;
  function safePath(p) { return typeof p === 'string' && p.length < 200 && !p.includes('\\') && !p.startsWith('/') && !/^[a-z]:/i.test(p) && !p.split('/').some(x => x === '..' || x === '.'); }
  async function openZip(u8) {
    let entries; try { entries = A.readZip(u8); } catch (e) { throw new Error(e.message === 'NOT_ZIP' ? 'that file isn\'t a zip' : e.message === 'NO_INFLATE' ? 'this browser can\'t open compressed zips' : 'the zip is damaged (' + e.message + ')'); }
    if (entries.length > 64) throw new Error('that zip has too many files to be a recipe package');
    entries = entries.filter(e => !/(^|\/)(__MACOSX|\.DS_Store)/.test(e.path));
    const bad = entries.filter(e => !safePath(e.path)); if (bad.length) throw new Error('the zip contains unsafe file paths, so it wasn\'t opened');
    const rec = entries.filter(e => /(^|\/)(recipe\.json|[^/]+\.nolafx\.json)$/i.test(e.path)).sort((a, b) => a.path.split('/').length - b.path.split('/').length)[0];
    if (!rec) throw new Error('no recipe.json in this zip');
    if (rec.size > MAX_JSON) throw new Error('the recipe.json in this zip is too large');
    const dir = rec.path.includes('/') ? rec.path.slice(0, rec.path.lastIndexOf('/') + 1) : '';
    const within = e => e.path.startsWith(dir) ? e.path.slice(dir.length) : null;
    const read = async e => { if (e.size > 25 * MB) throw new Error(e.path + ' is too large'); return e.bytes(); };
    const obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await read(rec)));
    const files = { artwork: null, samples: [], audio: [], config: null };
    for (const e of entries) {
      const n = within(e); if (n == null) continue;
      try {
        if (/^artwork\.(png|jpe?g|webp)$/i.test(n)) files.artwork = await loadArtwork(new Blob([await read(e)]), n);
        else if (/^[1-4]\.wav$/i.test(n)) { const b = await read(e); files.samples.push({ name: n.toLowerCase(), bytes: b, info: F.parseWav(b) }); }
        else if (/^audio\/[^/]+\.(mp3|m4a|wav|ogg|aac)$/i.test(n)) { const b = await read(e); files.audio.push({ name: n.slice(6), bytes: b }); }
        else if (/^config\.json$/i.test(n) && e.size < MAX_JSON) files.config = new TextDecoder().decode(await read(e));
      } catch (err) { files.problems = (files.problems || []).concat(`${n}: ${err.message}`); }
    }
    files.samples.sort((a, b) => a.name.localeCompare(b.name));
    return { obj, files };
  }
  async function openText(str, origin) {
    str = String(str || '').trim(); if (!str) return;
    const pay = S.payloadFrom(str);
    if (pay) return showImport(await S.decodePayload(pay), { origin: origin || 'link' });
    const fxm = S.parseFxMakerLink(str);
    if (fxm && !/^\s*[{[]/.test(str)) { setSource(fxm, { radio: 'fxmaker' }); location.hash = 'create'; return toast('that\'s an ND FX Maker link: loaded it as the starting point for a new recipe'); }
    if (str.length > MAX_JSON) throw new Error('that text is too long to be a recipe');
    let obj; try { obj = JSON.parse(str); } catch (_) { throw new Error('that isn\'t a share link or recipe json'); }
    return showImport(obj, { origin: origin || 'paste' });
  }
  async function openFile(file) {
    if (!file) return;
    if (/\.zip$/i.test(file.name) || file.type === 'application/zip') {
      if (file.size > MAX_ZIP) throw new Error('that zip is larger than a recipe package should be (60 MB max)');
      const { obj, files } = await openZip(new Uint8Array(await file.arrayBuffer()));
      return showImport(obj, { origin: 'zip', files, fileName: file.name });
    }
    if (file.size > MAX_JSON) throw new Error('that file is too large to be a recipe (512 kb max)');
    let obj; try { obj = JSON.parse(await file.text()); } catch (_) { throw new Error('that file isn\'t valid json'); }
    return showImport(obj, { origin: 'json', fileName: file.name });
  }
  function fail(e, where) { const box = where || $('impResult'); box.innerHTML = `<div class="panel"><div class="pb"><ul class="msgs"><li class="bad">${esc(e.message || String(e))}</li></ul></div></div>`; box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }

  function showImport(obj, ctx, target) {
    let res;
    try { res = S.normalize(obj, CAT); }
    catch (e) {
      if (e.message === 'NOT_ENVELOPE') {
        // a plain EP-2350 config.json: offer it as the start of a recipe
        const box = target || $('impResult');
        box.innerHTML = `<div class="panel"><div class="pb"><p>this is a plain <b>config.json</b> (${esc(S.text(obj.name, 32) || 'unnamed')}), not a shared recipe. use it to create one?</p><div class="actions"><button class="btn o" id="cfgAsSrc">use it in 01 create recipe</button></div></div></div>`;
        $('cfgAsSrc').onclick = () => { resetBench(); setSource({ tool: 'config', configuration: obj, label: ctx.fileName || 'pasted config' }, { radio: 'config' }); location.hash = 'create'; };
        return;
      }
      throw e;
    }
    viewing = { res, ctx };
    const box = target || $('impResult'), env = res.env, files = ctx.files || {};
    const ok = !res.errors.length && !res.unsupported.length, md = env.metadata, a = env.attribution;
    const art = files.artwork ? `<img src="${files.artwork.img.toDataURL('image/jpeg', .8)}" alt="" class="artprev" style="max-width:100%;max-height:260px">` : '';
    const sm = files.samples && files.samples.length ? `<h3 style="margin-top:12px">sounds in the package</h3><ul class="fxl">${files.samples.map(s => `<li><span class="n">${esc(s.name[0])}</span><div><b>${esc(s.name)}</b> <small>${s.info.ok ? `${s.info.channels === 1 ? 'mono' : 'stereo'} · ${s.info.float ? '32‑bit float' : s.info.bits + '‑bit'} · ${(s.info.rate / 1000)} khz · ${s.info.duration.toFixed(1)} s · ${kb(s.bytes.length)}` : '✗ ' + esc(s.info.err)}</small><audio controls preload="none" src="${URL.createObjectURL(new Blob([s.bytes], { type: 'audio/wav' }))}" style="width:100%;height:32px;margin-top:4px"></audio></div></li>`).join('')}</ul>
      <p class="small">storage: ${(() => { const st = F.storage(files.config ? new TextEncoder().encode(files.config).length : 4096, files.samples.map(s => s.bytes.length)); return st.free >= 0 ? `${kb(st.used)} of ${kb(st.limit)} used, fits on the mic` : `${kb(-st.free)} too big for the mic`; })()}</p>` : '';
    const au = files.audio && files.audio.length ? `<h3 style="margin-top:12px">audio demonstrations</h3>${files.audio.map(x => `<div class="small">${esc(x.name)}</div><audio controls preload="none" src="${URL.createObjectURL(new Blob([x.bytes]))}" style="width:100%;height:32px"></audio>`).join('')}` : '';
    const refs = env.recipe.references.audio.length ? `<dt>listen</dt><dd>${env.recipe.references.audio.map(r => r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(r.label || r.url)}</a> <span class="small">(${esc(new URL(r.url).hostname)})</span>` : esc(r.label)).join('<br>')}</dd>` : '';
    const canAsst = ok && files.samples && files.samples.length === 4 && files.samples.every(s => s.info.ok) && env.recipe.configuration && Array.isArray(env.recipe.configuration.samples);
    const fxmPossible = ok && (env.recipe.source.tool === 'fxmaker' || (S.matchCatalog(env.recipe.configuration, CAT) || []).every(Boolean));
    // every received recipe is untrusted: the guard re-checks its configuration from scratch
    const gRep = window.NDGuard && env.recipe.configuration ? NDGuard.importReport(JSON.stringify(env.recipe.configuration)).report : null;
    box.innerHTML = `<div class="panel"><div class="pb">${gRep ? NDGuardUI.panel(gRep, { repair: false, compact: true, profile: false }) : ''}<div class="recipe"><div>
      <h3 class="t">${esc(md.title || 'untitled recipe')}</h3><div class="by">by ${esc(md.creator || 'unknown')}${md.genre ? ' · ' + esc(md.genre) : ''} · recipe v${env.version} · ${esc(env.id)}</div>
      ${md.description ? `<p style="white-space:pre-wrap">${esc(md.description)}</p>` : ''}
      <dl class="kv"><dt>handle</dt><dd>${esc(env.recipe.controls.handle || '—')}</dd><dt>shake</dt><dd>${esc(env.recipe.controls.shake || '—')}</dd>${env.recipe.references.notes ? `<dt>notes</dt><dd>${esc(env.recipe.references.notes)}</dd>` : ''}${refs}
      <dt>sharing</dt><dd>${esc(S.LICENSES[md.license].label)} <span class="small">(creator‑declared, not a legal licence)</span></dd>
      <dt>original</dt><dd>${esc(a.originalCreator || md.creator || 'unknown')}</dd>
      ${a.sourceRecipe ? `<dt>variation of</dt><dd>"${esc(a.sourceRecipe.title)}" by ${esc(a.sourceRecipe.creator || 'unknown')} (v${a.sourceRecipe.version})</dd>` : ''}
      ${a.lineage.length > 1 ? `<dt>lineage</dt><dd>${a.lineage.map(l => `"${esc(l.title)}" · ${esc(l.creator || '?')}`).join(' → ')}</dd>` : ''}
      ${a.changes.length ? `<dt>changes</dt><dd>${esc(a.changes.join('; '))}</dd>` : ''}
      <dt>compatibility</dt><dd>${ok ? '✓ passes the ep–2350 config rules' : '✗ won\'t work on the mic as it is'} · ${env.compatibility.hardwareTested ? 'creator says it was played on their mic' : 'not marked as hardware‑tested'}</dd></dl>
      ${msgList(res, (files.problems || []).map(p => ['warn', p]))}
      </div><div>${art}<h3>orange button · effects</h3>${fxHTML(env, true)}<h3 style="margin-top:12px">white button · sounds</h3>${soundsHTML(env)}${sm}${au}</div></div>
      <div class="actions">
        <button class="btn o" data-act="fxm" ${fxmPossible ? '' : 'disabled'}>import into fx maker</button>
        <button class="btn" data-act="dl">download recipe</button>
        <button class="btn" data-act="var" ${ok && S.canRemix(env) ? '' : 'disabled'} title="${S.canRemix(env) ? '' : 'the creator chose no remixing'}">create variation</button>
        <button class="btn" data-act="save" ${ok ? '' : 'disabled'}>save to my local recipes</button>
        <button class="btn" data-act="ws" ${ok && env.recipe.configuration ? '' : 'disabled'} style="border-color:#a98bff;color:#cbb8ff">✦ save to my workshop</button>
        ${ok && !fxmPossible ? '<button class="btn" data-act="forge">open in ND Custom FX Forge</button>' : ''}
        ${canAsst ? '<button class="btn" data-act="asst">send package to installation assistant</button>' : ''}
      </div>
      <p class="small">${!fxmPossible && ok ? 'this recipe uses effects that aren\'t in ND FX Maker\'s library, so it opens in the Forge instead, which shows every change before it loads anything. ' : ''}${!S.canRemix(env) ? 'the creator chose "no remixing": you can import and play it, but not publish a variation. ' : ''}nothing is ever installed on your mic from here.</p>
      </div></div>`;
    box.querySelectorAll('[data-act]').forEach(b => b.onclick = () => importAction(b.dataset.act, res, ctx));
    if (!target) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ✦ save to my workshop: a recipe's configuration as an fx configuration, credited to its creator
  function toWorkshop(env, how) {
    if (!window.NDWorkshopSave) return toast('my workshop isn\'t loaded: reload the page');
    const md = env.metadata || {};
    return NDWorkshopSave.open({ kind: 'fx-config', tool: 'share', name: md.title || 'shared recipe', description: [md.description, md.creator ? 'by ' + md.creator : ''].filter(Boolean).join(' · ').slice(0, 500), category: md.genre || 'other',
      payload: { config: env.recipe.configuration }, source: how === 'import' ? { kind: 'import', tool: 'share', title: md.title, note: 'FX Share recipe by ' + (md.creator || 'unknown') } : { kind: 'tool', tool: 'share', title: 'FX Share Studio' } });
  }
  async function guardGo(action, cfg) { if (!window.NDGuardUI) { toast('the stability guard isn\'t loaded: reload the page'); return null; } const g = await NDGuardUI.require(cfg, { action }); return g.allowed ? g : null; }
  async function importAction(act, res, ctx) {
    const env = res.env, files = (ctx && ctx.files) || {};
    let gk = null;
    if (act === 'dl' || act === 'asst') { gk = await guardGo(act === 'asst' ? 'install' : 'share', env.recipe.configuration); if (!gk) return; }
    if (act === 'dl') return download(jsonBlob(S.forFile(env)), S.fileName(env));
    if (act === 'fxm') return toFxMaker(env);
    if (act === 'forge') {
      const go = await ask('open in ND Custom FX Forge?', '<p>the Forge opens and shows this config with any changes it needs. it asks before it replaces the pack you have open there (and undo brings yours back).</p>', [['open the Forge', true, 'o'], ['cancel', false]]);
      if (!go) return;
      try { sessionStorage.setItem('nd-share-to-forge', JSON.stringify({ name: S.slug(env.metadata.title) + '.json', text: JSON.stringify(env.recipe.configuration, null, 2) })); } catch (_) { return toast('this browser blocked the hand-off. download the recipe, then import its config in the Forge.'); }
      location.href = 'forge.html?from=share'; return;
    }
    if (act === 'ws') return toWorkshop(env, 'import');
    if (act === 'save') return saveLocal(env, { origin: ctx && ctx.origin === 'bench' ? 'mine' : 'imported', artwork: files.artwork });
    if (act === 'var') return startVariation(env, files.artwork);
    if (act === 'asst') {
      if (!window.NDHandoff) return toast('the hand-off isn\'t available in this browser');
      const go = await ask('send to the installation assistant?', '<p>the assistant opens with this package\'s config.json and four sounds. it checks everything, backs up your mic and asks before it writes anything.</p>', [['send', true, 'o'], ['cancel', false]]);
      if (!go) return;
      const enc = new TextEncoder(), cfg = JSON.stringify(env.recipe.configuration, null, 2) + '\n';
      await window.NDHandoff.put({ source: env.recipe.source.tool === 'fxmaker' ? 'fxmaker' : 'forge', name: env.recipe.configuration.name, folder: S.slug(env.metadata.title).toUpperCase().replace(/-/g, '_'), files: [{ name: 'config.json', bytes: enc.encode(cfg) }, ...files.samples.map(s => ({ name: s.name, bytes: s.bytes }))], guardAck: gk.mode !== 'normal', meta: { presets: env.recipe.effects.map(e => e.name) } });
      location.href = 'index.html?assist=handoff#assistant';
    }
  }
  async function toFxMaker(env) {
    let src2 = env.recipe.source.tool === 'fxmaker' ? env.recipe.source : null;
    if (!src2) { const m = S.matchCatalog(env.recipe.configuration, CAT); if (!m || !m.every(Boolean)) return toast('this recipe has effects the FX Maker doesn\'t have. open it in the Forge instead.'); src2 = { name: S.ascii(env.recipe.configuration.name, 32), fx: m, sounds: [null, null, null, null] }; }
    const noSounds = src2.sounds.every(x => !x);
    const go = await ask('open in ND FX Maker?', `<p>ND FX Maker opens with <b>${esc(env.metadata.title)}</b>${noSounds ? '\'s four effects (this config brings its own sounds, so pick four sounds in the FX Maker)' : ''}.</p><p class="small">the FX Maker keeps its pack in the page address, so nothing saved is replaced. a pack you have open in another tab stays as it is.</p>`, [['open ND FX Maker', true, 'o'], ['cancel', false]]);
    if (!go) return;
    try { sessionStorage.setItem('nd-share-fxm-origin', JSON.stringify(S.forFile(env))); } catch (_) {}
    location.href = 'build.html#' + S.fxmakerHash(src2);
  }
  function startVariation(env, artwork) {
    if (!S.canRemix(env)) return toast('the creator chose "no remixing" for this recipe');
    resetBench(true);
    varBase = JSON.parse(JSON.stringify(env)); varEnv = S.variation(env, ''); delete varEnv._base;
    fillForm(varEnv); $('fCreator').value = ''; $('varBox').hidden = false;
    if (S.LICENSES[env.metadata.license].rank > 0) [...$('fLicense').options].forEach(o => o.disabled = !S.licenseOk(env.metadata.license, o.value));
    setSource(sourceOf(env), { radio: env.recipe.source.tool === 'fxmaker' ? 'fxmaker' : 'config' });
    if (artwork) setArt(artwork);
    location.hash = 'create'; $('fCreator').focus(); toast('variation started. add your name: the original creator stays credited.');
  }

  // ------------------------------------------------------------ local recipes
  async function saveLocal(env, opts) {
    opts = opts || {};
    const items = LS.all(), i = items.findIndex(x => x.id === env.id);
    let save = JSON.parse(JSON.stringify(S.forFile(env)));
    if (i >= 0) {
      const same = S.stable(S.slim(items[i].env)) === S.stable(S.slim(save));
      if (same && !opts.artwork) return toast('already saved, nothing changed');
      const c = await ask('replace the saved copy?', `<p>"${esc(items[i].env.metadata.title)}" is already in my local recipes.</p>`, [['replace it (new version)', 'r', 'o'], ['save as a new copy', 'n'], ['cancel', null]]);
      if (!c) return;
      if (c === 'r') { if (!same) save.version = (items[i].env.version || 1) + 1; items[i] = { id: save.id, env: save, savedAt: new Date().toISOString(), origin: items[i].origin, art: !!(opts.artwork || items[i].art) }; }
      else { save.id = S.newId(); save.version = 1; save.metadata.title = S.text(save.metadata.title + ' (copy)', S.LIM.title); items.unshift({ id: save.id, env: save, savedAt: new Date().toISOString(), origin: items[i].origin, art: !!opts.artwork }); }
    } else items.unshift({ id: save.id, env: save, savedAt: new Date().toISOString(), origin: opts.origin || 'mine', art: !!opts.artwork });
    if (!LS.write(items)) return;
    if (opts.artwork) await IDB.put(save.id, opts.artwork.blob);
    if (cur && cur.env && cur.env.id === env.id && save.id === env.id) { editing = save.id; }
    renderMine(); toast(`saved "${save.metadata.title}" in this browser`);
    return save;
  }
  function renderMine() {
    const items = LS.all(), b = backupState();
    $('mineCount').textContent = items.length ? `${items.length} recipe${items.length > 1 ? 's' : ''} in this browser` : '';
    $('backupAll').disabled = !items.length;
    const newest = items.reduce((a, x) => x.savedAt > a ? x.savedAt : a, '');
    $('backupNote').innerHTML = !items.length ? '' : !b ? '<b>no backup yet:</b> download one so these recipes survive a cleared browser.' : newest > b.at ? `changed since your last backup (${esc(new Date(b.at).toLocaleDateString())}). <b>back up again.</b>` : `last backup ${esc(new Date(b.at).toLocaleDateString())}.`;
    $('mineList').innerHTML = items.length ? items.map(x => { const e = x.env, md = e.metadata; return `<article class="mcard"><b>${esc(md.title || 'untitled')}</b><span class="small">by ${esc(md.creator || 'unknown')}${md.genre ? ' · ' + esc(md.genre) : ''} · v${e.version}${x.origin === 'imported' ? ' · imported' : ''}${e.attribution.sourceRecipe ? ' · variation' : ''}</span><span class="small">saved ${esc(new Date(x.savedAt).toLocaleString())}${x.art ? ' · has artwork' : ''}</span>
      <div class="btns"><button class="btn o" data-m="open" data-id="${esc(x.id)}">${x.origin === 'imported' ? 'open' : 'edit'}</button><button class="btn" data-m="rename" data-id="${esc(x.id)}">rename</button><button class="btn" data-m="dup" data-id="${esc(x.id)}">duplicate</button><button class="btn" data-m="json" data-id="${esc(x.id)}">export</button><button class="btn bad" data-m="del" data-id="${esc(x.id)}">delete</button></div></article>`; }).join('') : '<div class="empty">no saved recipes yet. make one in 01, or import one in 03, then "save to my local recipes".</div>';
  }
  async function artFor(id) { const blob = await IDB.get(id); if (!blob) return null; try { return await loadArtwork(blob, 'artwork.jpg'); } catch (_) { return null; } }
  async function mineAction(act, id) {
    const items = LS.all(), x = items.find(i => i.id === id); if (!x) return;
    const res = S.normalize(x.env, CAT), env = res.env;
    if (act === 'json') return download(jsonBlob(S.forFile(env)), S.fileName(env));
    if (act === 'open') {
      if (x.origin === 'imported') { const a = x.art ? await artFor(id) : null; showImport(x.env, { origin: 'local', files: { artwork: a } }); return; }
      resetBench(); editing = id; fillForm(env); if (x.art) setArt(await artFor(id)); setSource(sourceOf(env), { radio: env.recipe.source.tool === 'fxmaker' ? 'fxmaker' : 'config' });
      location.hash = 'create'; return toast('editing "' + env.metadata.title + '". save to keep your changes.');
    }
    if (act === 'rename') {
      const v = await ask('rename recipe', `<input type="text" id="rnIn" maxlength="${S.LIM.title}" value="${esc(env.metadata.title)}">`, [['rename', 'ok', 'o'], ['cancel', null]]);
      if (v !== 'ok') return; const t = S.text(document.getElementById('rnIn').value, S.LIM.title); if (!t) return toast('a recipe needs a name');
      x.env.metadata.title = t; x.env.metadata.updatedAt = new Date().toISOString(); x.savedAt = new Date().toISOString(); LS.write(items); renderMine(); return toast('renamed');
    }
    if (act === 'dup') {
      if (x.origin === 'imported') { const a = x.art ? await artFor(id) : null; return startVariation(env, a); }
      const c = JSON.parse(JSON.stringify(x.env)); c.id = S.newId(); c.version = 1; c.metadata.title = S.text(c.metadata.title + ' (copy)', S.LIM.title); c.metadata.createdAt = new Date().toISOString();
      items.unshift({ id: c.id, env: c, savedAt: new Date().toISOString(), origin: 'mine', art: x.art });
      if (LS.write(items) && x.art) { const b = await IDB.get(id); if (b) await IDB.put(c.id, b); }
      renderMine(); return toast('duplicated');
    }
    if (act === 'del') {
      const ok = await ask('delete this recipe?', `<p>"${esc(env.metadata.title)}" will be removed from this browser. this can't be undone. export it first if you might want it back.</p>`, [['delete', true, 'bad'], ['keep it', false]]);
      if (!ok) return; LS.write(items.filter(i => i.id !== id)); IDB.del(id); if (editing === id) editing = null; renderMine(); toast('deleted');
    }
  }
  async function backupAll() {
    const items = LS.all(); if (!items.length) return;
    const enc = new TextEncoder(), files = [];
    for (const x of items) {
      const base = `recipes/${S.slug(x.env.metadata.title)}-${x.id}`;
      files.push([base + '.nolafx.json', enc.encode(JSON.stringify(Object.assign(S.forFile(x.env), { _local: { origin: x.origin, savedAt: x.savedAt } }), null, 2))]);
      if (x.art) { const b = await IDB.get(x.id); if (b) files.push([base + '-artwork.jpg', new Uint8Array(await b.arrayBuffer())]); }
    }
    files.push(['README.txt', enc.encode(`FX SHARE STUDIO BACKUP\n${items.length} recipes, made ${new Date().toISOString()}\n\nRestore: FX Share Studio → 05 my local recipes → restore / import, and choose this zip.\nhttps://fx.noladrift.com/share.html\n`)]);
    download(new Blob([F.zip(files)], { type: 'application/zip' }), `fx-share-backup-${new Date().toISOString().slice(0, 10)}.zip`);
    try { localStorage.setItem(BKEY, JSON.stringify({ at: new Date().toISOString(), count: items.length })); } catch (_) {}
    renderMine();
  }
  async function restore(file) {
    let found = [];
    if (/\.zip$/i.test(file.name)) {
      if (file.size > MAX_ZIP) throw new Error('that backup is too large');
      const entries = A.readZip(new Uint8Array(await file.arrayBuffer())).filter(e => safePath(e.path));
      for (const e of entries.filter(e => /\.nolafx\.json$/i.test(e.path) || /(^|\/)recipe\.json$/i.test(e.path))) {
        if (e.size > MAX_JSON) continue;
        try { const obj = JSON.parse(new TextDecoder().decode(await e.bytes())); const artE = entries.find(a => a.path === e.path.replace(/\.nolafx\.json$/i, '-artwork.jpg') || (e.path.endsWith('recipe.json') && /artwork\.(png|jpe?g|webp)$/i.test(a.path) && a.path.slice(0, a.path.lastIndexOf('/')) === e.path.slice(0, e.path.lastIndexOf('/'))));
          found.push({ obj, art: artE ? await loadArtwork(new Blob([await artE.bytes()]), 'artwork.jpg').catch(() => null) : null, origin: obj._local && obj._local.origin === 'imported' ? 'imported' : 'mine' }); } catch (_) {}
      }
    } else { if (file.size > MAX_JSON) throw new Error('that file is too large'); found.push({ obj: JSON.parse(await file.text()), art: null, origin: 'imported' }); }
    const items = LS.all(); let added = 0, replaced = 0, skipped = 0, dupes = 0;
    const valid = found.map(f => { try { const r = S.normalize(f.obj, CAT); return Object.assign(f, { env: r.env }); } catch (_) { skipped++; return null; } }).filter(Boolean);
    dupes = valid.filter(f => items.some(i => i.id === f.env.id)).length;
    let mode = 'skip';
    if (dupes) { mode = await ask('some recipes are already here', `<p>${dupes} of ${valid.length} recipe${valid.length > 1 ? 's' : ''} in this file ${dupes > 1 ? 'are' : 'is'} already in my local recipes.</p>`, [['replace them', 'replace', 'o'], ['keep mine, add the rest', 'skip'], ['cancel', null]]); if (!mode) return; }
    for (const f of valid) {
      const i = items.findIndex(x => x.id === f.env.id), rec = { id: f.env.id, env: S.forFile(f.env), savedAt: new Date().toISOString(), origin: f.origin, art: !!f.art };
      if (i >= 0) { if (mode !== 'replace') continue; items[i] = rec; replaced++; } else { items.push(rec); added++; }
      if (f.art) await IDB.put(f.env.id, f.art.blob);
    }
    LS.write(items); renderMine();
    toast(`restored: ${added} added${replaced ? ', ' + replaced + ' replaced' : ''}${skipped ? ', ' + skipped + ' couldn\'t be read' : ''}`);
  }

  // ------------------------------------------------------------ export
  let zWavs = [], zAudio = [];
  async function renderExport() {
    const ok = cur && cur.valid, env = ok && cur.env;
    $('dlJson').disabled = !ok; $('dlZip').disabled = !ok;
    $('expFor').textContent = ok ? `exporting "${env.metadata.title}"` : 'nothing to export yet: make a valid recipe in 01';
    $('jsonName').textContent = ok ? S.fileName(env) : 'recipe-name.nolafx.json';
    $('zHubL').hidden = !(ok && env.recipe.source.tool === 'fxmaker');
    const lines = [];
    if (ok) {
      const cfgB = new TextEncoder().encode(JSON.stringify(env.recipe.configuration, null, 2) + '\n').length;
      const hub = $('zHub').checked && env.recipe.source.tool === 'fxmaker' && !zWavs.length;
      const sizes = zWavs.length ? zWavs.map(w => w.bytes.length) : hub ? env.recipe.samples.map(s => s.bytes) : [];
      if (sizes.length) { const st = F.storage(cfgB, sizes); lines.push(st.free >= 0 ? `mic storage: ${kb(st.used)} of ${kb(st.limit)} (config + sounds) · fits` : `<b style="color:var(--bad)">mic storage: ${kb(-st.free)} too big</b>`); }
      zWavs.forEach(w => lines.push(`${esc(w.name)}: ${w.info.ok ? `${w.info.channels === 1 ? 'mono' : 'stereo'} · ${w.info.float ? '32‑bit float' : w.info.bits + '‑bit'} · ${w.info.rate / 1000} khz · ${kb(w.bytes.length)} ✓` : '<b style="color:var(--bad)">✗ ' + esc(w.info.err) + '</b>'}`));
      if (zWavs.length && zWavs.length !== 4) lines.push('<b style="color:var(--bad)">choose exactly four wavs (1.wav–4.wav)</b>');
      if (zWavs.length && !Array.isArray(env.recipe.configuration.samples)) lines.push('<b style="color:var(--warn)">this config uses the mic\'s built‑in sounds (no "samples" block), so the mic will ignore these wavs.</b>');
      zAudio.forEach(x => lines.push(`audio/${esc(x.name)} · ${kb(x.bytes.length)}`));
      if (art && $('zArt').checked) lines.push(`artwork.jpg · ${kb(art.blob.size)}`);
    }
    $('zInfo').innerHTML = lines.join('<br>');
  }
  async function buildZip() {
    const env = JSON.parse(JSON.stringify(cur.env)), enc = new TextEncoder(), folder = S.slug(env.metadata.title), files = [];
    const cfg = env.recipe.configuration;
    if (zWavs.length && (zWavs.length !== 4 || zWavs.some(w => !w.info.ok))) throw new Error('fix the wavs first: exactly four, each one the mic can read');
    let samples = [];
    if (zWavs.length) samples = zWavs.map((w, i) => ({ file: `${i + 1}.wav`, name: w.name, bytes: w.bytes }));
    else if ($('zHub').checked && env.recipe.source.tool === 'fxmaker') {
      const ix = S.catalogIndex(CAT);
      samples = await Promise.all(env.recipe.source.sounds.map(async (x, i) => {
        const s = ix.SN[x.id]; const r = await fetch(s.url); if (!r.ok) throw new Error(`couldn't fetch the hub sound "${s.name}"`);
        const b = new Uint8Array(await r.arrayBuffer()), info = F.parseWav(b); if (!info.ok) throw new Error(`hub sound "${s.name}": ${info.err}`);
        return { file: `${i + 1}.wav`, name: s.name, bytes: b };
      }));
    }
    env.assets = { artwork: art && $('zArt').checked ? { file: 'artwork.jpg' } : null, audio: zAudio.map(x => ({ file: 'audio/' + x.name, label: x.name })), samples: samples.map(s => ({ file: s.file, name: s.name })) };
    files.push([`${folder}/recipe.json`, enc.encode(JSON.stringify(S.forFile(env), null, 2) + '\n')]);
    files.push([`${folder}/config.json`, enc.encode(JSON.stringify(cfg, null, 2) + '\n')]);
    samples.forEach(s => files.push([`${folder}/${s.file}`, s.bytes]));
    if (env.assets.artwork) files.push([`${folder}/artwork.jpg`, new Uint8Array(await art.blob.arrayBuffer())]);
    zAudio.forEach(x => files.push([`${folder}/audio/${x.name}`, x.bytes]));
    const res = S.normalize(env, CAT);
    files.push([`${folder}/README.txt`, enc.encode(S.readme(res.env, { config: true, samples: samples.length === 4, artwork: env.assets.artwork && 'artwork.jpg', audio: zAudio.length }))]);
    return { blob: new Blob([F.zip(files)], { type: 'application/zip' }), name: folder + '.nolafx.zip' };
  }
  async function pickWavs(list) {
    const fs = [...list].slice(0, 8);
    if (fs.length && fs.some(f => f.size > 4 * MB)) { toast('each wav must be under 4 mb (the mic holds about 1 mb in total)'); return []; }
    const named = fs.every(f => /^[1-4]\.wav$/i.test(f.name)) ? fs.sort((a, b) => a.name.localeCompare(b.name)) : fs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return Promise.all(named.map(async f => { const b = new Uint8Array(await f.arrayBuffer()); return { name: f.name.replace(/[^A-Za-z0-9 ._-]/g, '_').slice(0, 60), bytes: b, info: F.parseWav(b) }; }));
  }
  async function pickAudio(list) {
    const ok = /\.(mp3|m4a|wav|ogg|aac)$/i, fs = [...list].filter(f => ok.test(f.name));
    if (fs.length !== list.length) toast('only mp3, m4a, wav, ogg or aac files');
    if (fs.length > 3) toast('up to 3 audio demos');
    const keep = fs.slice(0, 3).filter(f => { if (f.size > 10 * MB) { toast(f.name + ' is over 10 mb'); return false; } return true; });
    const seen = new Set();
    return Promise.all(keep.map(async f => { let n = f.name.replace(/[^A-Za-z0-9 ._-]/g, '_').slice(-60); while (seen.has(n)) n = '_' + n; seen.add(n); return { name: n, bytes: new Uint8Array(await f.arrayBuffer()) }; }));
  }

  // ------------------------------------------------------------ QR scanning (where the browser can)
  let scan = null;
  async function hasDetector() { try { return 'BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code'); } catch (_) { return false; } }
  const isApple = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;
  async function scanFallbackNote() {
    const ok = await hasDetector();
    $('scanNote').innerHTML = ok ? 'point the camera at a recipe qr. the page reads it here; nothing is uploaded.'
      : isApple ? '<b>on iPhone and iPad:</b> Safari can\'t read qr codes inside a page. close this and point the <b>Camera</b> app (or Code Scanner in Control Center) at the code: it opens the recipe here directly.'
        : 'this browser can\'t read qr codes inside a page. scan with your phone\'s camera app instead: the link opens the recipe right here. or paste the link above.';
    $('scanStart').disabled = !ok || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); $('scanImgL').hidden = !ok;
  }
  async function startScan() {
    if (!(await hasDetector())) return scanFallbackNote();
    const v = $('scanVideo');
    try { scan = { stream: await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }), det: new window.BarcodeDetector({ formats: ['qr_code'] }) }; }
    catch (e) { $('scanNote').textContent = 'the camera isn\'t available (' + (e.name === 'NotAllowedError' ? 'permission was refused' : e.message) + '). use your camera app, or scan a picture.'; return; }
    v.srcObject = scan.stream; v.hidden = false; await v.play().catch(() => {});
    $('scanStart').hidden = true; $('scanStop').hidden = false;
    const tick = async () => {
      if (!scan) return;
      try { const codes = await scan.det.detect(v); for (const c of codes) { if (S.payloadFrom(c.rawValue)) { const raw = c.rawValue; stopScan(); return openText(raw, 'scan').catch(e => fail(e)); } $('scanNote').textContent = 'found a qr code, but it isn\'t an FX Share recipe.'; } } catch (_) {}
      scan && (scan.t = setTimeout(tick, 220));
    };
    tick();
  }
  function stopScan() { if (!scan) return; clearTimeout(scan.t); scan.stream.getTracks().forEach(t => t.stop()); scan = null; const v = $('scanVideo'); v.srcObject = null; v.hidden = true; $('scanStart').hidden = false; $('scanStop').hidden = true; }
  async function scanImage(file) {
    if (!(await hasDetector())) return scanFallbackNote();
    if (file.size > 20 * MB) return toast('that picture is too large');
    try { const bmp = await createImageBitmap(file), codes = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(bmp); const hit = codes.find(c => S.payloadFrom(c.rawValue)); if (!hit) return toast(codes.length ? 'that qr isn\'t an FX Share recipe' : 'no qr code found in that picture'); await openText(hit.rawValue, 'scan'); }
    catch (e) { fail(e); }
  }

  // ------------------------------------------------------------ wiring
  function wire() {
    $('genres').innerHTML = S.GENRES.map(g => `<option value="${esc(g)}">`).join('');
    document.querySelectorAll('input[name=src]').forEach(r => r.onchange = () => showPane(r.value));
    $('fxmUse').onclick = () => { const s = S.parseFxMakerLink($('fxmLink').value); if (!s) return toast('that isn\'t an ND FX Maker share link (it needs #…fx=…)'); setSource(s); toast('loaded the FX Maker pack'); };
    const useCfg = (text, label) => { let o; try { o = JSON.parse(text); } catch (_) { return toast('that isn\'t valid json'); } if (o && o.format === S.FORMAT) return toast('that\'s a shared recipe: open it in 03 import recipe'); if (!o || !Array.isArray(o.presets)) return toast('that isn\'t an fx‑mic config.json (no "presets" list)'); setSource({ tool: 'config', configuration: o, label }); };
    $('cfgFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (f.size > MAX_JSON) return toast('that file is too large to be a config.json'); useCfg(await f.text(), f.name); };
    $('cfgUse').onclick = () => { const t = $('cfgPaste').value; if (t.length > MAX_JSON) return toast('too long'); useCfg(t, 'pasted config'); };
    ['fTitle', 'fCreator', 'fGenre', 'fDesc', 'fHandle', 'fShake', 'fNotes', 'fChanges'].forEach(id => $(id).addEventListener('input', rebuildSoon));
    ['fLicense', 'fTested'].forEach(id => $(id).addEventListener('change', rebuild));
    $('refs').addEventListener('input', rebuildSoon); $('refAdd').onclick = () => addRef();
    $('fArt').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await setArt(await loadArtwork(f, f.name)); } catch (er) { toast(er.message); e.target.value = ''; } };
    $('artClear').onclick = () => setArt(null);
    $('toCard').onclick = () => $('card').scrollIntoView({ behavior: 'smooth' });
    $('toFxm').onclick = () => cur && cur.valid && toFxMaker(cur.env);
    $('saveLocal').onclick = async () => { if (!cur || !cur.valid) return; const s = await saveLocal(cur.env, { origin: 'mine', artwork: art }); if (s) { editing = s.id; if (varBase) { varBase = null; varEnv = null; $('varBox').hidden = true; [...$('fLicense').options].forEach(o => o.disabled = false); } rebuild(); } };
    $('newRecipe').onclick = async () => { if (cur && (cur.env || {}).metadata && !(await ask('start over?', '<p>this clears the recipe on the bench. saved recipes aren\'t touched.</p>', [['start over', true, 'o'], ['cancel', false]]))) return; [...$('fLicense').options].forEach(o => o.disabled = false); resetBench(); setSource(null); $('fxmNow').textContent = ''; };
    // card
    $('themes').innerHTML = Object.entries(CARD.THEMES).map(([k, t]) => `<button type="button" class="theme" role="radio" aria-checked="${k === card.theme}" data-theme="${k}"><i style="background:linear-gradient(135deg,${t.bg[0]},${t.bg[1]} 60%,${t.accent})"></i><span>${esc(t.name)}</span></button>`).join('');
    $('themes').onclick = e => { const b = e.target.closest('[data-theme]'); if (!b) return; card.theme = b.dataset.theme; document.querySelectorAll('.theme').forEach(x => x.setAttribute('aria-checked', x === b)); if (!card.accentCustom) { card.accent = null; $('cAccent').value = CARD.THEMES[card.theme].accent; } renderCard(); };
    $('cLayout').onchange = e => { card.layout = e.target.value; renderCard(); };
    $('cBg').onchange = e => { card.bg = e.target.value; if (card.bg === 'artwork' && !art) toast('add artwork in 01 (optional details) to use it as the background'); renderCard(); };
    $('cAccent').oninput = e => { card.accent = e.target.value; card.accentCustom = true; renderCard(); };
    $('cAccentReset').onclick = () => { card.accent = null; card.accentCustom = false; $('cAccent').value = CARD.THEMES[card.theme].accent; renderCard(); };
    $('cArt').onchange = e => { card.showArt = e.target.checked; renderCard(); };
    $('cCredit').onchange = e => { card.showCredit = e.target.checked; renderCard(); };
    $('copyLink').onclick = async () => { if (!link || !link.url || !(await shareOk())) return; (navigator.clipboard ? navigator.clipboard.writeText(link.url) : Promise.reject()).then(() => toast('share link copied'), () => ask('copy this link', `<textarea rows="5" readonly style="width:100%">${esc(link.url)}</textarea>`, [['done', true, 'o']])); };
    $('nativeShare').onclick = async () => link && link.url && (await shareOk()) && navigator.share({ title: cur.env.metadata.title + ' · fx‑mic recipe', text: `"${cur.env.metadata.title}" by ${cur.env.metadata.creator}: an EP‑2350 fx recipe. open it in FX Share Studio:`, url: link.url }).catch(() => {});
    $('dlQR').onclick = async () => { if (!link || !link.plan.ok || !(await shareOk())) return; const c = Q.toCanvas(link.plan.qr, Math.max(8, Math.ceil(1200 / (link.plan.modules + 8))), 4); download(await canvasBlob(c), S.slug(cur.env.metadata.title) + '-qr.png'); };
    const cardFile = async scale => { await CARD.loadFonts(BASE); const c = document.createElement('canvas'); CARD.render(c, cur.env, cardOpts(scale)); return new File([await canvasBlob(c)], `${S.slug(cur.env.metadata.title)}-card${scale > 1 ? '@2x' : ''}.png`, { type: 'image/png' }); };
    $('dlCard').onclick = async () => { if (!(await shareOk())) return; const f = await cardFile(1); download(f, f.name); };
    $('dlCardHi').onclick = async () => { if (!(await shareOk())) return; const f = await cardFile(2); download(f, f.name); };
    $('shareCard').onclick = async () => { if (!(await shareOk())) return; const f = await cardFile(1); navigator.share({ files: [f], title: cur.env.metadata.title, text: link && link.url ? link.url : '' }).catch(() => {}); };
    document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (!g) return; if (g.dataset.go === 'json') $('dlJson').click(); else $('export').scrollIntoView({ behavior: 'smooth' }); });
    // import
    const drop = $('drop');
    drop.onclick = () => $('impFile').click(); drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('impFile').click(); } };
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); openFile(e.dataTransfer.files[0]).catch(er => fail(er)); };
    $('impFile').onchange = e => { openFile(e.target.files[0]).catch(er => fail(er)); e.target.value = ''; };
    $('impGo').onclick = () => openText($('impPaste').value).catch(er => fail(er));
    $('scanStart').onclick = startScan; $('scanStop').onclick = stopScan; $('scanImg').onchange = e => { if (e.target.files[0]) scanImage(e.target.files[0]); e.target.value = ''; };
    // export
    const shareOk = async () => cur && cur.valid && !!(await guardGo('share', cur.env.recipe.configuration));
    $('dlJson').onclick = async () => (await shareOk()) && download(jsonBlob(S.forFile(cur.env)), S.fileName(cur.env));
    $('zWavs').onchange = async e => { zWavs = await pickWavs(e.target.files); renderExport(); };
    $('zAudio').onchange = async e => { zAudio = await pickAudio(e.target.files); renderExport(); };
    ['zHub', 'zArt'].forEach(id => $(id).onchange = renderExport);
    if ($('toWs')) $('toWs').onclick = () => cur && cur.env && cur.env.recipe && cur.env.recipe.configuration ? toWorkshop(cur.env, 'bench') : toast('make a recipe in 01 first');
    $('dlZip').onclick = async () => { if (!(await shareOk())) return; const b = $('dlZip'); b.disabled = true; try { const z = await buildZip(); download(z.blob, z.name); toast(`downloaded ${z.name} (${kb(z.blob.size)})`); } catch (e) { toast(e.message); } b.disabled = false; };
    // mine
    $('mineList').onclick = e => { const b = e.target.closest('[data-m]'); if (b) mineAction(b.dataset.m, b.dataset.id); };
    $('backupAll').onclick = backupAll;
    $('restoreFile').onchange = e => { const f = e.target.files[0]; if (f) restore(f).catch(er => toast('couldn\'t restore: ' + er.message)); e.target.value = ''; };
    $('incClose').onclick = () => { $('incoming').hidden = true; };
  }

  // ------------------------------------------------------------ arrivals: share links and the FX Maker
  async function arrivals() {
    const hash = location.hash, q = new URLSearchParams(location.search);
    const pay = S.payloadFrom(hash);
    if (pay) {
      history.replaceState(null, '', location.pathname + location.search); // the payload doesn't stay in the address bar or history
      $('incoming').hidden = false;
      try { showImport(await S.decodePayload(pay), { origin: 'link' }, $('incBody')); }
      catch (e) { fail(e, $('incBody')); }
      $('incoming').scrollIntoView({ block: 'start' });
      return;
    }
    if (q.get('from') === 'chain') {
      // the Signal Chain Designer (forge 2.5) hands over a checked config plus its words, same tab, nothing in the URL
      history.replaceState(null, '', location.pathname);
      let h = null; try { h = JSON.parse(sessionStorage.getItem('nd-chain-to-share') || 'null'); sessionStorage.removeItem('nd-chain-to-share'); } catch (_) {}
      if (h && h.config && Array.isArray(h.config.presets)) {
        setSource({ tool: 'config', configuration: h.config, label: 'signal chain designer' }, { radio: 'config' });
        if (!$('fTitle').value) $('fTitle').value = String(h.title || '').slice(0, 60);
        if (!$('fDesc').value) $('fDesc').value = String(h.description || '').slice(0, 400);
        if (!$('fGenre').value) $('fGenre').value = String(h.genre || '').slice(0, 32);
        if (!$('fHandle').value && h.handle) $('fHandle').value = String(h.handle).slice(0, 200);
        if (!$('fShake').value && h.shake) $('fShake').value = String(h.shake).slice(0, 200);
        rebuild(); $('create').scrollIntoView({ block: 'start' });
        toast('your signal chain is loaded as a config. add your creator name to make the card and link.');
      }
      return;
    }
    if (q.get('from') === 'fxmaker') {
      const s = S.parseFxMakerLink(hash);
      history.replaceState(null, '', location.pathname);
      if (s) {
        let origin = null; try { origin = JSON.parse(sessionStorage.getItem('nd-share-fxm-origin') || 'null'); } catch (_) {}
        if (origin) {
          sessionStorage.removeItem('nd-share-fxm-origin');
          let o = null; try { o = S.normalize(origin, CAT).env; } catch (_) {}
          if (o) {
            const mine = LS.get(o.id) && LS.get(o.id).origin === 'mine';
            const c = await ask('is this based on a recipe?', `<p>you opened <b>${esc(o.metadata.title)}</b> by ${esc(o.metadata.creator || 'unknown')} in the FX Maker before coming back.</p>`, [[mine ? 'yes, update my recipe' : (S.canRemix(o) ? 'yes, make it a variation' : 'no remixing allowed: start fresh'), 'y', 'o'], ['no, it\'s a new recipe', 'n']]);
            if (c === 'y' && mine) { resetBench(); editing = o.id; fillForm(o); setSource(s, { radio: 'fxmaker' }); }
            else if (c === 'y' && S.canRemix(o)) { startVariation(o); setSource(s, { radio: 'fxmaker' }); }
            else setSource(s, { radio: 'fxmaker' });
          } else setSource(s, { radio: 'fxmaker' });
        } else setSource(s, { radio: 'fxmaker' });
      }
      const go = q.get('do');
      const target = { qr: 'card', export: 'export', save: 'create', variation: 'mine', import: 'import' }[go] || 'create';
      $(target).scrollIntoView({ block: 'start' });
      if (go === 'save' || go === 'qr' || go === 'export') { $('fTitle').focus({ preventScroll: go !== 'save' }); toast(go === 'save' ? 'add a name and your creator name, then save to my local recipes' : 'add a name and your creator name: the ' + (go === 'qr' ? 'qr card' : 'export') + ' is ready as soon as the recipe is valid'); }
      if (go === 'variation') toast('pick a saved recipe and press duplicate (or import one in 03) to make a variation');
    }
  }

  async function init() {
    wire(); renderMine(); scanFallbackNote(); $('cAccent').value = CARD.THEMES[card.theme].accent;
    CARD.loadFonts(BASE).then(renderCard);
    await loadCatalog();
    // the collection list needs the catalog
    if (CAT) { const packs = S.collectionPacks(CAT); $('packSel').innerHTML += packs.map((p, i) => `<option value="${i}">${esc(p.collection.name)} · ${esc(p.pack)}</option>`).join(''); $('packSel').onchange = e => { const p = packs[e.target.value]; if (!p) return; setSource({ tool: 'fxmaker', name: p.pack.toUpperCase().slice(0, 32), fx: p.fx, sounds: p.sounds }); if (!$('fTitle').value) { $('fTitle').value = p.pack.replace(/\b\w/g, c => c.toUpperCase()); rebuild(); } if (p.fx.some(x => !x)) toast('this pack has a slot the FX Maker doesn\'t include (e.g. a clean position 0). open it in the FX Maker to fill it.'); }; }
    if (!CAT) $('packSel').disabled = true;
    renderPreview();
    await arrivals();
    window.addEventListener('hashchange', () => { const p = S.payloadFrom(location.hash); if (p) arrivals(); });
  }
  window.__share = { get cur() { return cur; }, get link() { return link; }, setSource, openText, LS };
  init();
})();
