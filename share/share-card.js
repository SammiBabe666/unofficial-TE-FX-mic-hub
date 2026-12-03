/* FX SHARE STUDIO · share card
 * Draws the PNG recipe card on a <canvas>, entirely in the browser.
 * The QR on a card is always the real code for that recipe's link (passed in as a qrPlan from
 * share-core), drawn dark-on-white with a full quiet zone whatever the theme, so it scans.
 */
(function (root) {
  'use strict';
  const LAYOUTS = { portrait: [1080, 1350], square: [1080, 1080], story: [1080, 1920] };
  const THEMES = {
    gothic: { name: 'Nola Drift Gothic', bg: ['#0b090b', '#1c0d13'], ink: '#efe6dc', mute: '#a69485', accent: '#b3263a', accent2: '#c9a24a', title: 'Grenze Gotisch', body: 'IM Fell', motif: 'arches' },
    industrial: { name: 'Industrial', bg: ['#141210', '#221c16'], ink: '#ece6dc', mute: '#9c9286', accent: '#f2b705', accent2: '#b4451f', title: 'mono', body: 'mono', motif: 'hazard' },
    jungle: { name: 'Jungle', bg: ['#04130b', '#0c2a17'], ink: '#e9f5e1', mute: '#93b59a', accent: '#9be15d', accent2: '#f2a81d', title: 'sans', body: 'sans', motif: 'leaves' },
    rave: { name: 'Neon Rave', bg: ['#07031a', '#1a0638'], ink: '#f4ecff', mute: '#a99cc8', accent: '#ff2fa8', accent2: '#22e4ff', title: 'sans', body: 'mono', motif: 'grid' },
    minimal: { name: 'Minimal Technical', bg: ['#f2f2ef', '#f2f2ef'], ink: '#111111', mute: '#6b6b64', accent: '#ff5a1f', accent2: '#111111', title: 'sans', body: 'mono', motif: 'ticks', light: true }
  };
  const FAM = { mono: 'ui-monospace,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace', sans: '"Inter","Helvetica Neue",Helvetica,Arial,sans-serif' };
  const fam = f => FAM[f] || `"${f}",Georgia,serif`;
  let fontsReady = null;
  function loadFonts(base) {
    if (fontsReady) return fontsReady;
    if (typeof FontFace === 'undefined' || !document.fonts) return (fontsReady = Promise.resolve());
    const list = [['Grenze Gotisch', 'grenze-gotisch.woff'], ['IM Fell', 'fell-roman.woff']];
    fontsReady = Promise.all(list.map(([n, f]) => new FontFace(n, `url(${base}the-low-way/fonts/${f})`).load().then(ff => document.fonts.add(ff)).catch(() => {})));
    return fontsReady;
  }
  // deterministic pseudo-random from a string, for the waveform motif
  function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
  function wrap(ctx, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW) { line = t; continue; }
      if (line) lines.push(line); line = w;
      while (ctx.measureText(line).width > maxW && line.length > 1) { let k = line.length; while (k > 1 && ctx.measureText(line.slice(0, k)).width > maxW) k--; lines.push(line.slice(0, k)); line = line.slice(k); }
      if (lines.length >= maxLines) break;
    }
    if (line && lines.length < maxLines) lines.push(line);
    const used = lines.join(' ').length;
    if (lines.length && used < words.join(' ').length) { let l = lines[lines.length - 1]; while (l && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1); lines[lines.length - 1] = l.replace(/\s+$/, '') + '…'; }
    return lines;
  }
  function fitTitle(ctx, text, family, maxW, start, min, maxLines) {
    for (let s = start; s >= min; s -= 4) { ctx.font = `700 ${s}px ${family}`; const L = wrap(ctx, text, maxW, maxLines); if (!L.some(l => l.endsWith('…'))) return { size: s, lines: L }; }
    ctx.font = `700 ${min}px ${family}`; return { size: min, lines: wrap(ctx, text, maxW, maxLines) };
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function motif(ctx, T, W, H, acc, R) {
    ctx.save();
    if (T.motif === 'arches') {
      ctx.strokeStyle = hexA(T.accent2, .14); ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) { const w = W * (.5 + i * .14), x = (W - w) / 2, y = H * .06 + i * 26; ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x, y + w * .45); ctx.quadraticCurveTo(x, y, W / 2, y - 10); ctx.quadraticCurveTo(x + w, y, x + w, y + w * .45); ctx.lineTo(x + w, H); ctx.stroke(); }
    } else if (T.motif === 'hazard') {
      ctx.fillStyle = acc; for (let x = -40; x < W + 40; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 20, 0); ctx.lineTo(x, 20); ctx.lineTo(x - 20, 20); ctx.fill(); }
      ctx.fillStyle = hexA('#ffffff', .03); for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
    } else if (T.motif === 'leaves') {
      for (let i = 0; i < 14; i++) { const x = R() * W, y = R() * H, s = 80 + R() * 160, a = R() * Math.PI; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = hexA(i % 3 ? '#2f7d3d' : T.accent, .08 + R() * .06); ctx.beginPath(); ctx.ellipse(0, 0, s, s * .28, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    } else if (T.motif === 'grid') {
      ctx.strokeStyle = hexA(T.accent2, .12); ctx.lineWidth = 1.5; const hz = H * .72;
      for (let i = 0; i < 14; i++) { const y = hz + Math.pow(i / 13, 2) * (H - hz); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (let i = -12; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 40, hz); ctx.lineTo(W / 2 + i * 220, H); ctx.stroke(); }
      const g = ctx.createRadialGradient(W * .8, H * .1, 10, W * .8, H * .1, W * .7); g.addColorStop(0, hexA(acc, .25)); g.addColorStop(1, hexA(acc, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (T.motif === 'ticks') {
      ctx.strokeStyle = hexA('#111111', .12); ctx.lineWidth = 1; for (let x = 40; x < W; x += 20) { ctx.beginPath(); ctx.moveTo(x, H - 30); ctx.lineTo(x, H - (x % 100 === 40 ? 50 : 38)); ctx.stroke(); }
    }
    ctx.restore();
  }
  function wave(ctx, x, y, w, h, R, color) {
    ctx.save(); ctx.fillStyle = color; const n = Math.floor(w / 9);
    for (let i = 0; i < n; i++) { const env = Math.sin(Math.PI * i / n) * .7 + .3, a = Math.max(.08, R() * env) * h; ctx.fillRect(x + i * 9, y + (h - a) / 2, 5, a); }
    ctx.restore();
  }

  // opts: {theme, layout, accent, background:'theme'|'solid'|'artwork', art (ImageBitmap|HTMLImageElement|null), showArt, showCredit, plan (qrPlan or null), scale}
  function render(canvas, env, opts) {
    const T = THEMES[opts.theme] || THEMES.gothic, [W0, H0] = LAYOUTS[opts.layout] || LAYOUTS.portrait, s = opts.scale || 1;
    canvas.width = W0 * s; canvas.height = H0 * s;
    const ctx = canvas.getContext('2d'); ctx.setTransform(s, 0, 0, s, 0, 0); ctx.textBaseline = 'alphabetic';
    const W = W0, H = H0, acc = /^#[0-9a-f]{6}$/i.test(opts.accent || '') ? opts.accent : T.accent, R = rng(env.id + env.metadata.title);
    const md = env.metadata, P = 72;
    // background
    if (opts.background === 'artwork' && opts.art) {
      const a = opts.art, sc = Math.max(W / a.width, H / a.height); ctx.drawImage(a, (W - a.width * sc) / 2, (H - a.height * sc) / 2, a.width * sc, a.height * sc);
      ctx.fillStyle = T.light ? 'rgba(242,242,239,.84)' : 'rgba(8,6,10,.78)'; ctx.fillRect(0, 0, W, H);
    } else if (opts.background === 'solid') { ctx.fillStyle = T.light ? '#ffffff' : '#0a0a0a'; ctx.fillRect(0, 0, W, H); }
    else { const g = ctx.createLinearGradient(0, 0, W * .3, H); g.addColorStop(0, T.bg[0]); g.addColorStop(1, T.bg[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    motif(ctx, T, W, H, acc, rng(env.id));
    // header
    let y = P + 18;
    ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(P + 8, y - 9, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = `600 24px ${FAM.mono}`; ctx.fillStyle = T.ink; ctx.fillText('NOLA DRIFT · FX-MIC HUB', P + 28, y);
    ctx.textAlign = 'right'; ctx.fillStyle = T.mute; ctx.fillText('FX SHARE STUDIO', W - P, y); ctx.textAlign = 'left';
    y += 26; ctx.fillStyle = hexA(T.light ? '#111111' : '#ffffff', .14); ctx.fillRect(P, y, W - P * 2, 2);
    y += 40;

    const plan = opts.plan && opts.plan.ok ? opts.plan : null;
    const story = opts.layout === 'story', square = opts.layout === 'square';
    const qrPx = plan ? Math.max(3, Math.min(10, Math.floor(((square ? 400 : 480) - 16) / (plan.modules + 8)))) : 0;
    const qrTile = plan ? qrPx * (plan.modules + 8) + 16 : 0;
    const art = opts.showArt && opts.art && opts.background !== 'artwork' ? opts.art : null;

    // artwork block
    if (art && !square) {
      const ah = story ? 560 : 300, aw = W - P * 2; ctx.save(); rr(ctx, P, y, aw, ah, 18); ctx.clip();
      const sc = Math.max(aw / art.width, ah / art.height); ctx.drawImage(art, P + (aw - art.width * sc) / 2, y + (ah - art.height * sc) / 2, art.width * sc, art.height * sc); ctx.restore();
      ctx.strokeStyle = hexA(acc, .6); ctx.lineWidth = 2; rr(ctx, P, y, aw, ah, 18); ctx.stroke(); y += ah + 40;
    }
    // genre chip
    if (md.genre) { ctx.font = `600 22px ${FAM.mono}`; const g = md.genre.toUpperCase(), gw = ctx.measureText(g).width + 32; ctx.strokeStyle = acc; ctx.lineWidth = 2; rr(ctx, P, y - 26, gw, 38, 19); ctx.stroke(); ctx.fillStyle = acc; ctx.fillText(g, P + 16, y); y += 40; }
    // title
    const tf = fam(T.title), tw = W - P * 2 - (square && plan ? 0 : 0);
    const t = fitTitle(ctx, md.title || 'untitled recipe', tf, tw, T.title === 'Grenze Gotisch' ? 112 : 96, 52, story ? 3 : 2);
    ctx.fillStyle = T.ink; t.lines.forEach(l => { y += t.size * .92; ctx.font = `700 ${t.size}px ${tf}`; ctx.fillText(l, P, y); }); y += Math.round(t.size * .28) + 14;
    ctx.font = `400 30px ${fam(T.body)}`; ctx.fillStyle = T.mute; ctx.fillText(opts.showCredit === false ? '' : `by ${md.creator || 'unknown'}`, P, y + 12); y += 44;
    wave(ctx, P, y, W - P * 2, 46, R, hexA(acc, .75)); y += 70;

    // body: description + controls + fx (left), QR (right or below)
    const sideQR = plan && !story;
    const colW = sideQR ? W - P * 2 - qrTile - 40 : W - P * 2;
    const top = y;
    ctx.font = `400 ${T.body === 'IM Fell' ? 30 : 26}px ${fam(T.body)}`; ctx.fillStyle = T.ink;
    const descLines = wrap(ctx, md.description, colW, square ? 3 : story ? 6 : 4); descLines.forEach(l => { ctx.fillText(l, P, y + 24); y += 38; }); if (descLines.length) y += 16;
    const row = (k, v) => { if (!v) return; ctx.font = `700 20px ${FAM.mono}`; ctx.fillStyle = acc; ctx.fillText(k, P, y + 20); ctx.font = `400 24px ${fam(T.body === 'IM Fell' ? 'IM Fell' : 'sans')}`; ctx.fillStyle = T.ink; const L = wrap(ctx, v, colW - 110, 2); L.forEach(l => { ctx.fillText(l, P + 110, y + 20); y += 32; }); y += 8; };
    row('HANDLE', env.recipe.controls.handle); row('SHAKE', env.recipe.controls.shake);
    if (!square || !plan) {
      y += 8; ctx.font = `600 20px ${FAM.mono}`; ctx.fillStyle = T.mute; ctx.fillText('ORANGE BUTTON', P, y + 20); y += 34;
      env.recipe.effects.slice(0, 4).forEach(e => { ctx.font = `700 22px ${FAM.mono}`; ctx.fillStyle = acc; ctx.fillText(String(e.slot), P, y + 22); ctx.font = `500 24px ${FAM.sans}`; ctx.fillStyle = T.ink; const L = wrap(ctx, e.name || '—', colW - 40, 1); ctx.fillText(L[0] || '', P + 34, y + 22); y += 34; });
    }
    // QR
    let qy = sideQR ? top : y + 30;
    const qx = sideQR ? W - P - qrTile : (W - qrTile) / 2;
    if (plan) {
      ctx.save(); ctx.shadowColor = hexA(acc, .55); ctx.shadowBlur = T.light ? 0 : 34; ctx.fillStyle = '#ffffff'; rr(ctx, qx, qy, qrTile, qrTile, 16); ctx.fill(); ctx.restore();
      const px = qrPx, full = px * (plan.modules + 8), off = (qrTile - full) / 2;
      root.NDQR.draw(ctx, plan.qr, qx + off, qy + off, px, { border: 4 });
      ctx.font = `600 19px ${FAM.mono}`; ctx.fillStyle = T.mute; ctx.textAlign = 'center'; ctx.fillText('SCAN · INSPECT · IMPORT', qx + qrTile / 2, qy + qrTile + 32); ctx.textAlign = 'left';
      if (!sideQR) y = qy + qrTile + 50;
    } else {
      const bw = sideQR ? qrTile : 0; if (!opts.noFileNote) { ctx.font = `600 20px ${FAM.mono}`; ctx.fillStyle = T.mute; ctx.fillText('TOO LARGE FOR A QR · SHARED AS A .NOLAFX.JSON FILE', P, Math.max(y, qy) + 40); y = Math.max(y, qy) + 60; void bw; }
    }
    // footer
    const fy = H - P - 70;
    ctx.fillStyle = hexA(T.light ? '#111111' : '#ffffff', .14); ctx.fillRect(P, fy, W - P * 2, 2);
    ctx.font = `600 19px ${FAM.mono}`; ctx.fillStyle = T.ink;
    const ok = env.compatibility.schemaValidated;
    ctx.fillText(`EP-2350 FX-MIC · ${ok ? 'CONFIG CHECKED ✓' : 'NOT VALID YET'} · ${env.compatibility.hardwareTested ? 'PLAYED ON HARDWARE BY CREATOR' : 'NOT HARDWARE-TESTED'}`, P, fy + 34);
    ctx.fillStyle = T.mute;
    const lic = (root.NDShare && root.NDShare.LICENSES[md.license] || {}).label || '';
    const orig = env.attribution.originalCreator && env.attribution.originalCreator !== md.creator ? ` · ORIGINAL: ${env.attribution.originalCreator.toUpperCase()}` : '';
    const foot = `NOLA-FX-SHARE V${env.schemaVersion || 1} · RECIPE V${env.version} · ${lic.toUpperCase()}${opts.showCredit === false ? '' : orig}`;
    ctx.fillText(wrap(ctx, foot, W - P * 2, 1)[0] || '', P, fy + 62);
    return canvas;
  }
  root.NDShareCard = { render, loadFonts, THEMES, LAYOUTS };
})(typeof self !== 'undefined' ? self : this);
