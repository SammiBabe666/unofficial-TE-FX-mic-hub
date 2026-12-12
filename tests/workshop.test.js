#!/usr/bin/env node
/* MY WORKSHOP · data model, store, versions, favourites, backups (node, in-memory store)
 *   node tests/workshop.test.js
 * The page itself is tested in Chrome by tests/workshop-e2e.js.
 */
'use strict';
const path = require('path'), fs = require('fs'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const W = require(path.join(ROOT, 'workshop/workshop-core.js'));
const F = require(path.join(ROOT, 'forge/forge-core.js'));
const V = require(path.join(ROOT, 'characters/library-core.js'));
for (const f of ['families', 'a-ethereal']) require(path.join(ROOT, 'characters/data', f + '.js'));

const tests = []; const test = (n, f) => tests.push([n, f]);
const store = () => W.createStore(W.memoryAdapter());
const cfg = (echo) => ({ name: 'TEST', presets: [0, 1, 2, 3].map(i => ({ pos: i, name: 'S' + i, list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: echo == null ? 0.4 : echo }], trigger: { row: 0 } })) });
const wav = (n) => { const len = n || 2000, b = new Uint8Array(44 + len), d = new DataView(b.buffer); const t = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0)); t(0, 'RIFF'); d.setUint32(4, 36 + len, true); t(8, 'WAVE'); t(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 22050, true); d.setUint32(28, 44100, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, len, true); return b; };
const tick = () => new Promise(r => setTimeout(r, 3));

test('saving: one model for every kind, with name, dates, category, slots and compatibility', async () => {
  const S = store();
  const made = [
    await S.save({ kind: 'fx-config', name: 'pack', category: 'witch house', payload: { config: cfg() } }),
    await S.save({ kind: 'preset', name: 'preset', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.4 }], trigger: { row: 0 } } } }),
    await S.save({ kind: 'signal-chain', name: 'chain', payload: { chain: { name: 'C', modules: [{ effect: 'SAMPLE', on: true }], ep2350Preset: { pos: 0, name: 'C', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } } }),
    await S.save({ kind: 'character', name: 'voice', payload: { character: V.characters[0] } }),
    await S.save({ kind: 'samples', name: 'sounds', payload: { sounds: [0, 1, 2, 3].map(i => ({ name: 's' + i, mode: 'oneshot', bytes: wav() })) } }),
    await S.save({ kind: 'collection', name: 'coll', payload: { members: [{ type: 'preset', ref: 'nola0f0', name: 'cathedral mouth' }] } }),
    await S.save({ kind: 'performance', name: 'perf', payload: { config: cfg(), notes: ['push slowly', '', '', ''], set: 'opener' } })
  ];
  assert.strictEqual((await S.list()).length, 7);
  for (const c of made) {
    for (const k of ['id', 'name', 'description', 'created', 'modified', 'category', 'compat', 'status', 'source']) assert.ok(k in c, `${c.kind}.${k}`);
    assert.strictEqual(c.compat.hardwareTested, false, 'never claims hardware testing');
    assert.ok(Array.isArray(c.compat.slots));
    assert.strictEqual(c.compat.outcome, 'pass', `${c.kind}: ${c.compat.summary}`);
  }
  assert.deepStrictEqual(made[0].compat.slots, ['S0', 'S1', 'S2', 'S3']);
  assert.strictEqual(new Set(made.map(c => c.id)).size, 7, 'unique identifiers');
});
test('validation: bad input is refused with a readable reason', async () => {
  const S = store();
  await assert.rejects(S.save({ kind: 'nope', name: 'x', payload: {} }), /unknown kind/);
  await assert.rejects(S.save({ kind: 'preset', name: '  ', payload: { preset: { list: [] } } }), /needs a name/);
  await assert.rejects(S.save({ kind: 'fx-config', name: 'x', payload: {} }), /config/);
  await assert.rejects(S.save({ kind: 'collection', name: 'x', payload: { members: Array(80).fill({ type: 'preset', ref: 'a' }) } }), /up to 64/);
  const big = await S.save({ kind: 'samples', name: 'x', payload: { sounds: [0, 1, 2, 3].map(i => ({ name: 's', mode: 'oneshot', bytes: wav(400000) })) } });
  assert.strictEqual(big.compat.outcome, 'blocked', 'four sounds over ~1 MB are blocked'); assert.ok(/bigger than the mic/.test(big.compat.summary));
  const broken = await S.save({ kind: 'samples', name: 'y', payload: { sounds: [0, 1, 2, 3].map(i => ({ name: 's', mode: 'loop', bytes: new Uint8Array(10) })) } });
  assert.strictEqual(broken.compat.outcome, 'blocked'); assert.ok(broken.compat.issues.length >= 4);
  const missing = await S.save({ kind: 'samples', name: 'z', payload: { sounds: [{ name: 'a', mode: 'oneshot' }, null, null, null] } });
  assert.ok(/missing|no audio/.test(missing.compat.summary), 'broken sample references are reported');
});
test('stability guard: a blocked configuration saves as a draft only, and says why', async () => {
  const S = store();
  const c = await S.save({ kind: 'fx-config', name: 'x', status: 'finished', payload: { config: cfg(0.9) } });
  assert.strictEqual(c.compat.outcome, 'blocked'); assert.strictEqual(c.status, 'draft'); assert.ok(/feedback/.test(c.demoted));
  const r = await S.save({ kind: 'fx-config', name: 'bus', status: 'finished', payload: { config: Object.assign(cfg(), { presets: cfg().presets.map((p, i) => i ? p : Object.assign({}, p, { list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.5, BUS: 1 }] })) }) } });
  assert.strictEqual(r.compat.outcome, 'warning'); assert.strictEqual(r.status, 'draft', 'review-required needs a recorded review to be finished');
  const ok = await S.save(Object.assign({}, r, { status: 'finished', reviewed: { mode: 'reviewed', at: new Date().toISOString(), rules: '1.0.0' } }));
  assert.strictEqual(ok.status, 'finished');
});
test('editing: every change keeps the previous state as a version; identical saves add nothing', async () => {
  const S = store();
  let c = await S.save({ kind: 'fx-config', name: 'x', payload: { config: cfg() } });
  await tick(); c.payload.config.presets[0].list[1].echo = 0.5; c = await S.save(c, { expect: c.modified });
  assert.strictEqual(c.versions.length, 1);
  await tick(); c = await S.save(c, { expect: c.modified });
  assert.strictEqual(c.versions.length, 1, 'no version for an unchanged save');
  const d = W.compare(c.kind, c.versions[0].payload, c.payload);
  assert.deepStrictEqual(d.map(x => [x.what, x.before, x.after]), [['slot 01 · row 1 (DELAY) echo', 0.4, 0.5]]);
});
test('accidental overwriting: a stale copy is refused', async () => {
  const S = store();
  const a = await S.save({ kind: 'preset', name: 'x', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } });
  await tick(); await S.save(Object.assign({}, a, { name: 'changed elsewhere' }), { expect: a.modified });
  await assert.rejects(S.save(Object.assign({}, a, { name: 'mine' }), { expect: a.modified }), e => e.code === 'conflict');
  const n = await S.save(Object.assign({}, a, { name: 'mine' }), { asNew: true });
  assert.notStrictEqual(n.id, a.id, 'save as new gets a new identity');
});
test('version history: named revisions, restore, rename, storage cap', async () => {
  const S = store();
  let c = await S.save({ kind: 'fx-config', name: 'x', payload: { config: cfg(0.3) } });
  c = await S.saveRevision(c.id, 'the good one');
  for (let i = 0; i < 25; i++) { await tick(); c.payload.config.presets[1].list[1].echo = +(0.01 * i).toFixed(2); c = await S.save(c, { expect: c.modified }); }
  assert.ok(c.versions.length <= W.LIM.versions); assert.ok(c.versions.filter(v => !v.label).length <= W.LIM.unnamed, 'automatic versions are capped');
  const good = c.versions.find(v => v.label === 'the good one'); assert.ok(good, 'named versions survive the cap');
  c = await S.renameVersion(c.id, good.id, 'gig version'); assert.ok(c.versions.some(v => v.label === 'gig version'));
  await tick(); const before = c.payload.config.presets[1].list[1].echo;
  c = await S.restoreVersion(c.id, good.id);
  assert.strictEqual(c.payload.config.presets[0].list[1].echo, 0.3); assert.strictEqual(c.payload.config.presets[1].list[1].echo, 0.3);
  assert.ok(c.versions.some(v => v.payload.config.presets[1].list[1].echo === before), 'what was replaced is kept as a version');
});
test('versions of a sample set keep names and modes, not the audio', async () => {
  const S = store();
  let c = await S.save({ kind: 'samples', name: 's', payload: { sounds: [0, 1, 2, 3].map(i => ({ name: 's' + i, mode: 'oneshot', bytes: wav() })) } });
  await tick(); c.payload.sounds[0].mode = 'hold'; c = await S.save(c, { expect: c.modified });
  assert.strictEqual(c.versions[0].payload.sounds[0].bytes, undefined); assert.strictEqual(c.versions[0].payload.sounds[0].versionedWithoutAudio, true);
  c = await S.restoreVersion(c.id, c.versions[0].id);
  assert.ok(c.payload.sounds[0].bytes instanceof Uint8Array, 'restoring keeps the current audio'); assert.strictEqual(c.payload.sounds[0].mode, 'oneshot');
});
test('duplicating: a new identity, the original untouched and named as the source', async () => {
  const S = store();
  const o = await S.save({ kind: 'preset', name: 'mine', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } }, source: { kind: 'duplicate', original: { id: 'nola0f0', name: 'cathedral mouth', collection: 'Nola Drift fx', pack: 'the hollow saint' } } });
  const d = await S.duplicate(o.id);
  assert.notStrictEqual(d.id, o.id); assert.strictEqual(d.source.kind, 'duplicate'); assert.strictEqual(d.source.ref, o.id);
  assert.strictEqual(d.source.original.name, 'cathedral mouth', 'the Nola Drift original stays credited'); assert.strictEqual(d.versions.length, 0); assert.strictEqual(d.status, 'draft');
  assert.deepStrictEqual((await S.get(o.id)).payload, o.payload);
});
test('deleting: a local backup first, undo brings it back; favourites follow', async () => {
  const S = store();
  const a = await S.save({ kind: 'preset', name: 'a', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } });
  await S.setFavoriteCreation(a.id, true);
  await S.remove(a.id); assert.strictEqual((await S.list()).length, 0);
  const si = await S.snapshotInfo(); assert.ok(/before deleting "a"/.test(si.why));
  await S.restoreSnapshot(); const back = await S.get(a.id); assert.ok(back && back.favorite);
});
test('favourites: presets, characters, collections, chains, sounds and creations', async () => {
  const S = store();
  for (const t of ['preset', 'character', 'collection', 'chain', 'sound']) assert.strictEqual(await S.toggleFavorite(t, 'id-' + t, { name: t }), true);
  assert.strictEqual((await S.favorites()).length, 5);
  assert.strictEqual(await S.toggleFavorite('preset', 'id-preset'), false);
  assert.strictEqual(await S.isFavorite('preset', 'id-preset'), false);
  await assert.rejects(S.toggleFavorite('planet', 'x'), /can't favourite/);
});
test('collections: members resolve, missing ones are reported', async () => {
  const S = store(), known = new Set(['nola0f0']);
  const c = await S.save({ kind: 'collection', name: 'c', payload: { members: [{ type: 'preset', ref: 'nola0f0', name: 'ok' }, { type: 'preset', ref: 'gone', name: 'gone' }] } }, { resolve: m => known.has(m.ref) });
  assert.strictEqual(c.compat.outcome, 'blocked'); assert.ok(/gone/.test(c.compat.summary));
});
test('export → import: a full round trip, audio included, revalidated', async () => {
  const S = store();
  await S.save({ kind: 'samples', name: 's', payload: { sounds: [0, 1, 2, 3].map(i => ({ name: 's' + i, mode: 'hold', bytes: wav(100 + i) })) } });
  await S.save({ kind: 'fx-config', name: 'x', payload: { config: cfg() } });
  await S.toggleFavorite('sound', 'nola0s0', { name: 'vesper toll' });
  const text = await S.exportText(), j = JSON.parse(text);
  assert.strictEqual(j.format, 'nd-workshop'); assert.strictEqual(j.creations.length, 2); assert.strictEqual(j.favorites.length, 1);
  const T = store(), p = T.readText(text); assert.strictEqual(p.creations.length, 2); assert.deepStrictEqual(p.rejected, []);
  await T.importParsed(p);
  const s = (await T.list()).find(c => c.kind === 'samples');
  assert.ok(s.payload.sounds[3].bytes instanceof Uint8Array); assert.strictEqual(s.payload.sounds[3].bytes.length, 44 + 103); assert.strictEqual((await T.favorites()).length, 1);
});
test('import: a file can\'t make an unstable config look safe', async () => {
  const S = store();
  const forged = JSON.stringify({ format: 'nd-workshop', schemaVersion: 1, creations: [{ kind: 'fx-config', name: 'trust me', status: 'finished', reviewed: null, compat: { outcome: 'pass', label: 'Stable' }, payload: { config: cfg(0.95) } }] });
  const p = S.readText(forged);
  assert.strictEqual(p.creations[0].compat.outcome, 'blocked', 'compatibility is recomputed, never read from the file');
  assert.strictEqual(p.creations[0].status, 'draft');
});
test('import: malformed data is recovered from, item by item', async () => {
  const S = store();
  assert.throws(() => S.readText('{oops'), /isn't valid JSON/);
  assert.throws(() => S.readText('{"hello":1}'), /isn't a My Workshop backup/);
  assert.throws(() => S.readText(JSON.stringify({ format: 'nd-workshop', schemaVersion: 99, creations: [] })), /newer version/);
  const p = S.readText(JSON.stringify({ format: 'nd-workshop', schemaVersion: 1, creations: [null, { kind: 'preset' }, { kind: 'x', name: 'y' }, { kind: 'preset', name: 'fine', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } }, { kind: 'samples', name: 'bad audio', payload: { sounds: [{ name: 'a', mode: 'oneshot', bytes: '%%%not base64' }] } }] }));
  assert.strictEqual(p.creations.length, 2, 'the readable ones come through');
  assert.strictEqual(p.rejected.length, 3); for (const r of p.rejected) assert.ok(r.why.length > 5);
  assert.strictEqual(p.creations[1].compat.outcome, 'blocked', 'unreadable audio is a broken reference, reported');
});
test('import: duplicate identifiers become copies, replacements or skips, never silent overwrites', async () => {
  const S = store();
  const a = await S.save({ kind: 'preset', name: 'a', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } });
  const text = await S.exportText();
  let r = await S.importParsed(S.readText(text)); assert.strictEqual(r.copies, 1); assert.strictEqual((await S.list()).length, 2);
  r = await S.importParsed(S.readText(text), { onDuplicate: 'skip' }); assert.strictEqual(r.skipped, 1);
  r = await S.importParsed(S.readText(text), { onDuplicate: 'replace' }); assert.strictEqual(r.replaced, 1);
  const ids = (await S.list()).map(c => c.id); assert.strictEqual(new Set(ids).size, ids.length);
  assert.ok(await S.snapshotInfo(), 'a local backup was made before importing');
  assert.ok(ids.includes(a.id));
});
test('restore: replaces the whole workshop after a local backup, and can be undone', async () => {
  const S = store();
  await S.save({ kind: 'preset', name: 'old', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } });
  const other = store(); await other.save({ kind: 'fx-config', name: 'new1', payload: { config: cfg() } }); await other.save({ kind: 'fx-config', name: 'new2', payload: { config: cfg() } });
  await S.importParsed(S.readText(await other.exportText()), { mode: 'replace' });
  assert.deepStrictEqual((await S.list()).map(c => c.name).sort(), ['new1', 'new2']);
  await S.restoreSnapshot(); assert.deepStrictEqual((await S.list()).map(c => c.name), ['old']);
});
test('recent: the ten most recently modified, newest first', async () => {
  const S = store();
  for (let i = 0; i < 13; i++) { await S.save({ kind: 'preset', name: 'p' + i, payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } }); await tick(); }
  const r = await S.recent(10); assert.strictEqual(r.length, 10); assert.strictEqual(r[0].name, 'p12');
  const first = (await S.list()).find(c => c.name === 'p0'); await S.save(Object.assign({}, first, { description: 'touched' }));
  assert.strictEqual((await S.recent(10))[0].name, 'p0', 'editing moves it to the top');
});
test('change events: listeners hear every save, edit, delete and import', async () => {
  const S = store(), heard = [];
  S.on(w => heard.push(w));
  const c = await S.save({ kind: 'preset', name: 'a', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }], trigger: { row: 0 } } } });
  await S.save(Object.assign({}, c, { name: 'b' })); await S.toggleFavorite('preset', 'x'); await S.remove(c.id); await S.importParsed(S.readText(await S.exportText()));
  assert.deepStrictEqual(heard, ['create', 'update', 'fav', 'delete', 'import']);
});
test('configuration of each kind is what would be installed, in the original format', () => {
  const p = { name: 'P', list: [{ effect: 'SAMPLE' }, { effect: 'LOWPASS', cutoff: 0.4 }], trigger: { row: 0 } };
  const c = W.configOf({ kind: 'preset', name: 'my preset', payload: { preset: p } });
  assert.strictEqual(c.presets.length, 4); assert.deepStrictEqual(c.presets[0].list, p.list); assert.strictEqual(c.presets[1].name, 'CLEAN SIGNAL');
  assert.ok(F.validate(F.serialize(c)).ok);
  const ch = W.configOf({ kind: 'character', name: 'v', payload: { character: V.characters[0] } });
  assert.ok(F.validate(F.serialize(ch)).ok, 'a character becomes its four presets');
});

(async () => {
  let pass = 0; const fail = [];
  for (const [name, fn] of tests) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail.push(name); console.log('  ✗ ' + name + '\n    ' + (e.stack || e).split('\n').slice(0, 6).join('\n    ')); } }
  console.log(`\n${pass} of ${tests.length} passed`);
  if (fail.length) process.exit(1);
})();
