/* ND FX MAKER · core
 * The FX Maker's config generator and EP-2350 preset rules, moved out of build.html unchanged
 * so FX Share Studio can use the very same code instead of a second generator.
 * build.html and share.html both load this file; tests load it in node.
 * Rules: teenage.engineering/guides/ep-2350, carried in build.html's catalog (CAT.rules).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NDFXMaker = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MODES = { oneshot: 'one‑shot', startstop: 'start/stop', hold: 'hold' };

  // st: {name, fx:[4 catalog fx ids], s:[4 {id, mode}]}  →  the EP-2350 config.json object
  function config(CAT, st) {
    const C = Object.fromEntries(CAT.collections.map(c => [c.id, c]));
    const FX = Object.fromEntries(CAT.fx.map(f => [f.id, f]));
    const name = (st.name.trim() || 'MY PACK').toUpperCase();
    const presets = st.fx.map((id, i) => { const f = FX[id]; return Object.assign({ pos: i, name: f.preset.name, comment: `${f.desc} [from Nola Drift ${C[f.c].name} / ${f.pack}]` }, JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(f.preset).filter(([k]) => k !== 'name'))))); });
    const samples = st.s.map((x, i) => ({ pos: i, file: `${i + 1}.wav`, playmode: x.mode }));
    const safe = (typeof NDForge !== 'undefined' && NDForge.feedbackSafe) ? NDForge.feedbackSafe : (x => x);
    return { name, samples, presets: presets.map(safe) };
  }

  // one preset against the strict EP-2350 rules → list of problems (empty = fine)
  function presetErrors(rules, p) {
    const RR = rules.R, ONCE = new Set(rules.ONCE), SHAPES = new Set(rules.SHAPES);
    const e = [], L = p.list || []; if (!L.length) return ['empty chain']; const names = L.map(x => x.effect);
    // voice-only presets (rules.VOICE_ONLY, by preset name) leave SAMPLE out on purpose: the grey button is silent there
    if (!names.includes('SAMPLE') && !(rules.VOICE_ONLY || []).includes(p.name)) e.push('no SAMPLE block');
    for (const x of L) {
      const r = RR[x.effect]; if (!r) { e.push('unknown effect ' + x.effect); continue; }
      for (const [k, v] of Object.entries(x)) {
        if (k === 'effect') continue; if (k === 'BUS') { if (v !== 1 && v !== 2) e.push('BUS must be 1 or 2'); continue; }
        if (!r[k]) { e.push(`${x.effect} has no parameter ${k}`); continue; } const [lo, hi] = r[k]; if (typeof v !== 'number' || v < lo || v > hi) e.push(`${x.effect} ${k}=${v} outside ${lo}–${hi}`);
      }
    }
    for (const o of ONCE) if (names.filter(n => n === o).length > 1) e.push(o + ' used more than once');
    for (const m of ['handle', 'shake', 'lfo']) {
      const M = p[m]; if (!M) continue; if (m === 'lfo' && !SHAPES.has(M.shape)) e.push('bad lfo shape');
      if (M.target === 'lfo') { if (m !== 'handle' || M.param !== 'speed' || !p.lfo) e.push(m + ' lfo target not allowed'); continue; }
      const r = M.row; if (!Number.isInteger(r) || r < 0 || r >= L.length) { e.push(m + ' row outside the chain'); continue; }
      const rg = (RR[names[r]] || {})[M.param]; if (!rg) { e.push(`${m} param ${M.param} not on ${names[r]}`); continue; }
      const b = L[r][M.param], d = M.depth || 0, [lo, hi] = rg;
      if (b === undefined) { if (Math.abs(d) > hi - lo) e.push(m + ' depth larger than range'); }
      else for (const v of (m === 'lfo' ? [b - d, b + d] : [b + d])) if (v < lo - 1e-9 || v > hi + 1e-9) e.push(`${m} pushes ${names[r].toLowerCase()} ${M.param} to ${+v.toFixed(4)} (range ${lo}–${hi})`);
    }
    if (p.trigger && !(Number.isInteger(p.trigger.row) && p.trigger.row >= 0 && p.trigger.row < L.length)) e.push('trigger row outside the chain');
    return e;
  }
  return { config, presetErrors, MODES };
});
