/* USB DIRECT INSTALL · tests with mock filesystem handles
 * run: node tests/usb-install.test.js
 *
 * The mock drive behaves like Chrome's File System Access API on a small FAT drive:
 *   · names are case-insensitive
 *   · createWritable() writes to a temporary copy and only replaces the file on close(),
 *     so a nearly full drive needs room for old + new at once
 *   · it can be told to fail a write, refuse permission, or "unplug" part-way
 * None of this proves anything about real hardware: see assistant/HARDWARE-TESTING.md.
 */
'use strict';
const assert = require('assert');
const F = require('../forge/forge-core.js');
const A = require('../assistant/assistant-core.js');
const U = require('../assistant/usb-core.js');
const CAT = require('../assistant/collections.js');
const fs = require('fs'), path = require('path');

// ------------------------------------------------------------------ mock drive
const err = name => Object.assign(new Error(name), { name });
const rnd = n => Math.ceil(n / 4096) * 4096;
class MockDrive {
  constructor(name, opts) {
    opts = opts || {};
    this.kind = 'directory'; this.name = name;
    this.files = new Map(); // lower-case key → { name, bytes }
    this.dirs = opts.dirs || [];
    this.capacity = opts.capacity || 1000000;
    this.failOn = opts.failOn || {};     // file name → error name (once)
    this.unplugAfter = opts.unplugAfter; // unplug after this many successful closes
    this.perm = opts.perm || 'granted';
    this.closes = 0; this.unplugged = false; this.log = [];
  }
  put(n, bytes) { this.files.set(n.toLowerCase(), { name: n, bytes }); return this; }
  get(n) { const f = this.files.get(n.toLowerCase()); return f && f.bytes; }
  used(extra) { let u = 0; for (const f of this.files.values()) u += rnd(f.bytes.length); return u + (extra || 0); }
  live() { if (this.unplugged) throw err('NotFoundError'); }
  async *entries() {
    this.live();
    for (const d of this.dirs) yield [d, { kind: 'directory', name: d }];
    for (const f of this.files.values()) yield [f.name, this.handle(f.name)];
  }
  handle(n) {
    const drive = this;
    return {
      kind: 'file', name: n,
      async getFile() { drive.live(); const b = drive.get(n); if (!b) throw err('NotFoundError'); return { size: b.length, arrayBuffer: async () => new Uint8Array(b).buffer }; },
      async createWritable() {
        drive.live();
        let buf = null, open = true;
        return {
          async write(data) { drive.live(); if (!(data instanceof Uint8Array)) throw err('TypeError'); buf = new Uint8Array(data); },
          async close() {
            drive.live();
            if (drive.failOn[n]) { const e = drive.failOn[n]; delete drive.failOn[n]; throw err(e); }
            // the temporary copy has to fit next to the old file
            if (drive.used(rnd(buf.length)) > drive.capacity) throw err('QuotaExceededError');
            drive.put(drive.files.has(n.toLowerCase()) ? drive.files.get(n.toLowerCase()).name : n, buf);
            drive.log.push('write:' + n); open = false; drive.closes++;
            if (drive.unplugAfter != null && drive.closes >= drive.unplugAfter) drive.unplugged = true;
          },
          async abort() { open = false; }
        };
      }
    };
  }
  async getFileHandle(n, o) { this.live(); if (!this.files.has(n.toLowerCase())) { if (!(o && o.create)) throw err('NotFoundError'); } return this.handle(n); }
  async removeEntry(n) { this.live(); if (!this.files.delete(n.toLowerCase())) throw err('NotFoundError'); this.log.push('remove:' + n); }
  async queryPermission() { return this.perm === 'granted' ? 'granted' : 'prompt'; }
  async requestPermission() { return this.perm; }
  async isSameEntry(o) { return o === this; }
}

// ------------------------------------------------------------------ fixtures
function wav(seconds, seed) {
  const rate = 22050, n = Math.round(rate * seconds), b = new Uint8Array(44 + n * 2), dv = new DataView(b.buffer);
  const s = (o, t) => [...t].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  s(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); s(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.round(Math.sin(i * (seed || 1) / 9) * 8000) + (i % 7), true);
  return b;
}
const enc = new TextEncoder();
const hubConfig = rel => fs.readFileSync(path.join(__dirname, '..', rel));
const ent = (p, bytes) => ({ path: p, size: bytes.length, bytes: async () => bytes });
function packEntries(folder, cfgBytes, wavs) {
  const out = [];
  if (cfgBytes) out.push(ent(folder + '/config.json', cfgBytes));
  (wavs || []).forEach((w, i) => out.push(ent(`${folder}/${i + 1}.wav`, w)));
  return out;
}
async function check(entries, type) {
  const sets = await A.locate(entries);
  const r = sets.length ? await A.checkSet(sets[0], entries, { type }, CAT) : null;
  return { sets, r };
}
const fourWavs = (sec, seed) => [1, 2, 3, 4].map(i => wav(sec, (seed || 1) + i));
function picker(handle, fail) { return { showDirectoryPicker: async () => { if (fail) throw err(fail); return handle; } }; }

// ------------------------------------------------------------------ runner
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('capabilities: chrome on a computer offers usb direct install', () => {
  class FH {} FH.prototype.createWritable = function () {};
  const env = { navigator: { userAgent: 'Mozilla/5.0 (Macintosh) Chrome/131', platform: 'MacIntel', maxTouchPoints: 0 }, showDirectoryPicker() {}, isSecureContext: true, FileSystemFileHandle: FH };
  env.self = env.top = env;
  const c = U.capabilities(env);
  assert.strictEqual(c.direct, true); assert.deepStrictEqual(U.methods(c), ['usb', 'manual']);
});
test('capabilities: browser without the File System Access API gets zip install + manual', () => {
  const ff = { navigator: { userAgent: 'Firefox/130', platform: 'Win32' }, isSecureContext: true }; ff.self = ff.top = ff;
  assert.deepStrictEqual(U.methods(U.capabilities(ff)), ['mobile', 'manual']); // zip install on safari / firefox desktop
  const ios = { navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari', platform: 'iPhone', maxTouchPoints: 5 }, isSecureContext: true }; ios.self = ios.top = ios;
  const c = U.capabilities(ios); assert.strictEqual(c.direct, false); assert.strictEqual(c.os, 'ios'); assert.deepStrictEqual(U.methods(c), ['mobile', 'manual']);
  const ipad = { navigator: { userAgent: 'Macintosh Safari', platform: 'MacIntel', maxTouchPoints: 5 } }; ipad.self = ipad.top = ipad;
  assert.strictEqual(U.capabilities(ipad).os, 'ios');
  const and = { navigator: { userAgent: 'Linux; Android 14 Chrome' } }; and.self = and.top = and;
  assert.deepStrictEqual(U.methods(U.capabilities(and)), ['mobile']);
  const framed = { navigator: { userAgent: 'Chrome' }, showDirectoryPicker() {}, self: 1, top: 2 };
  assert.strictEqual(U.capabilities(framed).direct, false);
});

test('connect: permission denied is reported, never treated as connected', async () => {
  const d = new MockDrive('FX-MIC', { perm: 'denied' });
  await assert.rejects(U.connect(picker(d)), e => e.name === 'NotAllowedError');
  assert.strictEqual(U.explain(err('NotAllowedError')).code, 'permission');
  await assert.rejects(U.connect(picker(d, 'AbortError')), e => U.explain(e).code === 'cancelled');
  await assert.rejects(U.connect({}), e => e.name === 'NotSupportedError');
});

test('inspect: recognises the fx-mic disk and doubts other folders', async () => {
  const mic = new MockDrive('fx-mic disk').put('config.json', enc.encode('{}')).put('1.wav', wav(0.1)).put('.DS_Store', new Uint8Array(10));
  let I = await U.inspect(mic);
  assert.strictEqual(I.looks, 'likely'); assert.deepStrictEqual(I.present, ['config.json', '1.wav']); assert.strictEqual(I.other.length, 1);
  I = await U.inspect(new MockDrive('Untitled'));
  assert.strictEqual(I.looks, 'unsure'); assert.strictEqual(I.empty, true);
  const docs = new MockDrive('Documents', { dirs: ['a', 'b', 'c'] }).put('big.mov', new Uint8Array(3000000));
  I = await U.inspect(docs);
  assert.strictEqual(I.looks, 'unlikely'); assert.ok(I.doubts.length >= 2);
  const upper = new MockDrive('FXMIC').put('CONFIG.JSON', enc.encode('{}'));
  assert.strictEqual((await U.inspect(upper)).pack['config.json'].name, 'CONFIG.JSON');
});

test('successful installation: writes samples first, config last, bytes unchanged', async () => {
  const cfg = hubConfig('dj-booth/club-tools/config.json'), wavs = fourWavs(1.5);
  const { sets, r } = await check(packEntries('CLUB_TOOLS', cfg, wavs), 'collection');
  assert.notStrictEqual(r.status, 'fail', JSON.stringify(r.rows));
  const files = await U.packFiles(sets[0]);
  assert.deepStrictEqual(files.map(f => f.name), ['1.wav', '2.wav', '3.wav', '4.wav', 'config.json']);
  const d = new MockDrive('fx-mic disk');
  const seen = [];
  const res = await U.writePack(d, files, { onProgress: p => seen.push(p.name + ':' + p.state) });
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual(d.log, ['write:1.wav', 'write:2.wav', 'write:3.wav', 'write:4.wav', 'write:config.json']);
  assert.ok(U.same(d.get('config.json'), cfg)); wavs.forEach((w, i) => assert.ok(U.same(d.get(`${i + 1}.wav`), w)));
  assert.strictEqual(seen[0], '1.wav:writing'); assert.strictEqual(seen[seen.length - 1], 'config.json:written');
  const v = await U.verify(d, files); assert.strictEqual(v.ok, true);
});

test('validation: missing config.json, invalid JSON, missing WAV and >1 MB are errors', async () => {
  let { r } = await check(packEntries('P', null, fourWavs(0.5)), 'collection');
  assert.strictEqual(r.status, 'fail'); assert.ok(r.rows.some(x => x.state === 'fail' && /config\.json/.test(x.msg)));
  ({ r } = await check(packEntries('P', enc.encode('{"name":"x","presets":[,]}'), fourWavs(0.5)), 'collection'));
  assert.strictEqual(r.status, 'fail'); assert.ok(r.rows.some(x => /isn't valid JSON/.test(x.msg)));
  ({ r } = await check(packEntries('P', hubConfig('dj-booth/club-tools/config.json'), fourWavs(0.5).slice(0, 3)), 'collection'));
  assert.strictEqual(r.status, 'fail'); assert.ok(r.rows.some(x => x.label === 'missing' && /4\.wav/.test(x.msg)));
  ({ r } = await check(packEntries('P', hubConfig('dj-booth/club-tools/config.json'), fourWavs(6.5)), 'collection'));
  assert.strictEqual(r.status, 'fail'); assert.ok(r.rows.some(x => x.label === 'size' && x.state === 'fail'));
  const bad = await check([ent('P/config 2.json', hubConfig('dj-booth/club-tools/config.json')), ...packEntries('P', null, fourWavs(0.5))], 'collection');
  assert.ok(bad.r.rows.some(x => x.label === 'file names'));
});

test('existing files requiring replacement are listed, backed up and replaced', async () => {
  const oldCfg = enc.encode('{"name":"OLD","presets":[]}'), oldW = fourWavs(1, 9);
  const d = new MockDrive('fx-mic disk').put('config.json', oldCfg); oldW.forEach((w, i) => d.put(`${i + 1}.wav`, w));
  d.put('notes.txt', enc.encode('mine'));
  const I = await U.inspect(d);
  const files = U.order([{ name: 'config.json', bytes: hubConfig('lofi/tape-culture/config.json') }, ...fourWavs(1).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b }))]);
  const pl = U.plan(I, files);
  assert.deepStrictEqual(pl.replace.map(w => w.name), ['1.wav', '2.wav', '3.wav', '4.wav', 'config.json']);
  assert.deepStrictEqual(pl.keep.map(f => f.name), ['notes.txt']); assert.strictEqual(pl.fits, true);
  const bk = await U.makeBackup(await U.readBackup(I), { drive: I.name });
  const res = await U.writePack(d, files, { freeSpace: true, replacing: pl.replace.map(w => w.name) });
  assert.strictEqual(res.ok, true);
  assert.ok(U.same(d.get('notes.txt'), enc.encode('mine')), 'unrelated file untouched');
  assert.strictEqual(bk.files.length, 5);
});

test('backup: timestamped zip, reopened and checked byte for byte', async () => {
  const cfg = enc.encode('{"name":"MINE","presets":[]}'), w1 = wav(0.3, 4);
  const d = new MockDrive('fx-mic disk').put('config.json', cfg).put('1.wav', w1);
  const files = await U.readBackup(await U.inspect(d));
  const b = await U.makeBackup(files, { date: new Date(2026, 11, 2, 15, 4, 5) });
  assert.strictEqual(b.name, 'fx-mic-backup-2026-12-02_150405.zip');
  const back = A.readZip(b.zip);
  assert.deepStrictEqual(back.map(e => e.path), ['config.json', '1.wav', 'BACKUP-README.txt']);
  assert.ok(U.same(await back[1].bytes(), w1));
  await assert.rejects(U.makeBackup([]), e => e.name === 'EmptyBackup');
  const broken = b.zip.slice(); broken[60] ^= 0xff; // flip a byte inside config.json
  await assert.rejects(U.verifyZip(broken, files));
});

test('failed file write: stops, reports what was and wasn\'t written, retry finishes', async () => {
  const files = U.order([{ name: 'config.json', bytes: hubConfig('lofi/digital-decay/config.json') }, ...fourWavs(0.5).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b }))]);
  const d = new MockDrive('fx-mic disk', { failOn: { '3.wav': 'NoModificationAllowedError' } });
  const r = await U.writePack(d, files);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.failed, '3.wav'); assert.strictEqual(r.error.code, 'locked');
  assert.deepStrictEqual(r.done, ['1.wav', '2.wav']); assert.deepStrictEqual(r.remaining, ['3.wav', '4.wav', 'config.json']);
  assert.strictEqual(d.get('config.json'), undefined, 'config untouched after a failure');
  const r2 = await U.writePack(d, files, { done: r.done });
  assert.strictEqual(r2.ok, true); assert.deepStrictEqual(d.log.slice(-3), ['write:3.wav', 'write:4.wav', 'write:config.json']);
});

test('disconnect during installation is reported as disconnected', async () => {
  const files = U.order(fourWavs(0.5).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b })));
  const d = new MockDrive('fx-mic disk', { unplugAfter: 2 });
  const r = await U.writePack(d, files);
  assert.strictEqual(r.ok, false); assert.strictEqual(r.error.code, 'disconnected'); assert.deepStrictEqual(r.done, ['1.wav']);
  // (the second file closed, then the drive vanished before it could be read back: it isn't counted as done)
  assert.deepStrictEqual(r.remaining, ['2.wav', '3.wav', '4.wav']);
});

test('insufficient storage: frees only the file being replaced, and only with a backup', async () => {
  const old = fourWavs(5.2, 3); // ~229 KB each: the drive is nearly full
  const mk = () => { const d = new MockDrive('fx-mic disk'); old.forEach((w, i) => d.put(`${i + 1}.wav`, w)); d.put('keep.txt', enc.encode('x')); return d; };
  const files = U.order(fourWavs(5.2, 7).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b })));
  let d = mk();
  let r = await U.writePack(d, files, {});
  assert.strictEqual(r.ok, false); assert.strictEqual(r.error.code, 'full');
  d = mk();
  r = await U.writePack(d, files, { freeSpace: true, replacing: ['1.wav', '2.wav', '3.wav', '4.wav'] });
  assert.strictEqual(r.ok, true, JSON.stringify(r.error)); assert.ok(r.freed.length >= 1);
  assert.ok(d.get('keep.txt'), 'unrelated file never removed');
  const pl = U.plan(await U.inspect(mk()), files.concat([{ name: 'config.json', bytes: new Uint8Array(200000) }]));
  assert.strictEqual(pl.fits, false);
});

test('restore puts the backup back and removes only what the install added', async () => {
  const oldCfg = enc.encode('{"name":"OLD","presets":[]}');
  const d = new MockDrive('fx-mic disk').put('config.json', oldCfg).put('notes.txt', enc.encode('mine'));
  const I = await U.inspect(d);
  const bk = await U.makeBackup(await U.readBackup(I));
  const files = U.order([{ name: 'config.json', bytes: hubConfig('house-music/house-of-motion/config.json') }, ...fourWavs(0.4).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b }))]);
  const pl = U.plan(I, files);
  await U.writePack(d, files);
  const r = await U.restore(d, bk.files, pl.add.map(w => w.name));
  assert.strictEqual(r.ok, true); assert.deepStrictEqual(r.removed, ['1.wav', '2.wav', '3.wav', '4.wav']);
  assert.ok(U.same(d.get('config.json'), oldCfg)); assert.ok(d.get('notes.txt'));
});

test('ND Custom FX Forge export (built-in sounds) installs config.json only', async () => {
  const pack = F.newPack(); pack.name = 'FORGE TEST';
  const text = F.serialize(F.buildConfig(pack));
  const handoff = [{ name: 'config.json', bytes: enc.encode(text) }, { name: 'README.txt', bytes: enc.encode('hi') }];
  const entries = handoff.map(f => ent('FORGE_TEST/' + f.name, f.bytes));
  const { sets, r } = await check(entries, 'config');
  assert.notStrictEqual(r.status, 'fail', JSON.stringify(r.rows));
  const files = await U.packFiles(sets[0]);
  assert.deepStrictEqual(files.map(f => f.name), ['config.json']);
  const d = new MockDrive('fx-mic disk').put('1.wav', wav(0.2));
  const pl = U.plan(await U.inspect(d), files);
  assert.deepStrictEqual(pl.leaves, ['1.wav']);
});

test('ND FX Maker export: config + 4 wavs from the hand-off, README left out', async () => {
  const handoff = [{ name: 'config.json', bytes: hubConfig('dream-eater/lucid-dreams/config.json') }, ...fourWavs(0.6).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b })), { name: 'README.txt', bytes: enc.encode('readme') }];
  const entries = handoff.map(f => ent('MY_PACK/' + f.name, f.bytes));
  const { sets, r } = await check(entries, 'config');
  assert.notStrictEqual(r.status, 'fail', JSON.stringify(r.rows));
  const files = await U.packFiles(sets[0]);
  assert.deepStrictEqual(files.map(f => f.name).sort(), ['1.wav', '2.wav', '3.wav', '4.wav', 'config.json']);
  assert.ok(!files.some(f => /readme/i.test(f.name)));
});

test('Sample Forge export: four wavs, config.json on the mic stays', async () => {
  const entries = fourWavs(0.8).map((b, i) => ent(`EP2350_SAMPLE_FORGE/${i + 1}.wav`, b));
  const { sets, r } = await check(entries, 'samples');
  assert.strictEqual(r.status, 'ok', JSON.stringify(r.rows));
  const files = await U.packFiles(sets[0]);
  const d = new MockDrive('fx-mic disk').put('config.json', enc.encode('{"name":"x","presets":[]}'));
  const pl = U.plan(await U.inspect(d), files);
  assert.deepStrictEqual(pl.leaves, ['config.json']); assert.strictEqual(pl.replace.length, 0);
  await U.writePack(d, files); assert.ok(d.get('config.json'));
});

test('manual / mobile fallback: install zip holds only the mic\'s files, flat', async () => {
  const files = U.order([{ name: 'config.json', bytes: hubConfig('lofi/tape-culture/config.json') }, ...fourWavs(0.3).map((b, i) => ({ name: `${i + 1}.wav`, bytes: b }))]);
  const z = U.installZip(files, 'tape culture');
  assert.strictEqual(z.name, 'FX-MIC-INSTALL-TAPE-CULTURE.zip');
  assert.deepStrictEqual(A.readZip(z.zip).map(e => e.path), ['1.wav', '2.wav', '3.wav', '4.wav', 'config.json']);
  await U.verifyZip(z.zip, files);
  // phones verify by picking the files on the drive
  const picked = files.map(f => ({ name: f.name, size: f.bytes.length, bytes: async () => f.bytes }));
  assert.strictEqual((await U.compare(picked, files)).ok, true);
  picked[2] = { name: '3.wav', size: 10, bytes: async () => new Uint8Array(10) };
  const v = await U.compare(picked, files); assert.strictEqual(v.ok, false); assert.ok(v.rows.some(x => /different/.test(x.msg)));
});

test('corrupted ZIP files are caught', async () => {
  const z = F.zip([['config.json', enc.encode('{"a":1}')]]);
  assert.throws(() => A.readZip(z.slice(0, z.length - 30)), /NOT_ZIP|BAD_ZIP/);
  const flip = z.slice(); flip[45] ^= 1; // inside the file's data
  await assert.rejects(A.readZip(flip)[0].bytes(), /CRC/);
});

test('every published hub pack config passes validation', async () => {
  const roots = ['bloodborne', 'dj-booth', 'dream-eater', 'hip-hop', 'house-music', 'industrial', 'lands-between', 'lofi', 'techno'];
  for (const r of roots) for (const p of fs.readdirSync(path.join(__dirname, '..', r))) {
    const f = path.join(__dirname, '..', r, p, 'config.json'); if (!fs.existsSync(f)) continue;
    const { r: rep } = await check(packEntries(p, fs.readFileSync(f), fourWavs(0.5)), 'collection');
    assert.notStrictEqual(rep.status, 'fail', `${r}/${p}: ${JSON.stringify(rep.rows.filter(x => x.state === 'fail'))}`);
  }
});

test('fetchable rewrites github raw links the way download-all does', () => {
  assert.strictEqual(U.fetchable('https://github.com/a/b/raw/main/releases/x.zip'), 'https://raw.githubusercontent.com/a/b/main/releases/x.zip');
  assert.strictEqual(U.fetchable('lofi/TAPE_CULTURE.zip?v=1'), 'lofi/TAPE_CULTURE.zip?v=1');
});

(async () => {
  let fail = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('  ✓ ' + name); }
    catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).split('\n').slice(0, 4).join('\n    ')); }
  }
  console.log(`\n${tests.length - fail} of ${tests.length} passed`);
  process.exit(fail ? 1 : 0);
})();
