/* MY WORKSHOP · page
 * Needs: forge-core + stability-rules + stability-guard (NDForge, NDGuard), hub/guard-ui.js (NDGuardUI),
 * characters/library-core.js + data (NDVoice), forge/chain-core.js (NDChain), assistant/handoff.js,
 * workshop/workshop-core.js (NDWorkshop) and hub/workshop-save.js.
 * Hand-offs to the editors use sessionStorage in the same tab, never the URL:
 *   nd-workshop-to-forge → forge.html?from=workshop   nd-workshop-to-chain → chain.html?from=workshop
 *   nd-workshop-to-voice → characters.html?from=workshop   sample-forge.html?from=workshop#<id> (reads the store)
 */
(function () {
  'use strict';
  const W = window.NDWorkshop, S = W.store, G = window.NDGuard, GUI = window.NDGuardUI, F = window.NDForge, V = window.NDVoice, C = window.NDChain;
  const $ = id => document.getElementById(id), esc = GUI.esc;
  const KINDS = W.KINDS;
  let ALL = [], FAVS = [], CAT = null, CATMAP = null, libShown = 24;
  const st = { q: '', fkind: '', fcat: '', fstat: '', sort: 'modified', ftab: '', fq: '', fsort: 'at', ltab: 'presets', lq: '', lcoll: '' };
  try { Object.assign(st, JSON.parse(localStorage.getItem('nd-workshop-ui') || '{}')); } catch (_) {}
  const keepUi = () => { try { localStorage.setItem('nd-workshop-ui', JSON.stringify({ sort: st.sort, fsort: st.fsort, ltab: st.ltab })); } catch (_) {} };

  function toast(t) { const e = $('toast'); e.innerHTML = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3800); }
  const day = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const when = t => { const s = (Date.now() - Date.parse(t)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; if (s < 86400 * 7) return Math.round(s / 86400) + ' d ago'; return day(t); };
  const kb = n => n < 1024 ? n + ' bytes' : n < 1048576 ? Math.round(n / 1024) + ' kb' : (n / 1048576).toFixed(1) + ' MB';
  const slug = s => String(s || 'creation').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'creation';
  const badge = (o, label, sum) => `<span class="ndg-badge ${esc(o === 'unchecked' ? 'warning' : o)}" title="${esc(sum || '')}"><span aria-hidden="true">${o === 'pass' ? '●' : o === 'blocked' ? '■' : '▲'}</span>${esc((label || '').toLowerCase())}</span>`;
  function download(data, name, type) { const b = data instanceof Blob ? data : new Blob([data], { type: type || 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  const ask = (html, buttons) => GUI.modal(`${html}<div class="ndg-row">${buttons.map(([v, l, cls]) => `<button class="ndg-btn ${cls || ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`);
  // a small text prompt that returns the typed value (the shared modal closes on click, so read on input)
  function askText(title, value, max) {
    return new Promise(done => {
      let val = value || '';
      GUI.modal(`<h3>${esc(title)}</h3><input type="text" id="p2" maxlength="${max || 60}" value="${esc(val)}" class="ws-in"><div class="ndg-row"><button class="ndg-btn o" data-v="ok">ok</button><button class="ndg-btn" data-v="no">cancel</button></div>`).then(v => done(v === 'ok' ? val.trim() : null));
      // the modal is in the page as soon as GUI.modal() returns, so listen straight away (nothing typed is missed)
      const i = GUI.modal.last && GUI.modal.last.querySelector('#p2');
      if (i) { i.addEventListener('input', () => { val = i.value; }); i.addEventListener('keydown', e => { if (e.key === 'Enter') { val = i.value; const b = GUI.modal.last.querySelector('[data-v="ok"]'); if (b) b.click(); } }); requestAnimationFrame(() => { i.focus(); i.select(); }); }
    });
  }

  // ------------------------------------------------------------------ catalog (the hub's own presets and sounds)
  async function loadCatalog() {
    try {
      const r = await fetch('build.html', { cache: 'no-cache' }); if (!r.ok) throw new Error('http ' + r.status);
      const m = /<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(await r.text()); if (!m) throw new Error('no catalog');
      CAT = JSON.parse(m[1]);
      CATMAP = { fx: Object.fromEntries(CAT.fx.map(f => [f.id, f])), sounds: Object.fromEntries(CAT.sounds.map(s => [s.id, s])), coll: Object.fromEntries(CAT.collections.map(c => [c.id, c])) };
    } catch (_) { CAT = false; }
  }
  const collName = id => CATMAP && CATMAP.coll[id] ? CATMAP.coll[id].name : id;
  // resolve a collection member to something real (or null when it can't be found)
  function resolve(m) {
    if (m.type === 'creation') return ALL.find(c => c.id === m.ref) || null;
    if (m.type === 'preset') return CATMAP ? CATMAP.fx[m.ref] || null : { pending: true };
    if (m.type === 'sound') return CATMAP ? CATMAP.sounds[m.ref] || null : { pending: true };
    if (m.type === 'character') return V && V.get(m.ref) || null;
    if (m.type === 'chain') return C && C.EXAMPLES[m.ref] ? { name: C.EXAMPLES[m.ref].name } : null;
    return null;
  }

  // ------------------------------------------------------------------ data
  async function refresh() {
    ALL = await S.list(); FAVS = await S.favorites();
    renderAll();
  }
  function renderAll() { renderDevice(); renderRecent(); renderFilters(); renderCards(); renderFavs(); renderColls(); renderLib(); renderBring(); renderUndo(); }
  async function renderDevice() {
    const u = await S.usage();
    const n = u.count, warn = !u.persistent;
    $('device').className = 'device' + (warn ? ' warn' : '');
    $('device').innerHTML = warn
      ? `<b>⚠ this browser isn't keeping storage</b> (a private window, or storage is blocked). anything you save here disappears when the window closes. <a href="#backup">export a backup</a> before you leave.`
      : `<span class="dotlive" aria-hidden="true"></span><b>${n} creation${n === 1 ? '' : 's'}</b> · stored on <b>this device only</b> (in this browser) · ${kb(u.bytes)} · no account, no sync · <a href="#backup">back up or move it</a>`;
    $('usage').textContent = `${n} creation${n === 1 ? '' : 's'}, about ${kb(u.bytes)}${u.quota && u.quota.quota ? ` · this site may use up to ${kb(u.quota.quota)} here` : ''}${u.persisted ? ' · the browser has agreed to keep it' : ''}.`;
    $('where').textContent = warn ? 'in temporary memory only: this browser won\'t keep it. export before you close the window.' : 'in this browser\'s storage (IndexedDB), on this device. no account, nothing uploaded.';
    const pb = $('persistBtn'); if (pb) { pb.disabled = !!u.persisted || !(navigator.storage && navigator.storage.persist); pb.textContent = u.persisted ? 'the browser keeps it ✓' : 'ask the browser to keep it'; }
  }
  async function renderUndo() { const si = await S.snapshotInfo(); const b = $('undoBtn'); b.disabled = !si; b.title = si ? `from ${new Date(si.at).toLocaleString()} (${si.why}, ${si.count} creations)` : 'made automatically before every delete, import and restore'; b.textContent = si ? `restore the local backup (${si.why})` : 'restore the local backup'; }

  // ------------------------------------------------------------------ cards
  function haystack(c) { return [c.name, c.description, c.category, c.tags.join(' '), KINDS[c.kind].label, (c.compat.slots || []).join(' '), (c.compat.effects || []).flat().join(' '), c.source && c.source.original ? c.source.original.name : ''].join(' ').toLowerCase(); }
  function card(c, small) {
    const k = KINDS[c.kind], slots = (c.compat.slots || []).slice(0, 4);
    return `<article class="card ${small ? 'sm' : ''}" data-open="${esc(c.id)}" tabindex="0" aria-label="${esc(c.name)}, ${esc(k.label)}">
      <div class="ctop"><span class="glyph" aria-hidden="true">${k.glyph}</span><span class="kind">${esc(k.label)}</span><button class="star" data-fc="${esc(c.id)}" aria-pressed="${c.favorite}" aria-label="${c.favorite ? 'remove from' : 'add to'} favourites">${c.favorite ? '★' : '☆'}</button></div>
      <h3>${esc(c.name)}</h3>
      ${!small && c.description ? `<p class="desc">${esc(c.description.slice(0, 140))}${c.description.length > 140 ? '…' : ''}</p>` : ''}
      ${slots.length ? `<ol class="slots">${slots.map((s, i) => `<li><i>${i + 1}</i>${esc(s)}</li>`).join('')}</ol>` : ''}
      <div class="cfoot">${badge(c.compat.outcome, c.compat.label, c.compat.summary)}<span class="pill ${c.status}">${c.status}</span><span class="small">${esc(c.category)} · ${when(c.modified)}</span></div>
      ${small ? '' : `<div class="cacts"><button class="btn" data-open="${esc(c.id)}">open</button>${editorBtn(c)}<button class="ib" data-dupc="${esc(c.id)}" title="duplicate" aria-label="duplicate ${esc(c.name)}">⧉</button><button class="ib" data-expc="${esc(c.id)}" title="export" aria-label="export ${esc(c.name)}">↓</button><button class="ib bad" data-delc="${esc(c.id)}" title="delete" aria-label="delete ${esc(c.name)}">×</button></div>`}
    </article>`;
  }
  const EDITOR_LABEL = { forge: 'open in forge', chain: 'open in designer', characters: 'open in characters', 'sample-forge': 'open in sample forge', workshop: null };
  function editorBtn(c) { const k = KINDS[c.kind].editor, l = EDITOR_LABEL[k]; return l ? `<button class="btn v" data-edit="${esc(c.id)}">${esc(l)}</button>` : ''; }
  function renderRecent() {
    const r = ALL.slice(0, 10);
    $('recentList').innerHTML = r.length ? r.map(c => card(c, true)).join('') : `<div class="empty"><b>nothing yet.</b> save something with <b>save to my workshop</b> in the forge, the signal chain designer, ND FX Maker, the character library or sample forge, or duplicate a Nola Drift preset below. it appears here straight away.</div>`;
  }
  function renderFilters() {
    const k = $('fkind'), cats = [...new Set([...W.CATEGORIES, ...ALL.map(c => c.category)])].sort();
    if (k.options.length === 1) k.insertAdjacentHTML('beforeend', Object.entries(KINDS).map(([id, x]) => `<option value="${id}">${esc(x.glyph + ' ' + x.label)}</option>`).join(''));
    const fc = $('fcat'), cur = fc.value; fc.innerHTML = '<option value="">every category</option>' + cats.map(c => `<option${c === cur ? ' selected' : ''}>${esc(c)}</option>`).join('');
    k.value = st.fkind; $('fstat').value = st.fstat; $('sort').value = st.sort; $('q').value = st.q;
  }
  function filtered() {
    const q = st.q.toLowerCase().trim();
    let l = ALL.filter(c => (!st.fkind || c.kind === st.fkind) && (!st.fcat || c.category === st.fcat) && (!q || haystack(c).includes(q)));
    if (st.fstat === 'draft' || st.fstat === 'finished') l = l.filter(c => c.status === st.fstat);
    else if (st.fstat === 'fav') l = l.filter(c => c.favorite);
    else if (st.fstat) l = l.filter(c => c.compat.outcome === st.fstat);
    const by = { modified: (a, b) => b.modified.localeCompare(a.modified), created: (a, b) => b.created.localeCompare(a.created), name: (a, b) => a.name.localeCompare(b.name), kind: (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name) }[st.sort];
    return l.sort(by);
  }
  function renderCards() {
    const l = filtered();
    $('ccount').textContent = ALL.length ? `${l.length} of ${ALL.length}` : '';
    $('cards').innerHTML = l.length ? l.map(c => card(c)).join('') : ALL.length ? '<div class="empty">nothing matches. clear the search or the filters.</div>' : '<div class="empty">your creations will live here: each with its slots, its stability status, its versions and everything you can do with it.</div>';
  }

  // ------------------------------------------------------------------ favourites
  const FT = Object.assign({ '': 'all' }, W.FAV_TYPES);
  function favItems() {
    const own = ALL.filter(c => c.favorite).map(c => ({ key: 'creation:' + c.id, type: 'creation', ref: c.id, name: c.name, meta: { collection: KINDS[c.kind].label }, at: c.modified }));
    return [...FAVS, ...own];
  }
  function renderFavs() {
    const all = favItems();
    $('ftabs').innerHTML = Object.entries(FT).map(([k, l]) => { const n = k ? all.filter(f => f.type === k).length : all.length; return `<button class="chip" role="tab" data-ft="${k}" aria-selected="${st.ftab === k}">${esc(l)} <i>${n}</i></button>`; }).join('');
    const q = st.fq.toLowerCase();
    const l = all.filter(f => (!st.ftab || f.type === st.ftab) && (!q || (f.name + ' ' + (f.meta && (f.meta.collection + ' ' + f.meta.pack + ' ' + f.meta.family))).toLowerCase().includes(q)))
      .sort({ at: (a, b) => b.at.localeCompare(a.at), name: (a, b) => a.name.localeCompare(b.name), type: (a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name) }[st.fsort]);
    $('fsort').value = st.fsort;
    $('favList').innerHTML = l.length ? l.map(f => `<div class="fav"><span class="ft">${esc(W.FAV_TYPES[f.type])}</span><b>${esc(f.name)}</b><span class="small">${esc([f.meta && f.meta.collection, f.meta && f.meta.pack, f.meta && f.meta.family].filter(Boolean).join(' · '))}</span>
      <span class="facts">${favActions(f)}<button class="star" data-unfav="${esc(f.type)}|${esc(f.ref)}" aria-pressed="true" aria-label="remove ${esc(f.name)} from favourites">★</button></span></div>`).join('')
      : `<div class="empty">${all.length ? 'nothing matches.' : 'tap ☆ on anything in the library below, or on one of your creations, and it\'s kept here.'}</div>`;
  }
  function favActions(f) {
    if (f.type === 'preset') return `<button class="btn v" data-dupfx="${esc(f.ref)}">duplicate &amp; modify</button><a class="btn" href="chain.html#ndfx=${encodeURIComponent(f.ref)}">designer</a>`;
    if (f.type === 'sound') return f.meta && f.meta.url ? `<button class="ib" data-play="${esc(f.meta.url)}" aria-label="play ${esc(f.name)}">▶</button>` : (CATMAP && CATMAP.sounds[f.ref] ? `<button class="ib" data-play="${esc(CATMAP.sounds[f.ref].url)}" aria-label="play ${esc(f.name)}">▶</button>` : '');
    if (f.type === 'character') return `<a class="btn" href="characters.html#/c/${encodeURIComponent(f.ref)}">open</a>`;
    if (f.type === 'chain') return `<a class="btn" href="chain.html#ex=${encodeURIComponent(f.ref)}">open in designer</a>`;
    if (f.type === 'collection') return CATMAP && CATMAP.coll[f.ref] ? `<a class="btn" href="${esc(CATMAP.coll[f.ref].page)}">open</a>` : '';
    if (f.type === 'creation') return `<button class="btn" data-open="${esc(f.ref)}">open</button>`;
    return '';
  }

  // ------------------------------------------------------------------ my collections
  function renderColls() {
    const cs = ALL.filter(c => c.kind === 'collection');
    $('collList').innerHTML = cs.length ? cs.map(c => {
      const mem = c.payload.members, by = t => mem.filter(m => m.type === t || (t === 'preset' && m.type === 'creation')).length;
      return `<article class="card" data-open="${esc(c.id)}" tabindex="0"><div class="ctop"><span class="glyph">❖</span><span class="kind">collection · ${mem.length} member${mem.length === 1 ? '' : 's'}</span><button class="star" data-fc="${esc(c.id)}" aria-pressed="${c.favorite}" aria-label="favourite">${c.favorite ? '★' : '☆'}</button></div><h3>${esc(c.name)}</h3>${c.description ? `<p class="desc">${esc(c.description.slice(0, 120))}</p>` : ''}
        <p class="small">${by('preset')} preset${by('preset') === 1 ? '' : 's'} / creations · ${by('sound')} sound${by('sound') === 1 ? '' : 's'}${by('character') ? ' · ' + by('character') + ' characters' : ''}</p>
        <div class="cfoot">${badge(c.compat.outcome, c.compat.label, c.compat.summary)}<span class="small">${when(c.modified)}</span></div>
        <div class="cacts"><button class="btn" data-open="${esc(c.id)}">open</button><button class="ib" data-renc="${esc(c.id)}" title="rename" aria-label="rename">✎</button><button class="ib" data-dupc="${esc(c.id)}" title="duplicate" aria-label="duplicate">⧉</button><button class="ib" data-expc="${esc(c.id)}" title="export" aria-label="export">↓</button><button class="ib bad" data-delc="${esc(c.id)}" title="delete" aria-label="delete">×</button></div></article>`;
    }).join('') : '<div class="empty">no collections yet. make one, then add presets, your own creations and sounds from the library or from a creation\'s page.</div>';
  }
  async function newCollection(first) {
    const name = await askText('name your collection', '', W.LIM.name); if (!name) return null;
    const c = await S.save({ kind: 'collection', name, category: 'other', payload: { members: first ? [first] : [] } }, { resolve });
    toast(`collection “${esc(c.name)}” created`); return c;
  }
  async function addToCollection(member) {
    const cs = ALL.filter(c => c.kind === 'collection');
    const v = await GUI.modal(`<h3>add “${esc(member.name)}” to…</h3><div class="ndg-row" style="flex-direction:column;align-items:stretch">${cs.map(c => `<button class="ndg-btn" data-v="${esc(c.id)}">❖ ${esc(c.name)} <small>(${c.payload.members.length})</small></button>`).join('')}<button class="ndg-btn v" data-v="__new">+ a new collection</button><button class="ndg-btn" data-v="no">cancel</button></div>`);
    if (!v || v === 'no') return;
    if (v === '__new') return newCollection(member);
    const c = await S.get(v); if (!c) return;
    if (c.payload.members.some(m => m.type === member.type && m.ref === member.ref)) return toast('it\'s already in that collection');
    c.payload.members.push(member);
    try { await S.save(c, { expect: c.modified, resolve }); toast(`added to “${esc(c.name)}”`); } catch (e) { toast(esc(e.message)); }
  }

  // ------------------------------------------------------------------ library
  const LT = { presets: 'fx presets', sounds: 'sounds', characters: 'vocal characters', chains: 'example chains', collections: 'collections' };
  function renderLib() {
    $('ltabs').innerHTML = Object.entries(LT).map(([k, l]) => `<button class="chip" role="tab" data-lt="${k}" aria-selected="${st.ltab === k}">${esc(l)}</button>`).join('');
    const box = $('libList'), q = st.lq.toLowerCase();
    const lc = $('lcoll');
    if (CAT && lc.options.length === 1) lc.insertAdjacentHTML('beforeend', CAT.collections.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join(''));
    lc.hidden = !(st.ltab === 'presets' || st.ltab === 'sounds');
    const fav = (t, r) => FAVS.some(f => f.type === t && f.ref === r);
    const star = (t, r, info) => `<button class="star" data-fav="${t}|${esc(r)}" data-info="${esc(JSON.stringify(info))}" aria-pressed="${fav(t, r)}" aria-label="${fav(t, r) ? 'remove from' : 'add to'} favourites">${fav(t, r) ? '★' : '☆'}</button>`;
    let items = [];
    if (st.ltab === 'presets' || st.ltab === 'sounds' || st.ltab === 'collections') {
      if (CAT === null) { box.innerHTML = '<p class="small">loading the library…</p>'; return; }
      if (CAT === false) { box.innerHTML = '<p class="small">the hub library loads on the live site (it couldn\'t be fetched here).</p>'; return; }
    }
    if (st.ltab === 'presets') items = CAT.fx.filter(f => (!st.lcoll || f.c === st.lcoll) && (!q || (f.name + ' ' + f.pack + ' ' + collName(f.c) + ' ' + (f.desc || '') + ' ' + f.chain.join(' ')).toLowerCase().includes(q))).map(f => {
      const okList = !(f.bad && f.bad.length);
      return `<div class="li"><div class="lhead">${star('preset', f.id, { name: f.name, collection: collName(f.c), pack: f.pack })}<b>${esc(f.name)}</b></div><span class="small">${esc(collName(f.c))} · ${esc(f.pack)}</span><span class="chain">${esc(f.chain.join(' → '))}</span>${f.desc ? `<p class="desc">${esc(f.desc)}</p>` : ''}
        <div class="lacts">${okList ? `<button class="btn v" data-dupfx="${esc(f.id)}">duplicate &amp; modify</button>` : '<span class="small">can\'t be edited (uses a block outside the guide)</span>'}<button class="ib" data-addm="preset|${esc(f.id)}|${esc(f.name)}" title="add to a collection" aria-label="add ${esc(f.name)} to a collection">❖</button></div></div>`;
    });
    if (st.ltab === 'sounds') items = CAT.sounds.filter(s => (!st.lcoll || s.c === st.lcoll) && (!q || (s.name + ' ' + s.pack + ' ' + collName(s.c)).toLowerCase().includes(q))).map(s => `<div class="li"><div class="lhead">${star('sound', s.id, { name: s.name, collection: collName(s.c), pack: s.pack, url: s.url })}<b>${esc(s.name)}</b></div><span class="small">${esc(collName(s.c))} · ${esc(s.pack)} · ${s.dur}s · ${kb(s.bytes)}</span>
      <div class="lacts"><button class="ib" data-play="${esc(s.url)}" aria-label="play ${esc(s.name)}">▶</button><button class="ib" data-addm="sound|${esc(s.id)}|${esc(s.name)}" title="add to a collection" aria-label="add ${esc(s.name)} to a collection">❖</button></div></div>`);
    if (st.ltab === 'characters' && V) items = V.characters.filter(c => !q || (c.name + ' ' + c.tagline + ' ' + (c.traits || []).join(' ') + ' ' + (c.genres || []).join(' ')).toLowerCase().includes(q)).map(c => { const fam = V.families.find(f => f.id === c.family); return `<div class="li"><div class="lhead">${star('character', c.id, { name: c.name, family: fam ? fam.name : '' })}<b>${esc(c.name)}</b></div><span class="small">${esc(fam ? fam.name : '')} · ${esc(c.difficulty)}</span><p class="desc">${esc(c.tagline)}</p>
      <div class="lacts"><a class="btn" href="characters.html#/c/${encodeURIComponent(c.id)}">open</a><button class="btn v" data-dupvc="${esc(c.id)}">save a copy to modify</button><button class="ib" data-addm="character|${esc(c.id)}|${esc(c.name)}" title="add to a collection" aria-label="add ${esc(c.name)} to a collection">❖</button></div></div>`; });
    if (st.ltab === 'chains' && C) items = Object.entries(C.EXAMPLES).filter(([, x]) => !q || (x.name + ' ' + x.description).toLowerCase().includes(q)).map(([k, x]) => `<div class="li"><div class="lhead">${star('chain', k, { name: x.name })}<b>${esc(x.name)}</b></div><p class="desc">${esc(x.description)}</p>
      <div class="lacts"><a class="btn" href="chain.html#ex=${encodeURIComponent(k)}">open in designer</a><button class="btn v" data-dupch="${esc(k)}">duplicate &amp; modify</button></div></div>`);
    if (st.ltab === 'collections') items = CAT.collections.filter(c => !q || c.name.toLowerCase().includes(q)).map(c => `<div class="li"><div class="lhead">${star('collection', c.id, { name: c.name })}<b>${esc(c.glyph || '')} ${esc(c.name)}</b></div><span class="small">${CAT.fx.filter(f => f.c === c.id).length} effects · ${CAT.sounds.filter(s => s.c === c.id).length} sounds</span><div class="lacts"><a class="btn" href="${esc(c.page)}">open</a></div></div>`);
    box.innerHTML = items.length ? items.slice(0, libShown).join('') + (items.length > libShown ? `<div class="more"><button class="btn" data-a="libmore">show more (${items.length - libShown})</button></div>` : '') : '<div class="empty">nothing matches.</div>';
  }

  // ------------------------------------------------------------------ duplicate & modify
  async function dupPreset(id) {
    if (!CATMAP) return toast('the library hasn\'t loaded yet');
    const f = CATMAP.fx[id]; if (!f) return toast('that preset isn\'t available');
    const preset = Object.assign({}, F.clone(f.preset), { comment: (f.preset.comment || f.desc || '').slice(0, F.COMMENT_MAX) });
    const s = preset.list.findIndex(x => x.effect === 'SAMPLE'); if (s >= 0 && !preset.trigger) preset.trigger = { row: s };
    const name = await askText(`name your version of “${f.name}”`, `${f.name} (my version)`, W.LIM.name); if (!name) return;
    const c = await S.save({ kind: 'preset', name, description: `my version of ${f.name} from ${collName(f.c)} (${f.pack}).`, category: guessCat(f.c), status: 'draft', payload: { preset },
      source: { kind: 'duplicate', original: { id: f.id, name: f.name, collection: collName(f.c), pack: f.pack, kind: 'nola-drift preset' } } }, { revision: 'original copy', note: 'as duplicated from ' + f.name });
    toast(`duplicated “${esc(f.name)}”. the original Nola Drift preset is unchanged.`);
    openDrawer(c.id, 'edit');
  }
  async function dupCharacter(id) {
    const ch = V && V.get(id); if (!ch) return;
    const name = await askText(`name your copy of ${ch.name}`, `${ch.name} (my version)`, W.LIM.name); if (!name) return;
    const c = await S.save({ kind: 'character', name, description: ch.tagline, category: 'vocal character', payload: { character: Object.assign(F.clone(ch), { kind: 'custom', name }) },
      source: { kind: 'duplicate', original: { id: ch.id, name: ch.name, collection: 'Vocal Character Library', kind: 'vocal character' } } }, { revision: 'original copy' });
    toast(`saved a copy of ${esc(ch.name)}. the library character is unchanged.`); openDrawer(c.id);
  }
  async function dupChain(key) {
    const ch = C && C.example(key); if (!ch) return;
    const name = await askText('name your version of this chain', `${ch.name} (my version)`, W.LIM.name); if (!name) return;
    ch.name = name;
    const c = await S.save({ kind: 'signal-chain', name, description: ch.description, category: 'experimental', payload: { chain: C.toRecipe(ch) }, source: { kind: 'duplicate', original: { id: key, name: C.EXAMPLES[key].name, collection: 'Signal Chain Designer examples', kind: 'example chain' } } }, { revision: 'original copy' });
    toast('duplicated. the example is unchanged.'); openDrawer(c.id);
  }
  const guessCat = cid => ({ nola: 'witch house', witch: 'witch house', medieval: 'gothic', lofi: 'lo-fi', industrial: 'industrial', dreameater: 'dream', house: 'house & techno', techno: 'house & techno', djbooth: 'dj tools', hiphop: 'hip-hop', dnb: 'drum & bass', lands: 'gothic', blood: 'gothic' }[cid] || 'other');

  // ------------------------------------------------------------------ drawer (a creation's own page)
  let cur = null, curTab = 'overview', editP = null;
  async function openDrawer(id, tab) {
    const c = await S.get(id); if (!c) return toast('that creation no longer exists');
    cur = c; curTab = tab || 'overview'; editP = null;
    if (location.hash !== '#c=' + id) history.replaceState(null, '', '#c=' + encodeURIComponent(id));
    const d = $('drawer'); d.hidden = false; document.body.classList.add('noscroll');
    renderDrawer();
    setTimeout(() => { const h = $('dTitle'); if (h) h.focus(); }, 20);
  }
  function closeDrawer() { $('drawer').hidden = true; document.body.classList.remove('noscroll'); cur = null; history.replaceState(null, '', location.pathname + location.search); }
  function tabs() {
    const t = [['overview', 'overview'], ['preview', 'preview']];
    if (cur.kind === 'preset') t.splice(1, 0, ['edit', 'edit parameters']);
    if (cur.kind === 'collection') t.splice(1, 1, ['members', 'members']);
    if (cur.kind === 'performance') t.splice(1, 0, ['perform', 'performance notes']);
    t.push(['versions', `versions (${cur.versions.length})`]);
    return t;
  }
  function renderDrawer() {
    const c = cur, k = KINDS[c.kind];
    const t = tabs(); if (!t.some(x => x[0] === curTab)) curTab = 'overview';
    $('dpanel').innerHTML = `<div class="dhead"><div><div class="eyebrow">${k.glyph} ${esc(k.label)} · ${esc(c.status)}</div><h2 id="dTitle" tabindex="-1">${esc(c.name)}</h2></div><button class="ib x" data-a="close" aria-label="close">×</button></div>
      <div class="dtabs" role="tablist">${t.map(([id, l]) => `<button role="tab" data-tab="${id}" aria-selected="${curTab === id}">${esc(l)}</button>`).join('')}</div>
      <div class="dbody" id="dbody">${({ overview, preview, edit: editView, members, perform, versions }[curTab])()}</div>`;
    afterDrawer();
  }
  function srcLine(c) {
    const s = c.source || {};
    if (s.original && s.original.name) return `duplicated from <b>${esc(s.original.name)}</b>${s.original.collection ? ` (${esc(s.original.collection)}${s.original.pack ? ' · ' + esc(s.original.pack) : ''})` : ''}. the original is unchanged.`;
    if (s.kind === 'duplicate') return `a copy of “${esc(s.title || '?')}”`;
    if (s.kind === 'tool') return `saved from ${esc(s.tool || 'a hub tool')}${s.title ? ' · ' + esc(s.title) : ''}`;
    if (s.kind === 'import') return `imported${s.note ? ' · ' + esc(s.note) : ''}`;
    return 'made in my workshop';
  }
  function overview() {
    const c = cur, cfg = W.configOf(c), rep = cfg ? G.check(cfg) : null;
    return `<div class="dgrid"><div>
      <label class="lab" for="eName">name</label><input type="text" id="eName" maxlength="${W.LIM.name}" value="${esc(c.name)}">
      <label class="lab" for="eDesc">description</label><textarea id="eDesc" maxlength="${W.LIM.description}" rows="3">${esc(c.description)}</textarea>
      <div class="two"><div><label class="lab" for="eCat">category</label><input type="text" id="eCat" list="catlist" maxlength="${W.LIM.category}" value="${esc(c.category)}"><datalist id="catlist">${W.CATEGORIES.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div><label class="lab" for="eTags">tags <span class="small">(comma separated)</span></label><input type="text" id="eTags" value="${esc(c.tags.join(', '))}"></div></div>
      <label class="lab">status</label><div class="seg"><label><input type="radio" name="eSt" value="draft" ${c.status === 'draft' ? 'checked' : ''}> draft</label><label><input type="radio" name="eSt" value="finished" ${c.status === 'finished' ? 'checked' : ''} ${c.compat.outcome === 'blocked' ? 'disabled' : ''}> finished${c.compat.outcome === 'blocked' ? ' <span class="small">(blocked: fix it first)</span>' : ''}</label></div>
      ${c.demoted ? `<p class="warnline">moved back to draft: ${esc(c.demoted)}</p>` : ''}
      <div class="row"><button class="btn o" data-a="savemeta">save details</button></div>
      <dl class="kv">
        <dt>created</dt><dd>${day(c.created)}</dd><dt>last modified</dt><dd>${new Date(c.modified).toLocaleString()}</dd>
        <dt>kind</dt><dd>${esc(KINDS[c.kind].label)} <span class="small">${esc(KINDS[c.kind].blurb)}</span></dd>
        <dt>origin</dt><dd>${srcLine(c)}</dd>
        <dt>fx slots</dt><dd>${(c.compat.slots || []).length ? `<ol class="slots">${c.compat.slots.map((s, i) => `<li><i>${i + 1}</i>${esc(s)}</li>`).join('')}</ol>` : '—'}</dd>
        <dt>compatibility</dt><dd>EP-2350 · ${cfg ? (cfg.samples ? 'custom sounds (1.wav–4.wav)' : 'the mic\'s built-in sounds') : c.kind === 'samples' ? 'white-button sounds' : 'members are checked when you build a pack'} · <b>not hardware-tested</b> unless you've played it${c.reviewed ? ` · reviewed (${esc(c.reviewed.mode)}) on ${day(c.reviewed.at)}` : ''}</dd>
      </dl></div>
      <div>${rep ? GUI.panel(rep, { rulesLink: '#guard' }) : `<div class="ndg-panel ${c.compat.outcome === 'blocked' ? 'blocked' : 'pass'}">${badge(c.compat.outcome, c.compat.label)}<p class="ndg-sum">${esc(c.compat.summary || '')}</p>${(c.compat.issues || []).length ? `<ul class="ndg-list">${c.compat.issues.map(i => `<li class="${i.severity}">${esc(i.msg)}</li>`).join('')}</ul>` : ''}</div>`}
        <div class="acts">${actions(c)}</div></div></div>`;
  }
  function actions(c) {
    const cfg = W.configOf(c), a = [];
    const k = KINDS[c.kind].editor;
    if (EDITOR_LABEL[k]) a.push(`<button class="btn v" data-edit="${esc(c.id)}">${esc(EDITOR_LABEL[k])} →</button>`);
    if (c.kind === 'preset') a.push(`<button class="btn" data-a="toforge">open in the forge</button><button class="btn" data-a="tochain">open in the signal chain designer</button>`);
    if (c.payload && c.payload.fxmaker) a.push(`<a class="btn" href="build.html#${esc(c.payload.fxmaker)}">open in ND FX Maker</a>`);
    if (cfg || c.kind === 'samples') a.push(`<button class="btn o" data-a="install">send to installation assistant →</button>`);
    if (cfg) a.push(`<button class="btn" data-a="cfgjson">config.json ↓</button><button class="btn" data-a="zip">pack zip ↓</button>`);
    if (c.kind === 'preset') a.push(`<button class="btn" data-a="fxjson">effect .json ↓</button>`);
    if (c.kind === 'samples') a.push(`<button class="btn" data-a="wavzip">1–4.wav zip ↓</button>`);
    if (c.kind === 'collection') a.push(`<button class="btn o" data-a="buildpack">build a pack from it…</button>`);
    if (cfg && c.kind !== 'performance') a.push(`<button class="btn" data-a="toperf">make a performance setup</button>`);
    a.push(`<button class="btn" data-a="addcoll">add to a collection</button><button class="btn" data-a="dupe">duplicate</button><button class="btn" data-a="export1">export (.ndworkshop.json)</button><button class="btn bad" data-a="delete">delete</button>`);
    return a.join('');
  }
  function flow(p) {
    if (!p || !Array.isArray(p.list)) return '';
    const mods = ['handle', 'shake', 'lfo'].filter(k => p[k]).map(k => { const m = p[k]; if (m.target === 'lfo') return `<li><b>${k}</b> → lfo speed ${m.depth > 0 ? '+' : ''}${m.depth}</li>`; const b = p.list[m.row]; return `<li><b>${k}</b> → ${esc(b ? b.effect : '?')} ${esc(m.param)} ${k === 'lfo' ? '±' + m.depth + ' · ' + esc(m.shape) + ' ' + m.speed : (m.depth > 0 ? '+' : '') + m.depth}</li>`; }).join('');
    return `<div class="flow">${p.list.map(x => `<span class="blk">${esc(x.effect)}<small>${Object.entries(x).filter(([k]) => k !== 'effect').map(([k, v]) => `${esc(k)} ${esc(v)}`).join(' · ')}</small></span>`).join('<span class="arr" aria-hidden="true">→</span>')}</div>${mods ? `<ul class="mods">${mods}</ul>` : ''}`;
  }
  function preview() {
    const c = cur, cfg = W.configOf(c);
    if (c.kind === 'samples') return `<ol class="sounds">${c.payload.sounds.map((s, i) => s ? `<li><i>${i + 1}.wav</i><b>${esc(s.name)}</b> <span class="small">${esc(s.mode)}${s.bytes ? ' · ' + kb(s.bytes.length) : s.url ? ' · hub sound' : ' · missing'}</span>${s.bytes || s.url ? `<button class="ib" data-playi="${i}" aria-label="play ${esc(s.name)}">▶</button>` : ''}</li>` : `<li><i>${i + 1}.wav</i>empty</li>`).join('')}</ol>`;
    if (c.kind === 'collection') return members();
    if (!cfg) return '<p class="small">nothing to preview.</p>';
    return `${cfg.presets.map((p, i) => `<div class="pv"><h4>slot 0${i + 1} · ${esc(p.name)}</h4>${p.comment ? `<p class="small">${esc(p.comment)}</p>` : ''}${flow(p)}${c.kind === 'performance' && c.payload.notes[i] ? `<p class="perfnote">✦ ${esc(c.payload.notes[i])}</p>` : ''}</div>`).join('')}
      <details class="more"><summary>config.json</summary><pre class="code">${esc(F.serialize(cfg))}</pre></details>`;
  }
  // ---- parameter editor for a modified preset: documented ranges only, live stability guard
  function editView() {
    const p = editP || (editP = F.clone(cur.payload.preset));
    const R = F.REGISTRY;
    const rows = p.list.map((b, r) => {
      const reg = R[b.effect]; if (!reg) return `<div class="eb"><b>${esc(b.effect)}</b> <span class="small">not an EP-2350 block</span></div>`;
      const ps = Object.entries(reg.params).filter(([k]) => k in b || !reg.sample);
      return `<div class="eb"><div class="ebh"><b>${r} · ${esc(b.effect)}</b><span class="small">${esc(reg.desc)}</span></div>${ps.length ? ps.map(([k, pr]) => { const v = k in b ? b[k] : pr.def; return `<label class="sl"><span>${esc(pr.label)}</span><input type="range" min="${pr.min}" max="${pr.max}" step="${pr.step}" value="${v}" data-p="${r}|${esc(k)}" aria-label="${esc(b.effect + ' ' + pr.label)}"><output>${v}${pr.unit ? ' ' + pr.unit : ''}</output></label>`; }).join('') : '<span class="small">no settings (a clean sample)</span>'}</div>`;
    }).join('');
    const mods = ['handle', 'shake', 'lfo'].filter(k => p[k] && !('target' in p[k])).map(k => { const m = p[k], b = p.list[m.row], pr = b && R[b.effect] && R[b.effect].params[m.param]; if (!pr) return ''; const span = pr.max - pr.min; return `<label class="sl"><span>${k} depth → ${esc(b.effect)} ${esc(m.param)}</span><input type="range" min="${k === 'lfo' ? 0 : -span}" max="${span}" step="${pr.step}" value="${m.depth}" data-m="${k}" aria-label="${k} depth"><output>${m.depth}</output></label>`; }).join('');
    return `<p class="small">every slider stops at the range the EP-2350 guide documents. the stability guard checks the whole preset as you move them (feedback, gain, combined modulation). nothing is saved until you press save: the version you started from stays in the history.</p>
      <div class="editor">${rows}${mods ? `<div class="eb"><div class="ebh"><b>modulation</b><span class="small">handle, shake and lfo depth</span></div>${mods}</div>` : ''}</div>
      <div id="liveGuard"></div>
      <div class="row"><button class="btn o" data-a="savepreset">save changes</button><button class="btn" data-a="revertpreset">discard changes</button><input type="text" id="revLabel" maxlength="40" placeholder="name this version (optional)" class="ws-in" style="max-width:260px"></div>`;
  }
  let live = null;
  function members() {
    const c = cur, mem = c.payload.members;
    return `<p class="small">${mem.length} member${mem.length === 1 ? '' : 's'} · up to four presets and four sounds can become an installable pack (build a pack, in overview).</p>
      <ol class="mem">${mem.map((m, i) => { const r = resolve(m); const ok = !!r; let gb = ''; if (r && (m.type === 'preset' || m.type === 'creation')) { const cfg = m.type === 'preset' ? (r.preset ? G.wrapPreset(r.preset) : null) : W.configOf(r); if (cfg) { const rp = G.check(cfg); gb = badge(rp.outcome, rp.label, rp.summary); } }
        return `<li class="${ok ? '' : 'broken'}"><span class="ft">${esc(m.type)}</span><b>${esc(m.name || m.ref)}</b> ${ok ? gb : '<span class="ndg-badge blocked">■ missing</span>'} ${m.type === 'sound' && r && r.url ? `<button class="ib" data-play="${esc(r.url)}" aria-label="play">▶</button>` : ''}
        <span class="macts"><button class="ib" data-mm="${i}|-1" ${i ? '' : 'disabled'} aria-label="move up">↑</button><button class="ib" data-mm="${i}|1" ${i < mem.length - 1 ? '' : 'disabled'} aria-label="move down">↓</button><button class="ib bad" data-mr="${i}" aria-label="remove ${esc(m.name || m.ref)}">×</button></span></li>`; }).join('') || '<li class="empty">empty. add things from the library (❖ button) or from your creations.</li>'}</ol>
      <div class="addm"><label class="lab" for="addFrom">add one of your creations</label><div class="row"><select id="addFrom" class="ws-in"><option value="">choose…</option>${ALL.filter(x => x.id !== c.id && x.kind !== 'collection').map(x => `<option value="${esc(x.id)}">${esc(KINDS[x.kind].glyph + ' ' + x.name)}</option>`).join('')}</select><button class="btn" data-a="addcreation">add</button></div>
      <p class="small">nola drift presets, sounds and characters: use ❖ in the <a href="#library" data-a="close">library</a>.</p></div>`;
  }
  function perform() {
    const c = cur, cfg = c.payload.config;
    return `<p class="small">how you play it: a note per orange-button slot (what to do with the handle, when to shake) and a note for the whole set.</p>
      ${cfg.presets.map((p, i) => `<label class="lab" for="pn${i}">slot 0${i + 1} · ${esc(p.name)}</label><textarea id="pn${i}" rows="2" maxlength="${W.LIM.notes}" data-pn="${i}">${esc(c.payload.notes[i] || '')}</textarea>`).join('')}
      <label class="lab" for="pset">set note</label><textarea id="pset" rows="3" maxlength="${W.LIM.description}">${esc(c.payload.set || '')}</textarea>
      <div class="row"><button class="btn o" data-a="saveperf">save notes</button></div>`;
  }
  function versions() {
    const c = cur, vs = c.versions.slice().reverse();
    return `<p class="small">a version is kept every time this creation changes (the newest ${W.LIM.unnamed} automatic ones) and whenever you name one (up to ${W.LIM.versions - W.LIM.unnamed}). ${c.kind === 'samples' ? 'versions of a sample set keep names and play modes, not the audio, so storage stays small.' : ''}</p>
      <div class="row"><input type="text" id="vLabel" maxlength="40" placeholder="name for a revision of the current state" class="ws-in" style="max-width:320px"><button class="btn v" data-a="saverev">save a named revision</button></div>
      <ol class="vers"><li class="now"><b>current</b> · ${new Date(c.modified).toLocaleString()}</li>${vs.map(v => `<li><div><b>${v.label ? esc(v.label) : 'autosaved'}</b> · ${new Date(v.at).toLocaleString()}${v.name && v.name !== c.name ? ` · was called “${esc(v.name)}”` : ''}${v.note ? `<span class="small">${esc(v.note)}</span>` : ''}</div>
        <span class="vacts"><button class="btn" data-vcmp="${esc(v.id)}">compare with current</button><button class="btn" data-vres="${esc(v.id)}">restore</button><button class="ib" data-vren="${esc(v.id)}" title="name it" aria-label="name this version">✎</button></span></li>`).join('') || '<li class="empty">no earlier versions yet.</li>'}</ol>
      <div id="vdiff"></div>`;
  }
  function afterDrawer() {
    if (curTab === 'edit' && cur.kind === 'preset') {
      live = GUI.live($('liveGuard'), { immediate: true, onRepair: x => { editP = x.config.presets[0]; delete editP.pos; renderDrawer(); toast('repair applied to the sliders. save to keep it.'); } });
      live.now(G.wrapPreset(editP, cur.name.toUpperCase().slice(0, 32)));
    }
    const r = document.querySelector('#dbody [data-ndg-repair]');
    if (r && curTab === 'overview') r.onclick = async () => {
      const cfg = W.configOf(cur), x = await GUI.repairDialog(cfg); if (!x) return;
      const c = cur, p = F.clone(c.payload);
      if (c.kind === 'fx-config' || c.kind === 'performance') { p.config = x.config; delete p.forge; }
      else if (c.kind === 'preset') { p.preset = x.config.presets[0]; delete p.preset.pos; }
      else if (c.kind === 'character') { p.character.presets = p.character.presets.map((q, i) => Object.assign({}, q, x.config.presets[i])); }
      else return toast('open it in its editor to fix it: the editor shows every change before it loads.');
      try { await S.save(Object.assign({}, c, { payload: p }), { expect: c.modified, note: `stability guard repair: ${x.changes.length} change${x.changes.length === 1 ? '' : 's'}` }); toast('repaired. the previous state is in its version history.'); await reopen(); } catch (e) { toast(esc(e.message)); }
    };
  }
  async function reopen() { if (!cur) return; const c = await S.get(cur.id); if (c) { cur = c; renderDrawer(); } }

  // ------------------------------------------------------------------ drawer actions
  async function drawerAction(a) {
    const c = cur; if (!c) return;
    if (a === 'close') return closeDrawer();
    if (a === 'savemeta') {
      const status = (document.querySelector('[name=eSt]:checked') || {}).value || 'draft', cfg = W.configOf(c);
      let reviewed = c.reviewed;
      if (status === 'finished' && c.status !== 'finished') {
        if (cfg) { const g = await GUI.require(cfg, { action: 'save', onRepair: () => { const b = document.querySelector('#dbody [data-ndg-repair]'); if (b) b.click(); } }); if (!g.allowed) return; reviewed = g.mode !== 'normal' ? { mode: g.mode, at: new Date().toISOString(), rules: G.VERSION } : null; }
        else if (c.compat.outcome === 'blocked') return toast('it can\'t be finished while it\'s blocked');
      }
      try { await S.save(Object.assign({}, c, { name: $('eName').value, description: $('eDesc').value, category: $('eCat').value, tags: $('eTags').value.split(','), status, reviewed }), { expect: c.modified, resolve }); toast('saved'); await reopen(); } catch (e) { toast(esc(e.message)); }
      return;
    }
    if (a === 'savepreset') {
      const p = F.clone(cur.payload); p.preset = editP;
      try { await S.save(Object.assign({}, c, { payload: p, status: live && live.report && live.report.outcome === 'blocked' ? 'draft' : c.status }), { expect: c.modified, revision: ($('revLabel') || {}).value || null, note: 'edited parameters' }); editP = null; toast('saved. the previous version is in its history.'); await reopen(); } catch (e) { toast(esc(e.message)); }
      return;
    }
    if (a === 'revertpreset') { editP = null; return renderDrawer(); }
    if (a === 'saveperf') {
      const p = F.clone(c.payload); p.notes = [0, 1, 2, 3].map(i => ($('pn' + i) || {}).value || ''); p.set = $('pset').value;
      try { await S.save(Object.assign({}, c, { payload: p }), { expect: c.modified, note: 'performance notes' }); toast('notes saved'); await reopen(); } catch (e) { toast(esc(e.message)); }
      return;
    }
    if (a === 'saverev') { await S.saveRevision(c.id, $('vLabel').value || 'revision'); toast('revision saved'); return reopen(); }
    if (a === 'addcreation') {
      const id = $('addFrom').value; if (!id) return; const x = ALL.find(y => y.id === id);
      const p = F.clone(c.payload); if (p.members.some(m => m.type === 'creation' && m.ref === id)) return toast('already in this collection');
      p.members.push({ type: 'creation', ref: id, name: x.name });
      try { await S.save(Object.assign({}, c, { payload: p }), { expect: c.modified, resolve }); await reopen(); } catch (e) { toast(esc(e.message)); }
      return;
    }
    if (a === 'toforge' || a === 'tochain') return toEditor(c, a === 'toforge' ? 'forge' : 'chain');
    if (a === 'install') return install(c);
    if (a === 'cfgjson') { const cfg = W.configOf(c), g = await GUI.require(cfg, { action: 'export' }); if (g.allowed) download(F.serialize(cfg), 'config.json'); return; }
    if (a === 'fxjson') { const g = await GUI.require(c.payload.preset, { action: 'export' }); if (g.allowed) download(F.serialize(Object.assign({ pos: 0 }, c.payload.preset)), slug(c.name) + '.json'); return; }
    if (a === 'zip') return packZip(c);
    if (a === 'wavzip') { const files = await soundFiles(c.payload.sounds); if (files) download(new Blob([F.zip(files.map(f => [f.name, f.bytes]))], { type: 'application/zip' }), slug(c.name) + '-sounds.zip'); return; }
    if (a === 'buildpack') return buildPack(c);
    if (a === 'toperf') { const cfg = W.configOf(c); const p = await S.save({ kind: 'performance', name: `${c.name} · live`, description: c.description, category: 'live performance', payload: { config: cfg, notes: ['', '', '', ''], set: '' }, source: { kind: 'duplicate', ref: c.id, title: c.name, original: c.source && c.source.original } }); toast('performance setup made'); return openDrawer(p.id, 'perform'); }
    if (a === 'addcoll') return addToCollection({ type: 'creation', ref: c.id, name: c.name });
    if (a === 'dupe') { const d = await S.duplicate(c.id); toast(`duplicated as “${esc(d.name)}”`); return openDrawer(d.id); }
    if (a === 'export1') { download(await S.exportText([c.id], `One creation from My Workshop: ${c.name}.`), slug(c.name) + '.ndworkshop.json'); return; }
    if (a === 'delete') return del(c.id);
  }
  async function del(id) {
    const c = await S.get(id); if (!c) return;
    const v = await ask(`<h3>delete “${esc(c.name)}”?</h3><p>it's removed from your workshop, with its ${c.versions.length} earlier version${c.versions.length === 1 ? '' : 's'}. a local backup is made first, so <b>restore the local backup</b> (in backup &amp; restore) can bring it back until your next delete or import.</p>`, [['go', 'delete it', 'o'], ['no', 'keep it']]);
    if (v !== 'go') return;
    await S.remove(id); if (cur && cur.id === id) closeDrawer();
    toast(`deleted “${esc(c.name)}” · <button class="linkbtn" data-a="undo">undo</button>`);
  }

  // ------------------------------------------------------------------ editors, install, export
  function toEditor(c, which) {
    const k = which || KINDS[c.kind].editor, set = (key, v) => { try { sessionStorage.setItem(key, JSON.stringify(v)); return true; } catch (_) { toast('this browser blocked the hand-off. export it and import it in the tool.'); return false; } };
    NDWorkshopSave.setEditing({ id: c.id, tool: k, modified: c.modified });
    if (k === 'forge') {
      if (c.kind === 'fx-config' && c.payload.forge) { if (set('nd-workshop-to-forge', { name: c.name, pack: c.payload.forge })) location.href = 'forge.html?from=workshop'; return; }
      const text = c.kind === 'preset' ? F.serialize(Object.assign({ pos: 0 }, c.payload.preset)) : F.serialize(W.configOf(c));
      if (set('nd-workshop-to-forge', { name: c.name, text })) location.href = 'forge.html?from=workshop'; return;
    }
    if (k === 'chain') {
      const text = c.kind === 'signal-chain' ? JSON.stringify({ format: 'nd-signal-chain', schemaVersion: 1, chains: [c.payload.chain] }) : F.serialize(Object.assign({ pos: 0 }, c.payload.preset));
      if (set('nd-workshop-to-chain', { name: c.name, text })) location.href = 'chain.html?from=workshop'; return;
    }
    if (k === 'characters') { if (set('nd-workshop-to-voice', { name: c.name, text: JSON.stringify(V.envelope(Object.assign({}, c.payload.character, { name: c.name }))) })) location.href = 'characters.html?from=workshop'; return; }
    if (k === 'sample-forge') { location.href = 'sample-forge.html?from=workshop#' + encodeURIComponent(c.id); return; }
    toast('this one is edited here in my workshop');
  }
  async function soundFiles(sounds) {
    try {
      return await Promise.all(sounds.map(async (s, i) => {
        if (!s) throw new Error(`sound ${i + 1} is empty`);
        if (s.bytes) return { name: `${i + 1}.wav`, bytes: s.bytes };
        if (s.url) { const r = await fetch(s.url); if (!r.ok) throw new Error(`couldn't fetch ${s.name}`); return { name: `${i + 1}.wav`, bytes: new Uint8Array(await r.arrayBuffer()) }; }
        throw new Error(`${s.name || 'sound ' + (i + 1)} has no audio stored`);
      }));
    } catch (e) { toast(esc(e.message)); return null; }
  }
  function readme(c, cfg) {
    const L = [`MY WORKSHOP · ${c.name}`, 'from My Workshop on the Nola Drift FX-MIC hub: https://fx.noladrift.com/workshop.html', ''];
    if (c.description) L.push(c.description, '');
    L.push('INSTALL', '1. connect the FX-MIC with USB-C; the "fx-mic disk" drive appears. back up what is on it first.', `2. copy config.json${cfg.samples ? ' and 1.wav-4.wav' : ''} to the ROOT of the drive, then eject.`, '', 'ORANGE BUTTON:');
    cfg.presets.forEach((p, i) => { L.push(`  ${i + 1}. ${p.name}: ${p.list.map(x => x.effect).join(' -> ')}`); if (c.kind === 'performance' && c.payload.notes[i]) L.push('     perform: ' + c.payload.notes[i]); });
    if (c.kind === 'performance' && c.payload.set) L.push('', 'SET NOTE: ' + c.payload.set);
    L.push('', 'checked by the FX Stability Guard (rules ' + G.VERSION + '). software checks the file, not the sound: keep the volume down the first time.', 'unofficial fan project. EP-2350 and FX-MIC are products of teenage engineering.', '');
    return L.join('\n');
  }
  async function cfgFiles(c, cfg) {
    const enc = new TextEncoder(), files = [{ name: 'config.json', bytes: enc.encode(F.serialize(cfg)) }];
    if (cfg.samples) {
      if (!c.payload.sounds || c.payload.sounds.length !== 4) { toast('this configuration uses custom sounds, but they aren\'t stored with it. open it in its editor to add them.'); return null; }
      const w = await soundFiles(c.payload.sounds); if (!w) return null; files.push(...w);
    }
    return files;
  }
  async function install(c) {
    const cfg = W.configOf(c), enc = new TextEncoder();
    if (c.kind === 'samples') {
      const v = W.checkSounds(c.payload.sounds); if (!v.ok) return toast(esc(v.problems[0]));
      const files = await soundFiles(c.payload.sounds); if (!files) return;
      await NDHandoff.put({ source: 'sampleforge', name: c.name, folder: slug(c.name).toUpperCase().replace(/-/g, '_'), files, meta: { from: 'my workshop' } });
      location.href = 'index.html?assist=handoff#assistant'; return;
    }
    const g = await GUI.require(cfg, { action: 'install' }); if (!g.allowed) return;
    const files = await cfgFiles(c, cfg); if (!files) return;
    files.push({ name: 'README.txt', bytes: enc.encode(readme(c, cfg)) });
    try { await NDHandoff.put({ source: 'workshop', name: cfg.name, folder: slug(c.name).toUpperCase().replace(/-/g, '_'), files, guardAck: g.mode !== 'normal', meta: { presets: cfg.presets.map(p => p.name), from: 'my workshop' } }); location.href = 'index.html?assist=handoff#assistant'; }
    catch (e) { toast('couldn\'t hand it over: ' + esc(e.message)); }
  }
  async function packZip(c) {
    const cfg = W.configOf(c), g = await GUI.require(cfg, { action: 'export' }); if (!g.allowed) return;
    const files = await cfgFiles(c, cfg); if (!files) return;
    const dir = slug(c.name).toUpperCase().replace(/-/g, '_');
    download(new Blob([F.zip([...files.map(f => [dir + '/' + f.name, f.bytes]), [dir + '/README.txt', new TextEncoder().encode(readme(c, cfg))]])], { type: 'application/zip' }), dir + '.zip');
  }
  // a collection with 1–4 presets (and 0 or 4 sounds) becomes one installable pack
  function packFrom(c) {
    const presets = [], sounds = [], skipped = [];
    for (const m of c.payload.members) {
      const r = resolve(m); if (!r) { skipped.push(`${m.name || m.ref} (missing)`); continue; }
      if (m.type === 'preset') presets.push({ name: r.name, preset: Object.assign({}, F.clone(r.preset), { name: r.preset.name }) });
      else if (m.type === 'creation') {
        if (r.kind === 'preset') presets.push({ name: r.name, preset: F.clone(r.payload.preset) });
        else if (r.kind === 'signal-chain' && r.payload.chain.ep2350Preset) presets.push({ name: r.name, preset: F.clone(r.payload.chain.ep2350Preset) });
        else if (r.kind === 'samples') r.payload.sounds.forEach(s => s && sounds.push(s));
        else skipped.push(`${r.name} (a whole pack: install it on its own)`);
      } else if (m.type === 'sound') sounds.push({ name: r.name, mode: r.mode || 'oneshot', url: r.url, size: r.bytes });
      else skipped.push(`${m.name || m.ref} (${m.type}: not part of a pack)`);
    }
    return { presets, sounds, skipped };
  }
  async function buildPack(c) {
    const { presets, sounds, skipped } = packFrom(c);
    if (!presets.length) return toast('add at least one preset (a Nola Drift preset, a modified preset or a signal chain) first');
    if (presets.length > 4) return toast(`a pack holds four presets: this collection has ${presets.length}. make a smaller collection (duplicate it and remove some).`);
    if (sounds.length && sounds.length !== 4) return toast(`a pack takes exactly four sounds (or none, for the mic's built-in sounds): this has ${sounds.length}`);
    const name = (c.name.toUpperCase().replace(/[^\x20-\x7E]/g, '').slice(0, 32).trim() || 'MY COLLECTION');
    const cfg = { name, presets: [0, 1, 2, 3].map(i => { const p = presets[i]; if (!p) return { pos: i, name: 'CLEAN SIGNAL', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } }; const q = Object.assign({ pos: i }, p.preset); q.pos = i; q.name = F.ascii(q.name || p.name, F.PRESET_NAME_MAX).toUpperCase() || 'SLOT 0' + (i + 1); const s = q.list.findIndex(x => x.effect === 'SAMPLE'); if (s >= 0) q.trigger = { row: s }; else delete q.trigger; return q; }) };
    if (sounds.length === 4) cfg.samples = sounds.map((s, i) => ({ pos: i, file: `${i + 1}.wav`, playmode: s.mode || 'oneshot' }));
    const rep = G.check(cfg);
    const v = await GUI.modal(`<h3>build a pack from “${esc(c.name)}”</h3><p>${presets.length} preset${presets.length > 1 ? 's' : ''}${presets.length < 4 ? `, slots ${presets.length + 1}–4 a clean voice` : ''} · ${sounds.length ? 'four sounds' : 'the mic\'s built-in sounds'}.${skipped.length ? ` left out: ${esc(skipped.join(', '))}.` : ''}</p>${GUI.panel(rep, { repair: false, compact: true, profile: false })}
      <div class="ndg-row"><button class="ndg-btn o" data-v="save">save it as a creation</button><button class="ndg-btn" data-v="zip">download the zip</button><button class="ndg-btn" data-v="asst">send to installation assistant</button><button class="ndg-btn" data-v="no">cancel</button></div>`);
    if (!v || v === 'no') return;
    const tmp = { kind: 'fx-config', name: c.name, payload: { config: cfg, sounds: sounds.length === 4 ? sounds : undefined } };
    if (v === 'save') { const n = await S.save(Object.assign({}, tmp, { description: `built from my collection “${c.name}”.`, category: c.category, source: { kind: 'duplicate', ref: c.id, title: c.name } })); toast('saved as a creation'); return openDrawer(n.id); }
    const g = await GUI.require(cfg, { action: v === 'asst' ? 'install' : 'collection' }); if (!g.allowed) return;
    if (v === 'zip') return packZip(Object.assign({ id: 'tmp', description: '' }, tmp));
    const files = await cfgFiles(tmp, cfg); if (!files) return;
    files.push({ name: 'README.txt', bytes: new TextEncoder().encode(readme(Object.assign({ description: '' }, tmp), cfg)) });
    try { await NDHandoff.put({ source: 'workshop', name: cfg.name, folder: name.replace(/[^A-Z0-9]+/g, '_'), files, guardAck: g.mode !== 'normal', meta: { presets: cfg.presets.map(p => p.name), from: 'my workshop collection' } }); location.href = 'index.html?assist=handoff#assistant'; }
    catch (e) { toast('couldn\'t hand it over: ' + esc(e.message)); }
  }

  // ------------------------------------------------------------------ compare versions
  function showCompare(vid) {
    const v = cur.versions.find(x => x.id === vid); if (!v) return;
    const d = W.compare(cur.kind, v.payload, cur.payload), meta = [];
    if (v.name && v.name !== cur.name) meta.push({ what: 'name', before: v.name, after: cur.name });
    if (v.description !== cur.description) meta.push({ what: 'description', before: v.description || '—', after: cur.description || '—' });
    const rows = [...meta, ...d];
    let gb = '';
    try { const ca = W.configOf(Object.assign({}, cur, { payload: v.payload })), cb = W.configOf(cur); if (ca && cb) { const a = G.check(ca), b = G.check(cb); gb = `<p class="small">stability then: ${badge(a.outcome, a.label)} · now: ${badge(b.outcome, b.label)}</p>`; } } catch (_) {}
    $('vdiff').innerHTML = `<h4>${v.label ? esc(v.label) : 'autosaved'} (${new Date(v.at).toLocaleString()}) → current</h4>${gb}${rows.length ? `<table class="ndg-diff"><thead><tr><th>what</th><th>then</th><th>now</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.what)}</td><td><s>${esc(r.before === undefined ? '—' : r.before)}</s></td><td><ins>${esc(r.after === undefined ? '—' : r.after)}</ins></td></tr>`).join('')}</tbody></table>` : '<p class="small">no differences.</p>'}`;
    $('vdiff').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ------------------------------------------------------------------ bring in from tools
  const sources = () => {
    const out = [];
    try { const j = JSON.parse(localStorage.getItem('nd-forge-builds-v1') || 'null'); if (j && Array.isArray(j.builds)) out.push({ id: 'forge', label: 'ND Custom FX Forge · my builds', items: j.builds.map(b => ({ ref: b.id, name: b.name, make: () => ({ kind: 'fx-config', name: b.name, category: 'other', payload: { config: JSON.parse(F.serialize(F.buildConfig(b.pack))), forge: b.pack }, source: { kind: 'tool', tool: 'forge', ref: b.id, title: 'my builds' } }) })) }); } catch (_) {}
    try { const j = JSON.parse(localStorage.getItem('nd-chains-v1') || 'null'), list = j && (Array.isArray(j.chains) ? j.chains : Array.isArray(j) ? j : null); if (list && C) out.push({ id: 'chain', label: 'Signal Chain Designer · my signal chains', items: list.map(ch => ({ ref: ch.savedId || ch.id || ch.name, name: ch.name || 'untitled chain', make: () => ({ kind: 'signal-chain', name: ch.name || 'untitled chain', description: ch.description || '', category: 'experimental', payload: { chain: C.toRecipe(F.clone(ch)) }, source: { kind: 'tool', tool: 'chain', ref: ch.savedId || ch.id || ch.name, title: 'my signal chains' } }) })) }); } catch (_) {}
    try { const j = JSON.parse(localStorage.getItem('nd-share-recipes') || '{}'); if (Array.isArray(j.items) && j.items.length) out.push({ id: 'share', label: 'FX Share Studio · my local recipes', items: j.items.filter(x => x.env && x.env.recipe && x.env.recipe.configuration).map(x => ({ ref: x.id, name: (x.env.metadata && x.env.metadata.title) || 'recipe', make: () => ({ kind: 'fx-config', name: (x.env.metadata && x.env.metadata.title) || 'recipe', description: (x.env.metadata && x.env.metadata.description) || '', category: (x.env.metadata && x.env.metadata.genre) || 'other', payload: { config: x.env.recipe.configuration }, source: { kind: 'tool', tool: 'share', ref: x.id, title: 'local recipes' } }) })) }); } catch (_) {}
    return out;
  };
  let voiceRecs = null;
  async function loadVoice() {
    if (voiceRecs || !window.indexedDB) return voiceRecs;
    try { voiceRecs = await new Promise((ok, no) => { const r = indexedDB.open('nd-voice', 1); r.onupgradeneeded = () => r.result.createObjectStore('chars', { keyPath: 'uid' }); r.onsuccess = () => { const t = r.result.transaction('chars', 'readonly').objectStore('chars').getAll(); t.onsuccess = () => ok(t.result || []); t.onerror = () => no(t.error); }; r.onerror = () => no(r.error); }); } catch (_) { voiceRecs = []; }
    return voiceRecs;
  }
  function renderBring() {
    const src = sources();
    if (voiceRecs && voiceRecs.length && V) src.push({ id: 'characters', label: 'Vocal Character Library · my characters', items: voiceRecs.map(r => ({ ref: r.uid, name: r.name, make: () => { const x = V.importText(JSON.stringify(r.envelope)); if (!x.characters.length) throw new Error(x.problems[0] || 'unreadable'); return { kind: 'character', name: r.name, category: 'vocal character', payload: { character: x.characters[0] }, source: { kind: 'tool', tool: 'characters', ref: r.uid, title: 'my characters' } }; } })) });
    const have = new Set(ALL.filter(c => c.source && c.source.kind === 'tool' && c.source.ref).map(c => c.source.tool + '|' + c.source.ref));
    bringSrc = src;
    $('bringList').innerHTML = src.length ? src.map(s => { const fresh = s.items.filter(i => !have.has(s.id + '|' + i.ref)); return `<div class="panel"><div class="pb"><b>${esc(s.label)}</b><p class="small">${s.items.length} saved in that tool${s.items.length ? ` · ${fresh.length} not in your workshop yet` : ''}</p>${fresh.length ? `<ul class="small bl">${fresh.slice(0, 6).map(i => `<li>${esc(i.name)}</li>`).join('')}${fresh.length > 6 ? `<li>…and ${fresh.length - 6} more</li>` : ''}</ul><button class="btn v" data-bring="${esc(s.id)}">bring in ${fresh.length}</button>` : '<p class="small">✓ all of them are here</p>'}</div></div>`; }).join('')
      : '<div class="empty">nothing saved in the other tools on this browser yet. when there is (forge builds, signal chains, characters, share recipes), it shows up here to copy in.</div>';
  }
  let bringSrc = [];
  async function bring(id) {
    const s = bringSrc.find(x => x.id === id); if (!s) return;
    const have = new Set(ALL.filter(c => c.source && c.source.kind === 'tool').map(c => c.source.tool + '|' + c.source.ref));
    let n = 0; const bad = [];
    for (const i of s.items) { if (have.has(s.id + '|' + i.ref)) continue; try { await S.save(i.make()); n++; } catch (e) { bad.push(`${i.name}: ${e.message}`); } }
    toast(`brought in ${n}${bad.length ? ` · ${bad.length} couldn't be read (${esc(bad[0])})` : ''}. the originals stay in their tool.`);
  }

  // ------------------------------------------------------------------ import / restore
  let impMode = 'merge';
  async function importFile(file) {
    if (!file) return;
    let parsed;
    try { parsed = S.readText(await file.text(), { resolve }); } catch (e) { $('impResult').innerHTML = `<div class="ndg-panel blocked"><b>nothing was imported</b><p>${esc(e.message)}</p></div>`; $('backup').scrollIntoView({ behavior: 'smooth' }); return; }
    const n = parsed.creations.length, rej = parsed.rejected, out = { pass: 0, warning: 0, blocked: 0 };
    parsed.creations.forEach(c => { out[c.compat.outcome] = (out[c.compat.outcome] || 0) + 1; });
    const dupes = parsed.creations.filter(c => ALL.some(x => x.id === c.id)).length;
    const info = `<p><b>${esc(file.name)}</b>${parsed.exported ? ' · exported ' + esc(day(parsed.exported)) : ''}: ${n} creation${n === 1 ? '' : 's'} readable${rej.length ? `, <b style="color:#ff8a7d">${rej.length} left out</b>` : ''}${parsed.favorites.length ? `, ${parsed.favorites.length} favourites` : ''}.</p>
      <p class="small">checked again by the stability guard: ${out.pass} stable · ${out.warning || 0} review required · ${out.blocked || 0} blocked${parsed.creations.some(c => c.demoted) ? ' · some marked finished went back to draft because they no longer pass' : ''}. nothing is installable just because it was exported before.</p>
      ${rej.length ? `<ul class="ndg-list">${rej.map(r => `<li class="block"><b>${esc(r.name)}</b> ${esc(r.why)}</li>`).join('')}</ul>` : ''}`;
    if (!n) { $('impResult').innerHTML = `<div class="ndg-panel blocked">${info}<p>nothing to import.</p></div>`; return; }
    const replace = impMode === 'restore';
    const v = await GUI.modal(`<h3>${replace ? 'restore from this backup?' : 'import this backup?'}</h3>${info}${replace ? `<p>restoring <b>replaces your whole workshop</b> (${ALL.length} creation${ALL.length === 1 ? '' : 's'} now) with this file. a local backup of the current workshop is made first.</p>` : dupes ? `<p>${dupes} of these are already in your workshop.</p>` : ''}
      <div class="ndg-row">${replace ? '<button class="ndg-btn o" data-v="replace">replace my workshop</button>' : dupes ? '<button class="ndg-btn o" data-v="copy">import, keep both copies</button><button class="ndg-btn" data-v="replace1">import, replace mine</button><button class="ndg-btn" data-v="skip">import only new ones</button>' : '<button class="ndg-btn o" data-v="copy">import</button>'}<button class="ndg-btn" data-v="no">cancel</button></div>`);
    if (!v || v === 'no') return;
    try {
      const r = await S.importParsed(parsed, v === 'replace' ? { mode: 'replace' } : { onDuplicate: v === 'replace1' ? 'replace' : v === 'skip' ? 'skip' : 'copy' });
      $('impResult').innerHTML = `<div class="ndg-panel pass">${info}<p><b>done:</b> ${r.added} added${r.copies ? `, ${r.copies} kept as copies` : ''}${r.replaced ? `, ${r.replaced} replaced` : ''}${r.skipped ? `, ${r.skipped} skipped` : ''}. the previous state is the local backup.</p></div>`;
      toast('imported');
    } catch (e) { $('impResult').innerHTML = `<div class="ndg-panel blocked"><b>the import stopped</b><p>${esc(e.message)}. your workshop is unchanged except for anything listed as added; restore the local backup to go back.</p></div>`; }
  }

  // ------------------------------------------------------------------ guard section
  function renderGuardDocs() {
    const R = G.RULES, P = G.PROFILES;
    $('gver').textContent = `rules version ${R.VERSION}`;
    $('gprof').innerHTML = `<p><b>every configuration that leaves a tool passes the same validator</b>: saving as finished, exporting, sharing, packaging a collection and sending to the installation assistant. <span class="small">pass · review required · blocked</span></p>
      <p>stability profile: ${GUI.profileSwitch()}</p>${Object.entries(P).map(([k, p]) => `<p class="small"><b>${p.label}</b>: ${esc(p.blurb)}</p>`).join('')}
      <p class="small">no profile lifts a block. software checks the file, not the sound: only your mic can confirm how a preset behaves.</p>`;
    const L = R.LIMITS;
    $('glimits').innerHTML = `<table class="ndg-diff"><tbody>
      <tr><td>delay echo, worst case</td><td>≤ ${L.feedback.echo}</td><td class="why">confirmed unstable above</td></tr>
      <tr><td>delay echo + cross-feed</td><td>≤ ${L.feedback.loop}</td><td class="why">confirmed unstable above</td></tr>
      <tr><td>reverb time</td><td>≤ ${L.feedback.reverb}</td><td class="why">confirmed unstable above</td></tr>
      <tr><td>reverb wet level</td><td>≤ ${L.feedback.wet}</td><td class="why">confirmed unstable above</td></tr>
      <tr><td>distortion amount × mix</td><td>review above ${L.gain.driveProduct}</td><td class="why">most ever played</td></tr>
      <tr><td>distortion blocks</td><td>review above ${L.gain.distBlocks}</td><td class="why">none played stacked</td></tr>
      <tr><td>gain stages</td><td>review above ${L.gain.stages}</td><td class="why">published maximum</td></tr>
      <tr><td>EQ boost total</td><td>review above ${L.gain.eqBoost}</td><td class="why">published maximum 0.9</td></tr>
      <tr><td>chain length</td><td>review above ${L.chain.played}, blocked above ${L.chain.hard}</td><td class="why">published maximum 7</td></tr>
      <tr><td>lfo speed</td><td>${L.lfo.speedMin}–${L.lfo.speedMax}</td><td class="why">guide gives no range</td></tr></tbody></table>
      <p class="small">"worst case" means with the handle fully pushed, the shake at its peak and the lfo at its top, all at once.</p>`;
    $('grules').innerHTML = `<table class="ndg-diff rules"><thead><tr><th>rule</th><th>what it protects</th><th>severity</th><th>source · status</th></tr></thead><tbody>${R.RULES.map(r => `<tr><td><b>${esc(r.id)}</b><br><span class="why">${esc(r.component)}</span></td><td>${esc(r.explain)}<br><span class="why">→ ${esc(r.fix)}</span></td><td>${esc(r.severity)}${r.profile ? '<br><span class="why">' + esc(P[r.profile].label.toLowerCase()) + '</span>' : ''}</td><td class="why">${esc(r.source)}<br>${esc(r.verification)}</td></tr>`).join('')}</tbody></table>`;
    $('gunver').innerHTML = `<table class="ndg-diff"><tbody>${R.UNVERIFIED.map(u => `<tr><td><b>${esc(u.param)}</b></td><td>${esc(u.allowed)}</td><td class="why">${esc(u.why)}</td></tr>`).join('')}</tbody></table>`;
    $('glog').innerHTML = R.CHANGELOG.map(c => `<p><b>${esc(c.version)}</b> · ${esc(c.date)}</p><ul class="small">${c.changes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('');
  }

  // ------------------------------------------------------------------ events
  let audio = null;
  function play(src) { if (audio) { audio.pause(); if (audio.dataset.src === src) { audio = null; return; } } audio = new Audio(src); audio.dataset.src = src; audio.play().catch(() => toast('couldn\'t play that sound')); }
  document.addEventListener('click', async e => {
    const t = e.target, b = t.closest('button,a,[data-open]'); if (!b) return;
    const d = b.dataset;
    if (d.a === 'close' && b.tagName === 'A') { closeDrawer(); return; }
    if (d.fc) { e.stopPropagation(); const c = ALL.find(x => x.id === d.fc); await S.setFavoriteCreation(d.fc, !c.favorite); return; }
    if (d.fav) { e.stopPropagation(); const [ty, ref] = d.fav.split('|'); let info = {}; try { info = JSON.parse(d.info || '{}'); } catch (_) {} const on = await S.toggleFavorite(ty, ref, info); toast(on ? 'added to favourites' : 'removed from favourites'); return; }
    if (d.unfav) { const [ty, ref] = d.unfav.split('|'); if (ty === 'creation') await S.setFavoriteCreation(ref, false); else await S.toggleFavorite(ty, ref); return; }
    if (d.play) return play(d.play);
    if (d.playi && cur) { const s = cur.payload.sounds[+d.playi]; if (s.bytes) play(URL.createObjectURL(new Blob([s.bytes], { type: 'audio/wav' }))); else if (s.url) play(s.url); return; }
    if (d.dupfx) return dupPreset(d.dupfx);
    if (d.dupvc) return dupCharacter(d.dupvc);
    if (d.dupch) return dupChain(d.dupch);
    if (d.addm) { const [type, ref, ...nm] = d.addm.split('|'); return addToCollection({ type, ref, name: nm.join('|') }); }
    if (d.edit) { e.stopPropagation(); const c = await S.get(d.edit); if (c) toEditor(c); return; }
    if (d.dupc) { e.stopPropagation(); const n = await S.duplicate(d.dupc); toast(`duplicated as “${esc(n.name)}”`); return; }
    if (d.expc) { e.stopPropagation(); const c = ALL.find(x => x.id === d.expc); download(await S.exportText([c.id], `One creation from My Workshop: ${c.name}.`), slug(c.name) + '.ndworkshop.json'); return; }
    if (d.delc) { e.stopPropagation(); return del(d.delc); }
    if (d.renc) { e.stopPropagation(); const c = await S.get(d.renc); const n = await askText('rename', c.name, W.LIM.name); if (n) { await S.save(Object.assign({}, c, { name: n }), { expect: c.modified, resolve }); } return; }
    if (d.bring) return bring(d.bring);
    if (d.tab) { curTab = d.tab; return renderDrawer(); }
    if (d.vcmp) return showCompare(d.vcmp);
    if (d.vres) { const v = await ask('<h3>restore this version?</h3><p>the current state is kept as a version first, so you can come back to it.</p>', [['go', 'restore', 'o'], ['no', 'cancel']]); if (v === 'go') { await S.restoreVersion(cur.id, d.vres); toast('restored. what you had is now in the history.'); await reopen(); } return; }
    if (d.vren) { const v = cur.versions.find(x => x.id === d.vren); const n = await askText('name this version', v.label || '', 40); if (n !== null) { await S.renameVersion(cur.id, d.vren, n); await reopen(); } return; }
    if (d.mm && cur) { const [i, dir] = d.mm.split('|').map(Number); const p = F.clone(cur.payload), j = i + dir; [p.members[i], p.members[j]] = [p.members[j], p.members[i]]; await S.save(Object.assign({}, cur, { payload: p }), { expect: cur.modified, resolve }); return reopen(); }
    if (d.mr && cur) { const p = F.clone(cur.payload); p.members.splice(+d.mr, 1); await S.save(Object.assign({}, cur, { payload: p }), { expect: cur.modified, resolve }); return reopen(); }
    if (d.ft !== undefined) { st.ftab = d.ft; return renderFavs(); }
    if (d.lt) { st.ltab = d.lt; libShown = 24; keepUi(); return renderLib(); }
    if (d.a === 'libmore') { libShown += 48; return renderLib(); }
    if (d.a === 'newcoll') { const c = await newCollection(); if (c) openDrawer(c.id, 'members'); return; }
    if (d.a === 'import') { impMode = 'merge'; $('impfile').value = ''; return $('impfile').click(); }
    if (d.a === 'restore') { impMode = 'restore'; $('impfile').value = ''; return $('impfile').click(); }
    if (d.a === 'exportall') { download(await S.exportText(), `my-workshop-backup-${new Date().toISOString().slice(0, 10)}.ndworkshop.json`); return toast('backup saved. keep it somewhere safe; import it on another device to move your workshop.'); }
    if (d.a === 'undo') { const si = await S.snapshotInfo(); if (!si) return; const v = await ask(`<h3>restore the local backup?</h3><p>from ${esc(new Date(si.at).toLocaleString())} (${esc(si.why)}): ${si.count} creation${si.count === 1 ? '' : 's'}. your workshop as it is now becomes the new local backup.</p>`, [['go', 'restore', 'o'], ['no', 'cancel']]); if (v === 'go') { await S.restoreSnapshot(); toast('local backup restored'); } return; }
    if (d.a === 'persist') { try { const ok = await navigator.storage.persist(); toast(ok ? 'the browser agreed to keep your workshop' : 'the browser didn\'t agree (it decides by itself; exporting a backup is the sure way)'); } catch (_) { toast('this browser can\'t be asked'); } return renderDevice(); }
    if (d.open && !t.closest('.cacts button:not([data-open]), .star')) { e.preventDefault(); return openDrawer(d.open); }
    if (d.a && cur) return drawerAction(d.a);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('drawer').hidden && !document.querySelector('.ndg-modal,.ndw-modal')) closeDrawer();
    const c = e.target.closest && e.target.closest('article[data-open]'); if (c && (e.key === 'Enter' || e.key === ' ') && e.target === c) { e.preventDefault(); openDrawer(c.dataset.open); }
  });
  $('drawer').addEventListener('click', e => { if (e.target === $('drawer')) closeDrawer(); });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { st.q = t.value; return renderCards(); }
    if (t.id === 'fq') { st.fq = t.value; return renderFavs(); }
    if (t.id === 'lq') { st.lq = t.value; libShown = 24; return renderLib(); }
    if (t.dataset.p && editP) { const [r, k] = t.dataset.p.split('|'); const v = +t.value; editP.list[+r][k] = v; t.nextElementSibling.textContent = v; if (live) live.now(G.wrapPreset(editP, cur.name.toUpperCase().slice(0, 32))); }
    if (t.dataset.m && editP) { const v = +t.value; editP[t.dataset.m].depth = v; t.nextElementSibling.textContent = v; if (live) live.now(G.wrapPreset(editP, cur.name.toUpperCase().slice(0, 32))); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'fkind') { st.fkind = t.value; renderCards(); }
    if (t.id === 'fcat') { st.fcat = t.value; renderCards(); }
    if (t.id === 'fstat') { st.fstat = t.value; renderCards(); }
    if (t.id === 'sort') { st.sort = t.value; keepUi(); renderCards(); }
    if (t.id === 'fsort') { st.fsort = t.value; keepUi(); renderFavs(); }
    if (t.id === 'lcoll') { st.lcoll = t.value; libShown = 24; renderLib(); }
    if (t.id === 'impfile' && t.files[0]) importFile(t.files[0]);
  });
  const nt = document.querySelector('.navtoggle');
  if (nt) nt.onclick = () => { const o = nt.getAttribute('aria-expanded') !== 'true'; nt.setAttribute('aria-expanded', o); document.getElementById('topnav').classList.toggle('open', o); };
  addEventListener('nd-guard-profile', () => { if (cur) renderDrawer(); });

  // ------------------------------------------------------------------ boot
  async function route() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('c')) return openDrawer(h.get('c'));
    if (h.get('dup')) { history.replaceState(null, '', location.pathname); await loadCatalog.done; return dupPreset(h.get('dup')); }
  }
  addEventListener('hashchange', route);
  (async () => {
    renderGuardDocs();
    await S.ready();
    S.on(async (what) => { ALL = await S.list(); FAVS = await S.favorites(); renderAll(); if (cur && what !== 'fav') { const c = await S.get(cur.id); if (!c) closeDrawer(); else if (c.modified !== cur.modified && curTab !== 'edit') { cur = c; renderDrawer(); } } });
    await refresh();
    loadCatalog.done = loadCatalog().then(() => renderAll());
    loadVoice().then(() => renderBring());
    await route();
    window.__ws = { W, S, get all() { return ALL; }, get cur() { return cur; } };
  })().catch(e => { $('device').innerHTML = `<b>my workshop couldn't start:</b> ${esc(e.message)}`; });
})();
