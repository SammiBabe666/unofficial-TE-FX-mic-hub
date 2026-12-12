#!/usr/bin/env node
/* FX STABILITY GUARD · regression suite
 *   node tests/stability.test.js               run every check
 *   node tests/stability.test.js --update-lock rewrite tests/stability-rules.lock.json from the rules
 *
 * The lock file is the floor: a rule can't disappear, drop in severity, move to a looser profile or
 * have a limit loosened without the lock being rewritten in the same commit (visible in review) and a
 * new CHANGELOG entry in forge/stability-rules.js. Every published Nola Drift configuration must pass;
 * every known-unstable case must be rejected.
 */
'use strict';
const path = require('path'), fs = require('fs'), assert = require('assert'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const RULES = require(path.join(ROOT, 'forge/stability-rules.js'));
const F = require(path.join(ROOT, 'forge/forge-core.js'));
const G = require(path.join(ROOT, 'forge/stability-guard.js'));
const A = require(path.join(ROOT, 'assistant/assistant-core.js'));
const V = require(path.join(ROOT, 'characters/library-core.js'));
for (const f of ['families', 'a-ethereal', 'b-synthetic', 'c-occult', 'd-underground', 'e-transmission']) require(path.join(ROOT, 'characters/data', f + '.js'));
const LOCK = path.join(__dirname, 'stability-rules.lock.json');

// ------------------------------------------------------------------ lock
const SEV = { note: 0, review: 1, block: 2 }, PROF = { experimental: 0, creative: 1 };
function lockOf() {
  return { version: RULES.VERSION, feedback: RULES.LIMITS.feedback, gain: RULES.LIMITS.gain, chain: RULES.LIMITS.chain, lfo: RULES.LIMITS.lfo, ranges: RULES.RANGES, once: RULES.ONCE,
    rules: Object.fromEntries(RULES.RULES.map(r => [r.id, { severity: r.severity, profile: r.profile }])) };
}
if (process.argv.includes('--update-lock')) { fs.writeFileSync(LOCK, JSON.stringify(lockOf(), null, 2) + '\n'); console.log('wrote', path.relative(ROOT, LOCK), 'for rules', RULES.VERSION); process.exit(0); }

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const base = () => ({ name: 'TEST', presets: [0, 1, 2, 3].map(i => ({ pos: i, name: 'S' + i, list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } })) });
const mk = p => { const c = base(); c.presets[0] = Object.assign({ pos: 0, name: 'X' }, p); return c; };
const S0 = { trigger: { row: 0 } };
const blockedIn = (r, id) => r.outcome === 'blocked' && r.blocks.some(i => i.id === id);

// ------------------------------------------------------------------ 1. rules database
test('rules database: one source of truth, consistent with the Forge registry', () => {
  for (const [e, ps] of Object.entries(RULES.RANGES)) {
    assert.ok(F.REGISTRY[e], e + ' missing from the forge registry');
    assert.deepStrictEqual(Object.keys(ps).sort(), Object.keys(F.REGISTRY[e].params).sort(), e + ' parameters differ');
    for (const [k, [lo, hi]] of Object.entries(ps)) { assert.strictEqual(F.REGISTRY[e].params[k].min, lo, `${e} ${k} min`); assert.strictEqual(F.REGISTRY[e].params[k].max, hi, `${e} ${k} max`); }
  }
  assert.deepStrictEqual(Object.keys(RULES.RANGES).sort(), Object.keys(F.REGISTRY).sort(), 'every registry effect has documented ranges');
  for (const e of F.ORDER) assert.strictEqual(!!F.REGISTRY[e].once, RULES.ONCE.includes(e), e + ' once-per-chain');
  assert.deepStrictEqual(Object.assign({}, F.FEEDBACK), RULES.LIMITS.feedback, 'forge feedback limits come from the rules file');
  assert.ok(Object.isFrozen(F.FEEDBACK), 'feedback limits are frozen');
});
test('rules database: every rule has the required fields', () => {
  const ids = new Set();
  for (const r of RULES.RULES) {
    assert.ok(!ids.has(r.id), 'duplicate rule ' + r.id); ids.add(r.id);
    for (const k of ['id', 'component', 'group', 'severity', 'verification', 'source', 'title', 'explain', 'fix']) assert.ok(typeof r[k] === 'string' && r[k].length, `${r.id}.${k}`);
    assert.ok(r.severity in SEV, r.id + ' severity');
    assert.ok(r.severity !== 'review' || (r.profile in PROF), r.id + ' review rules name the profile that allows them');
    assert.ok(['documented', 'confirmed', 'confirmed-unstable', 'format', 'conservative', 'unverified'].includes(r.verification), r.id + ' verification');
  }
  assert.ok(RULES.CHANGELOG.some(c => c.version === RULES.VERSION), 'the current rules version has a changelog entry');
  assert.ok(RULES.UNVERIFIED.length >= 5, 'undocumented ranges are listed');
});
test('regression lock: no rule removed, weakened or loosened since the lock', () => {
  assert.ok(fs.existsSync(LOCK), 'tests/stability-rules.lock.json is missing: run node tests/stability.test.js --update-lock');
  const L = JSON.parse(fs.readFileSync(LOCK, 'utf8')), now = lockOf(), bad = [];
  for (const [id, r] of Object.entries(L.rules)) {
    const n = now.rules[id]; if (!n) { bad.push(`rule ${id} was removed`); continue; }
    if (SEV[n.severity] < SEV[r.severity]) bad.push(`${id}: severity ${r.severity} → ${n.severity}`);
    if (r.severity === 'review' && n.severity === 'review' && PROF[n.profile] > PROF[r.profile]) bad.push(`${id}: allowed in ${n.profile} (was ${r.profile} only)`);
  }
  for (const k of ['echo', 'loop', 'reverb', 'wet']) if (now.feedback[k] > L.feedback[k]) bad.push(`feedback ${k} ${L.feedback[k]} → ${now.feedback[k]}`);
  if (now.feedback.crossFloor > L.feedback.crossFloor + 0.2) bad.push('crossFloor raised a lot');
  for (const k of Object.keys(L.gain)) if (now.gain[k] > L.gain[k]) bad.push(`gain ${k} ${L.gain[k]} → ${now.gain[k]}`);
  for (const k of Object.keys(L.chain)) if (now.chain[k] > L.chain[k]) bad.push(`chain ${k} ${L.chain[k]} → ${now.chain[k]}`);
  if (now.lfo.speedMax > L.lfo.speedMax || now.lfo.speedMin < L.lfo.speedMin || now.lfo.handleDepthMax > L.lfo.handleDepthMax) bad.push('lfo limits loosened');
  for (const [e, ps] of Object.entries(L.ranges)) for (const [k, [lo, hi]] of Object.entries(ps)) { const n = now.ranges[e] && now.ranges[e][k]; if (!n) bad.push(`range ${e} ${k} removed`); else if (n[0] < lo || n[1] > hi) bad.push(`range ${e} ${k} widened`); }
  for (const e of L.once) if (!now.once.includes(e)) bad.push(`${e} no longer once-per-chain`);
  assert.deepStrictEqual(bad, [], 'restrictions were weakened. if that is deliberate: add a CHANGELOG entry with a new VERSION in forge/stability-rules.js and run --update-lock in the same commit.');
  if (JSON.stringify(L) !== JSON.stringify(now)) {
    assert.notStrictEqual(now.version, L.version, 'the rules changed but VERSION did not: bump it, add a changelog entry, then --update-lock');
    assert.ok(RULES.CHANGELOG.some(c => c.version === now.version), 'the new rules version needs a changelog entry');
  }
});

// ------------------------------------------------------------------ 2. known-good configurations keep working
const configFiles = []; (function walk(d) { for (const f of fs.readdirSync(d)) { if (f === '.git' || f === 'node_modules') continue; const p = path.join(d, f), s = fs.statSync(p); if (s.isDirectory()) walk(p); else if (f === 'config.json') configFiles.push(p); } })(ROOT);
const CAT = JSON.parse(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(ROOT, 'build.html'), 'utf8'))[1]);
test(`known-good: every published config.json in this repo passes (${configFiles.length} files)`, () => {
  assert.ok(configFiles.length >= 10);
  for (const f of configFiles) { const r = G.check(fs.readFileSync(f, 'utf8')); assert.strictEqual(r.outcome, 'pass', `${path.relative(ROOT, f)}: ${r.summary} ${JSON.stringify(r.issues.filter(i => i.severity !== 'note'))}`); }
});
test(`known-good: every hub preset in ND FX Maker passes (${CAT.fx.length})`, () => {
  for (const f of CAT.fx) { const r = G.check(f.preset); assert.strictEqual(r.outcome, 'pass', `${f.id} ${f.name}: ${r.summary}`); }
});
test('known-good: ND FX Maker packs (no trigger field, like every published pack) pass and repair leaves them alone', () => {
  const FXM = require(path.join(ROOT, 'hub/fxmaker-core.js'));
  const good = CAT.fx.filter(f => !(f.bad && f.bad.length)), snd = CAT.sounds.slice(0, 4).map(x => ({ id: x.id, mode: x.mode }));
  let n = 0;
  for (let i = 0; i + 4 <= good.length; i += 4) {
    const cfg = FXM.config(CAT, { name: 'MIX ' + i, fx: good.slice(i, i + 4).map(f => f.id), s: snd });
    const r = G.check(cfg); assert.strictEqual(r.outcome, 'pass', `mix ${i}: ${r.summary}`);
    assert.deepStrictEqual(G.repair(cfg).changes.filter(c => c.rule !== 'MD-STACK-OTHER'), [], `mix ${i}: repair changed a passing pack`); n++;
  }
  assert.ok(n >= 20, n + ' mixes');
});
test('known-good: every vocal character passes (20 characters, 80 presets)', () => {
  assert.strictEqual(V.characters.length, 20);
  for (const c of V.characters) { const r = G.check(V.configText(c)); assert.strictEqual(r.outcome, 'pass', `${c.id}: ${r.summary}`); }
});
test('known-good: every Forge template and starter architecture passes as the Forge writes it', () => {
  // the Forge loads a template into a slot (slotFromPreset settles every modulator) and writes it with buildPreset
  for (const [k, fn] of [...Object.keys(F.TEMPLATES).map(k => [k, F.templatePreset]), ...Object.keys(F.ARCHITECTURES).map(k => [k, F.architecturePreset])]) {
    const p = F.buildPreset(F.slotFromPreset(fn(k), 0), 0); const r = G.check(p); assert.strictEqual(r.outcome, 'pass', `${k}: ${r.summary}`);
  }
});
test('known-good: voice-only packs and stacked filter modulation are notes, never blocks', () => {
  const lands = G.check(fs.readFileSync(path.join(ROOT, 'lands-between/the-lands-between/config.json'), 'utf8'));
  assert.strictEqual(lands.outcome, 'pass'); assert.ok(lands.notes.some(n => n.id === 'ST-VOICE-ONLY'));
  const rewind = CAT.fx.find(f => f.name === 'rewind'); assert.ok(rewind, 'rewind preset in the catalog');
  const r = G.check(rewind.preset); assert.strictEqual(r.outcome, 'pass'); assert.ok(r.notes.some(n => n.id === 'MD-STACK-OTHER'));
});

// ------------------------------------------------------------------ 3. known-unstable and invalid cases are rejected
const BAD = {
  'delay echo 0.9': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.9 }], ...S0 }), 'FB-DELAY-ECHO'],
  'delay echo + cross-feed 1.0': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.5, 'cross-feed': 0.5 }], ...S0 }), 'FB-DELAY-LOOP'],
  'handle pushes echo past the limit': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.4 }], ...S0, handle: { row: 1, param: 'echo', depth: 0.5 } }), 'FB-DELAY-ECHO'],
  'shake + handle stack the echo': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.3, 'cross-feed': 0.1 }], ...S0, handle: { row: 1, param: 'echo', depth: 0.2 }, shake: { row: 1, param: 'echo', depth: 0.2 } }), 'FB-DELAY-ECHO'],
  'lfo swings the cross-feed into a loop': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.5, 'cross-feed': 0.3 }], ...S0, lfo: { row: 1, param: 'cross-feed', depth: 0.2, shape: 'sine', speed: 1.0, phase: 0 } }), 'FB-DELAY-LOOP'],
  'reverb time 0.9 / wet 0.6 (rang on a real mic)': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'REVERB', time: 0.9, 'wet-level': 0.6 }], ...S0 }), 'FB-REVERB-TIME'],
  'reverb wet pushed by shake': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'REVERB', time: 0.5, 'wet-level': 0.5 }], ...S0, shake: { row: 1, param: 'wet-level', depth: 0.3 } }), 'FB-REVERB-WET'],
  'distortion amount 55': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 55 }], ...S0 }), 'PR-RANGE-DIST'],
  'harmony pitch 3.0': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'HARMONY', pitch: 3.0 }], ...S0 }), 'PR-RANGE-HARMONY'],
  'negative lowpass cutoff': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: -0.2 }], ...S0 }), 'PR-RANGE-LOWPASS'],
  'unknown parameter': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', gain: 3 }], ...S0 }), 'PR-UNKNOWN'],
  'parameter as text': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: '0.5' }], ...S0 }), 'PR-TYPE'],
  'parameter null': ['{"name":"T","presets":[{"pos":0,"name":"A","list":[{"effect":"SAMPLE"},{"effect":"LOWPASS","cutoff":null}],"trigger":{"row":0}}]}', 'PR-TYPE'],
  'unsupported effect CHORUS': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'CHORUS' }], ...S0 }), 'PR-EFFECT'],
  'two DELAY blocks': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY' }, { effect: 'DELAY' }], ...S0 }), 'PR-ONCE'],
  'two SAMPLE blocks': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'SAMPLE' }], ...S0 }), 'PR-ONCE'],
  'BUS 3': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5, BUS: 3 }], ...S0 }), 'FB-ROUTING'],
  'BUS on the SAMPLE block': [mk({ list: [{ effect: 'SAMPLE', BUS: 1 }, { effect: 'LOWPASS', cutoff: 0.5 }], ...S0 }), 'FB-ROUTING'],
  'a send/return routing field': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', send: 1 }], ...S0 }), 'PR-UNKNOWN'],
  'empty chain': [mk({ list: [] }), 'ST-CHAIN'],
  'trigger on the wrong row': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5 }], trigger: { row: 1 } }), 'ST-TRIGGER'],
  'handle on a missing row': [mk({ list: [{ effect: 'SAMPLE' }], ...S0, handle: { row: 4, param: 'cutoff', depth: 0.3 } }), 'MD-TARGET'],
  'handle pushes cutoff out of range': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.8 }], ...S0, handle: { row: 1, param: 'cutoff', depth: 0.5 } }), 'MD-RANGE'],
  'lfo shape "triangle"': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5 }], ...S0, lfo: { row: 1, param: 'cutoff', depth: 0.1, shape: 'triangle', speed: 1, phase: 0 } }), 'MD-LFO'],
  'lfo speed 40': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5 }], ...S0, lfo: { row: 1, param: 'cutoff', depth: 0.1, shape: 'sine', speed: 40, phase: 0 } }), 'MD-LFO'],
  'handle → lfo depth 50': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5 }], ...S0, lfo: { row: 1, param: 'cutoff', depth: 0.1, shape: 'sine', speed: 1, phase: 0 }, handle: { target: 'lfo', param: 'speed', depth: 50 } }), 'MD-HANDLE-LFO'],
  'three slots only': [{ name: 'T', presets: base().presets.slice(0, 3) }, 'ST-SLOTS'],
  'five slots': [{ name: 'T', presets: [...base().presets, { pos: 4, name: 'E', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } }] }, 'ST-SLOTS'],
  'slots out of order': [(() => { const c = base(); c.presets[0].pos = 2; return c; })(), 'ST-SLOTS'],
  'unknown top-level field': [Object.assign(base(), { routing: 'loop' }), 'ST-SHAPE'],
  'no name': [Object.assign(base(), { name: '' }), 'ST-NAMES'],
  'samples list with bad entries': [Object.assign(base(), { samples: [{ pos: 0, file: 'kick.wav', playmode: 'loop' }] }), 'SM-BLOCK'],
  '30-block chain': [mk({ list: [{ effect: 'SAMPLE' }, ...Array(30).fill(0).map(() => ({ effect: 'LOWPASS', cutoff: 0.5 }))], ...S0 }), 'CH-LENGTH-HARD']
};
for (const [name, [cfg, id]] of Object.entries(BAD)) test('blocked: ' + name, () => {
  const r = G.check(cfg);
  assert.ok(blockedIn(r, id), `expected ${id}, got ${r.outcome}: ${r.issues.map(i => i.id).join(', ')}`);
  for (const p of ['safe', 'creative', 'experimental']) assert.strictEqual(G.gate(cfg, { profile: p, ack: true, action: 'install' }).allowed, false, `${p} profile must not let it through`);
});
const MALFORMED = { 'truncated JSON': '{"name":"T","presets":[', 'trailing comma': '{"name":"T","presets":[],}', 'NaN': '{"name":"T","presets":[NaN]}', 'Infinity in a value': '{"name":"T","presets":[{"pos":0,"name":"A","list":[{"effect":"LOWPASS","cutoff":Infinity}]}]}', 'not an object': '[1,2,3]', 'empty file': '', 'plain text': 'hello mic' };
for (const [name, text] of Object.entries(MALFORMED)) test('blocked: malformed JSON (' + name + ')', () => {
  const r = G.check(text); assert.strictEqual(r.outcome, 'blocked', name);
  assert.ok(r.summary.length > 20, 'a readable explanation');
  const ir = G.importReport(text); assert.strictEqual(ir.report.outcome, 'blocked'); assert.ok(ir.steps.some(s => s.state === 'fail'));
});

// review-required: uncertain or beyond what has been played. never "safe", never installable without review
const REVIEW = {
  'drive above anything played': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 36, mix: 1 }], ...S0 }), 'GN-DRIVE', 'experimental'],
  'drive pushed by the handle': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 35, mix: 0.6 }], ...S0, handle: { row: 1, param: 'mix', depth: 0.4 } }), 'GN-DRIVE', 'experimental'],
  'two distortion blocks': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 5, mix: 0.3 }, { effect: 'DIST', amount: 5, mix: 0.3 }], ...S0 }), 'GN-DIST-STACK', 'experimental'],
  'four gain stages': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 3, mix: 0.2 }, { effect: 'EQUALISER', CUTOFF: 0.2, Q: 0.5, GAIN: 0.2 }, { effect: 'EQUALISER', CUTOFF: 0.5, Q: 0.5, GAIN: 0.2 }, { effect: 'EQUALISER', CUTOFF: 0.8, Q: 0.5, GAIN: 0.2 }], ...S0 }), 'GN-STAGES', 'experimental'],
  'EQ boosts adding up past 1.0': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'EQUALISER', CUTOFF: 0.3, Q: 0.5, GAIN: 0.7 }, { effect: 'EQUALISER', CUTOFF: 0.6, Q: 0.5, GAIN: 0.6 }], ...S0 }), 'GN-EQ-BOOST', 'creative'],
  'handle + shake stack a level past its range': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 5, mix: 0.6 }], ...S0, handle: { row: 1, param: 'mix', depth: 0.3 }, shake: { row: 1, param: 'mix', depth: 0.3 } }), 'MD-STACK-GAIN', 'experimental'],
  'BUS routing (documented, never played)': [mk({ list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5, BUS: 1 }], ...S0 }), 'RT-BUS-USE', 'creative'],
  'ten-block chain': [mk({ list: [{ effect: 'SAMPLE' }, ...Array(9).fill(0).map(() => ({ effect: 'LOWPASS', cutoff: 0.5 }))], ...S0 }), 'CH-LENGTH', 'creative']
};
for (const [name, [cfg, id, prof]] of Object.entries(REVIEW)) test('review required: ' + name, () => {
  const r = G.check(cfg);
  assert.strictEqual(r.outcome, 'warning', name + ': ' + r.issues.map(i => i.id).join(','));
  assert.ok(r.reviews.some(i => i.id === id), 'expected ' + id);
  assert.strictEqual(r.minProfile, prof);
  assert.strictEqual(G.gate(cfg, { profile: 'safe', ack: true }).allowed, false, 'SAFE never allows a review finding');
  assert.strictEqual(G.gate(cfg, { profile: 'experimental' }).allowed, false, 'needs an explicit confirmation');
  assert.strictEqual(G.gate(cfg, { profile: 'experimental' }).needsAck, true);
  const g = G.gate(cfg, { profile: 'experimental', ack: true });
  assert.strictEqual(g.allowed, true); assert.notStrictEqual(g.mode, 'normal', 'never a normal install');
  if (prof === 'experimental') assert.strictEqual(G.gate(cfg, { profile: 'creative', ack: true }).allowed, false, 'CREATIVE does not reach experimental findings');
});

// ------------------------------------------------------------------ 4. repair, import, profiles
test('repair: every repairable block becomes loadable, with every change listed', () => {
  const unrepairable = new Set(['30-block chain']);
  for (const [name, [cfg]] of Object.entries(BAD)) {
    if (unrepairable.has(name)) continue;
    const r = G.repair(cfg);
    assert.ok(r.changes.length > 0, name + ': changes are listed');
    assert.notStrictEqual(r.after.outcome, 'blocked', `${name}: still blocked after repair: ${r.after.issues.filter(i => i.severity === 'block').map(i => i.msg).join('; ')}`);
    for (const c of r.changes) assert.ok(c.why && c.rule, name + ': every change says why and which rule');
    assert.ok(G.check(r.text).outcome !== 'blocked', name + ': the repaired text re-checks clean');
  }
  const long = G.repair(BAD['30-block chain'][0]);
  assert.strictEqual(long.after.outcome, 'blocked', 'what it can\'t decide stays blocked'); assert.ok(long.message.length > 20);
  assert.strictEqual(G.repair('{"name": "x", "presets": [').text, null, 'unreadable JSON is never guessed');
});
test('repair: review findings come back into played territory only when asked', () => {
  const c = REVIEW['drive above anything played'][0];
  assert.strictEqual(G.repair(c).after.outcome, 'warning', 'plain repair doesn\'t change the sound design of a valid preset');
  const r = G.repair(c, { review: true }); assert.strictEqual(r.after.outcome, 'pass'); assert.ok(r.changes.some(x => x.rule === 'GN-DRIVE'));
  assert.strictEqual(G.repair(REVIEW['two distortion blocks'][0], { review: true }).after.outcome, 'warning', 'which block to drop is left to the person');
});
test('repair: aliases map to the documented block, unknown blocks are removed and listed', () => {
  const r = G.repair(mk({ list: [{ effect: 'sample' }, { effect: 'EQ', CUTOFF: 0.5, Q: 0.5, GAIN: 0.1 }, { effect: 'Distortion', amount: 4 }, { effect: 'FLANGER' }], ...S0 }));
  assert.deepStrictEqual(r.config.presets[0].list.map(x => x.effect), ['SAMPLE', 'EQUALISER', 'DIST']);
  assert.ok(r.changes.some(c => /FLANGER/.test(c.before) && c.after === '(removed)'));
});
test('repair: never alters a configuration that already passes', () => {
  for (const f of configFiles.slice(0, 8)) { const t = fs.readFileSync(f, 'utf8'), r = G.repair(t); assert.deepStrictEqual(r.changes.filter(c => c.rule !== 'MD-STACK-OTHER'), [], path.relative(ROOT, f)); }
});
test('import report: eight steps for a readable file, untrusted every time', () => {
  const ir = G.importReport(JSON.stringify(BAD['delay echo 0.9'][0]));
  assert.deepStrictEqual(ir.steps.map(s => s.label), ['parse the JSON', 'validate the schema', 'validate the FX slots', 'check every parameter range', 'analyse effect combinations', 'check sample references', 'run the stability checks', 'readable report']);
  assert.strictEqual(ir.steps[6].state, 'fail'); assert.strictEqual(ir.revalidated, true);
  // a file that claims to come from the hub gets no special treatment
  const fake = Object.assign(BAD['delay echo 0.9'][0], {}); const wrapped = JSON.stringify({ name: fake.name, presets: fake.presets });
  assert.strictEqual(G.importReport(wrapped).report.outcome, 'blocked');
});
test('single presets are checked as slot 1 of a pack', () => {
  assert.strictEqual(G.check({ name: 'P', list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.9 }] }).outcome, 'blocked');
  assert.strictEqual(G.check({ name: 'P', list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.4 }] }).outcome, 'pass');
});
test('a missing trigger is a note; a wrong trigger is blocked', () => {
  const c = base(); delete c.presets[0].trigger;
  const r = G.check(c); assert.strictEqual(r.outcome, 'pass'); assert.ok(r.notes.some(n => n.id === 'ST-TRIGGER-MISSING'));
  assert.ok(blockedIn(G.check(BAD['trigger on the wrong row'][0]), 'ST-TRIGGER'));
});
test('plain-language explanations name the cause and the fix', () => {
  const r = G.check(BAD['delay echo 0.9'][0]);
  assert.ok(/blocked because the effect settings can produce uncontrolled feedback/.test(r.summary), r.summary);
  assert.ok(/Lower/.test(r.summary));
  assert.ok(r.limitations.some(l => /Only the mic can confirm/.test(l)), 'never claims a hardware guarantee');
});

// ------------------------------------------------------------------ 5. every pathway uses the same validator
test('NDForge.validate carries the guard: review warnings and the chain cap', () => {
  const ten = F.validate(F.serialize(REVIEW['ten-block chain'][0]));
  assert.ok(ten.warnings.some(w => /stability review/.test(w.msg)), 'review finding shows in the forge');
  assert.strictEqual(ten.checks.guard, RULES.VERSION);
  assert.strictEqual(F.validate(JSON.stringify(BAD['30-block chain'][0])).ok, false);
  assert.ok(F.validate(JSON.stringify(BAD['delay echo 0.9'][0])).errors.some(e => /feedback can run away/.test(e.msg)));
});
test('installation assistant: blocked and profile-limited packs fail, published packs pass', async () => {
  const pack = cfg => { const z = F.zip([['config.json', new TextEncoder().encode(typeof cfg === 'string' ? cfg : JSON.stringify(cfg))]]); return A.readZip(z); };
  const run = async cfg => { const e = pack(cfg), s = await A.locate(e); return A.checkSet(s[0], e, { type: 'config' }, []); };
  const bad = await run(BAD['delay echo 0.9'][0]);
  assert.strictEqual(bad.status, 'fail'); assert.ok(bad.guardBlocked); assert.ok(bad.rows.some(r => r.label === 'stability' && r.state === 'fail'));
  const rev = await run(REVIEW['BUS routing (documented, never played)'][0]);
  assert.ok(rev.guardBlocked, 'SAFE (the default) refuses a review-required install');
  const ok = await run(fs.readFileSync(configFiles[0], 'utf8'));
  assert.ok(ok.rows.some(r => r.label === 'stability' && r.state === 'ok'), JSON.stringify(ok.rows.filter(r => r.label === 'stability')));
});
test('hand-off to the assistant: the guard runs inside NDHandoff.put for every tool', async () => {
  const code = fs.readFileSync(path.join(ROOT, 'assistant/handoff.js'), 'utf8');
  const box = { NDGuard: G, TextDecoder, indexedDB: { open() { throw new Error('db reached'); } } }; box.self = box;
  vm.runInNewContext(code, box);
  const put = (cfg, extra) => box.NDHandoff.put(Object.assign({ source: 'forge', name: 'x', files: [{ name: 'config.json', bytes: new TextEncoder().encode(JSON.stringify(cfg)) }] }, extra || {}));
  await assert.rejects(put(BAD['delay echo 0.9'][0]), /blocked/, 'blocked never reaches the store');
  await assert.rejects(put(REVIEW['BUS routing (documented, never played)'][0], { guardAck: true }), /profile/, 'review findings need a profile that allows them');
  await assert.rejects(put(base()), /db reached/, 'a stable pack goes through to storage');
  await assert.rejects(put(BAD['delay echo 0.9'][0], { purpose: 'check' }), /db reached/, 'recovery-center inspection is stamped, not installed');
  const noGuard = { TextDecoder, indexedDB: box.indexedDB }; noGuard.self = noGuard; vm.runInNewContext(code, noGuard);
  await assert.rejects(noGuard.NDHandoff.put({ files: [{ name: 'config.json', bytes: new TextEncoder().encode('{}') }] }), /Stability Guard isn't loaded/, 'no guard, no hand-off');
});
test('wiring: every page with the forge loads the rules first and the guard next to it', () => {
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
  let n = 0;
  for (const p of pages) {
    const s = fs.readFileSync(path.join(ROOT, p), 'utf8'); if (!/forge\/forge-core\.js/.test(s)) continue; n++;
    const at = f => s.indexOf('<script src="' + f), r = at('forge/stability-rules.js'), c = at('forge/forge-core.js'), g = at('forge/stability-guard.js'), u = at('hub/guard-ui.js');
    assert.ok(r >= 0 && r < c, p + ': stability-rules.js before forge-core.js'); assert.ok(g > c, p + ': stability-guard.js after forge-core.js'); assert.ok(u > 0, p + ': guard-ui.js');
  }
  assert.ok(n >= 8, 'pages checked: ' + n);
});
test('wiring: every export, share and install path in the tools goes through the guard', () => {
  const need = { 'forge.html': ['guardGo(\'export\')', 'renderGuard'], 'forge/forge-studio.js': ["X.guardGo('install')", "X.guardGo('export', pr)"], 'forge/chain-studio.js': ["guardGo('install'", "guardGo('share'", "guardGo('export'"],
    'characters/library-ui.js': ['GUARD_ACT', "guardGo('export'"], 'build.html': ["guardGo('install')", "guardGo('export')"], 'share/share-studio.js': ['shareOk', "act === 'asst' ? 'install' : 'share'"],
    'recovery/recovery.js': ['NDGuard.importReport', "action: 'export'"], 'assistant/assistant-core.js': ['G.check(cfg)'], 'assistant/handoff.js': ['guardCheck'], 'workshop/workshop.js': ["action: 'install'", "action: 'export'", "'collection' }"], 'hub/workshop-save.js': ["action: 'save'"] };
  for (const [f, needles] of Object.entries(need)) { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); for (const x of needles) assert.ok(s.includes(x), `${f} is missing ${x}`); }
  // every hand-off to the installation assistant is NDHandoff.put, which gates
  for (const f of ['forge/forge-studio.js', 'forge/chain-studio.js', 'characters/library-ui.js', 'build.html', 'share/share-studio.js', 'workshop/workshop.js']) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); assert.ok(!/indexedDB\.open\('nd-fxmic-handoff'/.test(s), f + ' writes the hand-off directly');
  }
});

(async () => {
  let pass = 0; const fail = [];
  for (const [name, fn] of tests) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail.push(name); console.log('  ✗ ' + name + '\n    ' + (e.message || e).split('\n').join('\n    ')); } }
  console.log(`\n${pass} of ${tests.length} passed`);
  if (fail.length) process.exit(1);
})();
