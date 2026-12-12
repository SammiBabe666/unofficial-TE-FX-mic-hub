/* VOCAL CHARACTER LIBRARY · page
 * Views (hash routes): #/ library · #/c/<id> a character · #/x/<lead>/<other> a mashup ·
 * #/u/<uid> one of my characters · #/shared a character from a share link · #/mashup ·
 * #/create · #/mine · #/downloads. A share link (#voice=1.…) is read once and replaced by #/shared.
 * Everything that writes a preset goes through NDVoice (characters/library-core.js), which uses the
 * Forge's registry and validator. Nothing here invents a parameter.
 *
 * Storage (this browser only, nothing uploaded):
 *   IndexedDB "nd-voice" / "chars"      my saved characters (portable .ndvoice envelopes)
 *   localStorage "nd-voice-favs"        favourites   ("oracle", "u:<uid>")
 *   localStorage "nd-voice-recent"      recently opened (same keys, newest first)
 *   localStorage "nd-voice-filters"     the library's filters
 * Hand-offs: NDHandoff (IndexedDB) → index.html?assist=handoff#assistant · sessionStorage
 *   "nd-voice-to-forge" → forge.html?from=voice · ND FX Maker through characters/bridge.js (catalog ids,
 *   or sessionStorage "nd-voice-to-fxmaker" for a character that isn't saved as it is)
 */
(() => {
  'use strict';
  const V = window.NDVoice, F = window.NDForge, Q = window.NDQR, SOUNDS = window.ND_VOICE_SOUNDS || [];
  const $ = id => document.getElementById(id), view = $('view'), esc = V.esc;
  const HUE = fam => (V.family(fam) || { accent: 280 }).accent;
  const KIND = { REVERB: 'space', DELAY: 'space', DIST: 'character', LOWPASS: 'filter', HIGHPASS: 'filter', EQUALISER: 'filter', HARMONY: 'movement', RING: 'experimental', SSB: 'experimental', SAMPLE: 'source' };
  const ROLE_NUM = ['i', 'ii', 'iii', 'iv'];
  const today = () => new Date().toISOString().slice(0, 10);

  // ------------------------------------------------------------ small helpers
  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3400); }
  const LS = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } }
  };
  function download(name, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const href = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
  }
  const zipName = s => V.folderName(s).replace(/ /g, '_');
  const soundFor = ch => {
    if (!ch) return null;
    const id = ch.kind === 'library' ? ch.id : ch.base || (ch.recipe && (ch.recipe.base || (ch.recipe.mashup && ch.recipe.mashup[0]))) || (ch.mashup && ch.mashup[0]);
    return SOUNDS.find(s => s.id === id) || null;
  };
  const wavCache = new Map();
  async function wavs(sound) {
    if (wavCache.has(sound.id)) return wavCache.get(sound.id);
    const out = await Promise.all(sound.micReady.map(async p => { const r = await fetch(p); if (!r.ok) throw new Error('HTTP ' + r.status); return new Uint8Array(await r.arrayBuffer()); }));
    wavCache.set(sound.id, out); return out;
  }

  // ------------------------------------------------------------ storage
  const DB = (() => {
    let mem = null;
    const open = () => new Promise((ok, no) => { try { const r = indexedDB.open('nd-voice', 1); r.onupgradeneeded = () => r.result.createObjectStore('chars', { keyPath: 'uid' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
    const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('chars', mode), q = fn(t.objectStore('chars')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
    const fallback = () => { if (!mem) { mem = new Map(); DB.memoryOnly = true; } return mem; };
    return {
      memoryOnly: false,
      async all() { try { return (await tx('readonly', s => s.getAll())) || []; } catch (_) { return [...fallback().values()]; } },
      async put(rec) { try { await tx('readwrite', s => s.put(rec)); } catch (_) { fallback().set(rec.uid, rec); } return rec; },
      async del(uid) { try { await tx('readwrite', s => s.delete(uid)); } catch (_) { fallback().delete(uid); } }
    };
  })();
  let MINE = [];
  async function loadMine() { MINE = (await DB.all()).sort((a, b) => (b.updatedAt || b.savedAt || '').localeCompare(a.updatedAt || a.savedAt || '')); return MINE; }
  const uidNew = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function materialize(rec) {
    const r = V.importText(JSON.stringify(rec.envelope));
    if (!r.characters.length) throw new Error(r.problems.join('; ') || 'unreadable');
    return Object.assign(r.characters[0], { uid: rec.uid });
  }
  async function saveCharacter(ch, name, uid) {
    const now = new Date().toISOString();
    const keep = uid && MINE.find(m => m.uid === uid);
    const c = Object.assign({}, ch, { name: name || ch.name, updatedAt: keep ? now : null, createdAt: keep ? keep.savedAt : now, version: keep ? ((keep.envelope && keep.envelope.version) || 1) + 1 : 1 });
    if (c.recipe) c.recipe = Object.assign({}, c.recipe, { name: c.name });
    const rec = { uid: uid || uidNew(), name: c.name, savedAt: keep ? keep.savedAt : now, updatedAt: now, envelope: V.envelope(c) };
    await DB.put(rec); await loadMine();
    return rec;
  }
  const favs = () => LS.get('nd-voice-favs', []);
  const isFav = k => favs().includes(k);
  function toggleFav(k) { const f = favs(), i = f.indexOf(k); if (i >= 0) f.splice(i, 1); else f.unshift(k); LS.set('nd-voice-favs', f.slice(0, 500)); return i < 0; }
  function touchRecent(k) { const r = LS.get('nd-voice-recent', []).filter(x => x !== k); r.unshift(k); LS.set('nd-voice-recent', r.slice(0, 10)); }

  // ------------------------------------------------------------ pieces of markup
  const art = (ch, cls) => `<span class="${cls || 'art'}" aria-hidden="true">${V.artwork(ch, { title: false })}</span>`;
  const chips = (list, cls) => (list || []).map(x => `<span class="chip ${cls || ''}">${esc(x)}</span>`).join('');
  const famName = id => (V.family(id) || { name: id === 'custom' ? 'my own characters' : id }).name;
  function flow(p) { return `<div class="flow" aria-label="effect chain, in order">${p.list.map((b, i) => `${i ? '<i>→</i>' : ''}<span class="k-${KIND[b.effect]}">${esc(V.blockWord(b.effect))}</span>`).join('')}</div>`; }
  function modList(p) {
    const li = ['handle', 'shake', 'lfo'].map(k => { const w = V.modWords(p, k); return w ? `<li><b>${k}</b> ${esc(w)}</li>` : ''; }).join('');
    return li ? `<ul class="mods">${li}</ul>` : '';
  }
  function card(ch, key) {
    const k = key || ch.id;
    return `<div class="card" style="--h:${HUE(ch.family)}"><button class="fav" data-fav="${esc(k)}" aria-pressed="${isFav(k)}" aria-label="favourite ${esc(ch.name)}">${isFav(k) ? '★' : '☆'}</button>
      <a href="#/${k.startsWith('u:') ? 'u/' + k.slice(2) : 'c/' + k}" style="text-decoration:none;display:flex;flex-direction:column;flex:1">${art(ch)}<div class="body"><h3>${esc(ch.name)}</h3><p class="line">${esc(ch.tagline || '')}</p>
      <div class="meta">${chips((ch.traits || []).slice(0, 3), 't')}<span class="chip d-${esc(ch.difficulty)}">${esc(ch.difficulty)}</span></div></div></a></div>`;
  }
  function setNav(name) { document.querySelectorAll('[data-nav]').forEach(a => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); }

  // ------------------------------------------------------------ library
  const ALL_GENRES = [...new Set(V.characters.flatMap(c => c.genres))].sort();
  const ALL_TRAITS = [...new Set(V.characters.flatMap(c => c.traits))].sort();
  function libraryView() {
    setNav('library');
    const f = Object.assign({ q: '', family: '', genre: '', trait: '', difficulty: '', fav: false }, LS.get('nd-voice-filters', {}));
    const opt = (list, v, all) => `<option value="">${all}</option>` + list.map(x => `<option${x === v ? ' selected' : ''} value="${esc(x)}">${esc(x)}</option>`).join('');
    view.innerHTML = `<section aria-label="the library">
      <div class="toolbar">
        <div class="q"><label class="lab" for="fq">search characters</label><input type="search" id="fq" value="${esc(f.q)}" placeholder="name, mood, genre…" autocomplete="off"></div>
        <div><label class="lab" for="ffam">family</label><select id="ffam"><option value="">every family</option>${V.families.map(x => `<option value="${x.id}"${x.id === f.family ? ' selected' : ''}>${esc(x.short)}</option>`).join('')}</select></div>
        <div><label class="lab" for="fgen">genre</label><select id="fgen">${opt(ALL_GENRES, f.genre, 'every genre')}</select></div>
        <div><label class="lab" for="ftr">sonic personality</label><select id="ftr">${opt(ALL_TRAITS, f.trait, 'any personality')}</select></div>
        <div><label class="lab" for="fdif">difficulty</label><select id="fdif">${opt(V.DIFFICULTY, f.difficulty, 'any level')}</select></div>
        <div><button class="btn" id="ffav" aria-pressed="${f.fav}">★ favourites</button></div>
      </div>
      <div class="recent" id="recent" aria-label="recently opened"></div>
      <p class="count" id="count" role="status"></p>
      <div id="fams"></div>
    </section>`;
    const rec = LS.get('nd-voice-recent', []).map(k => k.startsWith('u:') ? null : V.get(k)).filter(Boolean);
    $('recent').innerHTML = rec.length ? `<span class="small" style="align-self:center">recent</span>` + rec.map(c => `<a href="#/c/${c.id}" style="--h:${HUE(c.family)}">${V.artwork(c, { title: false })}${esc(c.name)}</a>`).join('') : '';
    const draw = () => {
      const s = { q: $('fq').value.trim().toLowerCase(), family: $('ffam').value, genre: $('fgen').value, trait: $('ftr').value, difficulty: $('fdif').value, fav: $('ffav').getAttribute('aria-pressed') === 'true' };
      LS.set('nd-voice-filters', Object.assign({}, s, { q: $('fq').value }));
      const fv = favs();
      const match = c => (!s.q || [c.name, c.tagline, c.description, ...c.traits, ...c.genres].join(' ').toLowerCase().includes(s.q)) &&
        (!s.family || c.family === s.family) && (!s.genre || c.genres.includes(s.genre)) && (!s.trait || c.traits.includes(s.trait)) &&
        (!s.difficulty || c.difficulty === s.difficulty) && (!s.fav || fv.includes(c.id));
      let n = 0;
      $('fams').innerHTML = V.families.map((fam, i) => {
        const list = fam.characters.map(V.get).filter(match); n += list.length;
        if (!list.length) return '';
        return `<section class="fam" id="fam-${fam.id}" style="--h:${fam.accent}" aria-labelledby="fh-${fam.id}"><div class="famh"><div class="letter" aria-hidden="true">${String.fromCharCode(65 + i)}</div><div><h2 id="fh-${fam.id}">${esc(fam.name)}</h2><p class="theme">${esc(fam.theme)}</p><p>${esc(fam.description)}</p></div>
          <div class="fa"><button class="btn ghost" data-dlfam="${fam.id}">download family ↓</button></div></div><div class="famband"></div><div class="grid">${list.map(c => card(c)).join('')}</div></section>`;
      }).join('') || `<div class="empty">no character matches those filters. <button class="btn ghost" id="fclear">clear filters</button></div>`;
      $('count').textContent = n === V.characters.length ? `${n} characters in ${V.families.length} families · ${n * 4} presets` : `${n} of ${V.characters.length} characters`;
      const c = $('fclear'); if (c) c.onclick = () => { LS.set('nd-voice-filters', {}); libraryView(); };
    };
    ['fq', 'ffam', 'fgen', 'ftr', 'fdif'].forEach(id => $(id).addEventListener('input', draw));
    $('ffav').onclick = e => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); draw(); };
    draw();
  }

  // ------------------------------------------------------------ a character's profile
  // P: the open character. origin = stage "origin" with no edits; stage and settings are layered on top.
  let P = null;
  function openProfile(origin, ctx) {
    const st = { stage: 'origin', settings: Object.assign({}, V.DEFAULTS) };
    // a saved variation of a library character or mashup is reopened from its recipe, so it stays fully editable
    if (ctx.kind !== 'library' && origin.recipe && origin.matchesRecipe !== false) {
      try {
        const r = origin.recipe, base = r.mashup ? V.mashup(r.mashup[0], r.mashup[1]).character : V.get(r.base);
        if (base) { st.stage = r.stage || 'origin'; st.settings = V.cleanSettings(r.settings); origin = Object.assign({}, base, { name: origin.name, author: origin.author, uid: origin.uid, recipe: r }); }
      } catch (_) {}
    }
    P = Object.assign({ origin, ctx, level: 'beginner', withSounds: !!soundFor(origin) }, st);
    compute();
    if (ctx.key) touchRecent(ctx.key);
    renderProfile();
  }
  function compute() {
    let ch = P.origin, limits = [], changes = [[], [], [], []], ok = true;
    if (P.stage !== 'origin') { const e = V.evolve(ch, P.stage); if (e.ok) { ch = e.character; } else { ok = false; limits.push(...e.limits); } }
    if (!V.isDefault(P.settings)) {
      const r = V.customize(ch, P.settings);
      if (r.ok) { ch = r.character; changes = r.changes; limits.push(...r.limits); } else { ok = false; limits.push(...r.limits); }
    }
    ch = Object.assign({}, ch, { name: P.origin.name, stage: P.stage });
    const base = P.origin.recipe ? (P.origin.recipe.mashup ? { mashup: P.origin.recipe.mashup } : { base: P.origin.recipe.base }) : P.origin.kind === 'library' ? { base: P.origin.id } : P.origin.kind === 'mashup' ? { mashup: P.origin.mashup } : null;
    ch.recipe = base ? V.cleanRecipe(Object.assign({}, base, { stage: P.stage, settings: P.settings, name: P.origin.kind === 'library' || P.origin.kind === 'mashup' ? null : P.origin.name })) : null;
    if (ch.recipe && P.origin.uid) ch.recipe.name = P.origin.name;
    ch.kind = P.origin.kind === 'library' && (P.stage !== 'origin' || !V.isDefault(P.settings)) ? 'variant' : P.origin.kind;
    if (ch.kind === 'variant') ch.base = P.origin.id;
    P.current = ch; P.changes = changes; P.limits = [...new Set(limits)]; P.check = V.check(ch); P.ok = ok && P.check.ok;
  }
  const modified = () => P.stage !== 'origin' || !V.isDefault(P.settings);

  function renderProfile() {
    const ch = P.current, o = P.origin, fam = V.family(o.family), snd = soundFor(o);
    const favKey = P.ctx.key;
    setNav(P.ctx.kind === 'mashup' ? 'mashup' : P.ctx.kind === 'mine' ? 'mine' : 'library');
    const ev = o.evolve || {};
    view.innerHTML = `<a class="back" href="${P.ctx.kind === 'mine' ? '#/mine' : P.ctx.kind === 'mashup' ? '#/mashup' : '#/'}">← ${P.ctx.kind === 'mine' ? 'my characters' : P.ctx.kind === 'mashup' ? 'mashup' : 'the library'}</a>
    <section class="prof" style="--h:${o.art && o.art.hue || HUE(o.family)}" aria-labelledby="pname">
      <div>${art(o)}</div>
      <div>
        <div class="fam-l">${esc(fam ? fam.name : famName(o.family))}${o.kind === 'mashup' ? ' · mashup' : ''}${P.ctx.kind === 'shared' ? ' · shared with you' : ''}${P.ctx.kind === 'mine' ? ' · in my characters' : ''}</div>
        <h1 id="pname">${esc(o.name)}</h1>
        <p class="tl">${esc(o.tagline || '')}</p>
        <p class="desc">${esc(o.description || '')}</p>
        ${o.extended ? `<p class="ext">${esc(o.extended)}</p>` : ''}
        <dl class="kv"><dt>sonic personality</dt><dd class="chips">${chips(o.traits, 't') || '<span class="mute">–</span>'}</dd><dt>genres</dt><dd class="chips">${chips(o.genres) || '<span class="mute">–</span>'}</dd><dt>difficulty</dt><dd><span class="chip d-${esc(o.difficulty)}">${esc(o.difficulty)}</span></dd>${o.author && o.author !== 'Nola Drift' ? `<dt>author</dt><dd>${esc(o.author)}</dd>` : ''}
        <dt>white button</dt><dd><div class="seg" role="group" aria-label="white button sounds">${snd ? `<button data-snd="1" aria-pressed="${P.withSounds}">signature sounds</button>` : ''}<button data-snd="0" aria-pressed="${!P.withSounds}">the mic's built‑in sounds</button></div></dd></dl>
        <div class="actions">
          <button class="btn v" data-act="customize">customize character</button>
          <button class="btn" data-act="package">download character package ↓</button>
          <button class="btn o" data-act="assist">install this character →</button>
          <button class="btn" data-act="fav" aria-pressed="${favKey ? isFav(favKey) : false}"${favKey ? '' : ' disabled'}>${favKey && isFav(favKey) ? '★ favourite' : '☆ add to favourites'}</button>
          <button class="btn" data-act="share">share</button>
          <button class="btn v" data-act="workshop">✦ save to my workshop</button>
        </div>
        <div class="actions">
          <button class="btn ghost" data-act="config">download configuration</button>
          <button class="btn ghost" data-act="creator">open character creator</button>
          <button class="btn ghost" data-act="tech">technical details</button>
          <button class="btn ghost" data-act="perf">performance guide</button>
          <button class="btn ghost" data-act="fxmaker">customize in ND FX Maker</button>
          <button class="btn ghost" data-act="forge">open in fx forge</button>
          ${P.ctx.kind === 'library' || P.ctx.kind === 'mine' ? `<a class="btn ghost" href="index.html?assist=characters${P.ctx.kind === 'library' ? '&amp;pack=' + encodeURIComponent(o.id) : ''}#assistant">browse in easy installation</a>` : ''}
          <button class="btn ghost" data-act="save">${P.ctx.kind === 'mine' ? 'save changes' : 'save to my characters'}</button>
        </div>
        <div class="stages" role="group" aria-label="evolution stage">${V.STAGES.map(s => `<button data-stage="${s}" aria-pressed="${P.stage === s}">${s}</button>`).join('')}</div>
        <div class="stagenote" id="stagenote"></div>
        <p class="st" id="pst" role="status"></p>
      </div>
    </section>
    <div class="sect">
      <section class="panel" aria-labelledby="slots-h"><div class="ph"><h3 id="slots-h">four presets · orange button</h3><span class="small" id="valid"></span></div><div class="pb"><div class="slots" id="slots"></div></div></section>
      <details class="panel" id="editor"><summary class="ph"><h3>personality editor</h3><span class="small">every control writes real parameters</span></summary><div class="pb" id="editorb"></div></details>
      <details class="panel" id="tech"><summary class="ph"><h3>technical profile</h3><span class="small">chains, values, modulation, hardware notes</span></summary><div class="pb" id="techb"></div></details>
      <details class="panel" id="perf"><summary class="ph"><h3>performance guide</h3><span class="small">for any genre</span></summary><div class="pb" id="perfb"></div></details>
      <details class="panel" id="samples"><summary class="ph"><h3>sample companion</h3><span class="small">signature sound · sound ideas · sample forge</span></summary><div class="pb" id="samplesb"></div></details>
    </div>`;
    renderEditor(); renderDynamic(); renderPerf(); renderSamples();
    window.scrollTo({ top: Math.max(0, $('hero').offsetHeight - 20), behavior: 'instant' in window ? 'instant' : 'auto' });
  }
  function renderDynamic() {
    const ch = P.current, o = P.origin;
    const ev = (o.evolve || {})[P.stage];
    $('stagenote').innerHTML = P.stage === 'origin' ? `<i>origin</i> · the character as designed.${modified() ? ' with your personality edits.' : ''}` : `<i>${esc(P.stage)}</i> · ${esc(ev ? ev.desc : 'a more experimental interpretation generated by the evolution engine.')}${ev && ev.perf ? `<br><span class="small">perform: ${esc(ev.perf)}</span>` : ''}`;
    $('valid').innerHTML = (P.check.ok ? '<span class="badge ok">✓ passes every EP‑2350 check</span>' : `<span class="badge no">✗ ${esc(P.check.errors[0].msg)}</span>`) + (window.NDGuardUI && P.check.text ? ' ' + NDGuardUI.badge(NDGuard.check(P.check.text)) : '');
    $('slots').innerHTML = ch.presets.map((p, i) => `<article class="slot"><div class="n">orange ${i + 1} · ${ROLE_NUM[i]}</div><h4>${esc(p.name)}</h4><div class="role">${esc(p.role || '')}</div>${flow(p)}<p>${esc(p.comment || '')}</p>${modList(p)}
      <div class="dl"><button class="btn ghost" data-preset="${i}" title="this preset as a single effect .json">effect .json ↓</button></div></article>`).join('');
    renderPreview(); renderTech();
    const st = $('pst'); if (st) st.textContent = modified() ? 'edited: downloads, install and share use this version.' : '';
  }

  // ------------------------------------------------------------ personality editor
  function renderEditor() {
    const S = P.settings;
    const seg = (k, labels) => `<div class="ctl"><span class="lab">${labels[0]}</span><div class="seg" role="group" aria-label="${labels[0]}">${V.OPTIONS[k].map(v => `<button data-set="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${v === 'original' ? 'as designed' : v === 'drifting' ? 'slow & drifting' : v === 'pulsing' ? 'rhythmic & pulsing' : v === 'glitchy' ? 'unpredictable & glitchy' : v === 'broadcast' ? 'broadcast / lo‑fi' : v}</button>`).join('')}</div></div>`;
    const bip = (k, l, r) => `<div class="ctl bip"><div class="row"><label class="lab" for="s-${k}">${l} ↔ ${r}</label><output id="o-${k}">${S[k]}</output></div><input type="range" id="s-${k}" data-range="${k}" min="-100" max="100" step="5" value="${S[k]}"><div class="ends"><span>${l}</span><span>${r}</span></div></div>`;
    $('editorb').innerHTML = `<div class="editor"><div>
      <div class="ctl"><div class="row"><label class="lab" for="s-intensity">intensity</label><output id="o-intensity">${S.intensity} · ${V.intensityBand(S.intensity)}</output></div><input type="range" id="s-intensity" data-range="intensity" min="0" max="100" step="1" value="${S.intensity}"><div class="bip"><div class="ends"><span>subtle</span><span>moderate</span><span>strong</span><span>extreme</span></div></div></div>
      ${seg('space', ['atmospheric space'])}${seg('movement', ['modulation movement'])}${seg('texture', ['vocal texture'])}
      ${bip('wet', 'dry', 'wet')}${bip('rhythm', 'rhythmic', 'atmospheric')}${bip('experimental', 'stable', 'experimental')}${bip('aggression', 'soft', 'aggressive')}
      <div class="actions"><button class="btn" data-act="restore">restore original</button><button class="btn ghost" data-act="save">save as my variation</button></div>
      <p class="small" style="margin-top:12px">50 intensity and "as designed" everywhere is the character exactly as written. each control maps to documented parameters (wet and dry levels, drive, ring and shift amounts, filter cutoffs, reverb and delay time, the lfo's shape and speed). when a direction can't be done on this preset with the mic's blocks, the editor says so below instead of faking it.</p>
    </div><div class="preview"><div id="prevb"></div></div></div>`;
  }
  function renderPreview() {
    const el = $('prevb'); if (!el) return;
    const total = P.changes.reduce((a, c) => a + c.length, 0);
    el.innerHTML = `<span class="lab">live check</span>
      <p style="margin:0 0 8px">${P.check.ok ? '<span class="badge ok">✓ valid · passes every EP‑2350 check</span>' : `<span class="badge no">✗ not valid: ${esc(P.check.errors[0].msg)}</span>`} <span class="small">${total ? `${total} change${total === 1 ? '' : 's'} from ${P.stage === 'origin' ? 'the original' : 'the ' + P.stage + ' stage'}` : 'no edits'}</span></p>
      ${total ? `<ul class="changes">${P.changes.map((cs, i) => cs.length ? `<li class="s">orange ${i + 1} · ${esc(P.current.presets[i].name)}</li>` + cs.map(c => `<li class="${c.kind === 'added' ? 'a' : c.kind === 'mod' ? 'm' : ''}">${esc(c.text)}</li>`).join('') : '').join('')}</ul>` : ''}
      ${P.limits.length ? `<div class="limits"><b>what the hardware can't do here</b><ul>${P.limits.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}`;
  }
  let raf = 0;
  function onSetting(k, v) {
    P.settings[k] = v;
    const o = $('o-' + k); if (o) o.textContent = k === 'intensity' ? `${v} · ${V.intensityBand(v)}` : v;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { compute(); renderDynamic(); });
  }

  // ------------------------------------------------------------ technical profile
  function renderTech() {
    const ch = P.current, el = $('techb'); if (!el) return;
    const vals = b => Object.entries(b).filter(([k]) => k !== 'effect').map(([k, v]) => `${esc(V.paramWord(b.effect, k))} <b>${+(+v).toFixed(3)}</b>${b.effect === 'HARMONY' && k === 'pitch' ? ` <span class="mute">(${esc(V.interval(v))})</span>` : ''}`).join(' · ') || '<span class="mute">plays the white-button sound (effects below process it)</span>';
    el.innerHTML = ch.presets.map((p, i) => `<h4 style="margin:${i ? 18 : 0}px 0 6px;font:600 12px var(--mono)">orange ${i + 1} · ${esc(p.name)} <span class="mute">· ${esc(V.chainWords(p))}</span></h4>
      <div class="techwrap"><table class="tech"><thead><tr><th>row</th><th>block</th><th>values</th></tr></thead><tbody>${p.list.map((b, r) => `<tr><td>${r}</td><td>${esc(b.effect)}</td><td>${vals(b)}</td></tr>`).join('')}</tbody></table></div>${modList(p)}`).join('') +
      `<h4 style="margin:18px 0 6px;font:600 12px var(--mono)">hardware compatibility</h4>
      <p style="margin:0">${P.check.ok ? '<span class="badge ok">✓ passes the Forge validator</span>' : '<span class="badge no">✗ fails validation</span>'} <span class="badge hw">not hardware‑tested</span></p>
      <ul class="notes"><li>effect order is the row order: the mic runs each preset's blocks in series. every preset puts SAMPLE first, so the effects also process the white button's sounds.</li><li>one handle, one shake and one lfo per preset, as the guide allows. delay, reverb, harmony, sample and the frequency shifter appear at most once per chain.</li><li>the library keeps chains to ${V.MAX_BLOCKS} blocks or fewer (the longest published Nola Drift chain is 7) and holds generated delay feedback under ${V.ECHO_SAFE}.</li>${(P.origin.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <p class="small">checked against the <a href="https://teenage.engineering/guides/ep-2350">ep–2350 guide</a> through ND Custom FX Forge's registry. a valid file is not the same as a sound someone has heard on a mic: see <a href="https://github.com/SammiBabe666/unofficial-TE-FX-mic-hub/blob/main/characters/HARDWARE-TESTING.md">what still needs a real mic</a>.</p>`;
  }

  // ------------------------------------------------------------ performance guide
  function renderPerf() {
    const pf = P.origin.performance, el = $('perfb');
    if (!pf) { el.innerHTML = '<p class="mute">this character has no performance guide. the general lessons in the <a href="academy.html">performance academy</a> all apply.</p>'; return; }
    const ch = P.current;
    const mapLines = kind => ch.presets.map((p, i) => { const w = V.modWords(p, kind); return w ? `<li><b>${esc(p.name)}</b> ${esc(w)}</li>` : ''; }).join('');
    const ex = (pf.exercises || []).map(x => typeof x === 'string' ? `<div class="ex">${esc(x)}</div>` : `<div class="ex"><b>${esc(x.t)}</b><br>${esc(x.d)}</div>`).join('');
    const lessons = (P.origin.academy || ['vocal-character-texture', 'expressive-handle', 'creative-shake']).concat(['expressive-handle', 'creative-shake', 'switching-effect-personalities']).filter((x, i, a) => a.indexOf(x) === i).slice(0, 6);
    const evp = P.stage !== 'origin' && P.origin.evolve && P.origin.evolve[P.stage] ? `<div class="stagenote" style="margin:0 0 14px"><b>${esc(P.stage)}:</b> ${esc(P.origin.evolve[P.stage].perf)}</div>` : '';
    el.innerHTML = `<div class="levels" role="group" aria-label="interpretation"><button class="btn" data-level="beginner" aria-pressed="${P.level === 'beginner'}">beginner</button><button class="btn" data-level="advanced" aria-pressed="${P.level === 'advanced'}">advanced</button></div>
      ${evp}<div class="perf">
      <div><h5>${P.level}</h5><p>${esc(P.level === 'beginner' ? pf.beginner : pf.advanced)}</p></div>
      <div><h5>approaching the mic</h5><p>${esc(pf.approach)}</p></div>
      <div><h5>vocal delivery</h5><p>${esc(pf.delivery)}</p></div>
      <div><h5>handle movement</h5><p>${esc(pf.handle)}</p><ul class="mods">${mapLines('handle')}</ul></div>
      <div><h5>shake</h5><p>${esc(pf.shake)}</p><ul class="mods">${mapLines('shake')}</ul></div>
      <div><h5>when to change presets</h5><p>${esc(pf.switching)}</p></div>
      <div><h5>transitions</h5><p>${esc(pf.transitions)}</p></div>
      <div><h5>in any genre</h5><p>${esc(pf.anyGenre || '')}</p></div>
      <div><h5>performance scenarios</h5><ul class="notes" style="margin:0">${(pf.scenarios || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
      <div><h5>practice exercises</h5>${ex}</div></div>
      <div class="links"><span class="small" style="align-self:center">academy lessons:</span>${lessons.map(id => `<a class="btn ghost" href="academy.html#/l/${esc(id)}">${esc(id.replace(/^ex-/, 'exercise: ').replace(/-/g, ' '))}</a>`).join('')}</div>`;
  }

  // ------------------------------------------------------------ sample companion
  function renderSamples() {
    const el = $('samplesb'), snd = soundFor(P.origin), list = P.origin.samples || [];
    const sig = snd ? `<div class="sig"><div><span class="gen">generated in code · not a recording · not the mic's output · no voice</span><div><b>${esc(V.get(snd.id) ? V.get(snd.id).name : '')} signature sound</b>: ${esc(snd.sound)}</div>
      <audio controls preload="none" src="${esc(snd.preview)}"></audio>
      <div class="small">as a mic‑ready set: 1.wav the sound (${snd.playmodes[0]}, ${snd.seconds[0]} s) · 2.wav a short hit · 3.wav reversed · 4.wav an octave down · ${Math.round(snd.bytes.reduce((a, b) => a + b, 0) / 1024)} kb of the ~1 MB</div></div>
      <div class="actions" style="flex-direction:column"><button class="btn" data-act="wavset">1–4.wav ↓</button><a class="btn ghost" href="sample-forge.html">sample forge →</a></div></div>
      <p class="small">synthesised by <a href="https://github.com/SammiBabe666/unofficial-TE-FX-mic-hub/blob/main/characters/sounds/generate.py">generate.py</a> from small physical models. how it sounds through these presets on a real mic hasn't been checked.</p>` : '<p class="small">this character has no signature sound. make 1.wav–4.wav from your own sounds in <a href="sample-forge.html">Sample Forge</a>.</p>';
    el.innerHTML = sig + (list.length ? `<h4 style="margin:16px 0 8px;font:600 12px var(--mono)">four sound ideas to record yourself</h4><div class="samples">${list.map((s, i) => `<div class="smp"><b>${i + 1}. ${esc(s.title)}</b> <span class="chip">${esc(s.mode)}</span> <span class="chip">${esc(s.len || '')}</span><p>${esc(s.desc)}</p>${s.how ? `<p class="small">how: ${esc(s.how)}</p>` : ''}</div>`).join('')}</div>` : '') +
      `<p class="small" style="margin-top:12px">format: the mic takes WAV (mono or stereo, 8/16/24‑bit or 32‑bit float, up to 96 kHz) and holds about 1 MB in total, so the four sounds share roughly 20 seconds at 22 kHz. <a href="sample-forge.html">Sample Forge</a> converts WAV, MP3, AIFF, FLAC, M4A and OGG, fits all four and checks them. these are ideas, not files: nothing here pretends to be a recording.</p>`;
  }

  // ------------------------------------------------------------ actions
  async function filesFor(ch, dir, withSounds) {
    const snd = withSounds && soundFor(P && P.current === ch ? P.origin : ch);
    if (snd) { const w = await wavs(snd); return V.characterFiles(ch, dir, { sound: snd, wavs: w }); }
    return V.characterFiles(ch, dir);
  }
  // FX Stability Guard: the same gate as every other tool before anything leaves the page
  async function guardGo(action, text) { if (!window.NDGuardUI) { toast('the stability guard isn\'t loaded: reload the page'); return null; } const g = await NDGuardUI.require(text, { action }); return g.allowed ? g : null; }
  const GUARD_ACT = { config: 'export', package: 'export', assist: 'install', share: 'share', fxmaker: 'collection', preset: 'export' };
  async function act(a, btn) {
    const ch = P && P.current;
    try {
      if (a === 'customize') { const d = $('editor'); d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (a === 'tech' || a === 'perf') { const d = $(a); d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (!P.check.ok) return toast('this version doesn\'t pass validation, so it can\'t leave the page. restore the original.');
      let guardOk = null;
      if (GUARD_ACT[a]) { guardOk = await guardGo(GUARD_ACT[a], P.check.text); if (!guardOk) return; }
      if (a === 'workshop') {
        if (!window.NDWorkshopSave) return toast('my workshop isn\'t loaded: reload the page');
        const orig = P.origin && P.origin.kind === 'library' ? { id: P.origin.id, name: P.origin.name, collection: 'Vocal Character Library', kind: 'vocal character' } : undefined;
        return NDWorkshopSave.open({ kind: 'character', tool: 'characters', name: ch.name, description: ch.tagline || '', category: 'vocal character', payload: { character: JSON.parse(JSON.stringify(ch)) }, source: orig ? { kind: 'duplicate', original: orig } : { kind: 'tool', tool: 'characters', title: 'Vocal Character Library' } });
      }
      if (a === 'config') {
        if (P.withSounds && soundFor(P.origin)) { const s = soundFor(P.origin), v = V.checkWithSounds(ch, s, await wavs(s)); if (!v.ok) throw new Error(v.errors[0].msg); download('config.json', v.text, 'application/json'); return toast('config.json saved. it expects the 1–4.wav set next to it on the mic.'); }
        download('config.json', P.check.text, 'application/json'); return toast('config.json saved (the mic\'s built-in sounds)');
      }
      if (a === 'package') {
        toast('packing…');
        const files = await filesFor(ch, V.folderName(ch.name), P.withSounds);
        download(`VOCAL_CHARACTER_${zipName(ch.name)}${P.stage !== 'origin' ? '_' + P.stage.toUpperCase() : ''}.zip`, V.zip(files), 'application/zip');
        return toast('character package saved');
      }
      if (a === 'wavset') {
        const s = soundFor(P.origin), w = await wavs(s);
        download(`${V.fileStem(V.get(s.id).name)}-signature-sounds.zip`, V.zip(w.map((b, i) => [`${i + 1}.wav`, b]).concat([['README.txt', new TextEncoder().encode(`${V.get(s.id).name} · signature sounds\n1.wav ${s.sound} (${s.playmodes[0]})\n2.wav a short hit (oneshot) · 3.wav reversed (oneshot) · 4.wav an octave down (hold)\n16-bit mono 22.05 kHz. generated in code (characters/sounds/generate.py): not recorded, no voices.\n`)]])), 'application/zip');
        return;
      }
      if (a === 'assist') {
        if (!window.NDHandoff) return toast('the installation assistant hand-off isn\'t available here: download the package instead.');
        const files = (await filesFor(ch, '', P.withSounds)).filter(([n]) => /^(config\.json|[1-4]\.wav)$/.test(n)).map(([name, bytes]) => ({ name, bytes }));
        await window.NDHandoff.put({ source: 'characters', name: ch.name, files, guardAck: guardOk.mode !== 'normal', meta: { stage: P.stage, sounds: P.withSounds } });
        location.href = 'index.html?assist=handoff#assistant'; return;
      }
      if (a === 'fxmaker') {
        // ND FX Maker gets the character exactly as it is now: a library character by its catalog ids, a saved one
        // (unchanged since saving) by its my-characters ids, anything else as a one-tab hand-off. nothing reverts.
        const B = window.NDVoiceBridge; if (!B) return toast('ND FX Maker isn\'t reachable from here. download the configuration instead.');
        const same = (x, y) => JSON.stringify(V.config(x).presets) === JSON.stringify(V.config(y).presets);
        let prefix = null;
        if (P.ctx.kind === 'library' && !modified()) prefix = 'vc:' + P.origin.id;
        else if (P.ctx.kind === 'mine' && P.origin.uid) { const rec = MINE.find(m => m.uid === P.origin.uid); try { if (rec && same(materialize(rec), ch)) prefix = 'vu:' + rec.uid; } catch (_) {} }
        if (!prefix) { try { prefix = B.putTransient(V, ch); } catch (_) { return toast('this browser blocked the hand-off. save it to my characters: saved characters appear in ND FX Maker.'); } }
        location.href = 'build.html' + B.fxmakerHash(B.fxmakerState(V, SOUNDS, ch, prefix)); return;
      }
      if (a === 'forge') {
        try { sessionStorage.setItem('nd-voice-to-forge', JSON.stringify({ name: ch.name, text: P.check.text })); } catch (_) { return toast('this browser blocked the hand-off. download the configuration and import it in the Forge.'); }
        location.href = 'forge.html?from=voice'; return;
      }
      if (a === 'fav') { const on = toggleFav(P.ctx.key); btn.setAttribute('aria-pressed', on); btn.textContent = on ? '★ favourite' : '☆ add to favourites'; return toast(on ? 'added to favourites' : 'removed from favourites'); }
      if (a === 'share') return openShare(ch);
      if (a === 'creator') { location.hash = '#/create?from=' + encodeURIComponent(P.ctx.kind === 'library' ? P.origin.id : 'current'); return; }
      if (a === 'restore') { P.settings = Object.assign({}, V.DEFAULTS); P.stage = P.stage; compute(); renderEditor(); renderDynamic(); return toast('back to the original settings'); }
      if (a === 'save') {
        const mine = P.ctx.kind === 'mine' ? P.ctx.uid : null;
        const name = mine ? P.origin.name : P.origin.kind === 'library' && modified() ? `${P.origin.name} · ${P.stage !== 'origin' ? P.stage : 'variation'}` : P.origin.name;
        const rec = await saveCharacter(Object.assign({}, ch, { name }), name, mine);
        toast(mine ? 'saved' : `saved to my characters as "${rec.name}"${DB.memoryOnly ? ' (this browser blocks storage: it lasts until you close the tab)' : ''}`);
        if (!mine) location.hash = '#/u/' + rec.uid; return;
      }
    } catch (e) { toast('couldn\'t do that: ' + e.message); }
  }

  // ------------------------------------------------------------ sharing: link, QR card, file
  async function cardPNG(ch, link) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), hue = (ch.art && ch.art.hue) || HUE(ch.family);
    try { await document.fonts.load('80px "Grenze Gotisch"'); await document.fonts.load('italic 40px "IM Fell"'); } catch (_) {}
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, `hsl(${hue} 35% 12%)`); bg.addColorStop(1, '#0b0a0d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(V.artwork(ch, { title: false }));
    await new Promise(r => { img.onload = r; img.onerror = r; });
    const aw = link ? 520 : 760, ax = link ? 70 : (W - aw) / 2;
    try { g.drawImage(img, ax, 70, aw, aw); } catch (_) {}
    if (link) {
      let qr; try { qr = Q.encode(link, { ecl: 'M', maxVersion: 25 }); } catch (_) { qr = Q.encode(link, { ecl: 'L', maxVersion: 25 }); }
      const px = Math.floor(400 / (qr.size + 8)); g.save(); Q.draw(g, qr, W - 70 - (qr.size + 8) * px, 70 + (520 - (qr.size + 8) * px) / 2, px, { border: 4 }); g.restore();
      g.fillStyle = '#b9b4c4'; g.font = '22px ui-monospace, Menlo, monospace'; g.textAlign = 'right'; g.fillText('scan to open this character', W - 70, 640);
    }
    g.textAlign = 'left'; const y0 = link ? 720 : 900;
    g.fillStyle = `hsl(${hue} 70% 80%)`; g.font = '26px ui-monospace, Menlo, monospace'; g.fillText((famName(ch.family) + (ch.stage && ch.stage !== 'origin' ? ' · ' + ch.stage : '')).toLowerCase(), 70, y0);
    g.fillStyle = '#f1ecff'; g.font = '104px "Grenze Gotisch", Georgia, serif'; g.fillText(ch.name, 70, y0 + 110);
    g.fillStyle = '#d7cdf3'; g.font = 'italic 40px "IM Fell", Georgia, serif';
    const words = String(ch.tagline || '').split(' '); let line = '', y = y0 + 180;
    for (const w of words) { if (g.measureText(line + w).width > W - 140) { g.fillText(line, 70, y); line = ''; y += 52; } line += w + ' '; } g.fillText(line, 70, y);
    g.fillStyle = '#c9c5d3'; g.font = '26px ui-monospace, Menlo, monospace';
    ch.presets.forEach((p, i) => g.fillText(`${i + 1}  ${p.name}${p.role ? '  ·  ' + p.role : ''}`, 70, y + 80 + i * 40));
    g.fillStyle = '#8f8a9a'; g.font = '22px ui-monospace, Menlo, monospace'; g.fillText('vocal character library · nola drift fx-mic hub · ep-2350 (unofficial)', 70, H - 60);
    return new Promise(r => c.toBlob(r, 'image/png'));
  }
  async function openShare(ch) {
    const d = $('share'), b = $('shareb');
    const link = ch.recipe ? V.shareLink(ch.recipe) : null;
    let qrOk = false; if (link) { try { Q.encode(link, { ecl: 'L', maxVersion: 25 }); qrOk = true; } catch (_) {} }
    b.innerHTML = `${link ? `<p class="small" style="margin:0">the link and QR carry only how this character is built (${link.length} characters). whoever opens it rebuilds the exact presets with this library, in their own browser. nothing is uploaded.</p>` : `<p class="small" style="margin:0">this character was put together by hand, so it travels as a file (.ndvoice.json), not a link. the card below has no QR code.</p>`}
      <img class="qrcard" id="qrimg" alt="share card for ${esc(ch.name)}">
      ${link ? `<div class="linkbox" id="lnk">${esc(link)}</div>` : ''}
      <div class="actions">${link ? '<button class="btn v" id="sh-copy">copy link</button>' : ''}${navigator.share && link ? '<button class="btn" id="sh-native">share…</button>' : ''}<button class="btn" id="sh-png">card .png ↓</button><button class="btn" id="sh-json">.ndvoice.json ↓</button></div>`;
    d.showModal();
    const blob = await cardPNG(ch, qrOk ? link : null);
    const url = URL.createObjectURL(blob); $('qrimg').src = url;
    $('sh-png').onclick = () => download(`${V.fileStem(ch.name)}-card.png`, blob);
    $('sh-json').onclick = () => download(`${V.fileStem(ch.name)}.ndvoice.json`, V.envelopeText(ch), 'application/json');
    if ($('sh-copy')) $('sh-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('link copied'); } catch (_) { const r = document.createRange(); r.selectNodeContents($('lnk')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('select and copy the link'); } };
    if ($('sh-native')) $('sh-native').onclick = () => navigator.share({ title: ch.name, text: `${ch.name} · a vocal character for the EP-2350`, url: link }).catch(() => {});
  }

  // ------------------------------------------------------------ mashup
  function mashupView(q) {
    setNav('mashup');
    const p = new URLSearchParams(q || '');
    const opts = sel => V.families.map(f => `<optgroup label="${esc(f.short)}">${f.characters.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(V.get(id).name)}</option>`).join('')}</optgroup>`).join('');
    const a = p.get('a') || 'ghost', bb = p.get('b') || 'machine';
    view.innerHTML = `<section aria-labelledby="mx-h"><h2 id="mx-h" style="font:400 44px/1 var(--goth);margin:30px 0 6px">Character Mashup</h2>
      <p class="mute" style="max-width:760px;margin:0">two identities, one voice. the first character leads: it keeps its chains, its handle and its lfo. the second brings its signature blocks and its shake. where both use the same block, an explicit rule decides, and the result is validated before you see it. nothing is pasted together blindly.</p>
      <div class="mash"><div><label class="lab" for="mxa">lead character</label><select id="mxa">${opts(a)}</select></div><div class="mashx" aria-hidden="true">+</div><div><label class="lab" for="mxb">woven in</label><select id="mxb">${opts(bb)}</select></div><div class="actions"><button class="btn" id="mxswap" aria-label="swap lead">⇄</button><button class="btn v" id="mxgo">mash up</button></div></div>
      <div class="examples"><span class="small" style="align-self:center">try:</span>${Object.entries(V.NAMED).map(([k, v]) => { const [x, y] = k.split('+'); return `<button class="btn ghost" data-ex="${x}|${y}">${esc(v[0])}</button>`; }).join('')}</div>
      <div id="mxout"></div></section>`;
    const run = () => {
      const A = $('mxa').value, B = $('mxb').value, m = V.mashup(A, B), out = $('mxout');
      history.replaceState(null, '', `#/mashup?a=${A}&b=${B}`);
      if (!m.ok) { out.innerHTML = `<div class="refuse"><b>can't make this one.</b> ${esc(m.why)}${m.suggestions.length ? `<div class="examples" style="margin-top:10px"><span class="small" style="align-self:center">try instead:</span>${m.suggestions.map(id => `<button class="btn ghost" data-ex="${A}|${id}">${esc(V.get(A).name)} + ${esc(V.get(id).name)}</button>`).join('')}</div>` : ''}</div>`; return; }
      const c = m.character, bySlot = [0, 1, 2, 3].map(i => m.notes.filter(n => n.slot === i));
      out.innerHTML = `<section class="prof" style="--h:${c.art.hue}"><div>${art(c)}</div><div><div class="fam-l">mashup · ${esc(V.get(A).name)} leads · ${esc(V.get(B).name)} woven in</div><h1>${esc(c.name)}</h1><p class="tl">${esc(c.tagline)}</p><p class="desc">${esc(c.description)}</p>
        <dl class="kv"><dt>sonic personality</dt><dd class="chips">${chips(c.traits, 't')}</dd><dt>genres</dt><dd class="chips">${chips(c.genres)}</dd><dt>difficulty</dt><dd><span class="chip d-${c.difficulty}">${c.difficulty}</span></dd></dl>
        <div class="actions"><a class="btn v" href="#/x/${A}/${B}">open as a character →</a><button class="btn" id="mxsave">save to my characters</button><button class="btn" id="mxzip">download package ↓</button></div></div></section>
        <div class="sect"><section class="panel"><div class="ph"><h3>four fused presets</h3><span class="badge ok">✓ validated</span></div><div class="pb"><div class="slots">${c.presets.map((p, i) => `<article class="slot"><div class="n">orange ${i + 1}</div><h4>${esc(p.name)}</h4>${flow(p)}<p>${esc(p.comment)}</p>${modList(p)}</article>`).join('')}</div></div></section>
        <details class="panel" open><summary class="ph"><h3>how the conflicts were resolved</h3><span class="small">${m.notes.length} decisions</span></summary><div class="pb"><ul class="rules">${bySlot.map((ns, i) => ns.map(n => `<li><b>orange ${i + 1} · ${esc(n.effect.toLowerCase())}</b> ${esc(n.rule)}</li>`).join('')).join('') || '<li>no conflicts: every block came from only one character.</li>'}</ul>
        <p class="small">order is rebuilt by stage: sample, highpass, harmony, frequency shift, ring mod, drive, eq, lowpass, delay, reverb. so filtering happens before pitch and drive, and the space carries everything.</p></div></details></div>`;
      $('mxsave').onclick = async () => { const rec = await saveCharacter(Object.assign({}, c, { recipe: { mashup: [A, B] } }), c.name); toast(`saved "${rec.name}"`); location.hash = '#/u/' + rec.uid; };
      $('mxzip').onclick = async () => { if (!await guardGo('export', V.configText ? V.configText(c) : JSON.stringify({ name: c.name, presets: c.presets }))) return; download(`VOCAL_CHARACTER_${zipName(c.name)}.zip`, V.zip(V.characterFiles(Object.assign({}, c, { recipe: { mashup: [A, B] } }), V.folderName(c.name))), 'application/zip'); };
    };
    $('mxgo').onclick = run;
    $('mxswap').onclick = () => { const x = $('mxa').value; $('mxa').value = $('mxb').value; $('mxb').value = x; run(); };
    view.querySelector('.examples').addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (!b) return; const [x, y] = b.dataset.ex.split('|'); $('mxa').value = x; $('mxb').value = y; run(); });
    $('mxout').addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (!b) return; const [x, y] = b.dataset.ex.split('|'); $('mxa').value = x; $('mxb').value = y; run(); });
    run();
  }

  // ------------------------------------------------------------ character creator
  function creatorView(q) {
    setNav('create');
    const p = new URLSearchParams(q || ''), from = p.get('from');
    const src = from === 'current' && P ? P.current : V.get(from) || V.get('oracle');
    const picks = src.kind === 'library' ? [0, 1, 2, 3].map(i => `${src.id}:${i}`) : [0, 1, 2, 3].map(i => `current:${i}`);
    const options = sel => (from === 'current' && P ? `<optgroup label="${esc(P.current.name)} (open now)">${P.current.presets.map((x, i) => `<option value="current:${i}"${sel === `current:${i}` ? ' selected' : ''}>${esc(x.name)} · ${esc(x.role || '')}</option>`).join('')}</optgroup>` : '') +
      V.characters.map(c => `<optgroup label="${esc(c.name)}">${c.presets.map((x, i) => `<option value="${c.id}:${i}"${sel === `${c.id}:${i}` ? ' selected' : ''}>${esc(x.name)} · ${esc(x.role)}</option>`).join('')}</optgroup>`).join('');
    view.innerHTML = `<section aria-labelledby="cr-h"><h2 id="cr-h" style="font:400 44px/1 var(--goth);margin:30px 0 6px">Character Creator</h2>
      <p class="mute" style="max-width:760px;margin:0 0 18px">give a new identity a name and a story, then choose its four presets from anywhere in the library, an arc from subtle to extreme. save it and it opens with the personality editor, evolution and sharing like any other character.</p>
      <div class="creator"><div class="panel"><div class="pb">
        <div class="ctl"><label class="lab" for="crn">name</label><input type="text" id="crn" maxlength="40" value="${esc(from && from !== 'current' ? 'My ' + src.name.replace(/^The /, '') : 'The Unnamed')}"></div>
        <div class="ctl"><label class="lab" for="crf">family</label><select id="crf">${V.families.map(f => `<option value="${f.id}"${f.id === src.family ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}<option value="custom">my own (no family)</option></select></div>
        <div class="ctl"><label class="lab" for="crt">one poetic line</label><input type="text" id="crt" maxlength="120" value="${esc(src.tagline || '')}"></div>
        <div class="ctl"><label class="lab" for="crd">description</label><textarea id="crd" rows="3" maxlength="600">${esc(src.description || '')}</textarea></div>
        <div class="ctl"><label class="lab" for="crdf">difficulty</label><select id="crdf">${V.DIFFICULTY.map(x => `<option${x === src.difficulty ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
      </div></div>
      <div class="panel"><div class="pb">${[0, 1, 2, 3].map(i => `<div class="pick"><span class="n">orange ${i + 1}</span><select data-pick="${i}" aria-label="orange ${i + 1}">${options(picks[i])}</select></div>`).join('')}
        <div id="crst" style="margin:10px 0"></div><div class="actions"><button class="btn v" id="crsave">save and open</button><button class="btn" id="crcfg">download configuration</button></div></div></div></div></section>`;
    const build = () => {
      const pre = [...view.querySelectorAll('[data-pick]')].map(s => { const [id, i] = s.value.split(':'); const c = id === 'current' ? P.current : V.get(id); return Object.assign({}, c.presets[+i]); });
      const first = view.querySelector('[data-pick]').value.split(':')[0], art0 = (first === 'current' ? P.current : V.get(first)).art;
      const c = { kind: 'custom', name: $('crn').value.trim() || 'The Unnamed', family: $('crf').value, tagline: $('crt').value.trim(), description: $('crd').value.trim(), difficulty: $('crdf').value, traits: [], genres: [], author: 'you', art: Object.assign({}, art0, { seed: (art0.seed || 0) + 7 }), presets: pre, recipe: null,
        samples: (from && V.get(from) && V.get(from).samples) || [], performance: from && V.get(from) ? V.get(from).performance : null };
      const v = V.check(c);
      $('crst').innerHTML = v.ok ? '<span class="badge ok">✓ passes every EP‑2350 check</span>' : `<span class="badge no">✗ ${esc(v.errors[0].msg)}</span>`;
      return { c, v };
    };
    view.addEventListener('input', build); view.addEventListener('change', build); build();
    $('crsave').onclick = async () => { const { c, v } = build(); if (!v.ok) return toast('fix the problem first: ' + v.errors[0].msg); const rec = await saveCharacter(c, c.name); toast(`saved "${rec.name}"`); location.hash = '#/u/' + rec.uid; };
    $('crcfg').onclick = async () => { const { v } = build(); if (!v.ok) return toast(v.errors[0].msg); if (!await guardGo('export', v.text)) return; download('config.json', v.text, 'application/json'); };
  }

  // ------------------------------------------------------------ my characters
  async function mineView() {
    setNav('mine');
    await loadMine();
    const fv = favs();
    const favLib = fv.filter(k => !k.startsWith('u:')).map(V.get).filter(Boolean);
    const rows = MINE.map(r => {
      let ch = null, err = null; try { ch = materialize(r); } catch (e) { err = e.message; }
      return `<div class="myrow" style="--h:${ch ? (ch.art && ch.art.hue) || HUE(ch.family) : 280}" data-uid="${esc(r.uid)}"><a class="a" href="#/u/${esc(r.uid)}">${ch ? V.artwork(ch, { title: false }) : ''}</a><div><h4>${esc(r.name)}</h4><div class="small">${ch ? esc(famName(ch.family)) + (ch.recipe ? ' · ' + esc(ch.recipe.mashup ? 'mashup' : ch.recipe.stage || 'variation') : ' · built by hand') : 'unreadable: ' + esc(err)} · saved ${esc((r.updatedAt || r.savedAt || '').slice(0, 10))}</div></div>
        <div class="r"><a class="btn" href="#/u/${esc(r.uid)}">open</a><button class="btn ghost" data-m="fav" aria-pressed="${fv.includes('u:' + r.uid)}">${fv.includes('u:' + r.uid) ? '★' : '☆'}</button><button class="btn ghost" data-m="rename">rename</button><button class="btn ghost" data-m="dup">duplicate</button><button class="btn ghost" data-m="export">.ndvoice.json ↓</button><button class="btn ghost bad" data-m="del">delete</button></div></div>`;
    }).join('');
    view.innerHTML = `<section aria-labelledby="mine-h"><h2 id="mine-h" style="font:400 44px/1 var(--goth);margin:30px 0 6px">My Characters</h2>
      <p class="mute" style="max-width:780px;margin:0 0 14px">saved in <b>this browser on this device</b>: no account, no cloud, nothing uploaded. clearing site data or private browsing removes them, so export a backup to keep them or to move them to another device.${DB.memoryOnly ? ' <b style="color:var(--warn)">this browser is blocking storage right now: saved characters only last until you close the tab.</b>' : ''}</p>
      <div class="actions" style="margin-bottom:16px"><button class="btn v" id="mimp">import characters</button><button class="btn" id="mexp"${MINE.length ? '' : ' disabled'}>export all (.json backup)</button><button class="btn" id="mzip"${MINE.length ? '' : ' disabled'}>export all as packages (.zip)</button><a class="btn ghost" href="#/create">new character</a></div>
      <h3 class="lab" style="font-size:11px">favourites</h3>${favLib.length ? `<div class="grid" style="margin-bottom:24px">${favLib.map(c => card(c)).join('')}</div>` : '<div class="empty" style="margin-bottom:24px">tap ☆ on any character to keep it here.</div>'}
      <h3 class="lab" style="font-size:11px">saved characters · ${MINE.length}</h3><div class="mylist" id="mylist">${rows || '<div class="empty">nothing saved yet. customize, evolve or mash up a character and save it, or build one in the creator.</div>'}</div></section>`;
    $('mimp').onclick = () => $('impfile').click();
    $('mexp').onclick = () => { const chars = MINE.map(r => { try { return materialize(r); } catch (_) { return null; } }).filter(Boolean); download(`my-vocal-characters-${today()}.ndvoice-collection.json`, V.collectionText(chars, favs()), 'application/json'); };
    $('mzip').onclick = () => { const chars = MINE.map(r => { try { return materialize(r); } catch (_) { return null; } }).filter(Boolean); download(`MY_VOCAL_CHARACTERS_${today()}.zip`, V.zip(V.collectionFiles(chars, null, favs())), 'application/zip'); };
    $('mylist').addEventListener('click', async e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      const row = b.closest('[data-uid]'), uid = row.dataset.uid, rec = MINE.find(m => m.uid === uid);
      const m = b.dataset.m;
      if (m === 'fav') { toggleFav('u:' + uid); return mineView(); }
      if (m === 'export') { try { const ch = materialize(rec); download(`${V.fileStem(rec.name)}.ndvoice.json`, V.envelopeText(ch), 'application/json'); } catch (er) { toast(er.message); } return; }
      if (m === 'dup') { const ch = materialize(rec); await saveCharacter(ch, rec.name + ' (copy)'); toast('duplicated'); return mineView(); }
      if (m === 'rename') {
        const h = row.querySelector('h4'); h.innerHTML = `<input type="text" maxlength="40" value="${esc(rec.name)}" aria-label="new name">`;
        const inp = h.querySelector('input'); inp.focus(); inp.select();
        const done = async ok => { if (ok && inp.value.trim()) { const ch = materialize(rec); await saveCharacter(Object.assign(ch, { name: inp.value.trim() }), inp.value.trim(), uid); } mineView(); };
        inp.onkeydown = ev => { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); };
        inp.onblur = () => done(true); return;
      }
      if (m === 'del') {
        if (b.dataset.sure) { LS.set('nd-voice-last-deleted', rec); await DB.del(uid); const f = favs().filter(k => k !== 'u:' + uid); LS.set('nd-voice-favs', f); toast(`deleted "${rec.name}"`); return mineView(); }
        b.dataset.sure = '1'; b.textContent = 'sure? tap again'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'delete'; } }, 4000);
      }
    });
  }
  $('impfile').addEventListener('change', async e => {
    const files = [...e.target.files]; e.target.value = '';
    let n = 0; const probs = [];
    await loadMine();
    for (const f of files) {
      try {
        if (f.size > 2 * 1024 * 1024) throw new Error('larger than 2 MB');
        const r = V.importText(await f.text(), f.name.replace(/\.(ndvoice(-collection)?\.)?json$/i, ''));
        for (const ch of r.characters) { await saveCharacter(ch, ch.name); n++; }
        if (r.favorites.length) LS.set('nd-voice-favs', [...new Set([...favs(), ...r.favorites.filter(k => !k.startsWith('u:'))])]);
        probs.push(...r.problems.map(p => `${f.name}: ${p}`));
      } catch (er) { probs.push(`${f.name}: ${er.message}`); }
    }
    toast(`${n} character${n === 1 ? '' : 's'} imported${probs.length ? ` · ${probs.length} skipped` : ''}`);
    if (probs.length) setTimeout(() => toast(probs[0]), 3500);
    if (location.hash === '#/mine') mineView(); else location.hash = '#/mine';
  });

  // ------------------------------------------------------------ downloads
  function downloadsView() {
    setNav('downloads');
    view.innerHTML = `<section aria-labelledby="dl-h"><h2 id="dl-h" style="font:400 44px/1 var(--goth);margin:30px 0 6px">Downloads</h2>
      <p class="mute" style="max-width:800px;margin:0 0 16px">every zip is built in your browser from the same validated data as the page. each character folder is one pack (config.json, the four presets as single effects in fx/, a portable .ndvoice.json, artwork and a readme). <b>with sounds</b> adds the character's generated signature sounds as 1.wav–4.wav, ready to copy to the mic. the hub's <a href="./#nola">download all</a> button includes the whole library too.</p>
      <div class="dlgrid">${V.families.map((f, i) => `<div class="panel" style="--h:${f.accent}"><h4>${String.fromCharCode(65 + i)} · ${esc(f.short)}</h4><div class="small">${f.characters.map(id => esc(V.get(id).name)).join(' · ')}</div><div class="btns"><button class="btn" data-dlfam="${f.id}">effects ↓</button><button class="btn v" data-dlfam="${f.id}" data-snd="1">with sounds ↓</button></div></div>`).join('')}
      <div class="panel"><h4>the whole library</h4><div class="small">${V.characters.length} characters · ${V.characters.length * 4} presets</div><div class="btns"><button class="btn" id="dlall">effects ↓</button><button class="btn v" id="dlalls">with sounds ↓</button></div></div></div>
      <p class="st" id="dlst" role="status" style="margin-top:12px"></p>
      <p class="small" style="margin-top:16px">to install: copy one character's config.json (and 1.wav–4.wav if it has them) to the top level of the "fx‑mic" disk, or open the character and use <b>install this character</b>, which hands it to the <a href="./#assistant">installation assistant</a> with a backup first.</p></section>`;
    const allSounds = async () => { const m = new Map(); for (const s of SOUNDS) m.set(s.id, { sound: s, wavs: await wavs(s) }); return id => m.get(id) || null; };
    $('dlall').onclick = () => download(`NOLA_DRIFT_VOCAL_CHARACTER_LIBRARY_${today()}.zip`, V.zip(V.libraryFiles()), 'application/zip');
    $('dlalls').onclick = async () => { $('dlst').textContent = 'fetching sounds…'; try { const g = await allSounds(); download(`NOLA_DRIFT_VOCAL_CHARACTER_LIBRARY_WITH_SOUNDS_${today()}.zip`, V.zip(V.libraryFiles(null, g)), 'application/zip'); $('dlst').textContent = '✓ saved'; } catch (e) { $('dlst').textContent = 'couldn\'t fetch the sounds (' + e.message + '). the effects-only zip still works.'; } };
  }
  async function downloadFamily(id, withSounds) {
    const f = V.family(id);
    try {
      let g = null;
      if (withSounds) { const m = new Map(); for (const cid of f.characters) { const s = SOUNDS.find(x => x.id === cid); if (s) m.set(cid, { sound: s, wavs: await wavs(s) }); } g = cid => m.get(cid) || null; }
      download(`VOCAL_CHARACTERS_${zipName(f.short)}${withSounds ? '_WITH_SOUNDS' : ''}.zip`, V.zip(V.familyFiles(id, null, g)), 'application/zip');
    } catch (e) { toast('couldn\'t build the zip: ' + e.message); }
  }

  // ------------------------------------------------------------ routing
  let shared = null;
  // My Workshop opens a saved character here exactly like a shared one: in the editor, nothing saved until you choose
  (function fromWorkshop() {
    if (!/[?&]from=workshop\b/.test(location.search)) return;
    let x = null; try { x = JSON.parse(sessionStorage.getItem('nd-workshop-to-voice') || 'null'); sessionStorage.removeItem('nd-workshop-to-voice'); } catch (_) {}
    history.replaceState(null, '', location.pathname + '#/');
    if (!x || typeof x.text !== 'string') return;
    try { const r = V.importText(x.text, x.name || 'my workshop'); if (r.characters.length) { shared = r.characters[0]; history.replaceState(null, '', location.pathname + '#/shared'); setTimeout(() => toast('opened from my workshop. "save to my workshop" updates it there (its old state stays in the version history).'), 600); } else toast(r.problems[0] || 'couldn\'t read that character'); }
    catch (e) { toast('couldn\'t open it from my workshop: ' + e.message); }
  })();
  async function route() {
    const h = location.hash;
    if (/voice=/.test(h)) {
      try { const r = V.decodeLink(h); shared = V.resolve(r); } catch (e) { shared = null; toast('couldn\'t open that character: ' + e.message); }
      history.replaceState(null, '', location.pathname + (shared ? '#/shared' : '#/'));
      return route();
    }
    const m = h.replace(/^#\/?/, '').split('?'), parts = m[0].split('/'), q = m[1] || '';
    if (route.last !== m[0] && route.last !== undefined && !['c', 'x', 'u', 'shared'].includes(parts[0])) window.scrollTo(0, Math.max(0, $('hero').offsetHeight - 40));
    route.last = m[0];
    try {
      if (parts[0] === 'c' && V.get(parts[1])) return openProfile(V.get(parts[1]), { kind: 'library', key: parts[1] });
      if (parts[0] === 'x' && V.get(parts[1]) && V.get(parts[2])) { const r = V.mashup(parts[1], parts[2]); if (r.ok) return openProfile(r.character, { kind: 'mashup', key: null }); toast(r.why); return mashupView(`a=${parts[1]}&b=${parts[2]}`); }
      if (parts[0] === 'u') { await loadMine(); const rec = MINE.find(x => x.uid === parts[1]); if (rec) return openProfile(materialize(rec), { kind: 'mine', key: 'u:' + rec.uid, uid: rec.uid }); toast('that character isn\'t saved in this browser'); return mineView(); }
      if (parts[0] === 'shared' && shared) return openProfile(shared, { kind: 'shared', key: shared.kind === 'library' ? shared.id : null });
      if (parts[0] === 'mashup') return mashupView(q);
      if (parts[0] === 'create') return creatorView(q);
      if (parts[0] === 'mine') return mineView();
      if (parts[0] === 'downloads') return downloadsView();
    } catch (e) { toast('something went wrong: ' + e.message); }
    P = null; libraryView();
  }

  // ------------------------------------------------------------ events
  view.addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.preventDefault(); const on = toggleFav(fav.dataset.fav); fav.setAttribute('aria-pressed', on); fav.textContent = on ? '★' : '☆'; return toast(on ? 'added to favourites' : 'removed from favourites'); }
    const dlf = e.target.closest('[data-dlfam]'); if (dlf) return downloadFamily(dlf.dataset.dlfam, !!dlf.dataset.snd);
    if (!P) return;
    const a = e.target.closest('[data-act]'); if (a && !a.disabled) return act(a.dataset.act, a);
    const st = e.target.closest('[data-stage]'); if (st) { P.stage = st.dataset.stage; compute(); view.querySelectorAll('[data-stage]').forEach(b => b.setAttribute('aria-pressed', b.dataset.stage === P.stage)); renderDynamic(); renderPerf(); return; }
    const s = e.target.closest('[data-set]'); if (s) { view.querySelectorAll(`[data-set="${s.dataset.set}"]`).forEach(b => b.setAttribute('aria-pressed', b === s)); return onSetting(s.dataset.set, s.dataset.v); }
    const sn = e.target.closest('[data-snd]'); if (sn && sn.closest('.kv')) { P.withSounds = sn.dataset.snd === '1'; view.querySelectorAll('.kv [data-snd]').forEach(b => b.setAttribute('aria-pressed', b === sn)); return toast(P.withSounds ? 'downloads and install include the signature sounds' : 'downloads and install use the mic\'s built-in sounds'); }
    const lv = e.target.closest('[data-level]'); if (lv) { P.level = lv.dataset.level; return renderPerf(); }
    const pr = e.target.closest('[data-preset]'); if (pr) { const i = +pr.dataset.preset, p = P.current.presets[i]; return guardGo('export', JSON.parse(V.presetText(p, i))).then(g => g && download(`${String(i + 1).padStart(2, '0')}-${V.fileStem(p.name)}.json`, V.presetText(p, i), 'application/json')); }
  });
  view.addEventListener('input', e => { const r = e.target.closest('[data-range]'); if (r && P) onSetting(r.dataset.range, +r.value); });
  document.querySelector('#share [data-close]').onclick = () => $('share').close();
  $('share').addEventListener('click', e => { if (e.target === $('share')) $('share').close(); });
  window.addEventListener('hashchange', route);
  route();
})();
