/* FX STABILITY GUARD · engine
 * One validator for every way a configuration can leave a tool: saving as a finished creation,
 * exporting JSON, packaging a collection, sharing, and sending to the Installation Assistant.
 * The structural checks are the Forge's own (NDForge.validate, the guide's ranges); this file adds
 * the stability layer on top (feedback, gain, routing, length), sorts every finding into
 * PASS / WARNING / BLOCKED, applies the chosen profile, offers a listed repair and writes the
 * readable import report. Every rule it applies lives in forge/stability-rules.js.
 *
 * Nothing it says is a hardware guarantee: it checks the file, and says so.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./forge-core.js'), require('./stability-rules.js'));
  else root.NDGuard = factory(root.NDForge, root.NDGuardRules);
})(typeof self !== 'undefined' ? self : this, function (F, RULES) {
  'use strict';
  if (!F || !RULES) throw new Error('the FX Stability Guard needs forge/stability-rules.js and forge/forge-core.js');

  const { LIMITS, RANGES, ONCE, GAIN_PARAMS, ALIASES, byId, PROFILES, DEFAULT_PROFILE } = RULES;
  const EPS = 1e-9;
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const clone = o => JSON.parse(JSON.stringify(o));
  const r2 = v => +(+v).toFixed(4);
  const LABEL = { pass: 'Stable', warning: 'Review Required', blocked: 'Blocked' };
  const PROFILE_KEY = 'nd-guard-profile';

  // ------------------------------------------------------------------ input
  // Accepts config.json text, a config object, a single preset, or { config | text } wrappers.
  function toConfig(input) {
    if (typeof input === 'string') return { text: input };
    if (input && typeof input.text === 'string') return { text: input.text };
    if (input && isObj(input.config)) input = input.config;
    if (isObj(input) && Array.isArray(input.list) && !Array.isArray(input.presets)) input = wrapPreset(input);
    let text;
    try { text = JSON.stringify(input); } catch (e) { return { text: '', error: 'couldn\'t read this configuration: ' + e.message }; }
    return { text: text === undefined ? '' : text };
  }
  // A single preset is checked as slot 1 of a pack whose other slots are a clean SAMPLE.
  function wrapPreset(p, name) {
    const clean = i => ({ pos: i, name: 'CLEAN SIGNAL', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } });
    const first = Object.assign({}, clone(p), { pos: 0 });
    if (typeof first.name !== 'string' || !first.name.trim()) first.name = 'PRESET';
    const s = Array.isArray(first.list) ? first.list.findIndex(x => x && x.effect === 'SAMPLE') : -1;
    if (s >= 0 && !first.trigger) first.trigger = { row: s };
    return { name: name || 'SINGLE PRESET', presets: [first, clean(1), clean(2), clean(3)] };
  }

  // ------------------------------------------------------------------ worst case
  function modsOn(p, row, param) {
    return ['handle', 'shake', 'lfo'].map(k => [k, p[k]]).filter(([, m]) => isObj(m) && !('target' in m) && m.row === row && m.param === param && isNum(m.depth));
  }
  function span(p, row, param) {
    const base = p.list[row] ? p.list[row][param] : undefined;
    if (!isNum(base)) return null;
    let hi = base, lo = base;
    for (const [k, m] of modsOn(p, row, param)) {
      if (k === 'lfo') { hi += Math.abs(m.depth); lo -= Math.abs(m.depth); }
      else if (m.depth > 0) hi += m.depth; else lo += m.depth;
    }
    return { base, hi, lo, mods: modsOn(p, row, param).map(([k]) => k) };
  }

  // ------------------------------------------------------------------ stability analysis (beyond structure)
  // Works on whatever parses; never throws on malformed input (the structural checks report that).
  function analyse(cfg) {
    const out = [];
    const add = (id, where, msg, extra) => out.push(Object.assign({ id, where, msg }, extra || {}));
    const P = cfg && Array.isArray(cfg.presets) ? cfg.presets : [];
    P.forEach((p, i) => {
      if (!isObj(p) || !Array.isArray(p.list)) return;
      const w = `slot 0${i + 1}`, L = p.list, name = typeof p.name === 'string' ? p.name : w;
      const ok = r => isObj(L[r]) && RANGES[L[r].effect];
      // feedback (same numbers the Forge uses: F.feedbackReport)
      for (const fb of F.feedbackReport(p)) {
        if (fb.effect === 'DELAY') {
          if (fb.echo > LIMITS.feedback.echo + EPS) add('FB-DELAY-ECHO', `${w} row ${fb.row}`, `${name}: delay echo reaches ${r2(fb.echo)} with everything pushed (limit ${LIMITS.feedback.echo}).`, { values: { echo: r2(fb.echo) } });
          if (fb.loop > LIMITS.feedback.loop + EPS) add('FB-DELAY-LOOP', `${w} row ${fb.row}`, `${name}: echo + cross-feed reaches ${r2(fb.loop)} with everything pushed (limit ${LIMITS.feedback.loop}).`, { values: { loop: r2(fb.loop) } });
        } else {
          if (fb.time > LIMITS.feedback.reverb + EPS) add('FB-REVERB-TIME', `${w} row ${fb.row}`, `${name}: reverb time reaches ${r2(fb.time)} with everything pushed (limit ${LIMITS.feedback.reverb}).`, { values: { time: r2(fb.time) } });
          if (fb.wet > LIMITS.feedback.wet + EPS) add('FB-REVERB-WET', `${w} row ${fb.row}`, `${name}: reverb wet reaches ${r2(fb.wet)} with everything pushed (limit ${LIMITS.feedback.wet}).`, { values: { wet: r2(fb.wet) } });
        }
      }
      const di = L.findIndex(x => isObj(x) && x.effect === 'DELAY'), ri = L.findIndex(x => isObj(x) && x.effect === 'REVERB');
      if (di >= 0 && ri >= 0) {
        const e = span(p, di, 'echo'), c = span(p, di, 'cross-feed'), t = span(p, ri, 'time');
        const loop = (e ? e.hi : 0) + (c ? c.hi : 0), time = t ? t.hi : 0;
        if (loop >= LIMITS.feedback.loop - 0.06 && time >= LIMITS.feedback.reverb - 0.06 && loop <= LIMITS.feedback.loop + EPS && time <= LIMITS.feedback.reverb + EPS)
          add('FB-PAIR', w, `${name}: delay (echo + cross-feed ${r2(loop)}) runs into reverb (time ${r2(time)}), both near their limits.`);
      }
      // gain
      let dists = 0, stages = 0, boost = 0, drive = 0, driveRow = -1;
      L.forEach((x, r) => {
        if (!ok(r)) return;
        if (x.effect === 'DIST') {
          dists++; stages++;
          const a = span(p, r, 'amount'), m = span(p, r, 'mix');
          const prod = (a ? a.hi : F.REGISTRY.DIST.params.amount.def) * (m ? m.hi : F.REGISTRY.DIST.params.mix.def);
          if (prod > drive) { drive = prod; driveRow = r; }
        }
        if (x.effect === 'EQUALISER') { const g = span(p, r, 'GAIN'); if (g && g.hi > 0) { boost += g.hi; if (g.base > 0) stages++; } }
      });
      if (drive > LIMITS.gain.driveProduct + EPS) add('GN-DRIVE', `${w} row ${driveRow}`, `${name}: distortion amount × mix reaches ${r2(drive)} with everything pushed (most ever played: ${LIMITS.gain.driveProduct}).`, { values: { drive: r2(drive) } });
      if (dists > LIMITS.gain.distBlocks) add('GN-DIST-STACK', w, `${name}: ${dists} distortion blocks in one chain.`);
      if (stages > LIMITS.gain.stages) add('GN-STAGES', w, `${name}: ${stages} gain stages (distortion and boosting EQ).`);
      if (boost > LIMITS.gain.eqBoost + EPS) add('GN-EQ-BOOST', w, `${name}: EQ boosts add up to ${r2(boost)} with everything pushed (limit ${LIMITS.gain.eqBoost}).`);
      // stacked modulation: individually in range, together past it
      const seen = new Set();
      for (const k of ['handle', 'shake', 'lfo']) {
        const m = p[k]; if (!isObj(m) || 'target' in m || !Number.isInteger(m.row) || !ok(m.row)) continue;
        const key = m.row + '|' + m.param; if (seen.has(key)) continue; seen.add(key);
        const s = span(p, m.row, m.param), eff = L[m.row].effect, rg = RANGES[eff][m.param];
        if (!s || !rg || s.mods.length < 2) continue;
        if (s.hi > rg[1] + EPS || s.lo < rg[0] - EPS) {
          const gain = (GAIN_PARAMS[eff] || []).includes(m.param) && s.hi > rg[1] + EPS;
          const fbParam = (eff === 'DELAY' && (m.param === 'echo' || m.param === 'cross-feed')) || (eff === 'REVERB' && (m.param === 'time' || m.param === 'wet-level'));
          if (fbParam) continue; // feedback rules already cover these with the summed worst case
          add(gain ? 'MD-STACK-GAIN' : 'MD-STACK-OTHER', `${w} row ${m.row}`, `${name}: ${s.mods.join(' + ')} together move ${eff} ${m.param} to ${r2(s.lo)}–${r2(s.hi)} (range ${rg[0]}–${rg[1]}).`, { values: { lo: r2(s.lo), hi: r2(s.hi) } });
        }
      }
      // routing and length
      if (L.some(x => isObj(x) && 'BUS' in x)) add('RT-BUS-USE', w, `${name}: uses BUS routing.`);
      if (L.length > LIMITS.chain.hard) add('CH-LENGTH-HARD', w, `${name}: ${L.length} blocks (limit ${LIMITS.chain.hard}).`);
      else if (L.length > LIMITS.chain.played) add('CH-LENGTH', w, `${name}: ${L.length} blocks.`);
    });
    return out;
  }

  // ------------------------------------------------------------------ structural findings → rules
  function ruleFor(e) {
    const m = e.msg, w = e.where || '';
    if (/not valid JSON|NaN, null/.test(m)) return 'ST-JSON';
    if (/feedback can run away|reverb can ring/.test(m)) return null;       // re-derived by analyse()
    if (/Stability Guard/.test(m)) return null;
    if (/more than \d+ blocks/.test(m)) return null;                        // CH-LENGTH-HARD comes from analyse()
    if (/^sound \d/.test(w) || w === 'samples') return /no WAV file chosen|: /.test(m) && !/pos should|file must|play mode|unknown field|not a sample/.test(m) ? 'SM-FILES' : 'SM-BLOCK';
    if (w === 'storage') return 'SM-STORAGE';
    if (/no SAMPLE block/.test(m)) return 'ST-VOICE-ONLY';
    if (/missing trigger for the SAMPLE row/.test(m)) return 'ST-TRIGGER-MISSING';   // published packs omit it and play
    if (/trigger/.test(w) || /trigger/.test(m)) return 'ST-TRIGGER';
    if (/BUS must be|SAMPLE on the main path/.test(m)) return 'FB-ROUTING';
    if (/ (handle|shake|lfo)$/.test(w)) {
      if (/ handle$/.test(w) && /depth must be \d/.test(m)) return 'MD-HANDLE-LFO';
      if (/target|handle → lfo|handle → "lfo"/.test(m) && / handle$/.test(w)) return /depth must be \d/.test(m) || /needs an lfo|has no row|controls the lfo/.test(m) ? 'MD-HANDLE-LFO' : 'MD-TARGET';
      if (/shape must|speed must|phase must/.test(m)) return 'MD-LFO';
      if (/pushes|lfo depth must be positive/.test(m)) return 'MD-RANGE';
      return 'MD-TARGET';
    }
    if (/is not an ep–2350 effect/.test(m)) return 'PR-EFFECT';
    if (/has no parameter/.test(m)) return 'PR-UNKNOWN';
    if (/is not a number/.test(m)) return 'PR-TYPE';
    if (/is outside/.test(m)) { const x = /^(\w+) /.exec(m); return x && byId['PR-RANGE-' + x[1]] ? 'PR-RANGE-' + x[1] : 'PR-UNKNOWN'; }
    if (/used more than once/.test(m)) return 'PR-ONCE';
    if (/needs exactly 4|pos should be/.test(m)) return 'ST-SLOTS';
    if (/name|comment must be text/.test(m)) return 'ST-NAMES';
    if (/effect chain is empty|not a preset/.test(m)) return 'ST-CHAIN';
    return 'ST-SHAPE';
  }

  // ------------------------------------------------------------------ check
  // opts.wavs: as NDForge.validate (array of { name, bytes, info }). Leave it out when the sounds
  // aren't attached (a saved recipe): the sample-file check becomes a note and runs again at install.
  function check(input, opts) {
    opts = opts || {};
    const src = toConfig(input), issues = [];
    const push = (id, where, msg, extra) => {
      const r = byId[id] || byId['ST-SHAPE'];
      issues.push(Object.assign({ id: r.id, severity: r.severity, profile: r.profile, group: r.group, title: r.title, where: where || '', msg, plain: r.explain, fix: r.fix, verification: r.verification }, extra || {}));
    };
    if (src.error) { push('ST-JSON', 'config', src.error); return finish(issues, null, opts); }
    const v = F.validate(src.text, { wavs: opts.wavs || [], noGuard: true });
    const unattached = !opts.wavs;
    let unchecked = false;
    for (const e of v.errors) {
      const id = ruleFor(e); if (!id) continue;
      if (id === 'SM-FILES' && unattached && /no WAV file chosen/.test(e.msg)) { unchecked = true; continue; }
      push(id, e.where, e.msg);
    }
    if (unchecked) push('SM-UNCHECKED', 'samples', 'the four custom sounds aren\'t attached, so they\'re checked at install.');
    for (const w of v.warnings) if (!/stability review/.test(w.msg)) issues.push({ id: 'NOTE', severity: 'note', profile: null, group: 'structure', title: 'note', where: w.where, msg: w.msg, plain: w.msg, fix: '', verification: 'format' });
    if (v.config) for (const a of analyse(v.config)) push(a.id, a.where, a.msg, a.values ? { values: a.values } : null);
    return finish(issues, v, opts);
  }
  function finish(issues, v, opts) {
    // one finding per rule + place
    const seen = new Set(), list = issues.filter(i => { const k = i.id + '|' + i.where + '|' + i.msg; if (seen.has(k)) return false; seen.add(k); return true; });
    const blocks = list.filter(i => i.severity === 'block'), reviews = list.filter(i => i.severity === 'review'), notes = list.filter(i => i.severity === 'note');
    const outcome = blocks.length ? 'blocked' : reviews.length ? 'warning' : 'pass';
    const needs = reviews.reduce((a, i) => PROFILES[i.profile] && PROFILES[i.profile].rank > a ? PROFILES[i.profile].rank : a, 0);
    const report = {
      outcome, label: LABEL[outcome], rulesVersion: RULES.VERSION,
      issues: list, blocks, reviews, notes,
      minProfile: outcome === 'warning' ? Object.keys(PROFILES).find(k => PROFILES[k].rank === needs) : outcome === 'pass' ? 'safe' : null,
      config: v ? v.config || null : null, storage: v && v.checks ? v.checks.storage : null,
      limitations: [
        'This checks the file, not the sound. Only the mic can confirm how a preset behaves.',
        'Output loudness can\'t be calculated: the EP-2350 guide documents no output gain structure. The guard counts gain stages and compares drive against what has been played instead.'
      ]
    };
    report.summary = explain(report);
    return report;
  }

  // ------------------------------------------------------------------ plain language
  function explain(rep) {
    if (rep.outcome === 'pass') return rep.notes.length ? 'Stable. Every required check passed (see the notes).' : 'Stable. Every required check passed.';
    const first = (rep.outcome === 'blocked' ? rep.blocks : rep.reviews)[0];
    const why = {
      feedback: 'the effect settings can produce uncontrolled feedback',
      gain: 'the settings can make the volume jump far past anything played on a mic',
      routing: 'it uses routing that hasn\'t been confirmed on the mic',
      length: 'the chain is longer than anything that has been played on a mic',
      parameter: 'a setting is outside what the EP-2350 accepts',
      modulation: 'a handle, shake or lfo moves a setting outside what the EP-2350 accepts',
      structure: 'the file isn\'t a configuration the mic can load',
      samples: 'a sound is missing, unreadable or too big'
    }[first.group] || 'a check failed';
    if (rep.outcome === 'blocked') return `Your configuration has been blocked because ${why}. ${first.fix}${rep.blocks.length > 1 ? ` (${rep.blocks.length - 1} more problem${rep.blocks.length > 2 ? 's' : ''} below.)` : ''}`;
    return `Review required: ${why}. ${first.fix} It can be used in the ${PROFILES[rep.minProfile].label} profile after you confirm.`;
  }

  // ------------------------------------------------------------------ profiles + gate
  function profile() { try { const p = localStorage.getItem(PROFILE_KEY); return PROFILES[p] ? p : DEFAULT_PROFILE; } catch (_) { return DEFAULT_PROFILE; } }
  function setProfile(p) { if (!PROFILES[p]) throw new Error('unknown profile ' + p); try { localStorage.setItem(PROFILE_KEY, p); } catch (_) {} try { dispatchEvent(new CustomEvent('nd-guard-profile', { detail: p })); } catch (_) {} return p; }
  // action: 'save' (finished creation) | 'export' | 'collection' | 'share' | 'install'
  // Only PASS goes through without a question. WARNING needs a profile that allows every review
  // finding AND an explicit confirmation (opts.ack). BLOCKED never goes through.
  function gate(input, opts) {
    opts = opts || {};
    const rep = opts.report || check(input, opts), prof = PROFILES[opts.profile] ? opts.profile : profile();
    const base = { report: rep, outcome: rep.outcome, profile: prof, action: opts.action || 'export' };
    if (rep.outcome === 'pass') return Object.assign(base, { allowed: true, mode: 'normal', message: rep.summary });
    if (rep.outcome === 'blocked') return Object.assign(base, { allowed: false, mode: 'blocked', message: rep.summary });
    if (PROFILES[prof].rank < PROFILES[rep.minProfile].rank)
      return Object.assign(base, { allowed: false, mode: 'profile', message: `${rep.summary} You're in the ${PROFILES[prof].label} profile, which only allows configurations that pass every check. Switch to ${PROFILES[rep.minProfile].label} to use it after review, or fix it.` });
    if (!opts.ack) return Object.assign(base, { allowed: false, needsAck: true, mode: 'ack', message: rep.summary });
    return Object.assign(base, { allowed: true, mode: rep.minProfile === 'experimental' ? 'experimental' : 'reviewed', message: rep.summary });
  }
  // Throws with the plain explanation unless allowed (for code paths that must never continue).
  function assert(input, opts) {
    const g = gate(input, opts);
    if (!g.allowed) { const e = new Error(g.message); e.guard = g; throw e; }
    return g;
  }

  // ------------------------------------------------------------------ hook for NDForge.validate
  // Review findings become validator warnings, so every tool's existing "review required" view
  // shows them; the chain-length cap becomes an error.
  function forValidator(cfg) {
    const res = { errors: [], warnings: [] };
    for (const a of analyse(cfg)) {
      const r = byId[a.id];
      if (r.severity === 'review') res.warnings.push({ where: a.where, msg: `stability review (${PROFILES[r.profile].label}): ${a.msg} ${r.fix}` });
      else if (r.severity === 'block' && r.id === 'CH-LENGTH-HARD') res.errors.push({ where: a.where, msg: `more than ${LIMITS.chain.hard} blocks in one chain` });
    }
    return res;
  }

  // ------------------------------------------------------------------ repair
  // Returns a corrected copy and every change, before and after. Never applied by itself: the
  // page shows the list and the person decides. opts.review also brings review findings back into
  // played territory (lower drive, smaller EQ boost, BUS removed). Things it can't decide (which of
  // two distortion blocks to keep, which blocks to drop from a long chain) stay listed as remaining.
  function repair(input, opts) {
    opts = opts || {};
    const changes = [], ch = (where, before, after, why, rule) => changes.push({ where, before: before === undefined ? undefined : String(before), after: after === undefined ? undefined : String(after), why, rule });
    const src = toConfig(input), before = check(input, opts);
    let text = src.text || '', cfg;
    if (text.charCodeAt(0) === 0xFEFF) { text = text.slice(1); ch('file', undefined, undefined, 'removed an invisible byte-order mark at the start', 'ST-JSON'); }
    try { cfg = JSON.parse(text); } catch (e) {
      const fixed = text.replace(/,(\s*[\]}])/g, '$1');
      try { cfg = JSON.parse(fixed); ch('file', undefined, undefined, 'removed trailing commas (strict JSON doesn\'t allow a comma before ] or })', 'ST-JSON'); }
      catch (_) { return { ok: false, changes, before, after: before, config: null, text: null, message: 'This file isn\'t valid JSON and the guard can\'t tell where the missing comma or quote goes, so it can\'t be repaired automatically. Fix it by hand or rebuild it in the Forge.' }; }
    }
    if (isObj(cfg) && Array.isArray(cfg.list) && !Array.isArray(cfg.presets)) cfg = wrapPreset(cfg);
    if (!isObj(cfg)) return { ok: false, changes, before, after: before, config: null, text: null, message: 'This isn\'t an EP-2350 configuration, so there\'s nothing safe to repair.' };
    for (const k of Object.keys(cfg)) if (!['name', 'samples', 'presets'].includes(k)) { ch('pack', k, '(removed)', `"${k}" isn't a field the guide describes`, 'ST-SHAPE'); delete cfg[k]; }
    if (typeof cfg.name !== 'string' || !cfg.name.trim()) { ch('pack', cfg.name, 'MY PACK', 'the pack needs a name', 'ST-NAMES'); cfg.name = 'MY PACK'; }
    if (/[^\x20-\x7E]/.test(cfg.name)) { const nm = F.ascii(cfg.name, 64).trim() || 'MY PACK'; ch('pack name', cfg.name, nm, 'the pack name must be plain letters and numbers', 'ST-NAMES'); cfg.name = nm; }
    if (!Array.isArray(cfg.presets)) { ch('presets', undefined, '4 clean slots', 'the presets list was missing', 'ST-SHAPE'); cfg.presets = []; }
    cfg.presets = cfg.presets.filter((p, i) => { if (isObj(p)) return true; ch(`slot 0${i + 1}`, typeof p, '(removed)', 'not a preset', 'ST-CHAIN'); return false; });
    if (cfg.presets.length > 4) { ch('presets', cfg.presets.length + ' presets', '4 presets', `kept the first four; removed ${cfg.presets.slice(4).map(p => p.name || '?').join(', ')}`, 'ST-SLOTS'); cfg.presets = cfg.presets.slice(0, 4); }
    while (cfg.presets.length < 4) { const i = cfg.presets.length; ch(`slot 0${i + 1}`, '(missing)', 'CLEAN SIGNAL', 'the orange button needs four slots; added a clean SAMPLE-only slot', 'ST-SLOTS'); cfg.presets.push({ pos: i, name: 'CLEAN SIGNAL', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } }); }
    cfg.presets.forEach((p, i) => repairPreset(p, i, ch));
    if ('samples' in cfg) {
      if (!Array.isArray(cfg.samples)) { ch('samples', typeof cfg.samples, '(removed)', 'the samples list wasn\'t a list; the mic uses its built-in sounds without it', 'SM-BLOCK'); delete cfg.samples; }
      else {
        const old = clone(cfg.samples);
        cfg.samples = [0, 1, 2, 3].map(i => {
          const s = old.find(x => isObj(x) && x.pos === i) || old[i] || {};
          const pm = F.PLAYMODES.includes(s.playmode) ? s.playmode : 'oneshot';
          if (s.playmode !== pm) ch(`sound ${i + 1}`, s.playmode, pm, 'play mode must be oneshot, hold or startstop', 'SM-BLOCK');
          if (s.file !== `${i + 1}.wav`) ch(`sound ${i + 1}`, s.file, `${i + 1}.wav`, 'the mic reads 1.wav–4.wav', 'SM-BLOCK');
          return { pos: i, file: `${i + 1}.wav`, playmode: pm };
        });
      }
    }
    // feedback last, through the Forge's own trimming, so the numbers match everywhere
    const fb = F.feedbackSafe(cfg);
    fb.presets.forEach((p, i) => {
      const q = cfg.presets[i];
      p.list.forEach((x, r) => { for (const k of Object.keys(x)) if (isNum(x[k]) && x[k] !== q.list[r][k]) ch(`slot 0${i + 1} row ${r}`, `${x.effect} ${k} ${q.list[r][k]}`, x[k], 'held under the feedback limit with everything pushed', x.effect === 'DELAY' ? (k === 'echo' ? 'FB-DELAY-ECHO' : 'FB-DELAY-LOOP') : (k === 'time' ? 'FB-REVERB-TIME' : 'FB-REVERB-WET')); });
      for (const k of ['handle', 'shake', 'lfo']) if (p[k] && q[k] && p[k].depth !== q[k].depth) ch(`slot 0${i + 1} ${k}`, `depth ${q[k].depth}`, `depth ${p[k].depth}`, 'scaled with its feedback control so the worst case stays under the limit', 'FB-DELAY-LOOP');
    });
    cfg = fb;
    if (opts.review) tame(cfg, ch);
    if (opts.stacked !== false) cfg.presets.forEach((p, i) => unstack(p, i, ch, !!opts.stackedAll));
    const out = F.serialize(cfg), after = check(out, opts);
    return { ok: after.outcome !== 'blocked', changes, before, after, config: JSON.parse(out), text: out,
      message: after.outcome === 'blocked' ? 'Some problems can\'t be repaired safely without changing the sound design in ways only you can choose. They\'re listed below and the configuration stays blocked.' : changes.length ? `${changes.length} change${changes.length > 1 ? 's' : ''}. Read them before you accept.` : 'Nothing needed changing.' };
  }
  function repairPreset(p, i, ch) {
    const w = `slot 0${i + 1}`;
    for (const k of Object.keys(p)) if (!['pos', 'name', 'comment', 'list', 'handle', 'shake', 'lfo', 'trigger'].includes(k)) { ch(w, k, '(removed)', `"${k}" isn't a preset field the guide describes`, 'ST-SHAPE'); delete p[k]; }
    if (p.pos !== i) { ch(w, `pos ${p.pos}`, `pos ${i}`, 'positions run 0–3 in order', 'ST-SLOTS'); p.pos = i; }
    if (typeof p.name !== 'string' || !p.name.trim()) { ch(w, p.name, 'SLOT 0' + (i + 1), 'every preset needs a name', 'ST-NAMES'); p.name = 'SLOT 0' + (i + 1); }
    if (/[\u0000-\u001f\u007f]/.test(p.name)) { const n2 = p.name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() || 'SLOT 0' + (i + 1); ch(w, JSON.stringify(p.name), n2, 'control characters removed from the name', 'ST-NAMES'); p.name = n2; }
    if ('comment' in p && typeof p.comment !== 'string') { ch(w, 'comment', '(removed)', 'comment must be text', 'ST-NAMES'); delete p.comment; }
    if (!Array.isArray(p.list)) p.list = [];
    // effects: case, aliases, unknown blocks, unknown/odd params, ranges, once-per-chain
    const map = [], kept = [], used = new Set();
    p.list.forEach((x, r) => {
      const at = `${w} row ${r}`;
      if (!isObj(x)) { map[r] = -1; ch(at, typeof x, '(removed)', 'not an effect block', 'PR-EFFECT'); return; }
      let e = typeof x.effect === 'string' ? x.effect : '';
      const up = e.toUpperCase().trim();
      if (!RANGES[e] && RANGES[up]) { ch(at, e, up, 'effect names are written in capitals', 'PR-EFFECT'); e = up; }
      else if (!RANGES[e] && ALIASES[up]) { ch(at, e, ALIASES[up], `"${e}" isn't an EP-2350 block name; the documented block is ${ALIASES[up]}`, 'PR-EFFECT'); e = ALIASES[up]; }
      if (!RANGES[e]) { map[r] = -1; ch(at, x.effect, '(removed)', `"${x.effect}" isn't one of the ten EP-2350 blocks and has no verified equivalent`, 'PR-EFFECT'); return; }
      if (ONCE.includes(e) && used.has(e)) { map[r] = -1; ch(at, e, '(removed)', `${e} can only be used once per chain; kept the first one`, 'PR-ONCE'); return; }
      used.add(e);
      const b = { effect: e };
      for (const [k, v] of Object.entries(x)) {
        if (k === 'effect') continue;
        if (k === 'BUS') { if ((v === 1 || v === 2) && e !== 'SAMPLE') b.BUS = v; else ch(at, `BUS ${v}`, '(removed)', e === 'SAMPLE' ? 'SAMPLE stays on the main path' : 'BUS can only be 1 or 2', 'FB-ROUTING'); continue; }
        const rg = RANGES[e][k];
        if (!rg) { ch(at, `${e} ${k}`, '(removed)', `${e} has no parameter "${k}"`, 'PR-UNKNOWN'); continue; }
        let n = typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : v;
        if (n !== v && isNum(n)) ch(at, `${e} ${k} "${v}"`, n, 'written as a number', 'PR-TYPE');
        if (!isNum(n)) { const d = F.REGISTRY[e].params[k].def; ch(at, `${e} ${k} ${JSON.stringify(v)}`, d, 'wasn\'t a number; set to the Forge\'s starting value', 'PR-TYPE'); n = d; }
        const c = Math.min(rg[1], Math.max(rg[0], n));
        if (c !== n) ch(at, `${e} ${k} ${n}`, c, `outside ${rg[0]}–${rg[1]} (guide 7.7)`, 'PR-RANGE-' + e);
        b[k] = c;
      }
      map[r] = kept.length; kept.push(b);
    });
    if (!kept.length) { kept.push({ effect: 'SAMPLE' }); ch(w, '(empty chain)', 'SAMPLE', 'a chain needs at least one block; a bare SAMPLE is a clean signal', 'ST-CHAIN'); }
    p.list = kept;
    const srow = kept.findIndex(b => b.effect === 'SAMPLE');
    // a missing trigger is fine (published packs leave it out); a wrong one is pointed at the SAMPLE row
    if (srow >= 0) { if ('trigger' in p && (!isObj(p.trigger) || p.trigger.row !== srow || Object.keys(p.trigger).length !== 1)) { ch(w + ' trigger', JSON.stringify(p.trigger), `row ${srow}`, 'the trigger must point at the SAMPLE row', 'ST-TRIGGER'); p.trigger = { row: srow }; } }
    else if ('trigger' in p) { ch(w + ' trigger', JSON.stringify(p.trigger), '(removed)', 'there is no SAMPLE block for it to point at', 'ST-TRIGGER'); delete p.trigger; }
    // modulation
    for (const kind of ['handle', 'shake', 'lfo']) {
      if (!(kind in p)) continue;
      const m = p[kind], at = `${w} ${kind}`;
      const drop = why => { ch(at, 'on', '(removed)', why, 'MD-TARGET'); delete p[kind]; };
      if (!isObj(m)) { drop('not a modulation block'); continue; }
      const allowed = { handle: ['row', 'target', 'param', 'depth'], shake: ['row', 'param', 'depth'], lfo: ['row', 'param', 'depth', 'shape', 'speed', 'phase'] }[kind];
      for (const k of Object.keys(m)) if (!allowed.includes(k)) { ch(at, k, '(removed)', `"${k}" isn't a ${kind} field`, 'MD-TARGET'); delete m[k]; }
      if ('target' in m) {
        if (kind !== 'handle' || m.target !== 'lfo' || !p.lfo) { drop(kind === 'handle' && m.target === 'lfo' ? 'handle → lfo needs an lfo in the same preset' : '"target" is only valid as handle → lfo'); continue; }
        delete m.row; m.param = 'speed';
        const d = isNum(m.depth) ? m.depth : LIMITS.lfo.handleDepthMin, c = Math.min(LIMITS.lfo.handleDepthMax, Math.max(LIMITS.lfo.handleDepthMin, d));
        if (c !== m.depth) ch(at, `depth ${m.depth}`, `depth ${c}`, `handle → lfo depth is kept to ${LIMITS.lfo.handleDepthMin}–${LIMITS.lfo.handleDepthMax}`, 'MD-HANDLE-LFO');
        m.depth = c; continue;
      }
      const row = Number.isInteger(m.row) && m.row >= 0 && m.row < map.length ? map[m.row] : -1;
      if (row === undefined || row < 0) { drop(`it pointed at row ${m.row}, which isn't in the chain any more`); continue; }
      if (row !== m.row) { ch(at, `row ${m.row}`, `row ${row}`, 'follows its block after rows above it were removed', 'MD-TARGET'); m.row = row; }
      const b = kept[row], rg = RANGES[b.effect][m.param];
      if (!rg || !isNum(b[m.param])) { drop(rg ? `${b.effect} ${m.param} has no value to move` : `"${m.param}" isn't a parameter of ${b.effect}`); continue; }
      if (!isNum(m.depth) || m.depth === 0) { drop('depth was zero or not a number'); continue; }
      if (kind === 'lfo') {
        if (m.depth < 0) { ch(at, `depth ${m.depth}`, `depth ${-m.depth}`, 'lfo depth is written as a positive number', 'MD-RANGE'); m.depth = -m.depth; }
        if (!F.LFO_SHAPES.includes(m.shape)) { ch(at, `shape ${m.shape}`, 'shape sine', 'shape must be sine, square, sawtooth or random', 'MD-LFO'); m.shape = 'sine'; }
        const sp = isNum(m.speed) ? Math.min(LIMITS.lfo.speedMax, Math.max(LIMITS.lfo.speedMin, m.speed)) : 1.0;
        if (sp !== m.speed) ch(at, `speed ${m.speed}`, `speed ${sp}`, `speed is kept to ${LIMITS.lfo.speedMin}–${LIMITS.lfo.speedMax}`, 'MD-LFO');
        m.speed = sp;
        if (m.phase !== 0) { ch(at, `phase ${m.phase}`, 'phase 0', 'phase must be 0', 'MD-LFO'); m.phase = 0; }
        const room = Math.min(b[m.param] - rg[0], rg[1] - b[m.param]);
        if (m.depth > room + EPS) { const d = Math.max(0, Math.floor(room * 1000) / 1000); if (d <= 0) { drop(`${b.effect} ${m.param} sits at the edge of its range, so the lfo has no room to move`); continue; } ch(at, `depth ${m.depth}`, `depth ${d}`, `kept ${b.effect} ${m.param} inside ${rg[0]}–${rg[1]} at both ends of the lfo`, 'MD-RANGE'); m.depth = d; }
      } else {
        const room = m.depth > 0 ? rg[1] - b[m.param] : b[m.param] - rg[0];
        if (Math.abs(m.depth) > room + EPS) { const d = Math.floor(room * 1000) / 1000; if (d <= 0) { drop(`${b.effect} ${m.param} already sits at the edge of its range`); continue; } const nd = Math.sign(m.depth) * d; ch(at, `depth ${m.depth}`, `depth ${nd}`, `kept ${b.effect} ${m.param} inside ${rg[0]}–${rg[1]} at full ${kind}`, 'MD-RANGE'); m.depth = nd; }
      }
    }
  }
  // review findings back into played territory
  function tame(cfg, ch) {
    cfg.presets.forEach((p, i) => {
      const w = `slot 0${i + 1}`;
      p.list.forEach((b, r) => {
        if ('BUS' in b) { ch(`${w} row ${r}`, `BUS ${b.BUS}`, '(removed)', 'BUS routing hasn\'t been played on a mic; the block moves to the main path (this changes the sound)', 'RT-BUS-USE'); delete b.BUS; }
        if (b.effect === 'DIST') {
          const a = span(p, r, 'amount'), m = span(p, r, 'mix');
          const am = a ? a.hi : F.REGISTRY.DIST.params.amount.def, mx = m ? m.hi : F.REGISTRY.DIST.params.mix.def;
          if (am * mx > LIMITS.gain.driveProduct + EPS && isNum(b.amount)) {
            const k = LIMITS.gain.driveProduct / (am * mx), na = Math.floor(b.amount * k * 10) / 10;
            ch(`${w} row ${r}`, `DIST amount ${b.amount}`, na, `amount × mix brought down to ${LIMITS.gain.driveProduct}, the most that has been played`, 'GN-DRIVE');
            for (const [, mm] of modsOn(p, r, 'amount')) { const nd = Math.sign(mm.depth) * Math.floor(Math.abs(mm.depth) * k * 10) / 10; ch(`${w} modulation`, `amount depth ${mm.depth}`, nd, 'scaled with the amount', 'GN-DRIVE'); mm.depth = nd || Math.sign(mm.depth) * 0.1; }
            b.amount = na;
          }
        }
      });
      let boost = 0; const eqs = [];
      p.list.forEach((b, r) => { if (b.effect === 'EQUALISER') { const g = span(p, r, 'GAIN'); if (g && g.hi > 0) { boost += g.hi; eqs.push(r); } } });
      if (boost > LIMITS.gain.eqBoost + EPS) {
        const k = LIMITS.gain.eqBoost / boost;
        for (const r of eqs) { const b = p.list[r]; if (b.GAIN > 0) { const ng = Math.floor(b.GAIN * k * 100) / 100; ch(`${w} row ${r}`, `EQUALISER GAIN ${b.GAIN}`, ng, `EQ boosts scaled to add up to ${LIMITS.gain.eqBoost}`, 'GN-EQ-BOOST'); b.GAIN = ng; } for (const [, mm] of modsOn(p, r, 'GAIN')) if (mm.depth > 0) { const nd = Math.max(0.01, Math.floor(mm.depth * k * 100) / 100); ch(`${w} modulation`, `GAIN depth ${mm.depth}`, nd, 'scaled with the boost', 'GN-EQ-BOOST'); mm.depth = nd; } }
      }
    });
  }
  // two modulators on one control that together leave its range: shrink the later ones until they fit
  function unstack(p, i, ch, all) {
    const seen = new Set();
    for (const k of ['handle', 'shake', 'lfo']) {
      const m = p[k]; if (!isObj(m) || 'target' in m || !Number.isInteger(m.row) || !p.list[m.row]) continue;
      const key = m.row + '|' + m.param; if (seen.has(key)) continue; seen.add(key);
      const eff = p.list[m.row].effect, rg = RANGES[eff] && RANGES[eff][m.param], s = span(p, m.row, m.param);
      if (!rg || !s || s.mods.length < 2) continue;
      const gain = (GAIN_PARAMS[eff] || []).includes(m.param) && s.hi > rg[1] + EPS;
      if (!gain && !all) continue;
      for (const kk of s.mods.slice().reverse()) {
        const t = span(p, m.row, m.param); if (t.hi <= rg[1] + EPS && t.lo >= rg[0] - EPS) break;
        const mm = p[kk], over = Math.max(t.hi - rg[1], rg[0] - t.lo, 0), d = Math.abs(mm.depth), nd = Math.max(0, Math.floor((d - over) * 1000) / 1000);
        if (nd <= 0) { ch(`slot 0${i + 1} ${kk}`, 'on', '(removed)', `with the other modulators on ${eff} ${m.param} it had no room left`, gain ? 'MD-STACK-GAIN' : 'MD-STACK-OTHER'); delete p[kk]; continue; }
        ch(`slot 0${i + 1} ${kk}`, `depth ${mm.depth}`, `depth ${Math.sign(mm.depth) * nd}`, `so ${s.mods.join(' + ')} together keep ${eff} ${m.param} inside ${rg[0]}–${rg[1]}`, gain ? 'MD-STACK-GAIN' : 'MD-STACK-OTHER');
        mm.depth = Math.sign(mm.depth) * nd;
      }
    }
  }

  // ------------------------------------------------------------------ before / after
  function flat(o, pre, out) {
    out = out || {};
    if (Array.isArray(o)) o.forEach((v, i) => flat(v, pre + '[' + i + ']', out));
    else if (isObj(o)) for (const [k, v] of Object.entries(o)) flat(v, pre ? pre + '.' + k : k, out);
    else out[pre] = o;
    return out;
  }
  function diff(a, b) {
    const A = flat(typeof a === 'string' ? JSON.parse(a) : a, ''), B = flat(typeof b === 'string' ? JSON.parse(b) : b, '');
    const keys = [...new Set([...Object.keys(A), ...Object.keys(B)])];
    return keys.filter(k => A[k] !== B[k]).map(k => ({ path: k, before: k in A ? A[k] : undefined, after: k in B ? B[k] : undefined }));
  }

  // ------------------------------------------------------------------ import report
  // Every imported file is untrusted, whoever wrote it and whichever version of the hub exported it.
  function importReport(text, opts) {
    opts = opts || {};
    const steps = [], step = (label, state, detail) => steps.push({ n: steps.length + 1, label, state, detail });
    let cfg = null, parsed = false;
    try { const t = String(text || ''); cfg = JSON.parse(t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t); parsed = true; step('parse the JSON', 'ok', 'the file is valid JSON'); }
    catch (e) { step('parse the JSON', 'fail', 'not valid JSON: ' + e.message.replace(/^JSON\.parse: /, '')); }
    let rep;
    if (!parsed) rep = check(String(text || ''), opts);
    else {
      if (isObj(cfg) && Array.isArray(cfg.list) && !Array.isArray(cfg.presets)) cfg = wrapPreset(cfg, opts.name);
      rep = check(cfg, opts);
    }
    const has = ids => rep.issues.filter(i => ids.some(id => i.id.startsWith(id)));
    const st = list => list.some(i => i.severity === 'block') ? 'fail' : list.some(i => i.severity === 'review') ? 'warn' : 'ok';
    const say = (list, ok) => list.length ? list.map(i => i.msg).slice(0, 3).join(' · ') + (list.length > 3 ? ` (+${list.length - 3} more)` : '') : ok;
    if (parsed) {
      const a = has(['ST-SHAPE', 'ST-NAMES', 'ST-JSON']); step('validate the schema', st(a), say(a, 'name, samples and presets as the guide describes'));
      const b = has(['ST-SLOTS', 'ST-CHAIN', 'ST-TRIGGER']); step('validate the FX slots', st(b), say(b, 'four slots at positions 0–3, every chain readable'));
      const c = has(['PR-', 'MD-RANGE', 'MD-TARGET', 'MD-LFO', 'MD-HANDLE']); step('check every parameter range', st(c), say(c, 'every value inside the documented range'));
      const d = has(['GN-', 'MD-STACK', 'RT-', 'CH-', 'FB-ROUTING']); step('analyse effect combinations', st(d), say(d, 'no risky gain, routing or length combinations'));
      const e = has(['SM-']); step('check sample references', st(e), say(e, cfg && 'samples' in cfg ? 'the samples list is valid' : 'no samples list: the mic\'s built-in sounds'));
      const f = has(['FB-DELAY', 'FB-REVERB']); step('run the stability checks', st(f), say(f, 'delay and reverb stay under the feedback limits with everything pushed'));
    }
    step('readable report', rep.outcome === 'blocked' ? 'fail' : rep.outcome === 'warning' ? 'warn' : 'ok', rep.summary);
    return { steps, report: rep, config: rep.config, revalidated: true };
  }

  return { VERSION: RULES.VERSION, RULES, LIMITS, PROFILES, LABEL, check, gate, assert, repair, diff, importReport, explain, profile, setProfile, wrapPreset, forValidator, analyse };
});
