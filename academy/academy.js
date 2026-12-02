/* FX-Mic Performance Academy — app.
   Reads window.ACADEMY (academy/data/*.js), renders with hash routes:
   #/  #/c/<cat>  #/l/<lesson>  #/search?q=..&f=..  #/me  #/diagrams
   Progress lives in localStorage under STORE_KEY. No accounts, no server. */
(function () {
  'use strict';
  const A = window.ACADEMY;
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  const STORE_KEY = 'nd-academy-v1';

  /* ---------- lesson index ---------- */
  const L = new Map();
  A.lessons.forEach((l, i) => {
    l.type = l.type || 'lesson';
    l.order = i;
    l.also = l.also || [];
    l.related = l.related || [];
    l.tools = l.tools || [];
    L.set(l.id, l);
  });
  const cat = (id) => A.categories.find((c) => c.id === id);
  const inCat = (cid) => A.lessons.filter((l) => l.cat === cid);
  const lessonCount = A.lessons.filter((l) => l.type === 'lesson').length;
  const exCount = A.lessons.length - lessonCount;
  function nextOf(l) {
    if (l.next && L.has(l.next)) return L.get(l.next);
    const list = inCat(l.cat);
    const i = list.indexOf(l);
    if (i < list.length - 1) return list[i + 1];
    const ci = A.categories.findIndex((c) => c.id === l.cat);
    const nc = A.categories[ci + 1];
    return nc ? inCat(nc.id)[0] : null;
  }
  function prevOf(l) {
    const list = inCat(l.cat);
    const i = list.indexOf(l);
    return i > 0 ? list[i - 1] : null;
  }

  /* ---------- storage ---------- */
  let storageOK = true;
  const blank = () => ({ done: {}, fav: {}, practice: {}, last: null, seen: {} });
  let P = blank();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) P = Object.assign(blank(), JSON.parse(raw));
    localStorage.setItem(STORE_KEY + '-test', '1');
    localStorage.removeItem(STORE_KEY + '-test');
  } catch (e) { storageOK = false; }
  function save() {
    if (!storageOK) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(P)); } catch (e) { storageOK = false; }
  }
  const isDone = (id) => !!P.done[id];
  const isFav = (id) => !!P.fav[id];
  function toggleDone(id) { if (P.done[id]) delete P.done[id]; else P.done[id] = Date.now(); save(); }
  function toggleFav(id) { if (P.fav[id]) delete P.fav[id]; else P.fav[id] = Date.now(); save(); }
  function logPractice(id) { (P.practice[id] = P.practice[id] || []).push(Date.now()); save(); }
  function pct(list) { return list.length ? Math.round((list.filter((l) => isDone(l.id)).length / list.length) * 100) : 0; }

  function recommended() {
    const path = inCat('start');
    const firstOpen = path.find((l) => !isDone(l.id));
    if (firstOpen) return firstOpen;
    if (P.last && L.has(P.last)) {
      let n = nextOf(L.get(P.last)), guard = 0;
      while (n && isDone(n.id) && guard++ < 200) n = nextOf(n);
      if (n) return n;
    }
    return A.lessons.find((l) => !isDone(l.id)) || null;
  }

  /* ---------- text formatting ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function inline(s) {
    let h = esc(s);
    h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    h = h.replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>');
    h = h.replace(/\{\{tool:([a-z]+)\}\}/g, (m, t) => A.tools[t] ? toolBtn(t) : m);
    h = h.replace(/\{\{([a-z0-9-]+)\}\}/g, (m, id) => L.has(id) ? `<a href="#/l/${id}">${esc(L.get(id).title)}</a>` : m);
    return h;
  }
  function labelPill(t) {
    const d = A.labels[t];
    return `<span class="tagp tagp-${t}" title="${esc(d.desc)}">${esc(d.name)}</span>`;
  }
  function txt(x) {
    if (x && typeof x === 'object' && x.tag) return `${labelPill(x.tag)} ${inline(x.t)}`;
    return inline(x);
  }
  const plain = (x) => (x && typeof x === 'object' && x.tag ? x.t : String(x)).replace(/[`*{}]/g, '');
  const toolBtn = (t, cls = '') => `<a class="toolbtn ${cls}" href="${A.tools[t].href}">${esc(A.tools[t].verb)} →</a>`;
  const diff = (d) => `<span class="chip diff diff-${d}">${d}</span>`;
  const mins = (n) => `<span class="chip">${n} min</span>`;

  /* ---------- search ---------- */
  const STOP = new Set('how do i use on the a an to with my me for in of and or is it what can you your does make get best way using about this that when why which are be at as by from into'.split(' '));
  function haystack(l) {
    if (l._hay) return l._hay;
    const parts = [];
    const add = (x) => { if (x == null) return; if (Array.isArray(x)) x.forEach(add); else if (typeof x === 'object' && !x.tag) Object.values(x).forEach(add); else parts.push(plain(x)); };
    add([l.sections, l.beginner, l.advanced, l.tryit, l.mistakes, l.learn, l.need, l.steps, l.setup, l.listen, l.challenge, l.objective, l.variations]);
    const norm = (s) => ' ' + s.toLowerCase().replace(/[^a-z0-9&.-]+/g, ' ') + ' ';
    l._hay = {
      title: norm(l.title),
      meta: norm([l.desc, ...l.genres, ...l.equipment, ...l.effects, ...l.perf, cat(l.cat).title, l.difficulty, l.type].join(' ')),
      body: norm(parts.join(' '))
    };
    return l._hay;
  }
  function tokens(q) {
    return q.toLowerCase().replace(/[?!.,"']/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
  }
  function searchLessons(q) {
    const toks = tokens(q);
    if (!toks.length) return [];
    const groups = toks.map((t) => {
      const g = new Set([t]);
      const stem = t.replace(/(ing|es|s)$/, '');
      if (stem.length > 2) g.add(stem);
      (A.synonyms[t] || A.synonyms[stem] || []).forEach((s) => g.add(s));
      return [...g];
    });
    const out = [];
    for (const l of A.lessons) {
      const h = haystack(l);
      let score = 0, matched = 0;
      for (const g of groups) {
        let best = 0;
        for (const w of g) {
          const primary = w === g[0] ? 1 : 0.7;
          let s = 0;
          const ww = ' ' + w;
          if (h.title.includes(ww)) s = 8; else if (h.meta.includes(ww)) s = 4; else if (h.body.includes(ww)) s = 1 + Math.min(2, h.body.split(ww).length / 6);
          best = Math.max(best, s * primary);
        }
        if (best) { matched++; score += best; }
      }
      const phrase = toks.join(' ');
      if (toks.length > 1 && (h.title.includes(' ' + phrase) || h.meta.includes(' ' + phrase))) score += 20;
      if (matched) out.push({ l, score: score * (matched / groups.length) ** 2 });
    }
    return out.sort((a, b) => b.score - a.score).map((x) => x.l);
  }

  /* ---------- diagrams ---------- */
  function layers(d) {
    const depth = {};
    const ins = (id) => d.links.filter((k) => k[1] === id).map((k) => k[0]);
    const dep = (id, seen = 0) => (depth[id] != null ? depth[id] : (depth[id] = ins(id).length && seen < 20 ? 1 + Math.max(...ins(id).map((x) => dep(x, seen + 1))) : 0));
    d.nodes.forEach((n) => dep(n.id));
    d.nodes.forEach((n) => { if (!ins(n.id).length) { const outs = d.links.filter((k) => k[0] === n.id).map((k) => depth[k[1]]); if (outs.length) depth[n.id] = Math.max(0, Math.min(...outs) - 1); } });
    const cols = [];
    d.nodes.forEach((n) => (cols[depth[n.id]] = cols[depth[n.id]] || []).push(n));
    return cols;
  }
  function diagramSVG(key, vertical) {
    const d = A.diagrams[key];
    const cols = layers(d);
    const W = vertical ? 160 : 190, H = 62, gapB = 14;
    const maxLab = Math.max(0, ...d.links.map((k) => (k[3] ? k[3].length * 6.2 + 26 : 0)));
    const gapA = vertical ? 58 : Math.max(76, maxLab);
    const pos = {};
    const maxN = Math.max(...cols.map((c) => c.length));
    let w, h;
    if (!vertical) {
      w = cols.length * W + (cols.length - 1) * gapA; h = maxN * H + (maxN - 1) * gapB;
      cols.forEach((c, i) => { const off = (h - (c.length * H + (c.length - 1) * gapB)) / 2; c.forEach((n, j) => (pos[n.id] = { x: i * (W + gapA), y: off + j * (H + gapB) })); });
    } else {
      w = maxN * W + (maxN - 1) * gapB; h = cols.length * H + (cols.length - 1) * gapA;
      cols.forEach((c, i) => { const off = (w - (c.length * W + (c.length - 1) * gapB)) / 2; c.forEach((n, j) => (pos[n.id] = { x: off + j * (W + gapB), y: i * (H + gapA) })); });
    }
    const pad = 6;
    let s = `<svg class="dia" style="max-width:${Math.round((w + pad * 2) * 1.05)}px" viewBox="${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}" role="img" aria-labelledby="dt-${key}" preserveAspectRatio="xMidYMid meet">`;
    s += `<title id="dt-${key}">${esc(d.title)}</title><defs><marker id="ah-${key}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
    d.links.forEach(([a, b, kind, label]) => {
      const p = pos[a], q = pos[b];
      let x1, y1, x2, y2;
      if (!vertical) { x1 = p.x + W; y1 = p.y + H / 2; x2 = q.x - 3; y2 = q.y + H / 2; } else { x1 = p.x + W / 2; y1 = p.y + H; x2 = q.x + W / 2; y2 = q.y - 3; }
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const path = !vertical ? `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` : `M${x1} ${y1} C${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
      s += `<path class="ln ln-${kind}" d="${path}" marker-end="url(#ah-${key})"/>`;
      if (label) {
        const tw = label.length * 6.2 + 10;
        s += `<g class="ll"><rect x="${mx - tw / 2}" y="${my - 9}" width="${tw}" height="16" rx="8"/><text x="${mx}" y="${my + 3}" text-anchor="middle">${esc(label)}</text></g>`;
      }
    });
    d.nodes.forEach((n) => {
      const p = pos[n.id];
      const m1 = Math.floor((W - 22) / 7.8), m2 = Math.floor((W - 22) / 6.4);
      const lab = n.label.length > m1 ? n.label.slice(0, m1 - 1) + '…' : n.label;
      const sub = n.sub && n.sub.length > m2 ? n.sub.slice(0, m2 - 1) + '…' : n.sub || '';
      s += `<g class="nd-${n.kind}"><rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="10"/><text class="t1" x="${p.x + 12}" y="${p.y + 25}">${esc(lab)}</text><text class="t2" x="${p.x + 12}" y="${p.y + 44}">${esc(sub)}</text></g>`;
    });
    return s + '</svg>';
  }
  function diagramBlock(key) {
    const d = A.diagrams[key];
    if (!d) return '';
    const flow = d.links.map(([a, b, kind, label]) => {
      const na = d.nodes.find((n) => n.id === a), nb = d.nodes.find((n) => n.id === b);
      const nm = (n) => esc(n.label) + (n.sub ? ` <span class="mute">[${esc(n.sub)}]</span>` : '');
      return `<li>${nm(na)} → ${nm(nb)}${label ? ` <span class="mute">(${esc(label)})</span>` : ''}${kind === 'air' ? ' <span class="mute">· through the air</span>' : kind === 'usb' ? ' <span class="mute">· USB</span>' : ''}</li>`;
    }).join('');
    return `<figure class="diagram" data-dia="${key}"><figcaption><span class="eyebrow">signal flow</span><b>${esc(d.title)}</b></figcaption>
      <div class="diasvg">${diagramSVG(key, window.innerWidth < 640)}</div>
      <div class="dlegend"><span class="k k-native">EP-2350</span><span class="k k-external">external gear</span><span class="k k-adapter">cable / adapter</span><span class="k k-air">acoustic (air)</span></div>
      <details class="flowtext"><summary>signal flow as text (full details)</summary><ol>${flow}</ol></details>
      ${d.notes.map((n) => `<p class="dnote">${inline(n)}</p>`).join('')}</figure>`;
  }
  let resizeT;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => document.querySelectorAll('figure.diagram').forEach((f) => ($('.diasvg', f).innerHTML = diagramSVG(f.dataset.dia, window.innerWidth < 640))), 150);
  });

  /* ---------- shared pieces ---------- */
  function card(l, opts = {}) {
    const c = cat(l.cat);
    return `<li class="lcard${isDone(l.id) ? ' done' : ''}"><a href="#/l/${l.id}">
      <span class="lnum">${opts.showCat ? esc(c.num + ' · ' + c.title) : l.type === 'exercise' ? 'exercise' : 'lesson'}</span>
      <span class="ltitle">${esc(l.title)}</span><span class="ldesc">${esc(l.desc)}</span>
      <span class="lmeta">${diff(l.difficulty)}${mins(l.duration)}${isDone(l.id) ? '<span class="chip ok">✓ done</span>' : ''}${isFav(l.id) ? '<span class="chip fav">★</span>' : ''}</span></a></li>`;
  }
  const crumbs = (items) => `<nav class="crumbs" aria-label="breadcrumb"><a href="#/">academy</a>${items.map((i) => ` <span aria-hidden="true">/</span> ${i.href ? `<a href="${i.href}">${esc(i.t)}</a>` : `<span aria-current="page">${esc(i.t)}</span>`}`).join('')}</nav>`;
  const storageNote = () => `<p class="storenote">${storageOK ? 'Your progress is saved in this browser only (local storage). It won’t follow you to another browser or device, and clearing site data erases it. No account, nothing uploaded.' : 'This browser is blocking local storage, so progress will be forgotten when you leave the page.'} <a href="#/me">manage progress</a></p>`;
  function toolStrip(ids, lead = 'try it yourself') {
    if (!ids || !ids.length) return '';
    return `<div class="toolstrip"><span class="eyebrow">${esc(lead)}</span>${ids.map((t) => `<div class="tool"><b>${esc(A.tools[t].name)}</b><span>${esc(A.tools[t].does)}</span>${toolBtn(t)}</div>`).join('')}</div>`;
  }

  /* ---------- views ---------- */
  function viewHome() {
    const rec = recommended();
    const all = A.lessons;
    const done = all.filter((l) => isDone(l.id)).length;
    const favs = all.filter((l) => isFav(l.id));
    return `
    <section class="hero lab">
      <div class="heroin">
        <p class="eyebrow">the fx‑mic performance academy · <span class="nd">Nola Drift</span> fx‑mic hub</p>
        <h1>learn your instrument.<br><em>explore your sound.</em><br>perform without limits.</h1>
        <p class="lead">Your FX-Mic is more than a microphone. It’s a performance instrument, an effects processor and a creative tool. Learn how to control your sound, build expressive performances, integrate your equipment and develop techniques that work with your own musical style.</p>
        <p class="lead2">No experience required. Every genre welcome.</p>
        <form class="bigsearch" role="search" onsubmit="return false"><label for="hq" class="vh">search the academy</label>
          <input id="hq" type="search" placeholder="try “how do I use delay on vocals?”" autocomplete="off"><button type="submit" class="button primary">search</button></form>
        <div class="stats"><div><b>${lessonCount}</b>lessons</div><div><b>${exCount}</b>exercises</div><div><b>${A.categories.length}</b>categories</div><div><b>${Object.keys(A.diagrams).length}</b>setup diagrams</div></div>
      </div>
    </section>
    ${done || rec ? `<section class="continue">
      <div class="prog"><div class="pbar" role="progressbar" aria-valuenow="${Math.round(done / all.length * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="overall progress"><i style="width:${(done / all.length) * 100}%"></i></div><span>${done} of ${all.length} complete</span></div>
      ${rec ? `<a class="nextup" href="#/l/${rec.id}"><span class="eyebrow">${done ? 'recommended next' : 'start here'}</span><b>${esc(rec.title)}</b><span>${esc(rec.desc)}</span></a>` : '<p>You’ve completed everything. Go make something.</p>'}
    </section>` : ''}
    <section><div class="secnum">the curriculum</div><h2>ten ways in</h2>
      <ul class="cats">${A.categories.map((c) => { const ls = inCat(c.id); const p = pct(ls); return `<li><a href="#/c/${c.id}" class="ccard"><span class="cglyph" aria-hidden="true">${c.glyph}</span><span class="cnum">${c.num}</span><span class="ctitle">${esc(c.title)}</span><span class="cblurb">${esc(c.blurb)}</span><span class="cfoot"><span>${ls.length} ${c.id === 'ex' ? 'exercises' : 'lessons'}</span><span class="minibar"><i style="width:${p}%"></i></span><span>${p}%</span></span></a></li>`; }).join('')}</ul>
    </section>
    <section><div class="secnum">how to read the lessons</div><h2>honest labels</h2>
      <p class="lead">Every claim about the mic is checked against the <a href="${A.source.guide}" target="_blank" rel="noopener">official EP-2350 guide</a> (checked ${A.source.checked}). Where a lesson goes beyond it, it says so.</p>
      <ul class="legend">${Object.entries(A.labels).map(([k, v]) => `<li>${labelPill(k)}<span><b>${esc(v.long)}</b>${esc(v.desc)}</span></li>`).join('')}</ul>
      <p class="mute small">Untagged text is general performance or practice advice.</p>
    </section>
    ${favs.length ? `<section><div class="secnum">saved</div><h2>your favourites</h2><ul class="lgrid">${favs.map((l) => card(l, { showCat: true })).join('')}</ul></section>` : ''}
    <section><div class="secnum">practice</div><h2>exercises to start with</h2>
      <ul class="lgrid">${['ex-the-moving-voice', 'ex-one-effect-five-sounds', 'ex-the-unexpected-shake', 'ex-three-minute-sound-experiment'].map((id) => card(L.get(id))).join('')}</ul>
      <p><a class="button" href="#/c/ex">all exercises →</a></p></section>
    <section><div class="secnum">the workshop</div><h2>the academy teaches. the tools build.</h2>
      ${toolStrip(['forge', 'fxmaker', 'sampleforge', 'assistant'], 'hub tools')}
      <p><a class="button" href="#/diagrams">all setup diagrams →</a></p></section>
    ${storageNote()}`;
  }

  function viewCat(id) {
    const c = cat(id);
    if (!c) return notFound();
    const ls = inCat(id);
    const extra = A.lessons.filter((l) => l.also.includes(id));
    let groups = [[null, ls]];
    if (id === 'live') groups = [['lessons', ls.filter((l) => !l.id.startsWith('scenario-'))], ['performance scenarios', ls.filter((l) => l.id.startsWith('scenario-'))]];
    if (id === 'vocal') groups = [['vocal techniques', ls.slice(0, 3)], ['vocal effects', ls.slice(3)]];
    if (id === 'ex') groups = ['beginner', 'intermediate', 'advanced'].map((d) => [d, ls.filter((l) => l.difficulty === d)]);
    const p = pct(ls);
    return `${crumbs([{ t: c.title }])}
    <header class="chead lab"><span class="cglyph big" aria-hidden="true">${c.glyph}</span><div><div class="secnum">${c.num}</div><h1>${esc(c.title)}</h1><p class="lead">${esc(c.blurb)}</p>
      <div class="prog"><div class="pbar"><i style="width:${p}%"></i></div><span>${p}% complete</span></div></div></header>
    ${id === 'genre' ? '<div class="callout">These lessons teach techniques through genres. None of them belongs to one genre: a metal vocalist can take the dub delay, a folk singer the industrial filter.</div>' : ''}
    ${id === 'inst' ? `<div class="callout">${labelPill('native')} The official guide lists no audio input besides the built-in microphone. Start with <a href="#/l/instruments-how-the-mic-hears">how the FX-Mic hears instruments</a>.</div>` : ''}
    ${groups.map(([h, g]) => g.length ? `${h ? `<h3 class="grouph">${esc(h)}</h3>` : ''}<ul class="lgrid">${g.map((l) => card(l)).join('')}</ul>` : '').join('')}
    ${extra.length ? `<h3 class="grouph">practice exercises</h3><ul class="lgrid">${extra.map((l) => card(l)).join('')}</ul>` : ''}
    ${id === 'live' || id === 'studio' ? `<p><a class="button" href="#/diagrams">all setup diagrams →</a></p>` : ''}
    ${navCats(id)}`;
  }
  function navCats(id) {
    const i = A.categories.findIndex((c) => c.id === id);
    const pv = A.categories[i - 1], nx = A.categories[i + 1];
    return `<nav class="pager">${pv ? `<a href="#/c/${pv.id}">← ${esc(pv.title)}</a>` : '<span></span>'}${nx ? `<a href="#/c/${nx.id}">${esc(nx.title)} →</a>` : ''}</nav>`;
  }

  function sectionHTML(s) {
    let h = s.h ? `<h3>${esc(s.h)}</h3>` : '';
    if (s.p) h += s.p.map((x) => `<p>${txt(x)}</p>`).join('');
    if (s.list) h += `<ul>${s.list.map((x) => `<li>${txt(x)}</li>`).join('')}</ul>`;
    if (s.steps) h += `<ol class="steps">${s.steps.map((x) => `<li>${txt(x)}</li>`).join('')}</ol>`;
    if (s.code) h += `<pre class="code"><code>${esc(s.code)}</code></pre>`;
    if (s.table) h += `<div class="tablewrap"><table><thead><tr><th>block</th><th>parameters (guide ranges)</th><th>notes</th></tr></thead><tbody>${s.table.map((r) => `<tr><td class="k">${esc(r[0])}</td><td>${inline(r[1])}</td><td>${inline(r[2])}</td></tr>`).join('')}</tbody></table></div>`;
    return `<div class="sec">${h}</div>`;
  }

  function viewLesson(id) {
    const l = L.get(id);
    if (!l) return notFound();
    P.last = id; P.seen[id] = Date.now(); save();
    const c = cat(l.cat);
    const nx = nextOf(l), pv = prevOf(l);
    const ex = l.type === 'exercise';
    const tags = `<div class="tags"><span class="tlabel">genres</span>${l.genres.map((g) => `<a class="chip tag" href="#/search?q=${encodeURIComponent(g)}">${esc(g)}</a>`).join('')}</div>
      <div class="tags"><span class="tlabel">equipment</span>${l.equipment.map((g) => `<span class="chip tag eq">${esc(g)}</span>`).join('')}</div>`;
    const actions = `<div class="actions"><button type="button" class="button ${isDone(id) ? 'primary' : ''}" data-act="done" aria-pressed="${isDone(id)}">${isDone(id) ? '✓ completed' : 'mark complete'}</button>
      <button type="button" class="button" data-act="fav" aria-pressed="${isFav(id)}">${isFav(id) ? '★ saved' : '☆ save'}</button></div>`;
    let body = '';
    if (ex) {
      const prac = (P.practice[id] || []);
      body += `<div class="exgrid">
        <div class="exbox"><span class="eyebrow">objective</span><p>${inline(l.objective)}</p></div>
        <div class="exbox"><span class="eyebrow">difficulty</span><p>${diff(l.difficulty)}</p></div>
        <div class="exbox"><span class="eyebrow">required equipment</span><p>${l.need.map(txt).join('<br>')}</p></div>
        <div class="exbox"><span class="eyebrow">suggested effect setup</span><p>${inline(l.setup)}</p></div></div>
        <div class="sec"><h3>instructions</h3><ol class="steps">${l.steps.map((x) => `<li>${txt(x)}</li>`).join('')}</ol></div>
        <div class="timer lab" data-mins="${l.practice}"><div><span class="eyebrow">practice duration</span><b class="tclock" aria-live="polite">${String(l.practice).padStart(2, '0')}:00</b></div>
          <div class="tbtns"><button type="button" class="button primary" data-act="tstart">start</button><button type="button" class="button" data-act="treset">reset</button><button type="button" class="button" data-act="log">log a session</button></div>
          <p class="tlog">${prac.length ? `practised ${prac.length}× · last ${new Date(prac[prac.length - 1]).toLocaleDateString()}` : 'not practised yet'}</p></div>
        <div class="sec"><h3>what to listen for</h3><p>${inline(l.listen)}</p></div>
        ${l.variations ? `<div class="sec"><h3>variations</h3><div class="vars">${Object.entries(l.variations).map(([k, v]) => `<div>${diff(k)}<p>${inline(v)}</p></div>`).join('')}</div></div>` : ''}
        <div class="sec challenge"><h3>optional challenge</h3><p>${inline(l.challenge)}</p></div>`;
    } else {
      body += `<div class="twocol"><div class="sec"><h3>what you will learn</h3><ul>${l.learn.map((x) => `<li>${txt(x)}</li>`).join('')}</ul></div>
        <div class="sec"><h3>what you need</h3><ul>${l.need.map((x) => `<li>${txt(x)}</li>`).join('')}</ul></div></div>`;
      if (l.beginner || l.advanced) {
        body += `<div class="levels"><div class="lvtabs" role="tablist"><button role="tab" type="button" aria-selected="true" data-lv="b" id="tab-b" aria-controls="lv-b">beginner explanation</button><button role="tab" type="button" aria-selected="false" data-lv="a" id="tab-a" aria-controls="lv-a">advanced explanation</button></div>
          <div class="lvpane" id="lv-b" role="tabpanel" aria-labelledby="tab-b">${(l.beginner || []).map((x) => `<p>${txt(x)}</p>`).join('')}</div>
          <div class="lvpane" id="lv-a" role="tabpanel" aria-labelledby="tab-a" hidden>${(l.advanced || []).map((x) => `<p>${txt(x)}</p>`).join('')}</div></div>`;
      }
      if (l.sections && l.sections.length) body += `<h2 class="part">the lesson</h2>${l.sections.map(sectionHTML).join('')}`;
    }
    if (l.diagram) body += diagramBlock(l.diagram);
    if (l.tryit) {
      const t = l.tryit;
      body += `<div class="tryit lab"><span class="eyebrow">try it yourself</span><ol>${t.steps.map((x) => `<li>${txt(x)}</li>`).join('')}</ol>${t.tool ? toolBtn(t.tool, 'big') : ''}</div>`;
    }
    if (l.mistakes && l.mistakes.length) body += `<div class="sec mistakes"><h3>common mistakes</h3><ul>${l.mistakes.map((x) => `<li>${txt(x)}</li>`).join('')}</ul></div>`;
    body += toolStrip(l.tools.filter((t) => !(l.tryit && l.tryit.tool === t)), 'related tools');
    const rel = l.related.map((r) => L.get(r)).filter(Boolean);
    return `${crumbs([{ t: c.title, href: '#/c/' + c.id }, { t: l.title }])}
    <article class="lesson">
      <header class="lhead"><div class="secnum">${c.num} · ${esc(c.title)} · ${ex ? 'exercise' : 'lesson'}</div><h1>${esc(l.title)}</h1><p class="lead">${esc(l.desc)}</p>
        <div class="lmeta">${diff(l.difficulty)}${mins(l.duration)}${l.perf.map((p) => `<a class="chip" href="#/search?f=${p}">${esc(p)}</a>`).join('')}</div>${tags}${actions}</header>
      ${body}
      ${rel.length ? `<div class="sec"><h3>related lessons</h3><ul class="lgrid small">${rel.map((r) => card(r, { showCat: true })).join('')}</ul></div>` : ''}
      <div class="nextstep">${nx ? `<a class="nextup" href="#/l/${nx.id}"><span class="eyebrow">next step</span><b>${esc(nx.title)}</b><span>${esc(nx.desc)}</span></a>` : ''}</div>
      <nav class="pager">${pv ? `<a href="#/l/${pv.id}">← ${esc(pv.title)}</a>` : `<a href="#/c/${c.id}">← ${esc(c.title)}</a>`}${actions.replace('class="actions"', 'class="actions end"')}</nav>
    </article>`;
  }

  function viewSearch(params) {
    const q = params.get('q') || '';
    const f = new Set((params.get('f') || '').split(',').filter(Boolean));
    const g = params.get('g') || '', e = params.get('e') || '', cc = params.get('c') || '';
    let res = q.trim() ? searchLessons(q) : A.lessons.slice();
    res = res.filter((l) => [...f].every((id) => { const fl = A.filters.find((x) => x.id === id); return !fl || fl.test(l); }));
    if (g) res = res.filter((l) => l.genres.includes(g) || l.genres.includes('all genres'));
    if (e) res = res.filter((l) => l.effects.includes(e));
    if (cc) res = res.filter((l) => l.cat === cc);
    const opt = (list, cur, all) => `<option value="">${all}</option>` + list.map((v) => `<option value="${esc(v.v || v)}"${(v.v || v) === cur ? ' selected' : ''}>${esc(v.t || v)}</option>`).join('');
    return `${crumbs([{ t: 'search' }])}
    <header class="shead"><h1>find a lesson</h1>
      <form class="bigsearch" role="search" onsubmit="return false"><label for="sq" class="vh">search</label><input id="sq" type="search" value="${esc(q)}" placeholder="topic, effect, genre, instrument…" autocomplete="off"><button class="button primary" type="submit">search</button></form>
      <div class="chips" role="group" aria-label="filters">${A.filters.map((x) => `<button type="button" class="fchip" data-f="${x.id}" aria-pressed="${f.has(x.id)}">${esc(x.label.toUpperCase())}</button>`).join('')}</div>
      <div class="selects">
        <label>genre<select data-s="g">${opt(A.genres.filter((x) => x !== 'all genres'), g, 'any genre')}</select></label>
        <label>effect<select data-s="e">${opt(A.effectCats, e, 'any effect')}</select></label>
        <label>category<select data-s="c">${opt(A.categories.map((x) => ({ v: x.id, t: x.title })), cc, 'any category')}</select></label>
        ${q || f.size || g || e || cc ? '<a class="clear" href="#/search">clear all</a>' : ''}
      </div></header>
    <p class="count" aria-live="polite">${res.length} ${res.length === 1 ? 'result' : 'results'}${q ? ` for “${esc(q)}”` : ''}</p>
    ${res.length ? `<ul class="lgrid">${res.map((l) => card(l, { showCat: true })).join('')}</ul>` : `<div class="callout">Nothing matched. Try fewer words, an effect name (delay, reverb, filter) or a genre.</div>`}`;
  }

  function viewMe() {
    const all = A.lessons;
    const done = all.filter((l) => isDone(l.id)).sort((a, b) => P.done[b.id] - P.done[a.id]);
    const favs = all.filter((l) => isFav(l.id));
    const prac = Object.entries(P.practice).filter(([id]) => L.has(id)).sort((a, b) => b[1][b[1].length - 1] - a[1][a[1].length - 1]);
    const rec = recommended();
    return `${crumbs([{ t: 'my progress' }])}<h1>my progress</h1>
    ${storageNote()}
    <div class="prog big"><div class="pbar"><i style="width:${(done.length / all.length) * 100}%"></i></div><span>${done.length} of ${all.length} complete</span></div>
    <ul class="catprog">${A.categories.map((c) => { const ls = inCat(c.id); const p = pct(ls); return `<li><a href="#/c/${c.id}">${esc(c.num + ' ' + c.title)}</a><span class="minibar"><i style="width:${p}%"></i></span><span>${ls.filter((l) => isDone(l.id)).length}/${ls.length}</span></li>`; }).join('')}</ul>
    ${rec ? `<a class="nextup" href="#/l/${rec.id}"><span class="eyebrow">recommended next</span><b>${esc(rec.title)}</b><span>${esc(rec.desc)}</span></a>` : ''}
    <h2>favourites</h2>${favs.length ? `<ul class="lgrid">${favs.map((l) => card(l, { showCat: true })).join('')}</ul>` : '<p class="mute">Nothing saved yet. Use ☆ save on any lesson.</p>'}
    <h2>practice log</h2>${prac.length ? `<ul class="plog">${prac.map(([id, ts]) => `<li><a href="#/l/${id}">${esc(L.get(id).title)}</a><span>${ts.length}× · last ${new Date(ts[ts.length - 1]).toLocaleDateString()}</span></li>`).join('')}</ul>` : '<p class="mute">Log a session from any exercise’s practice timer.</p>'}
    <h2>completed</h2>${done.length ? `<ul class="plog">${done.map((l) => `<li><a href="#/l/${l.id}">${esc(l.title)}</a><span>${new Date(P.done[l.id]).toLocaleDateString()}</span></li>`).join('')}</ul>` : '<p class="mute">Nothing yet. Every lesson has a “mark complete” button.</p>'}
    <h2>move or reset</h2>
    <p>Progress can’t sync by itself. To move it to another browser or device, export it here and import it there.</p>
    <div class="actions"><button type="button" class="button" data-act="export">export progress (.json)</button>
      <label class="button" for="impf">import progress</label><input id="impf" type="file" accept="application/json,.json" class="vh">
      <button type="button" class="button danger" data-act="reset">reset all progress</button></div>
    <p class="mute small" id="mestatus" aria-live="polite"></p>`;
  }

  function viewDiagrams() {
    return `${crumbs([{ t: 'setup diagrams' }])}<h1>performance setup diagrams</h1>
    <p class="lead">Real signal flow, with the cables and adapters you need. The FX-Mic has one stereo line output and, per the official guide, no audio input besides its microphone. Diagrams never show a connection the mic doesn’t have.</p>
    ${Object.keys(A.diagrams).map(diagramBlock).join('')}`;
  }
  const notFound = () => `<h1>not found</h1><p>That page isn’t in the academy. <a href="#/">back to the start</a></p>`;

  /* ---------- router ---------- */
  let timer = null;
  function route() {
    clearInterval(timer); timer = null;
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const parts = path.split('/');
    let html, title = 'Performance Academy';
    if (!path) html = viewHome();
    else if (parts[0] === 'c') { html = viewCat(parts[1]); title = (cat(parts[1]) || {}).title || title; }
    else if (parts[0] === 'l') { html = viewLesson(parts[1]); title = (L.get(parts[1]) || {}).title || title; }
    else if (parts[0] === 'search') { html = viewSearch(new URLSearchParams(qs || '')); title = 'Search'; }
    else if (parts[0] === 'me') { html = viewMe(); title = 'My progress'; }
    else if (parts[0] === 'diagrams') { html = viewDiagrams(); title = 'Setup diagrams'; }
    else html = notFound();
    app.innerHTML = html;
    document.title = `${title} · FX-Mic Performance Academy · Nola Drift`;
    document.querySelectorAll('.anav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + parts[0] && !a.classList.contains('brand') && ['', 'search', 'me', 'diagrams'].includes(parts[0])));
    if (!route.keepScroll) window.scrollTo(0, 0);
    route.keepScroll = false;
    const hdr = $('h1', app);
    if (route.focus && hdr) { hdr.setAttribute('tabindex', '-1'); hdr.focus({ preventScroll: true }); }
    route.focus = true;
    bind();
  }
  route.focus = false;

  function goSearch(q, keepFocus) {
    const p = new URLSearchParams(location.hash.split('?')[1] || '');
    if (q != null) { if (q) p.set('q', q); else p.delete('q'); }
    const s = p.toString();
    route.keepScroll = true; route.focus = false;
    history.replaceState(null, '', '#/search' + (s ? '?' + s : ''));
    route();
    if (keepFocus) { const i = $('#sq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  }

  function bind() {
    const hq = $('#hq');
    if (hq) hq.form.addEventListener('submit', () => { location.hash = '#/search?q=' + encodeURIComponent(hq.value.trim()); });
    const sq = $('#sq');
    if (sq) {
      let t;
      sq.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => goSearch(sq.value.trim(), true), 220); });
      sq.form.addEventListener('submit', () => goSearch(sq.value.trim(), true));
      app.querySelectorAll('.fchip').forEach((b) => b.addEventListener('click', () => {
        const p = new URLSearchParams(location.hash.split('?')[1] || '');
        const f = new Set((p.get('f') || '').split(',').filter(Boolean));
        f.has(b.dataset.f) ? f.delete(b.dataset.f) : f.add(b.dataset.f);
        if (f.size) p.set('f', [...f].join(',')); else p.delete('f');
        route.keepScroll = true; route.focus = false;
        history.replaceState(null, '', '#/search?' + p.toString()); route();
        const nb = app.querySelector(`.fchip[data-f="${b.dataset.f}"]`); if (nb) nb.focus();
      }));
      app.querySelectorAll('select[data-s]').forEach((s) => s.addEventListener('change', () => {
        const p = new URLSearchParams(location.hash.split('?')[1] || '');
        if (s.value) p.set(s.dataset.s, s.value); else p.delete(s.dataset.s);
        route.keepScroll = true; route.focus = false;
        history.replaceState(null, '', '#/search?' + p.toString()); route();
        const ns = app.querySelector(`select[data-s="${s.dataset.s}"]`); if (ns) ns.focus();
      }));
    }
    app.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act, b)));
    const tabs = app.querySelectorAll('.lvtabs [role=tab]');
    tabs.forEach((t) => {
      t.addEventListener('click', () => selectTab(t));
      t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const o = [...tabs].find((x) => x !== t); selectTab(o); o.focus(); } });
    });
    const imp = $('#impf');
    if (imp) imp.addEventListener('change', () => {
      const f = imp.files[0]; if (!f) return;
      f.text().then((s) => {
        const d = JSON.parse(s);
        if (!d || typeof d.done !== 'object') throw new Error('bad');
        P = Object.assign(blank(), d); save(); route.keepScroll = true; route();
        $('#mestatus').textContent = 'Progress imported.';
      }).catch(() => { $('#mestatus').textContent = 'That file isn’t an academy progress export.'; });
    });
  }
  function selectTab(t) {
    app.querySelectorAll('.lvtabs [role=tab]').forEach((x) => { const on = x === t; x.setAttribute('aria-selected', on); $('#lv-' + x.dataset.lv).hidden = !on; });
  }
  function currentId() { const m = location.hash.match(/^#\/l\/([a-z0-9-]+)/); return m && m[1]; }
  function act(a, btn) {
    const id = currentId();
    if (a === 'done') { toggleDone(id); route.keepScroll = true; route.focus = false; route(); const b = app.querySelector('[data-act=done]'); if (b) b.focus(); }
    else if (a === 'fav') { toggleFav(id); route.keepScroll = true; route.focus = false; route(); const b = app.querySelector('[data-act=fav]'); if (b) b.focus(); }
    else if (a === 'log') { logPractice(id); route.keepScroll = true; route.focus = false; route(); const b = app.querySelector('[data-act=log]'); if (b) b.focus(); }
    else if (a === 'tstart' || a === 'treset') {
      const box = btn.closest('.timer'), clock = $('.tclock', box), sb = $('[data-act=tstart]', box);
      const total = +box.dataset.mins * 60;
      if (a === 'treset') { clearInterval(timer); timer = null; box.dataset.left = total; clock.textContent = fmtT(total); sb.textContent = 'start'; box.classList.remove('running', 'finished'); return; }
      if (timer) { clearInterval(timer); timer = null; sb.textContent = 'resume'; box.classList.remove('running'); return; }
      let left = box.dataset.left != null ? +box.dataset.left : total;
      if (left <= 0) left = total;
      box.classList.add('running'); box.classList.remove('finished'); sb.textContent = 'pause';
      const end = Date.now() + left * 1000;
      timer = setInterval(() => {
        left = Math.max(0, Math.round((end - Date.now()) / 1000)); box.dataset.left = left; clock.textContent = fmtT(left);
        if (!left) { clearInterval(timer); timer = null; box.classList.remove('running'); box.classList.add('finished'); sb.textContent = 'start again'; clock.textContent = 'done'; }
      }, 250);
    }
    else if (a === 'export') {
      const blob = new Blob([JSON.stringify(P, null, 2)], { type: 'application/json' });
      const u = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = u; el.download = 'fx-mic-academy-progress.json'; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
    else if (a === 'reset') {
      if (btn.dataset.armed) { P = blank(); save(); route.keepScroll = true; route(); $('#mestatus').textContent = 'Progress reset.'; }
      else { btn.dataset.armed = '1'; btn.textContent = 'tap again to erase everything'; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'reset all progress'; } }, 4000); }
    }
  }
  const fmtT = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); const i = $('#hq') || $('#sq'); if (i) i.focus(); else location.hash = '#/search'; }
  });
  window.ACADEMY_APP = { searchLessons, recommended, L };
  route();
})();
