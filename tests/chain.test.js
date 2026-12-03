/* SIGNAL CHAIN DESIGNER · engine tests (node 22+)
 * run: node tests/chain.test.js
 * Checks forge/chain-core.js against the Forge's own validator. Browser-side checks only:
 * passing here means "follows the EP-2350 guide", not "tested on a mic".
 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const F = require('../forge/forge-core.js'), C = require('../forge/chain-core.js');
const CAT = JSON.parse(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(ROOT, 'build.html'), 'utf8'))[1]);
const results = [];
const test = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); } };
const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };
const fullCheck = ch => { const p = C.pack([ch], 'TEST'); return F.validate(p.text); };
const names = ch => ch.slot.chain.map(C.labelOf);

test('every example loads; all but Underground Warehouse are compatible and pass the Forge validator as a pack', () => {
  for (const k of Object.keys(C.EXAMPLES)) {
    const ch = C.example(k), c = C.check(ch);
    if (k === 'underground-warehouse') { assert.strictEqual(c.state, 'conceptual'); assert.ok(c.hardwareOnly); continue; }
    assert.strictEqual(c.state, 'compatible', k + ': ' + JSON.stringify(c.reasons));
    const v = fullCheck(ch); assert.ok(v.ok, k + ': ' + JSON.stringify(v.errors));
  }
});
test('loading an example never changes the example', () => {
  const a = JSON.stringify(C.EXAMPLES['haunted-broadcast']); const ch = C.example('haunted-broadcast');
  C.add(ch, 'DELAY'); C.setParam(ch, ch.slot.chain[1].id, 'cutoff', 0.9);
  assert.strictEqual(JSON.stringify(C.EXAMPLES['haunted-broadcast']), a);
  assert.strictEqual(C.presetOf(C.example('haunted-broadcast')).list[1].cutoff, 0.3);
});
test('add and remove modules; once-per-chain blocks refuse a second copy', () => {
  const ch = C.newChain(); assert.deepStrictEqual(names(ch), ['SAMPLE']);
  assert.ok(C.add(ch, 'DIST').ok); assert.ok(C.add(ch, 'REVERB').ok); assert.ok(C.add(ch, 'LOWPASS', 1).ok);
  assert.deepStrictEqual(names(ch), ['SAMPLE', 'LOWPASS', 'DIST', 'REVERB']);
  assert.strictEqual(C.add(ch, 'REVERB').ok, false); assert.strictEqual(C.add(ch, 'SAMPLE').ok, false);
  assert.ok(C.duplicate(ch, ch.slot.chain[2].id).ok); assert.deepStrictEqual(names(ch), ['SAMPLE', 'LOWPASS', 'DIST', 'DIST', 'REVERB']);
  assert.strictEqual(C.duplicate(ch, ch.slot.chain[4].id).ok, false);
  C.remove(ch, ch.slot.chain[3].id); assert.deepStrictEqual(names(ch), ['SAMPLE', 'LOWPASS', 'DIST', 'REVERB']);
  assert.strictEqual(C.check(ch).state, 'compatible');
});
test('reordering changes the exported order, and modulation follows its module', () => {
  const ch = C.example('haunted-broadcast'); // handle → LOWPASS cutoff
  const lp = ch.slot.chain.find(b => b.effect === 'LOWPASS');
  C.move(ch, ch.slot.chain.indexOf(lp), 1);
  const p = C.presetOf(ch);
  assert.deepStrictEqual(p.list.map(x => x.effect), ['SAMPLE', 'LOWPASS', 'HIGHPASS', 'DIST', 'REVERB']);
  assert.strictEqual(p.handle.row, 1); assert.strictEqual(p.handle.param, 'cutoff'); assert.strictEqual(p.lfo.row, 1);
  assert.ok(fullCheck(ch).ok);
});
test('parameter edits update the chain and are clamped to the guide\'s range and step', () => {
  const ch = C.newChain(); const id = C.add(ch, 'DIST').id;
  assert.strictEqual(C.setParam(ch, id, 'amount', 99), 40); assert.strictEqual(C.setParam(ch, id, 'mix', 0.12345), 0.12);
  assert.strictEqual(C.setParam(ch, id, 'nope', 1), null);
  assert.strictEqual(C.presetOf(ch).list[1].amount, 40);
  C.resetModule(ch, id); assert.strictEqual(C.presetOf(ch).list[1].amount, F.REGISTRY.DIST.params.amount.def);
});
test('a modulation depth is trimmed when its base value moves (no out-of-range export)', () => {
  const ch = C.example('haunted-broadcast'); const lp = ch.slot.chain.find(b => b.effect === 'LOWPASS');
  C.setParam(ch, lp.id, 'cutoff', 0.9); // handle +0.4 would reach 1.3
  const p = C.presetOf(ch); assert.ok(p.list[3].cutoff + p.handle.depth <= 1 + 1e-9); assert.ok(fullCheck(ch).ok);
});
test('bypassed modules: kept in the design, left out of the export, chain needs attention', () => {
  const ch = C.example('dream-transmission'); C.setOn(ch, ch.slot.chain.find(b => b.effect === 'HIGHPASS').id, false);
  const c = C.check(ch); assert.strictEqual(c.state, 'attention'); assert.ok(c.exportable);
  assert.ok(!c.preset.list.some(x => x.effect === 'HIGHPASS')); assert.ok(ch.slot.chain.some(b => b.effect === 'HIGHPASS'));
  assert.ok(c.reasons.some(r => r.level === 'warn' && /HIGHPASS is bypassed/.test(r.msg)));
});
test('invalid: no SAMPLE block, nothing switched on', () => {
  const ch = C.newChain(); C.add(ch, 'DIST'); C.remove(ch, ch.slot.chain[0].id);
  let c = C.check(ch); assert.strictEqual(c.state, 'invalid'); assert.ok(!c.exportable); assert.ok(c.reasons.some(r => /SAMPLE/.test(r.msg)));
  const e = C.newChain(); C.setOn(e, e.slot.chain[0].id, false); assert.strictEqual(C.check(e).state, 'invalid');
  assert.strictEqual(C.pack([ch], 'X').ok, false);
});
test('conceptual stages are clearly identified and never reach a config', () => {
  const ch = C.example('ghost-in-the-telephone'); C.add(ch, 'concept:glitch', 2);
  const c = C.check(ch); assert.strictEqual(c.state, 'conceptual'); assert.ok(!c.exportable); assert.deepStrictEqual(c.concepts, ['glitch']);
  assert.ok(c.reasons.some(r => r.level === 'concept' && /no glitch/.test(r.msg)));
  assert.ok(!JSON.stringify(c.preset).includes('glitch'));
  assert.strictEqual(C.pack([ch], 'X').ok, false);
  C.setOn(ch, ch.slot.chain[2].id, false); assert.strictEqual(C.check(ch).state, 'compatible'); // a bypassed concept doesn't block
  assert.strictEqual(C.canAdd(ch, 'concept:glitch').ok, false);
});
test('translating conceptual stages gives real, valid blocks, or refuses with a reason', () => {
  for (const k of Object.keys(C.CONCEPTS)) {
    const ch = C.newChain(); C.add(ch, 'DELAY'); const id = C.add(ch, 'concept:' + k).id;
    const r = C.translate(ch, id); assert.ok(r.ok, k + ': ' + r.why); assert.ok(r.notes.length);
    assert.strictEqual(C.check(ch).state, 'compatible', k); assert.ok(fullCheck(ch).ok, k);
  }
  const busy = C.example('haunted-broadcast'); const id = C.add(busy, 'concept:glitch').id; const r = C.translate(busy, id);
  assert.strictEqual(r.ok, false); assert.match(r.why, /one lfo per preset/);
  assert.ok(busy.slot.chain.some(b => b.concept === 'glitch'));
});
test('recipe export → import round-trips every example exactly', () => {
  const all = Object.keys(C.EXAMPLES).map(C.example); C.setOn(all[0], all[0].slot.chain[2].id, false);
  const imp = C.importText(C.recipeText(all), 'all.ndchain.json');
  assert.strictEqual(imp.kind, 'recipe'); assert.strictEqual(imp.accepted.length, all.length); assert.strictEqual(imp.rejected.length, 0);
  all.forEach((ch, i) => {
    const a = imp.accepted[i];
    assert.deepStrictEqual(names(a.chain), names(ch)); assert.deepStrictEqual(a.chain.slot.chain.map(b => b.on), ch.slot.chain.map(b => b.on));
    assert.strictEqual(JSON.stringify(C.presetOf(a.chain)), JSON.stringify(C.presetOf(ch))); assert.strictEqual(a.check.state, C.check(ch).state);
    assert.strictEqual(a.changes.length, 0, JSON.stringify(a.changes));
  });
});
test('invalid imports are rejected safely, with reasons, and nothing is dropped silently', () => {
  assert.throws(() => C.importText('{not json', 'x'), /valid JSON/);
  assert.throws(() => C.importText(JSON.stringify({ format: 'something-else' }), 'x'), /format/);
  assert.throws(() => C.importText(JSON.stringify({ format: C.FORMAT, chains: [] }), 'x'), /no chains/);
  const good = C.toRecipe(C.example('dream-transmission'));
  const bad1 = Object.assign({}, good, { name: 'spring thing', modules: [...good.modules, { effect: 'SPRING', on: true, params: {} }] });
  const bad2 = Object.assign({}, good, { name: 'two reverbs', modules: [...good.modules, { effect: 'REVERB', on: true, params: {} }] });
  const bad3 = Object.assign({}, good, { name: 'unknown concept', modules: [...good.modules, { concept: 'vocoder', on: true }] });
  const odd = Object.assign({}, good, { name: 'out of range', modules: good.modules.map(m => m.effect === 'HIGHPASS' ? Object.assign({}, m, { params: { cutoff: 7 } }) : m) });
  const r = C.importText(JSON.stringify({ format: C.FORMAT, schemaVersion: 1, chains: [good, bad1, bad2, bad3, odd, 42] }), 'mixed');
  assert.strictEqual(r.accepted.length, 2); assert.strictEqual(r.rejected.length, 4);
  assert.match(r.rejected[0].reasons[0], /SPRING/); assert.match(r.rejected[1].reasons[0], /once per chain/); assert.match(r.rejected[2].reasons[0], /vocoder/);
  const fixed = r.accepted[1]; assert.ok(fixed.changes.some(c => /cutoff 7/.test(c.before || '') && /range/.test(c.why)), JSON.stringify(fixed.changes));
  assert.strictEqual(fixed.chain.slot.chain.find(b => b.effect === 'HIGHPASS').params.cutoff, 1);
  assert.throws(() => C.importText('x'.repeat(C.LIM.fileBytes + 1)), /too large/);
});
test('a config.json, a single effect, a Forge backup and an FX Share recipe import as chains', () => {
  const cfg = fs.readFileSync(path.join(ROOT, 'techno/neon-euphoria/config.json'), 'utf8');
  const r = C.importText(cfg, 'config.json'); assert.strictEqual(r.kind, 'config');
  assert.strictEqual(r.accepted.length, 3); assert.ok(r.notes.some(n => /CLEAN SIGNAL/.test(n)));
  r.accepted.forEach(a => assert.ok(a.check.exportable, a.chain.name));
  const one = C.importText(C.check(C.example('industrial-cathedral')).presetText, 'fx.json'); assert.strictEqual(one.kind, 'effect'); assert.strictEqual(one.accepted.length, 1);
  const pack = F.newPack(); pack.slots[0] = F.slotFromPreset(F.templatePreset('cathedral'), 0);
  const bk = C.importText(JSON.stringify({ ndforge: 2, kind: 'project', pack }), 'b.json'); assert.strictEqual(bk.kind, 'backup'); assert.strictEqual(bk.accepted.length, 1);
  const share = C.importText(JSON.stringify({ format: 'nola-fx-share', metadata: { title: 'x' }, recipe: { configuration: JSON.parse(cfg) } }), 's'); assert.strictEqual(share.accepted.length, 3);
});
test('packs: up to four chains, clean voice in empty slots, passes the Forge validator', () => {
  const ex = ['haunted-broadcast', 'industrial-cathedral', 'dream-transmission', 'ghost-in-the-telephone'].map(C.example);
  const p4 = C.pack(ex, 'my chains'); assert.ok(p4.ok, JSON.stringify(p4.problems)); assert.strictEqual(p4.config.name, 'MY CHAINS');
  assert.deepStrictEqual(p4.config.presets.map(p => p.pos), [0, 1, 2, 3]); assert.ok(F.validate(p4.text).ok);
  const p1 = C.pack([ex[0]], ''); assert.ok(p1.ok); assert.deepStrictEqual(p1.config.presets.slice(1).map(p => p.name), ['CLEAN SIGNAL', 'CLEAN SIGNAL', 'CLEAN SIGNAL']);
  assert.ok(!('samples' in p1.config));
  const p5 = C.pack([...ex, ex[0]], 'x'); assert.strictEqual(p5.ok, false);
});
test('my signal chains: save, update, save as new, rename, duplicate, delete, local backup, restore', () => {
  const lib = C.library(mem()), ch = C.example('haunted-broadcast');
  const s1 = lib.save(ch); assert.ok(s1.id); ch.savedId = s1.id;
  ch.name = 'Haunted Broadcast II'; const s2 = lib.save(ch); assert.strictEqual(s2.id, s1.id); assert.strictEqual(lib.list().length, 1);
  const s3 = lib.save(ch, true); assert.notStrictEqual(s3.id, s1.id); assert.strictEqual(lib.list().length, 2);
  assert.strictEqual(lib.rename(s3.id, '  Renamed  ').name, 'Renamed');
  const d = lib.duplicate(s1.id); assert.strictEqual(d.name, 'Haunted Broadcast II copy');
  assert.notStrictEqual(d.slot.chain[0].id, lib.get(s1.id).slot.chain[0].id); assert.strictEqual(lib.list().length, 3);
  assert.ok(C.check(F.clone(d)).exportable);
  assert.ok(lib.remove(s3.id)); assert.strictEqual(lib.list().length, 2); assert.strictEqual(lib.snapshotInfo().count, 3);
  lib.restoreSnapshot(); assert.strictEqual(lib.list().length, 3); assert.ok(lib.get(s3.id));
  const back = C.importText(C.recipeText(lib.list()), 'backup'); lib.replaceAll(back.accepted.map(a => a.chain)); assert.strictEqual(lib.list().length, 3);
  lib.restoreSnapshot(); assert.ok(lib.get(s3.id));
});
test('every hub effect opens in the designer unchanged and is recognised for ND FX Maker', () => {
  const idx = C.catalogIndex(CAT); let n = 0;
  for (const f of CAT.fx) {
    if (f.bad.length || !f.preset.list.every(x => F.REGISTRY[x.effect])) continue;
    const r = C.fromCatalog(f); const c = C.check(r.chain);
    assert.ok(c.exportable, f.id + ' ' + c.state + ' ' + JSON.stringify(c.reasons));
    const m = C.matchCatalog(r.chain, CAT, idx); assert.ok(m, f.id);
    assert.strictEqual(JSON.stringify(C.presetOf(C.fromCatalog(m).chain).list), JSON.stringify(c.preset.list), f.id);
    n++;
  }
  assert.ok(n > 80, 'only ' + n);
  const ch = C.fromCatalog(CAT.fx.find(f => !f.bad.length)).chain; C.setParam(ch, ch.slot.chain[ch.slot.chain.length - 1].id, Object.keys(ch.slot.chain[ch.slot.chain.length - 1].params)[0], 0.0123);
  assert.strictEqual(C.matchCatalog(ch, CAT, idx), null);
});
test('library entries are the ten documented blocks plus four labelled concepts, in every category', () => {
  const fx = C.LIBRARY.filter(x => x.kind === 'fx').map(x => x.key).sort();
  assert.deepStrictEqual(fx, Object.keys(F.REGISTRY).sort());
  assert.deepStrictEqual(C.LIBRARY.filter(x => x.kind === 'concept').map(x => x.key).sort(), ['concept:bitcrush', 'concept:chorus', 'concept:glitch', 'concept:tremolo']);
  for (const [k] of C.CATS) assert.ok(C.LIBRARY.some(x => x.cats.includes(k)), k);
  for (const [, route] of F.MISSING) assert.ok(Object.values(C.CONCEPTS).some(c => c.route === route));
});
test('the summary is readable and honest about testing', () => {
  const t = C.summary(C.example('underground-warehouse'));
  assert.match(t, /TREMOLO \[conceptual\]/); assert.match(t, /not tested on hardware/); assert.match(t, /handle: pushing it raises DIST mix/);
});
test('download all: the examples folder only holds what the designer builds', () => {
  const src = fs.readFileSync(path.join(ROOT, 'hub/download-all.js'), 'utf8');
  assert.match(src, /SIGNAL CHAIN EXAMPLES/); assert.ok(!/fetch\([^)]*chain/.test(src));
  const ex = Object.keys(C.EXAMPLES).map(C.example), files = ex.filter(c => C.check(c).exportable).map(c => c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
  assert.strictEqual(new Set(files).size, files.length); assert.strictEqual(files.length, 4);
});

const bad = results.filter(r => r[0] === '✗');
for (const r of results) console.log(r[0] + '  ' + r[1] + (r[2] ? '\n     ' + r[2] : ''));
console.log(`\n${bad.length ? bad.length + ' of ' + results.length + ' FAILED' : 'all ' + results.length + ' passed'}`);
process.exit(bad.length ? 1 : 0);
