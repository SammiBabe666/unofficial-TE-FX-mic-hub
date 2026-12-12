/* ND CUSTOM FX FORGE 2.5 · signal chain designer · page
 * Every change to a chain goes through NDChain (chain-core.js), which hands the hardware part
 * to the Forge's own engine. This file only draws, listens and moves data between tools:
 *   Forge            sessionStorage "nd-chain-to-forge" → forge.html?from=chain (Forge import review)
 *                    sessionStorage "nd-forge-to-chain" ← forge.html "open in signal chain designer"
 *   FX Share Studio  sessionStorage "nd-chain-to-share" → share.html?from=chain
 *   Install assist.  NDHandoff (IndexedDB) → index.html?assist=handoff#assistant
 *   ND FX Maker      #ndfx=<id> in, build.html#fx=<id> out (only when the chain is that effect, unchanged)
 */
(() => {
  'use strict';
  const F = window.NDForge, C = window.NDChain, R = F && F.REGISTRY;
  if (!F || !C) return;
  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = v => String(+(+v).toFixed(3));
  const pad2 = n => String(n).padStart(2, '0');
  const mobile = () => window.matchMedia('(max-width:900px)').matches;
  const store = { getItem: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, setItem: (k, v) => localStorage.setItem(k, v) };
  const sess = { set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } }, take: k => { try { const v = JSON.parse(sessionStorage.getItem(k) || 'null'); sessionStorage.removeItem(k); return v; } catch (_) { return null; } } };
  const lib = C.library(store);
  const WORK = 'nd-chain-work-v1';
  const BASE = 'https://fx.noladrift.com/';

  let ch, sel = null, dirty = false, undo = [], redo = [], CAT = null, CATIDX = null, libCat = '', libQ = '', picks = [], anim = {};

  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 3200); }
  function ask(msg, buttons, extra) {
    const c = $('choice');
    c.innerHTML = `<p>${msg}</p>${extra || ''}<div class="row">${buttons.filter(Boolean).map(([t, , cls], i) => `<button class="btn ${cls || ''}" data-choice="${i}">${esc(t)}</button>`).join('')}</div>`;
    const bs = buttons.filter(Boolean);
    c.hidden = false; c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    c.onclick = e => { const b = e.target.closest('[data-choice]'); if (!b) return; c.hidden = true; c.innerHTML = ''; bs[+b.dataset.choice][1](); };
    const first = c.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  function download(data, name, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const slug = s => (String(s || 'signal-chain').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'signal-chain').slice(0, 40);
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (_) {
      const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok;
    }
  }

  // ---------------------------------------------------------------- working chain
  const isBlank = c => c.slot.chain.length === 1 && c.slot.chain[0].effect === 'SAMPLE' && !c.slot.handle.on && !c.slot.shake.on && !c.slot.lfo.on;
  function saveWork() { try { localStorage.setItem(WORK, JSON.stringify({ ch, sel, dirty })); } catch (_) {} }
  function loadWork() {
    try {
      const j = JSON.parse(localStorage.getItem(WORK) || 'null');
      if (j && j.ch && j.ch.slot && Array.isArray(j.ch.slot.chain) && j.ch.slot.chain.every(b => b && (b.concept ? C.CONCEPTS[b.concept] : R[b.effect]))) { ch = j.ch; sel = j.sel; dirty = !!j.dirty; C.settle(ch); return true; }
    } catch (_) {}
    return false;
  }
  function snap() { undo.push(JSON.stringify({ ch, sel, dirty })); if (undo.length > 60) undo.shift(); redo = []; }
  function change() { dirty = true; C.settle(ch); ch.updated = Date.now(); saveWork(); render(); }
  function restore(from, to) { if (!from.length) return; to.push(JSON.stringify({ ch, sel, dirty })); const s = JSON.parse(from.pop()); ch = s.ch; sel = s.sel; dirty = s.dirty; saveWork(); render(); renderMeta(); }
  function setWork(next, why) {
    snap(); ch = next; sel = null; dirty = !next.savedId; saveWork(); render(); renderMeta();
    if (why) toast(why);
  }

  // ---------------------------------------------------------------- render
  function render() { renderLib(); renderFlow(); renderEdit(); renderMods(); renderCompat(); renderExport(); renderWork(); }
  function renderMeta() {
    if (document.activeElement !== $('cname')) $('cname').value = ch.name || '';
    if (document.activeElement !== $('ctag')) $('ctag').value = ch.tag || '';
    if (document.activeElement !== $('cdesc')) $('cdesc').value = ch.description || '';
  }
  function renderWork() {
    $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
    const saved = ch.savedId && lib.get(ch.savedId);
    if (ch.savedId && !saved) ch.savedId = null;
    $('saveAs').hidden = !ch.savedId;
    $('saveChain').textContent = ch.savedId ? (dirty ? 'save changes' : 'saved ✓') : 'save to my signal chains';
    const from = ch.from && ch.from.kind === 'example' ? `from the example <b>${esc(ch.from.title)}</b> (the example never changes) · ` : ch.from && ch.from.kind === 'ndfx' ? `from the hub effect <b>${esc(ch.from.title)}</b> · ` : '';
    $('workst').innerHTML = saved ? `${from}editing <b>${esc(saved.name)}</b> from my signal chains${dirty ? ' · unsaved changes' : ' · saved'}` : `${from}not saved yet · kept in this browser while you work`;
  }

  // library
  function renderLib() {
    if (!$('cats').dataset.done) {
      $('cats').innerHTML = `<button data-cat="" aria-pressed="true">all</button>` + C.CATS.map(([k, n]) => `<button data-cat="${k}" aria-pressed="false" title="${esc(n)}">${esc(n)}</button>`).join('');
      $('cats').dataset.done = 1;
    }
    $('cats').querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === libCat));
    const q = libQ.toLowerCase();
    const items = C.LIBRARY.filter(x => (!libCat || x.cats.includes(libCat)) && (!q || (x.name + ' ' + x.desc + ' ' + x.purpose + ' ' + x.label + ' ' + x.cats.join(' ')).toLowerCase().includes(q)));
    $('liblist').innerHTML = items.map(x => {
      const ok = C.canAdd(ch, x.key);
      return `<div class="li ${x.kind === 'concept' ? 'concept' : ''} ${ok.ok ? '' : 'dis'}" draggable="${ok.ok}" data-lib="${x.key}"><div class="t"><b>${x.kind === 'concept' ? '◇ ' : ''}${esc(x.name)}</b><span class="k">${esc(x.label)}</span>${x.kind === 'fx' && x.once ? '<span class="pill" title="once per chain (ep–2350 guide)">1×</span>' : ''}${x.kind === 'concept' ? '<span class="pill v">concept</span>' : ''}<p>${esc(x.purpose)}</p>${ok.ok ? '' : `<p style="color:var(--warn)">${esc(ok.why)}</p>`}</div><button class="ib" data-add="${x.key}" ${ok.ok ? '' : 'disabled'} aria-label="add ${esc(x.name)} to the chain" title="${ok.ok ? 'add after the selected module' : esc(ok.why)}">+</button></div>`;
    }).join('') || '<p class="libnote">nothing matches.</p>';
  }

  // signal path
  const modTag = (b) => ['handle', 'shake', 'lfo'].filter(k => { const m = ch.slot[k]; return m.on && m.ref === b.id && !(k === 'handle' && m.target === 'lfo'); });
  function paramLine(b) {
    if (C.isConcept(b)) return `<span>not written to config.json</span>`;
    if (R[b.effect].sample && !b.tone) return 'plays the grey button\'s sound';
    return Object.entries(b.params).map(([k, v]) => `${esc(R[b.effect].params[k].label)} <span>${fmt(v)}</span>`).join(' · ');
  }
  function renderFlow() {
    const L = ch.slot.chain, live = L.some(b => b.on && !C.isConcept(b));
    const wire = () => `<div class="wire ${live ? '' : 'idle'}" aria-hidden="true"><i></i></div>`;
    let h = `<div class="io" aria-hidden="true"><b>MIC</b>input</div>`;
    L.forEach((b, i) => {
      const inf = C.info(b), con = C.isConcept(b), tags = modTag(b), name = C.labelOf(b);
      h += wire() + `<div class="mod ${con ? 'concept' : 'fx'} ${b.on ? '' : 'off'} ${b.id === sel ? 'sel' : ''} ${anim[b.id] || ''}" role="listitem" tabindex="0" draggable="true" data-id="${b.id}" data-i="${i}" aria-label="${i + 1}. ${esc(name)}, ${esc(inf.kind)}${b.on ? '' : ', bypassed'}${con ? ', conceptual stage' : ''}">
        <div class="mh"><span class="num">${con ? '◇' : pad2(i + 1)}</span><span class="mk">${esc(inf.kind)}</span>${tags.map(k => `<span class="bd" title="${k}">${k[0].toUpperCase()}</span>`).join('')}${con ? '<span class="bd c">concept</span>' : ''}${!con && R[b.effect].once ? '<span class="pill" title="once per chain">1×</span>' : ''}</div>
        <b class="mn">${esc(name)}</b><p class="md">${esc(inf.purpose)}</p><div class="mp">${paramLine(b)}</div>
        <div class="mc"><label class="tog" title="${b.on ? 'on: untick to bypass' : 'bypassed: left out of the export'}"><input type="checkbox" data-on="${b.id}" ${b.on ? 'checked' : ''} aria-label="${esc(name)} on (untick to bypass)">${b.on ? 'on' : 'bypassed'}</label>
        <button class="ib" data-mv="${i},-1" ${i ? '' : 'disabled'} aria-label="move ${esc(name)} earlier"><span class="hz">←</span><span class="vert">↑</span></button><button class="ib" data-mv="${i},1" ${i < L.length - 1 ? '' : 'disabled'} aria-label="move ${esc(name)} later"><span class="hz">→</span><span class="vert">↓</span></button>${con || R[b.effect].once ? '' : `<button class="ib" data-dup="${b.id}" aria-label="duplicate ${esc(name)}" title="duplicate">⧉</button>`}<button class="ib" data-rm="${b.id}" aria-label="remove ${esc(name)}" title="remove">×</button></div></div>`;
    });
    if (!L.length) h += wire() + `<div class="empty">empty chain. add a SAMPLE block and some effects from the library.</div>`;
    h += wire() + `<div class="io" aria-hidden="true"><b>OUT</b>to speaker</div>`;
    $('flow').innerHTML = h; anim = {};
    const n = L.length, hw = L.filter(b => !C.isConcept(b)).length;
    $('pathmeta').textContent = `${n} module${n === 1 ? '' : 's'} · ${hw} hardware${n - hw ? ' · ' + (n - hw) + ' conceptual' : ''}`;
    const sIdx = L.findIndex(b => b.effect === 'SAMPLE' && b.on);
    const after = sIdx >= 0 ? L.slice(sIdx + 1).filter(b => b.on && !C.isConcept(b)).map(b => b.effect) : [];
    $('pathsum').innerHTML = sIdx < 0 ? '<b>no SAMPLE block is on:</b> the grey button won\'t make a sound in this effect, and the mic needs one. add SAMPLE from <i>source</i>.' :
      `your voice passes through every module that's on. the grey button's sound joins at <b>SAMPLE</b>${after.length ? `, so it goes through <b>${after.join(' → ')}</b>` : ' and comes out untouched'}${sIdx > 0 ? `; ${L.slice(0, sIdx).filter(b => b.on && !C.isConcept(b)).map(b => b.effect).join(', ') || 'nothing'} before it shapes only your voice` : ''}.`;
  }

  // editor
  function renderEdit() {
    const b = ch.slot.chain.find(x => x.id === sel);
    if (!b) { $('edith').textContent = 'module'; $('editk').textContent = ''; $('edit').innerHTML = '<p class="small">select a module in the signal path to shape it. every slider uses the official range and step.</p>'; return; }
    const inf = C.info(b), name = C.labelOf(b);
    $('edith').textContent = name; $('editk').textContent = inf.kind;
    if (C.isConcept(b)) {
      const k = C.CONCEPTS[b.concept];
      $('edit').innerHTML = `<p class="edesc">${esc(k.purpose)}</p>
        <div class="route"><b>◇ conceptual stage</b>the ep–2350 has no ${esc(k.name.toLowerCase())} block, so this stage is never written into a config. it keeps the idea in your design. closest real route: ${esc(k.route)}</div>
        <button class="btn v" data-translate="${b.id}" style="width:100%">translate into real blocks</button>
        <p class="small" style="margin-top:8px">translating replaces this stage with the blocks above (and says exactly what it changed). undo brings the concept back.</p>`;
      return;
    }
    const r = R[b.effect];
    let h = `<p class="edesc">${esc(r.desc)}</p><p class="small" style="margin:0 0 8px">${esc(C.FX_INFO[b.effect].purpose)}${r.once ? ' · once per chain (ep–2350 guide).' : ''}</p>`;
    if (r.sample) h += `<label class="chk" style="margin:4px 0 6px"><input type="checkbox" id="tone" data-tone="${b.id}" ${b.tone ? 'checked' : ''}> set sample tone</label><p class="small">off: a bare SAMPLE block, the way every <span class="nd">Nola Drift</span> pack ships it. on: write speed, pitch, level and balance.</p>`;
    const dis = r.sample && !b.tone;
    h += Object.entries(r.params).map(([k, p]) => {
      const mods = ['handle', 'shake', 'lfo'].filter(m => ch.slot[m].on && ch.slot[m].ref === b.id && ch.slot[m].param === k);
      const isDef = Math.abs(b.params[k] - p.def) < 1e-9;
      return `<div class="prm"><div class="t"><span class="${mods.length ? 'modded' : ''}">${esc(p.label)}${mods.length ? ' ← ' + mods.join(', ') : ''} <i class="dflt ${isDef ? '' : 'chg'}">${isDef ? 'default' : 'default ' + p.def}</i></span>
        <button class="ib" data-pdef="${k}" ${isDef || dis ? 'disabled' : ''} aria-label="reset ${esc(p.label)} to ${p.def}" title="reset to default">↺</button>
        <input type="number" data-pn="${k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${b.params[k]}" ${dis ? 'disabled' : ''} aria-label="${esc(p.label)} value"></div>
        <input type="range" data-p="${k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${b.params[k]}" ${dis ? 'disabled' : ''} aria-label="${esc(p.label)}"><div class="r"><span>${p.min}${p.unit ? ' ' + p.unit : ''}</span><span>${esc(k)}</span><span>${p.max}${p.unit ? ' ' + p.unit : ''}</span></div></div>`;
    }).join('');
    h += `<div class="tools" style="margin-top:10px"><button class="btn" data-mreset="${b.id}">reset ${esc(b.effect)} to defaults</button></div>`;
    $('edit').innerHTML = h;
  }

  // handle · shake · lfo (the Forge's own targets and ranges, on the hardware view)
  function renderMods() {
    const s = ch.slot, v = C.hw(s), T = F.modTargets(v);
    const posOf = ref => ch.slot.chain.findIndex(b => b.id === ref) + 1;
    const opts = m => `<option value="">choose a target…</option>` + T.map(t => `<option value="${t.ref}|${t.param}" ${m.ref === t.ref && m.param === t.param && m.target !== 'lfo' ? 'selected' : ''}>${pad2(posOf(t.ref))} ${t.effect} · ${esc(R[t.effect].params[t.param].label)}</option>`).join('');
    const box = (kind, title, inner) => { const m = s[kind], say = C.describeMod(s, kind); return `<div class="modbox"><div class="hd"><b>${title}</b><label class="chk small"><input type="checkbox" data-mon="${kind}" ${m.on ? 'checked' : ''}> on</label></div>${inner}<div class="say">${m.on ? (say ? '<b>→</b> ' + esc(say) : 'choose a target and a depth.') : 'off in this chain.'}</div></div>`; };
    const depth = (kind, key, label) => { const m = s[kind], room = F.modRoom(v, kind), val = m[key]; return `<div class="field"><label class="lab">${label} <span class="mute">${kind === 'lfo' ? '±' : m.invert ? '−' : '+'}${fmt(val)} (max ${room.max})</span></label><input type="range" data-md="${kind}" min="0" max="${room.max || 0}" step="${room.step}" value="${val}" ${room.max ? '' : 'disabled'} aria-label="${kind} depth"></div>`; };
    const h = s.handle, hl = h.target === 'lfo';
    $('mods').innerHTML =
      box('handle', 'handle', `<div class="field"><select data-mt="handle" aria-label="handle target">${opts(h)}<option value="lfo" ${hl ? 'selected' : ''}>lfo speed (advanced)</option></select></div>${depth('handle', 'amount', 'depth')}${hl ? '' : `<label class="chk small"><input type="checkbox" data-inv="handle" ${h.invert ? 'checked' : ''}> invert: pushing lowers it</label>`}`) +
      box('shake', 'shake', `<div class="field"><select data-mt="shake" aria-label="shake target">${opts(s.shake)}</select></div>${depth('shake', 'amount', 'depth')}<label class="chk small"><input type="checkbox" data-inv="shake" ${s.shake.invert ? 'checked' : ''}> negative: shaking lowers it</label>`) +
      box('lfo', 'lfo', `<div class="field"><select data-mt="lfo" aria-label="lfo target">${opts(s.lfo)}</select></div><div class="shapes" role="group" aria-label="lfo shape">${F.LFO_SHAPES.map(x => `<button class="btn ${s.lfo.shape === x ? 'on' : ''}" data-shape="${x}" aria-pressed="${s.lfo.shape === x}">${x}</button>`).join('')}</div>
        <div class="field"><label class="lab">speed <span class="mute">${fmt(s.lfo.speed)} (${F.LFO_SPEED.min}–${F.LFO_SPEED.max})</span></label><input type="range" data-lspeed min="${F.LFO_SPEED.min}" max="${F.LFO_SPEED.max}" step="${F.LFO_SPEED.step}" value="${s.lfo.speed}" aria-label="lfo speed"></div>${depth('lfo', 'depth', 'depth')}`);
  }

  // compatibility
  let lastCheck = null;
  // FX Stability Guard: the same checks as every other tool, plus anything the feedback limits held back
  async function guardGo(action, input) { if (!window.NDGuardUI) { toast('the stability guard isn\'t loaded: reload the page'); return null; } const g = await NDGuardUI.require(input, { action }); return g.allowed ? g : null; }
  function guardBox(c) {
    if (!window.NDGuard || !c.presetText) return '';
    let held = [];
    try {
      const raw = F.buildPreset(ch.slot, 0, true), out = JSON.parse(c.presetText);
      raw.list.forEach((x, r) => { for (const k of Object.keys(x)) if (typeof x[k] === 'number' && out.list[r] && out.list[r][k] !== x[k]) held.push(`${x.effect} ${k}: <s>${x[k]}</s> → <b>${out.list[r][k]}</b>`); });
      for (const m of ['handle', 'shake', 'lfo']) if (raw[m] && out[m] && raw[m].depth !== out[m].depth) held.push(`${m} depth: <s>${raw[m].depth}</s> → <b>${out[m].depth}</b>`);
    } catch (_) {}
    const rep = NDGuard.check(JSON.parse(c.presetText));
    return NDGuardUI.panel(rep, { repair: false, compact: true }) + (held.length ? `<div class="ndg-panel warning"><b>held back by the stability guard</b><p class="small" style="margin:4px 0">these settings ask for more feedback than the mic stays stable with, so the exported effect uses lower values:</p><ul class="ndg-list">${held.map(h => `<li class="review">${h}</li>`).join('')}</ul><div class="ndg-row"><button type="button" class="ndg-btn v" data-x="matchheld">set the controls to these values</button></div></div>` : '');
  }
  function renderCompat() {
    const c = lastCheck = C.check(ch);
    const order = { error: 0, concept: 1, warn: 2, info: 3 };
    const rs = c.reasons.slice().sort((a, b) => order[a.level] - order[b.level]);
    $('compatb').innerHTML = `<div class="state ${c.state}" role="status"><i aria-hidden="true"></i>${esc(c.label)}</div><p class="statesay">${esc(c.say)}</p>
      ${rs.length ? `<ul class="reasons">${rs.map(r => `<li class="${r.level}">${esc(r.msg)}</li>`).join('')}</ul>` : '<p class="small">no notes: every check passed.</p>'}
      <p class="hwline">the mic would run: <b>${c.hardware.length ? c.hardware.join(' → ') : 'nothing'}</b>${c.concepts.length ? `<br>kept as design notes: <b style="color:var(--v)">${c.concepts.map(k => C.CONCEPTS[k].name).join(', ')}</b>` : ''}${c.state === 'conceptual' ? `<br>the hardware part on its own: <b>${c.hardwareOnly ? 'valid' : 'not valid'}</b>` : ''}</p>
      <p class="small">browser checks only. compatible means "follows the guide", not "tested on a mic".</p>${guardBox(c)}`;
  }

  // export
  function renderExport() {
    const c = lastCheck || C.check(ch), ok = c.exportable;
    const fx = CATIDX ? C.matchCatalog(ch, CAT, CATIDX) : null;
    const why = ok ? '' : c.state === 'conceptual' ? 'conceptual chains stay design recipes: translate the ◇ stages to export.' : 'fix the issues in compatibility first.';
    $('expb').innerHTML = `<div class="grp">to the mic</div>
      <div class="row"><button class="btn o" data-x="asst" ${ok ? '' : 'disabled'}>send to installation assistant →</button></div>
      <div class="row"><button class="btn" data-x="forge" ${ok ? '' : 'disabled'}>open in the Forge</button><button class="btn" data-x="fxjson" ${ok ? '' : 'disabled'}>effect .json</button></div>
      ${c.hardwareOnly ? '<div class="row"><button class="btn v" data-x="hwonly">export without the ◇ stages…</button></div>' : ''}
      ${why ? `<p class="why">${esc(why)}</p>` : '<p class="why">the assistant gets a pack: this chain in slot 01, a clean voice in 02–04. for four chains, use <a href="#mine">my signal chains</a>.</p>'}
      <div class="grp">share</div>
      <div class="row"><button class="btn" data-x="share" ${ok ? '' : 'disabled'}>FX Share Studio</button>${fx ? `<a class="btn" href="build.html#fx=${encodeURIComponent(fx.id)}" title="this chain is the hub effect ${esc(fx.name)}">open in ND FX Maker</a>` : ''}</div>
      <div class="grp">keep</div>
      <div class="row"><button class="btn v" data-x="workshop">✦ save to my workshop</button></div>
      <div class="row"><button class="btn" data-x="recipe">recipe .ndchain.json</button><button class="btn" data-x="copy">copy summary</button></div>
      <div class="row"><button class="btn" data-x="card">download share card</button><button class="btn" data-x="import">import…</button></div>
      ${fx ? `<p class="why">this is <b>${esc(fx.name)}</b> from ${esc(fx.pack)}, unchanged, so ND FX Maker can open it with the hub's sounds.</p>` : ''}
      <canvas class="card" id="cardcv" width="1080" height="1080" aria-label="share card preview"></canvas>`;
    drawSoon();
  }

  // share card
  let drawT;
  const drawSoon = () => { clearTimeout(drawT); drawT = setTimeout(() => drawCard($('cardcv')), 120); };
  function drawCard(cv) {
    if (!cv || !cv.getContext) return;
    const L = ch.slot.chain, c = lastCheck || C.check(ch), W = 1080, rowH = 84, gap = 30;
    const H = Math.max(1080, 430 + L.length * (rowH + gap) + 170);
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), mono = '"SF Mono",Menlo,Consolas,"Liberation Mono",monospace', sans = '"Helvetica Neue",Helvetica,Arial,sans-serif';
    g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, W, H);
    const rg = g.createRadialGradient(W * .8, 0, 10, W * .8, 0, 700); rg.addColorStop(0, 'rgba(255,90,31,.22)'); rg.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#343432'; g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
    g.fillStyle = '#8d8b84'; g.font = `24px ${mono}`; g.fillText('ND CUSTOM FX FORGE 2.5 · SIGNAL CHAIN', 70, 100);
    let size = 76; const title = (ch.name || 'Untitled chain').toUpperCase();
    g.font = `700 ${size}px ${sans}`; while (g.measureText(title).width > W - 140 && size > 34) { size -= 4; g.font = `700 ${size}px ${sans}`; }
    g.fillStyle = '#ecebe6'; g.fillText(title, 70, 100 + size + 26);
    const col = { compatible: '#3fbf7f', attention: '#e0a800', conceptual: '#a98bff', invalid: '#ff4d3d' }[c.state];
    let y = 100 + size + 86; g.font = `26px ${mono}`;
    const tag = ch.tag ? ch.tag.toUpperCase() + '  ·  ' : ''; g.fillStyle = '#ff5a1f'; g.fillText(tag, 70, y);
    const tw = g.measureText(tag).width; g.fillStyle = col; g.fillText('● ' + c.label.toUpperCase(), 70 + tw, y);
    y += 50;
    const pill = (txt, yy) => { g.strokeStyle = '#4a4a47'; g.setLineDash([8, 6]); g.strokeRect(70, yy, 240, 50); g.setLineDash([]); g.fillStyle = '#8d8b84'; g.font = `22px ${mono}`; g.fillText(txt, 92, yy + 33); };
    const arrow = (yy) => { g.strokeStyle = '#ff5a1f'; g.lineWidth = 3; g.beginPath(); g.moveTo(190, yy); g.lineTo(190, yy + gap - 8); g.stroke(); g.fillStyle = '#ff5a1f'; g.beginPath(); g.moveTo(182, yy + gap - 12); g.lineTo(198, yy + gap - 12); g.lineTo(190, yy + gap - 2); g.fill(); };
    pill('MIC IN', y); y += 50; arrow(y); y += gap;
    L.forEach((b, i) => {
      const con = C.isConcept(b);
      g.globalAlpha = b.on ? 1 : .45;
      g.fillStyle = con ? 'rgba(169,139,255,.10)' : '#1d1d1c'; g.fillRect(70, y, W - 140, rowH);
      g.strokeStyle = con ? '#a98bff' : '#3a3a38'; g.lineWidth = 2; if (con) g.setLineDash([10, 7]); g.strokeRect(70, y, W - 140, rowH); g.setLineDash([]);
      g.fillStyle = con ? '#a98bff' : '#ff5a1f'; g.font = `24px ${mono}`; g.fillText(con ? '◇' : pad2(i + 1), 96, y + 52);
      g.fillStyle = '#ecebe6'; g.font = `700 32px ${mono}`; g.fillText(C.labelOf(b), 160, y + 40);
      g.fillStyle = '#8d8b84'; g.font = `20px ${mono}`;
      let sub = C.info(b).kind + (b.on ? '' : ' · bypassed') + (con ? ' · not in the config' : '');
      if (!con && !(R[b.effect].sample && !b.tone)) { const ps = Object.entries(b.params).map(([k, v]) => `${k} ${fmt(v)}`).join('  '); sub += '  ·  ' + ps; }
      while (g.measureText(sub).width > W - 260 && sub.length > 10) sub = sub.slice(0, -4) + '…';
      g.fillText(sub, 160, y + 68);
      const tags = modTag(b); g.font = `700 20px ${mono}`; tags.forEach((k, j) => { const x = W - 120 - j * 40; g.fillStyle = '#ff5a1f'; g.fillRect(x, y + 18, 30, 30); g.fillStyle = '#111'; g.fillText(k[0].toUpperCase(), x + 8, y + 40); });
      g.globalAlpha = 1; y += rowH; arrow(y); y += gap;
    });
    pill('OUTPUT', y); y += 100;
    g.fillStyle = '#8d8b84'; g.font = `20px ${mono}`;
    g.fillText('checked in a browser against the EP-2350 guide. not hardware-tested.', 70, H - 92);
    g.fillText('fx.noladrift.com/chain.html', 70, H - 60);
  }

  // my signal chains
  function renderMine() {
    const all = lib.list(), q = $('myq').value.trim().toLowerCase(), tg = $('mytag').value, stf = $('mystate').value;
    const tags = [...new Set(all.map(c => c.tag).filter(Boolean))].sort();
    const curTag = $('mytag').value; $('mytag').innerHTML = '<option value="">every tag</option>' + tags.map(t => `<option ${t === curTag ? 'selected' : ''}>${esc(t)}</option>`).join('');
    picks = picks.filter(id => all.some(c => c.id === id));
    const rows = all.map(c => ({ c, k: C.check(F.clone(c)) })).filter(({ c, k }) => (!q || (c.name + ' ' + c.description + ' ' + c.tag + ' ' + c.slot.chain.map(C.labelOf).join(' ')).toLowerCase().includes(q)) && (!tg || c.tag === tg) && (!stf || k.state === stf));
    $('mylist').innerHTML = rows.map(({ c, k }) => `<article class="mine ${ch.savedId === c.id ? 'cur' : ''}" data-cid="${c.id}">
      <div class="t"><b>${esc(c.name || 'untitled chain')}</b><span class="badge ${k.state}">${k.state === 'conceptual' ? '◇ ' : ''}${esc(k.label)}</span></div>
      <div class="meta">${c.tag ? esc(c.tag) + ' · ' : ''}${c.slot.chain.length} modules · saved ${new Date(c.updated).toLocaleDateString()}${ch.savedId === c.id ? ' · open in the designer' : ''}</div>
      <div class="chips">${c.slot.chain.map((b, i) => `${i ? '<em>→</em>' : ''}<span class="${C.isConcept(b) ? 'c' : ''} ${b.on ? '' : 'x'}">${C.isConcept(b) ? '◇' : ''}${esc(C.labelOf(b))}</span>`).join('')}</div>
      ${c.description ? `<p>${esc(c.description)}</p>` : ''}
      <div class="acts"><button class="btn o" data-open="${c.id}">open</button><button class="btn" data-ren="${c.id}">rename</button><button class="btn" data-dupc="${c.id}">duplicate</button><button class="btn" data-expc="${c.id}">export</button><button class="btn bad" data-del="${c.id}">delete</button>
      <label class="pick"><input type="checkbox" data-pick="${c.id}" ${picks.includes(c.id) ? 'checked' : ''} ${k.exportable ? '' : 'disabled'}> ${picks.includes(c.id) ? 'slot ' + pad2(picks.indexOf(c.id) + 1) : k.exportable ? 'pick for pack' : 'can\'t go in a pack'}</label></div></article>`).join('')
      || `<div class="nochains">${all.length ? 'no saved chains match these filters.' : 'no saved chains yet. design one above and press <b>save to my signal chains</b>, or load an example and save your own version.'}</div>`;
    $('packn').textContent = picks.length;
    ['packJson', 'packForge', 'packShare', 'packAsst'].forEach(id => { $(id).disabled = !picks.length; });
    $('expAll').disabled = !all.length;
    const si = lib.snapshotInfo(); $('undoLocal').hidden = !si;
    if (si) $('undoLocal').title = `${si.count} chain${si.count === 1 ? '' : 's'}, kept ${new Date(si.at).toLocaleString()} (${si.why})`;
  }

  // ---------------------------------------------------------------- actions: path
  function addModule(key, at) {
    if (at == null) { const i = ch.slot.chain.findIndex(b => b.id === sel); at = i >= 0 ? i + 1 : ch.slot.chain.length; }
    const ok = C.canAdd(ch, key); if (!ok.ok) return toast(ok.why);
    snap(); const r = C.add(ch, key, at); sel = r.id; anim[r.id] = 'enter';
    change(); const b = ch.slot.chain.find(x => x.id === r.id);
    toast(`${C.labelOf(b)} added at position ${at + 1}${C.isConcept(b) ? ' as a conceptual stage' : ''}`);
  }
  function moveModule(i, to) {
    if (to < 0 || to >= ch.slot.chain.length) return;
    snap(); const id = ch.slot.chain[i].id; C.move(ch, i, to); anim[id] = 'moved'; change();
    const el = document.querySelector(`.mod[data-id="${id}"] [data-mv="${to},${to > i ? 1 : -1}"]`) || document.querySelector(`.mod[data-id="${id}"]`); if (el) el.focus({ preventScroll: true });
  }
  function removeModule(id) {
    const el = document.querySelector(`.mod[data-id="${id}"]`), b = ch.slot.chain.find(x => x.id === id); if (!b) return;
    const go = () => { snap(); const notes = C.remove(ch, id); if (sel === id) sel = null; change(); toast(`${C.labelOf(b)} removed${notes.length ? ' · ' + notes.join('; ') : ''}. undo brings it back.`); };
    if (el && !window.matchMedia('(prefers-reduced-motion:reduce)').matches) { el.classList.add('leave'); setTimeout(go, 150); } else go();
  }

  // ---------------------------------------------------------------- hand-offs
  function packOf(chains, name) { return C.pack(chains, name); }
  function readme(cfg, chains) {
    return ['ND CUSTOM FX FORGE 2.5 · SIGNAL CHAIN DESIGNER · EP-2350 PACK', 'made with ' + BASE + 'chain.html', 'built ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', '',
      'PACK: ' + cfg.name, ...cfg.presets.map((p, i) => `  orange ${i + 1}: ${p.name} · ${p.list.map(x => x.effect).join(' > ')}`), '',
      'sounds: the mic\'s built-in sounds (this pack has no samples section).', '',
      'INSTALL', 'back up the files on the fx-mic disk first. copy config.json to the top level of the disk, replacing the old one, then eject.', 'mic won\'t start? hold white + grey while it powers on and copy your backup config.json back.', '',
      'checked in the browser against the official EP-2350 guide. not tested on hardware unless you have tried it.', '',
      ...chains.map(c => C.summary(c, BASE + 'chain.html')), 'unofficial fan project. ep-2350 and fx-mic are products of teenage engineering.', ''].join('\n');
  }
  async function toAssistant(chains, name) {
    const p = packOf(chains, name);
    if (!p.ok) return toast(p.problems[0] || (p.validation.errors[0] || {}).msg || 'this pack doesn\'t pass the checks');
    const g = await guardGo('install', p.text); if (!g) return;
    if (!window.NDHandoff) return toast('the hand-off isn\'t available in this browser: download config.json and open the installation assistant.');
    const enc = new TextEncoder();
    try {
      await window.NDHandoff.put({ source: 'forge', name: p.config.name, folder: p.config.name.replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'SIGNAL_CHAINS', files: [{ name: 'config.json', bytes: enc.encode(p.text) }, { name: 'README.txt', bytes: enc.encode(readme(p.config, chains)) }], guardAck: g.mode !== 'normal', meta: { presets: p.config.presets.map(x => x.name), sounds: 'builtin', from: 'signal chain designer' } });
      location.href = 'index.html?assist=handoff#assistant';
    } catch (e) { toast('couldn\'t hand it over: ' + e.message); }
  }
  function toForge(text, name) {
    if (!sess.set('nd-chain-to-forge', { name, text })) return toast('this browser blocked the hand-off. download the .json and import it in the Forge.');
    location.href = 'forge.html?from=chain';
  }
  async function toShare(chains, name, meta) {
    const p = packOf(chains, name);
    if (!p.ok) return toast(p.problems[0] || 'this pack doesn\'t pass the checks');
    if (!await guardGo('share', p.text)) return;
    const one = chains.length === 1 ? chains[0] : null;
    const descr = one ? (one.description || '') : 'a pack of signal chains: ' + chains.map(c => c.name || 'untitled').join(', ') + '.';
    const s = one && one.slot;
    if (!sess.set('nd-chain-to-share', { config: p.config, title: meta.title, description: (descr + (p.filled < 4 ? ` slots ${p.filled + 1}–4 are a clean voice.` : '')).slice(0, 400), genre: meta.genre || '', handle: s ? (C.describeMod(s, 'handle') || '') : '', shake: s ? (C.describeMod(s, 'shake') || '') : '' })) return toast('this browser blocked the hand-off.');
    location.href = 'share.html?from=chain';
  }

  // ---------------------------------------------------------------- import preview
  function previewImport(res, mode) {
    const acc = res.accepted, rej = res.rejected;
    const gb = a => { try { return window.NDGuardUI && a.check.presetText ? ' ' + NDGuardUI.badge(NDGuard.check(JSON.parse(a.check.presetText))) : ''; } catch (_) { return ''; } };
    const li = acc.map(a => `<li><b>${esc(a.chain.name)}</b> <span class="badge ${a.check.state}">${esc(a.check.label)}</span>${gb(a)} <span class="sub">${a.chain.slot.chain.map(C.labelOf).join(' → ')}</span>${a.changes.length ? `<span class="sub">${a.changes.length} correction${a.changes.length > 1 ? 's' : ''} by the Forge's importer:</span>${a.changes.map(x => `<span class="sub">· ${esc(x.where)}: ${x.before !== undefined ? `<s>${esc(x.before)}</s> → ` : ''}${x.after !== undefined ? esc(x.after) + ' · ' : ''}${esc(x.why)}</span>`).join('')}` : ''}</li>`).join('')
      + rej.map(r => `<li style="border-left:3px solid var(--bad)"><b>${esc(r.name)}</b> <span class="badge invalid">not imported</span>${r.reasons.map(x => `<span class="sub">× ${esc(x)}</span>`).join('')}</li>`).join('')
      + res.notes.map(n => `<li><span class="sub">${esc(n)}</span></li>`).join('');
    const head = `<b>${acc.length} chain${acc.length === 1 ? '' : 's'} ready to import</b>${rej.length ? `, <b style="color:var(--bad)">${rej.length} rejected</b> (shown with the reason: nothing is dropped silently)` : ''}. nothing has been added yet.`;
    const add = acc.length ? [`add ${acc.length === 1 ? 'it' : 'all ' + acc.length} to my signal chains`, () => { const r = lib.addMany(acc.map(a => a.chain)); renderMine(); toast(r ? `added ${r.length} to my signal chains · a local backup of the old library was kept` : 'couldn\'t save: this browser\'s storage is full or blocked'); }, 'o'] : null;
    const open = acc.length ? [`open "${acc[0].chain.name}" in the designer`, () => { setWork(acc[0].chain, 'imported into the designer. save it to keep it. undo brings back what you had.'); document.getElementById('designer').scrollIntoView({ behavior: 'smooth' }); }] : null;
    const replace = mode === 'restore' && acc.length ? ['replace my signal chains with this backup', () => ask(`replace all ${lib.list().length} saved chains with the ${acc.length} in this backup? the current library is kept as the local backup, so <b>restore local backup</b> can bring it back.`, [['replace', () => { const r = lib.replaceAll(acc.map(a => a.chain)); picks = []; renderMine(); toast(r ? `restored ${r.length} chains` : 'couldn\'t save the backup'); }, 'o'], ['cancel', () => {}]])] : null;
    ask(head, [add, replace, open, ['cancel', () => {}]], `<ul>${li}</ul>`);
  }
  function importFile(file, mode) {
    if (file.size > C.LIM.fileBytes) return toast('that file is too large to be a chain recipe');
    file.text().then(t => { try { previewImport(C.importText(t, file.name), mode); } catch (e) { ask(`couldn't import <b>${esc(file.name)}</b>: ${esc(e.message)}`, [['ok', () => {}]]); } });
  }
  let impMode = 'import';

  // ---------------------------------------------------------------- events
  document.addEventListener('click', e => {
    const t = e.target, d = t.closest('[data-add],[data-mv],[data-dup],[data-rm],[data-cat],[data-translate],[data-pdef],[data-mreset],[data-shape],[data-x],[data-open],[data-ren],[data-dupc],[data-expc],[data-del]');
    const ds = d ? d.dataset : {};
    if (d && d.disabled) return;
    if (ds.add) return addModule(ds.add);
    if (ds.mv) { const [i, dir] = ds.mv.split(',').map(Number); return moveModule(i, i + dir); }
    if (ds.dup) { snap(); const r = C.duplicate(ch, ds.dup); if (!r.ok) { undo.pop(); return toast(r.why); } sel = r.id; anim[r.id] = 'enter'; change(); return toast('duplicated · the copy sits right after it'); }
    if (ds.rm) return removeModule(ds.rm);
    if (ds.cat !== undefined) { libCat = ds.cat; return renderLib(); }
    if (ds.translate) { snap(); const r = C.translate(ch, ds.translate); if (!r.ok) { undo.pop(); return ask(esc(r.why), [['ok', () => {}]]); } sel = null; change(); return ask(`translated into real blocks:`, [['ok', () => {}]], `<ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul><p class="small">undo brings the conceptual stage back.</p>`); }
    if (ds.pdef) { const b = ch.slot.chain.find(x => x.id === sel); if (!b) return; snap(); C.setParam(ch, b.id, ds.pdef, R[b.effect].params[ds.pdef].def); change(); return; }
    if (ds.mreset) { snap(); C.resetModule(ch, ds.mreset); change(); return toast('back to the defaults'); }
    if (ds.shape) { snap(); ch.slot.lfo.shape = ds.shape; change(); return; }
    if (ds.x) return exportAction(ds.x);
    if (ds.open) return openSaved(ds.open);
    if (ds.ren) { const c = lib.get(ds.ren); const n = prompt('rename chain', c.name); if (n && n.trim()) { lib.rename(c.id, n); if (ch.savedId === c.id) { ch.name = C.text(n, C.LIM.name); renderMeta(); saveWork(); renderWork(); } renderMine(); } return; }
    if (ds.dupc) { const c = lib.duplicate(ds.dupc); toast(c ? `duplicated as "${c.name}"` : 'couldn\'t duplicate'); return renderMine(); }
    if (ds.expc) { const c = lib.get(ds.expc); return download(C.recipeText([c]), slug(c.name) + '.ndchain.json'); }
    if (ds.del) { const c = lib.get(ds.del); return ask(`delete <b>${esc(c.name || 'untitled chain')}</b> from my signal chains? the designer keeps a local backup of the library from just before, so <b>restore local backup</b> can bring it back.`, [['delete', () => { lib.remove(c.id); picks = picks.filter(x => x !== c.id); if (ch.savedId === c.id) { ch.savedId = null; dirty = true; saveWork(); renderWork(); } renderMine(); toast('deleted'); }, 'bad'], ['keep it', () => {}]]); }
    // select a module (anything on the card that isn't a control)
    const m = t.closest('.mod');
    if (m && !t.closest('button,input,label')) { if (sel !== m.dataset.id) { sel = m.dataset.id; saveWork(); renderFlow(); renderEdit(); if (mobile()) { $('editp').open = true; $('editp').scrollIntoView({ behavior: 'smooth', block: 'start' }); } } }
  });
  document.addEventListener('keydown', e => {
    const m = e.target.closest && e.target.closest('.mod'); if (!m || e.target !== m) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = m.dataset.id; saveWork(); renderFlow(); renderEdit(); const n = document.querySelector(`.mod[data-id="${sel}"]`); if (n) n.focus(); }
    const i = +m.dataset.i;
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) { e.preventDefault(); moveModule(i, i - 1); }
    if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) { e.preventDefault(); moveModule(i, i + 1); }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeModule(m.dataset.id); }
  });
  let held = false;
  document.addEventListener('input', e => {
    const t = e.target, ds = t.dataset;
    if (t.id === 'libq') { libQ = t.value; return renderLib(); }
    if (t.id === 'myq') return renderMine();
    if (t.id === 'cname' || t.id === 'ctag' || t.id === 'cdesc') {
      if (!held) { snap(); held = true; }
      if (t.id === 'cname') ch.name = C.text(t.value, C.LIM.name); else if (t.id === 'ctag') ch.tag = C.text(t.value, C.LIM.tag); else ch.description = C.mtext(t.value, C.LIM.description);
      dirty = true; saveWork(); renderWork(); renderCompat(); drawSoon(); return;
    }
    if (ds.p !== undefined || ds.md !== undefined || ds.lspeed !== undefined) {
      if (!held) { snap(); held = true; }
      if (ds.p !== undefined) { const v = C.setParam(ch, sel, ds.p, t.value); const n = document.querySelector(`[data-pn="${ds.p}"]`); if (n && v != null) n.value = v; }
      else if (ds.md !== undefined) { const m = ch.slot[ds.md]; const v = F.roundTo(+t.value, +t.step || 0.01); if (ds.md === 'lfo') m.depth = v; else m.amount = v; m.on = true; C.settle(ch); }
      else { ch.slot.lfo.speed = F.roundTo(+t.value, F.LFO_SPEED.step); C.settle(ch); }
      dirty = true; saveWork(); renderFlow(); renderCompat(); renderExport(); renderWork();
      if (ds.md !== undefined || ds.lspeed !== undefined) { const lab = t.closest('.field').querySelector('.lab .mute'); if (lab) lab.textContent = ds.lspeed !== undefined ? `${fmt(ch.slot.lfo.speed)} (${F.LFO_SPEED.min}–${F.LFO_SPEED.max})` : `${ds.md === 'lfo' ? '±' : ch.slot[ds.md].invert ? '−' : '+'}${fmt(+t.value)} (max ${t.max})`; const say = t.closest('.modbox').querySelector('.say'); const s = C.describeMod(ch.slot, t.closest('.modbox').querySelector('[data-mon]').dataset.mon); if (say) say.innerHTML = s ? '<b>→</b> ' + esc(s) : 'choose a target and a depth.'; }
    }
  });
  document.addEventListener('change', e => {
    const t = e.target, ds = t.dataset;
    if (held && (t.id === 'cname' || t.id === 'ctag' || t.id === 'cdesc' || ds.p !== undefined || ds.md !== undefined || ds.lspeed !== undefined)) { held = false; if (ds.md !== undefined || ds.lspeed !== undefined) renderMods(); if (ds.p !== undefined) renderEdit(); renderLib(); return; }
    if (ds.pn !== undefined) { snap(); C.setParam(ch, sel, ds.pn, t.value); change(); return; }
    if (ds.on) { snap(); C.setOn(ch, ds.on, t.checked); change(); return toast(t.checked ? 'back in the path' : 'bypassed: kept in the design, left out of the export'); }
    if (ds.tone) { const b = ch.slot.chain.find(x => x.id === ds.tone); snap(); b.tone = t.checked; change(); return; }
    if (ds.mon) { snap(); ch.slot[ds.mon].on = t.checked; change(); return; }
    if (ds.inv) { snap(); ch.slot[ds.inv].invert = t.checked; change(); return; }
    if (ds.mt) {
      const kind = ds.mt, m = ch.slot[kind]; snap();
      if (t.value === 'lfo') Object.assign(m, { target: 'lfo', on: true, ref: null, param: 'speed' });
      else if (t.value) { const [ref, param] = t.value.split('|'); Object.assign(m, { ref, param, on: true }); if (kind === 'handle') m.target = 'row'; const room = F.modRoom(C.hw(ch.slot), kind); const key = kind === 'lfo' ? 'depth' : 'amount'; if (!m[key] || m[key] > room.max) m[key] = F.roundTo(room.max / 2, room.step); }
      else Object.assign(m, { ref: null, param: null, on: false });
      change(); return;
    }
    if (ds.pick) {
      if (t.checked) { if (picks.length >= 4) { t.checked = false; return toast('a pack holds four effects. untick one first.'); } picks.push(ds.pick); } else picks = picks.filter(x => x !== ds.pick);
      return renderMine();
    }
    if (t.id === 'mytag' || t.id === 'mystate') return renderMine();
    if (t.id === 'startEx' && t.value) { const c = C.example(t.value); t.value = ''; return setWork(c, `loaded the example "${c.name}". change anything, then save your own version. undo brings back what you had.`); }
    if (t.id === 'startForge' && t.value) { const [k, key] = t.value.split(':'); t.value = ''; const p = k === 't' ? F.templatePreset(key) : F.architecturePreset(key); const r = C.fromPreset(p, { name: p.name.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()), description: p.comment, from: { kind: 'template', title: p.name } }); return setWork(r.chain, `loaded the Forge ${k === 't' ? 'template' : 'architecture'} ${p.name}. undo brings back what you had.`); }
    if (t.id === 'startNd' && t.value) { const f = CAT && CAT.fx.find(x => x.id === t.value); t.value = ''; const r = f && C.fromCatalog(f); if (!r) return toast('couldn\'t open that effect'); return setWork(r.chain, `opened ${f.name} from ${f.pack}${r.changes.length ? ' (' + r.changes.length + ' correction' + (r.changes.length > 1 ? 's' : '') + ')' : ''}. undo brings back what you had.`); }
    if (t.id === 'impfile' && t.files[0]) { importFile(t.files[0], impMode); t.value = ''; }
  });
  $('undo').onclick = () => restore(undo, redo);
  $('redo').onclick = () => restore(redo, undo);
  $('newChain').onclick = () => { const c = C.newChain(); setWork(c, 'new chain: a SAMPLE block and an empty path. undo brings back what you had.'); };
  $('resetChain').onclick = () => { snap(); C.reset(ch); sel = null; change(); toast('chain reset to a bare SAMPLE block. undo brings it back.'); };
  function saveIt(asNew) {
    if (!ch.name) { ch.name = 'Untitled chain'; renderMeta(); }
    const s = lib.save(ch, asNew);
    if (!s) return toast('couldn\'t save: this browser\'s storage is full or blocked. export the recipe instead.');
    ch.savedId = s.id; dirty = false; saveWork(); renderWork(); renderMine();
    toast(asNew ? `saved as a new chain, "${s.name}"` : `saved "${s.name}" in my signal chains (this browser only)`);
  }
  $('saveChain').onclick = () => saveIt(false);
  $('saveAs').onclick = () => saveIt(true);
  function openSaved(id) {
    const c = lib.get(id); if (!c) return;
    const go = () => { const w = F.clone(c); w.savedId = c.id; setWork(w); dirty = false; saveWork(); renderWork(); renderMine(); toast(`opened "${c.name}"`); $('designer').scrollIntoView({ behavior: 'smooth' }); };
    if (dirty && !isBlank(ch) && ch.savedId !== id) return ask(`your current chain <b>${esc(ch.name || 'untitled')}</b> has unsaved changes.`, [['save it, then open', () => { saveIt(false); go(); }, 'o'], ['open without saving (undo can still bring it back)', go], ['cancel', () => {}]]);
    go();
  }
  $('expAll').onclick = () => { const all = lib.list(); download(C.recipeText(all, 'Backup of My Signal Chains from the Signal Chain Designer (forge 2.5). Import it on any browser or device with "restore a backup file". Stays on your device unless you move it.'), 'nd-signal-chains-backup-' + new Date().toISOString().slice(0, 10) + '.ndchain.json'); toast(`exported ${all.length} chain${all.length === 1 ? '' : 's'}`); };
  $('impBtn').onclick = () => { impMode = 'import'; $('impfile').click(); };
  $('restoreBtn').onclick = () => { impMode = 'restore'; $('impfile').click(); };
  $('undoLocal').onclick = () => { const si = lib.snapshotInfo(); if (!si) return; ask(`restore the local backup from ${esc(new Date(si.at).toLocaleString())} (${si.count} chain${si.count === 1 ? '' : 's'}, kept ${esc(si.why)})? your library as it is now becomes the new local backup.`, [['restore', () => { lib.restoreSnapshot(); picks = []; renderMine(); toast('local backup restored'); }, 'o'], ['cancel', () => {}]]); };
  const pickedChains = () => picks.map(id => lib.get(id)).filter(Boolean);
  const packName = () => $('packname').value || 'MY SIGNAL CHAINS';
  function packCheck() {
    const p = packOf(pickedChains(), packName());
    $('packmsg').innerHTML = p.ok ? `✓ <b>${esc(p.config.name)}</b>: ${p.config.presets.map((x, i) => `${pad2(i + 1)} ${esc(x.name)}`).join(' · ')}. passes the browser checks against the guide.` : `<span class="bad">${esc(p.problems[0] || (p.validation.errors[0] || {}).msg || 'pick at least one chain')}</span>`;
    return p;
  }
  $('packname').addEventListener('input', e => { const v = e.target.value.replace(/[^\x20-\x7E]/g, '').slice(0, 32); if (v !== e.target.value) e.target.value = v; });
  $('packJson').onclick = async () => { const p = packCheck(); if (!p.ok) return; if (!await guardGo('export', p.text)) return; download(p.text, 'config.json'); toast('config.json downloaded. back up the mic, then copy it to the top level of the fx-mic disk.'); };
  $('packForge').onclick = () => { const p = packCheck(); if (p.ok) toForge(p.text, p.config.name.toLowerCase() + '.json'); };
  $('packShare').onclick = () => { const p = packCheck(); if (p.ok) toShare(pickedChains(), packName(), { title: packName().replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()), genre: '' }); };
  $('packAsst').onclick = () => { const p = packCheck(); if (p.ok) toAssistant(pickedChains(), packName()); };

  async function exportAction(x) {
    const c = C.check(ch), name = ch.name || 'Untitled chain';
    if (x === 'matchheld') {
      const raw = F.buildPreset(ch.slot, 0, true), out = JSON.parse(c.presetText), live = F.liveChain(ch.slot); snap();
      raw.list.forEach((y, r) => { for (const k of Object.keys(y)) if (typeof y[k] === 'number' && out.list[r] && out.list[r][k] !== y[k] && live[r]) live[r].params[k] = out.list[r][k]; });
      for (const m of ['handle', 'shake']) if (raw[m] && out[m] && raw[m].depth !== out[m].depth) ch.slot[m].amount = Math.abs(out[m].depth);
      if (raw.lfo && out.lfo && raw.lfo.depth !== out.lfo.depth) ch.slot.lfo.depth = Math.abs(out.lfo.depth);
      change(); return toast('controls now match the exported effect');
    }
    if (x === 'fxjson') { if (!c.exportable) return; if (!await guardGo('export', JSON.parse(c.presetText))) return; download(c.presetText, slug(name) + '.json'); return toast('one effect, the same format as the FX folders in the collections'); }
    if (x === 'forge') { if (c.exportable) toForge(c.presetText, slug(name) + '.json'); return; }
    if (x === 'asst') { if (c.exportable) toAssistant([ch], name); return; }
    if (x === 'share') { if (c.exportable) toShare([ch], name, { title: name, genre: ch.tag }); return; }
    if (x === 'hwonly') {
      if (!c.hardwareOnly) return;
      if (!await guardGo('export', JSON.parse(c.presetText))) return;
      return ask(`export the hardware part of <b>${esc(name)}</b> on its own? these conceptual stages are <b>left out</b> of the file (they stay in your design):`, [['download effect .json without them', () => { download(c.presetText, slug(name) + '-hardware.json'); toast('exported the hardware part only'); }, 'o'], ['open it in the Forge', () => toForge(c.presetText, slug(name) + '-hardware.json')], ['cancel', () => {}]], `<ul>${c.concepts.map(k => `<li>◇ ${esc(C.CONCEPTS[k].name)}<span class="sub">closest route: ${esc(C.CONCEPTS[k].route)}</span></li>`).join('')}</ul>`);
    }
    if (x === 'workshop') {
      if (!window.NDWorkshopSave) return toast('my workshop isn\'t loaded: reload the page');
      return NDWorkshopSave.open({ kind: 'signal-chain', tool: 'chain', name: name, description: ch.description || '', category: ch.tag || 'experimental', payload: { chain: C.toRecipe(ch) }, source: { kind: 'tool', tool: 'chain', title: 'Signal Chain Designer' } });
    }
    if (x === 'recipe') { if (c.exportable && !await guardGo('share', JSON.parse(c.presetText))) return; download(C.recipeText([ch]), slug(name) + '.ndchain.json'); return toast('recipe saved: anyone can import it in the signal chain designer'); }
    if (x === 'copy') { copy(C.summary(ch, BASE + 'chain.html')).then(ok => toast(ok ? 'summary copied' : 'couldn\'t copy in this browser')); return; }
    if (x === 'card') { const cv = document.createElement('canvas'); drawCard(cv); if (cv.toBlob) cv.toBlob(b => b && download(b, slug(name) + '-signal-chain.png', 'image/png'), 'image/png'); return; }
    if (x === 'import') { impMode = 'import'; $('impfile').click(); }
  }

  // ---------------------------------------------------------------- drag and drop (desktop); buttons do the same everywhere
  let drag = null, dropAt = null;
  const clearDrop = () => { document.querySelectorAll('.mod.before,.mod.after').forEach(x => x.classList.remove('before', 'after')); };
  document.addEventListener('dragstart', e => {
    const m = e.target.closest && e.target.closest('.mod'), l = e.target.closest && e.target.closest('.li[draggable=true]');
    if (m) { drag = { id: m.dataset.id, from: +m.dataset.i }; m.classList.add('drag'); }
    else if (l) drag = { key: l.dataset.lib };
    else return;
    try { e.dataTransfer.setData('text/plain', drag.id || drag.key); e.dataTransfer.effectAllowed = 'move'; } catch (_) {}
  });
  document.addEventListener('dragend', () => { drag = null; clearDrop(); document.querySelectorAll('.mod.drag').forEach(x => x.classList.remove('drag')); });
  $('flowwrap').addEventListener('dragover', e => {
    if (!drag) return; e.preventDefault();
    const mods = [...document.querySelectorAll('#flow .mod')], v = mobile();
    let at = mods.length;
    for (let i = 0; i < mods.length; i++) { const r = mods[i].getBoundingClientRect(); if (v ? e.clientY < r.top + r.height / 2 : e.clientX < r.left + r.width / 2) { at = i; break; } }
    if (at !== dropAt) { clearDrop(); dropAt = at; if (mods[at]) mods[at].classList.add('before'); else if (mods.length) mods[mods.length - 1].classList.add('after'); }
  });
  $('flowwrap').addEventListener('drop', e => {
    if (!drag) return; e.preventDefault(); const at = dropAt == null ? ch.slot.chain.length : dropAt; clearDrop();
    if (drag.key) addModule(drag.key, at);
    else { const to = at > drag.from ? at - 1 : at; if (to !== drag.from) moveModule(drag.from, to); }
    drag = null; dropAt = null;
  });

  // ---------------------------------------------------------------- start
  function fillStarts() {
    $('startEx').innerHTML = '<option value="">example chains…</option>' + Object.entries(C.EXAMPLES).map(([k, x]) => `<option value="${k}">${esc(x.name)}${x.concepts.length ? ' ◇' : ''}</option>`).join('');
    $('startForge').innerHTML = '<option value="">forge templates…</option><optgroup label="templates">' + Object.keys(F.TEMPLATES).map(k => `<option value="t:${esc(k)}">${esc(k)}</option>`).join('') + '</optgroup><optgroup label="starter architectures">' + Object.keys(F.ARCHITECTURES).map(k => `<option value="a:${esc(k)}">${esc(k)}</option>`).join('') + '</optgroup>';
    $('tags').innerHTML = C.TAGS.map(t => `<option value="${esc(t)}">`).join('');
  }
  async function loadCatalog() {
    try {
      const r = await fetch('build.html', { cache: 'no-cache' }); if (!r.ok) throw new Error('http ' + r.status);
      const m = /<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(await r.text()); if (!m) throw new Error('no catalog');
      CAT = JSON.parse(m[1]);
      const C2 = Object.fromEntries(CAT.collections.map(c => [c.id, c.name]));
      $('startNd').innerHTML = '<option value="">a Nola Drift effect…</option>' + CAT.collections.map(col => { const fx = CAT.fx.filter(f => f.c === col.id && !(f.bad && f.bad.length) && f.preset.list.every(x => R[x.effect])); return fx.length ? `<optgroup label="${esc(C2[col.id])}">${fx.map(f => `<option value="${esc(f.id)}">${esc(f.pack)} · ${esc(f.name)}</option>`).join('')}</optgroup>` : ''; }).join('');
      setTimeout(() => { CATIDX = C.catalogIndex(CAT); renderExport(); }, 30);
    } catch (_) { $('startNd').innerHTML = '<option value="">hub effects load on the live site</option>'; $('startNd').disabled = true; }
  }
  async function arrivals() {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
    if (q.get('from') === 'workshop') {
      // My Workshop hands a saved chain (or a modified preset) back through the same import preview as a file
      history.replaceState(null, '', location.pathname + '#designer');
      const x = sess.take('nd-workshop-to-chain');
      if (x && typeof x.text === 'string') { try { previewImport(C.importText(x.text, x.name || 'my workshop'), 'import'); } catch (e) { toast('couldn\'t open it from my workshop: ' + e.message); } }
      return;
    }
    if (q.get('from') === 'forge') {
      history.replaceState(null, '', location.pathname + '#designer');
      const x = sess.take('nd-forge-to-chain');
      if (x && typeof x.text === 'string') { try { previewImport(C.importText(x.text, x.name || 'forge effect'), 'import'); } catch (e) { toast('couldn\'t read the Forge effect: ' + e.message); } }
      return;
    }
    if (h.get('ex') && C.EXAMPLES[h.get('ex')]) { const c = C.example(h.get('ex')); history.replaceState(null, '', location.pathname + '#designer'); setWork(c, `loaded the example "${c.name}". undo brings back what you had.`); return; }
    if (h.get('ndfx')) {
      const id = h.get('ndfx'); history.replaceState(null, '', location.pathname + '#designer');
      await loadCatalog.done;
      const f = CAT && CAT.fx.find(x => x.id === id), r = f && C.fromCatalog(f);
      if (!r) return toast('that hub effect isn\'t available here');
      setWork(r.chain, `opened ${f.name} from ${f.pack} (ND FX Maker). undo brings back what you had.`);
    }
  }

  fillStarts();
  if (!loadWork()) { ch = C.example('haunted-broadcast'); dirty = true; sel = ch.slot.chain[2] && ch.slot.chain[2].id; }
  if (mobile()) $('libp').open = false;
  renderMeta(); render(); renderMine();
  loadCatalog.done = loadCatalog();
  arrivals();
  window.__chain = { get ch() { return ch; }, get lib() { return lib; }, C };
})();
