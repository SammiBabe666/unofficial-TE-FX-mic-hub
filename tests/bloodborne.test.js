/* BLOODBORNE: THE OLD BLOOD · collection validation
 * run: node tests/bloodborne.test.js
 *
 * Checks the pack against the official EP-2350 guide (through the hub's own validators: ND Custom
 * FX Forge, ND FX Maker, the Installation Assistant) and against the collection's own stricter rules:
 * exactly four presets, voice only (no samples, no SAMPLE block), no delay/echo/feedback routing,
 * no modulation, fixed conservative values.
 * Nothing here can test a physical EP-2350: see assistant/HARDWARE-TESTING.md.
 */
'use strict';
const assert = require('assert');
const fs = require('fs'), path = require('path');
const F = require('../forge/forge-core.js');
const A = require('../assistant/assistant-core.js');
const M = require('../hub/fxmaker-core.js');
const CAT = require('../assistant/collections.js');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'bloodborne');
const PACK = path.join(DIR, 'the-old-blood');
const ZIP = path.join(DIR, 'BLOODBORNE_THE_OLD_BLOOD.zip');
const NAMES = ['YHARNAMS LAST BREATH', 'CHOIR OF THE HEALING CHURCH', 'EYES BEYOND THE VEIL', 'THE RED MOON DESCENDS'];
const FX_FILES = ['1-yharnams-last-breath.json', '2-choir-of-the-healing-church.json', '3-eyes-beyond-the-veil.json', '4-the-red-moon-descends.json'];
const TOP = 'BLOODBORNE_THE_OLD_BLOOD/';
const ZIP_FILES = [TOP + 'config.json', TOP + 'README.md', TOP + 'LICENSE.txt', ...FX_FILES.map(f => TOP + 'fx/' + f)];
// the effects the official guide documents, and the only ones this pack may use
const ALLOWED = ['REVERB', 'LOWPASS', 'HIGHPASS', 'RING', 'DIST', 'EQUALISER'];
// stricter than the guide, for a calm voice-only pack
const LIVE = { reverbTime: 0.5, reverbWet: 0.3, reverbDry: 0.85, ringMix: 0.25, distAmount: 10, distMix: 0.3, minLowpass: 0.45, maxHighpass: 0.2 };
const VOICE_ONLY_MSG = 'no SAMPLE block: the grey button would make no sound in this slot';

const text = fs.readFileSync(path.join(PACK, 'config.json'), 'utf8');
const crc8 = b => (F.crc32(new Uint8Array(b)) >>> 0).toString(16).padStart(8, '0');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
let cfg;

// ------------------------------------------------------------------ json
test('11 · config.json is well-formed strict json', () => { cfg = JSON.parse(text); });

test('1 · exactly four presets; root holds only "name" and "presets"', () => {
  assert.deepStrictEqual(Object.keys(cfg), ['name', 'presets']);
  assert.strictEqual(cfg.name, 'BLOODBORNE - THE OLD BLOOD');
  assert.strictEqual(cfg.presets.length, 4);
});

test('2 · positions are 0–3, valid and unique; names and descriptions kept', () => {
  assert.deepStrictEqual(cfg.presets.map(p => p.pos), [0, 1, 2, 3]);
  cfg.presets.forEach((p, i) => {
    assert.strictEqual(p.name, NAMES[i]);
    assert.ok(typeof p.comment === 'string' && p.comment.length > 40, `${p.name} has its description`);
    assert.deepStrictEqual(Object.keys(p), ['pos', 'name', 'comment', 'list']);
  });
});

test('3/4/5 · documented effects only; every parameter documented and in range', () => {
  for (const p of cfg.presets) for (const x of p.list) {
    assert.ok(ALLOWED.includes(x.effect), `${p.name}: ${x.effect}`);
    assert.ok(A.KNOWN_EFFECTS.includes(x.effect));
    const reg = F.REGISTRY[x.effect];
    for (const [k, v] of Object.entries(x)) {
      if (k === 'effect') continue;
      const pr = reg.params[k];
      assert.ok(pr, `${x.effect} has parameter ${k}`);
      assert.ok(typeof v === 'number' && v >= pr.min && v <= pr.max, `${p.name} ${x.effect} ${k}=${v} in ${pr.min}–${pr.max}`);
    }
  }
});

test('6/7 · no SAMPLE blocks, no samples block, no sample files referenced', () => {
  assert.ok(!('samples' in cfg));
  assert.ok(!/\.(wav|wave|mp3|aif|aiff|flac|ogg|m4a)\b/i.test(text));
  for (const p of cfg.presets) assert.ok(!p.list.some(x => x.effect === 'SAMPLE'), p.name);
});

test('8/9 · no DELAY or echo, no feedback or cross-feedback, no BUS routing', () => {
  for (const p of cfg.presets) for (const x of p.list) {
    assert.notStrictEqual(x.effect, 'DELAY');
    for (const k of ['echo', 'cross-feed', 'feedback', 'BUS']) assert.ok(!(k in x), `${p.name}: ${k}`);
  }
  assert.ok(!/delay|echo|cross-feed|feedback/i.test(JSON.stringify(cfg.presets.map(p => p.list))));
  for (const p of cfg.presets) assert.ok(F.feedbackReport(p).every(r => r.ok), p.name);
  assert.strictEqual(JSON.stringify(F.feedbackSafe(cfg)), JSON.stringify(cfg), 'feedbackSafe would change nothing');
});

test('10 · no modulation blocks (handle, shake, lfo, trigger): fixed settings only', () => {
  for (const p of cfg.presets) for (const k of ['handle', 'shake', 'lfo', 'trigger']) assert.ok(!(k in p), `${p.name}: ${k}`);
});

test('reverb at most once per chain; no duplicate chains', () => {
  for (const p of cfg.presets) for (const e of ['REVERB', 'HARMONY', 'SSB', 'DELAY'])
    assert.ok(p.list.filter(x => x.effect === e).length <= 1, `${p.name}: ${e} once`);
  assert.strictEqual(new Set(cfg.presets.map(p => JSON.stringify(p.list))).size, 4);
});

test('conservative values: restrained reverb, ring, distortion and filters', () => {
  for (const p of cfg.presets) for (const x of p.list) {
    if (x.effect === 'REVERB') {
      assert.ok(x.time <= LIVE.reverbTime && x['wet-level'] <= LIVE.reverbWet && x['dry-level'] >= LIVE.reverbDry, `${p.name}: reverb`);
      assert.ok(x['spring-mix'] <= 0.2, `${p.name}: spring`);
    }
    if (x.effect === 'RING') assert.ok(x.mix <= LIVE.ringMix, `${p.name}: ring mix`);
    if (x.effect === 'DIST') assert.ok(x.amount <= LIVE.distAmount && x.mix <= LIVE.distMix, `${p.name}: drive`);
    if (x.effect === 'LOWPASS') assert.ok(x.cutoff >= LIVE.minLowpass, `${p.name}: lowpass keeps the voice`);
    if (x.effect === 'HIGHPASS') assert.ok(x.cutoff <= LIVE.maxHighpass, `${p.name}: highpass keeps the body`);
  }
});

test('ND Custom FX Forge: only the intended voice-only flag, no warnings beyond the idle handle', () => {
  const r = F.validate(text);
  assert.deepStrictEqual(r.errors.map(e => e.msg), Array(4).fill(VOICE_ONLY_MSG));
  assert.ok(r.warnings.every(w => /handle does nothing/.test(w.msg)), JSON.stringify(r.warnings));
  assert.ok(r.checks.json);
});

test('fx/*.json files match the presets in config.json', () => {
  assert.deepStrictEqual(fs.readdirSync(path.join(PACK, 'fx')).sort(), FX_FILES);
  FX_FILES.forEach((f, i) => assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(PACK, 'fx', f), 'utf8')), cfg.presets[i]));
});

test('audio + storage: no audio files anywhere in the collection, a few kb of ~1 MB', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [e.name]);
  assert.deepStrictEqual(walk(DIR).filter(n => /\.(wav|wave|mp3|aif|aiff|flac|ogg|m4a)$/i.test(n)), []);
  const sp = F.storage(Buffer.byteLength(text), []);
  assert.strictEqual(sp.wav, 0);
  assert.ok(sp.used <= 4096 && sp.free > 900000);
});

// ------------------------------------------------------------------ zip + collection system + installation
const zipBytes = new Uint8Array(fs.readFileSync(ZIP));
test('12 · zip opens, CRCs check out, expected files, config identical', async () => {
  const ents = A.readZip(zipBytes);
  assert.deepStrictEqual(ents.map(e => e.path), ZIP_FILES);
  for (const e of ents) await e.bytes();
  assert.strictEqual(Buffer.from(await ents[0].bytes()).toString('utf8'), text);
  for (const [i, f] of FX_FILES.entries()) assert.deepStrictEqual(JSON.parse(Buffer.from(await ents[3 + i].bytes())), cfg.presets[i]);
});

test('12 · registry entry: ids, names and download link match the published files', () => {
  const c = CAT.find(x => x.id === 'bloodborne');
  assert.ok(c);
  assert.strictEqual(c.page, 'bloodborne.html');
  assert.ok(fs.existsSync(path.join(ROOT, c.page)));
  const [file, v] = c.download.split('?v=');
  assert.ok(fs.existsSync(path.join(ROOT, file)));
  assert.strictEqual(v, crc8(fs.readFileSync(ZIP)), 'cache-busting version matches the zip');
  assert.strictEqual(c.packs.length, 1);
  assert.strictEqual(c.packs[0].configName, cfg.name);
  assert.deepStrictEqual(c.packs[0].presets, NAMES);
  assert.strictEqual(c.packs[0].download, c.download);
  assert.strictEqual(new Set(CAT.map(x => x.id)).size, CAT.length, 'collection ids unique');
});

test('14 · Installation Assistant: zip recognised, config-only, no failures, no wavs required', async () => {
  const sets = await A.locate(A.readZip(zipBytes));
  assert.strictEqual(sets.length, 1);
  assert.ok(sets[0].config && sets[0].wavs.length === 0);
  for (const type of ['collection', 'auto', 'config']) {
    const r = await A.checkSet(sets[0], A.readZip(zipBytes), { type }, CAT);
    assert.notStrictEqual(r.status, 'fail', `${type}: ${JSON.stringify(r.rows.filter(x => x.state === 'fail'))}`);
    assert.ok(r.recognised && r.recognised.collection.id === 'bloodborne' && r.recognised.exact, 'recognised as this pack');
    assert.deepStrictEqual(r.presets, NAMES);
  }
});

test('13 · ND FX Maker: in the catalog, each preset selectable, chains match, no feedback effects', () => {
  const h = fs.readFileSync(path.join(ROOT, 'build.html'), 'utf8');
  const C = JSON.parse(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(h)[1]);
  const coll = C.collections.find(c => c.id === 'blood');
  assert.ok(coll && coll.page === 'bloodborne.html');
  const fx = C.fx.filter(f => f.c === 'blood');
  assert.strictEqual(fx.length, 4);
  fx.forEach((f, i) => {
    const p = cfg.presets[i];
    assert.deepStrictEqual(f.bad, [], `${p.name} not locked`);
    assert.ok(f.voice);
    assert.ok(C.rules.VOICE_ONLY.includes(p.name));
    assert.deepStrictEqual(M.presetErrors(C.rules, f.preset), [], `${p.name} passes FX Maker rules`);
    assert.strictEqual(f.preset.name, p.name);
    assert.deepStrictEqual(f.preset.list, p.list, `${p.name}: chain matches the pack`);
    assert.deepStrictEqual(Object.keys(f.preset), ['name', 'list'], 'no extra keys exposed');
  });
  assert.strictEqual(C.sounds.filter(s => s.c === 'blood').length, 0, 'no sounds offered');
  // a pack made in FX Maker from these four keeps them exactly, with no delay or feedback added
  const st = { name: 'test', fx: fx.map(f => f.id), s: C.sounds.slice(0, 4).map(s => ({ id: s.id, mode: s.mode })) };
  const out = M.config(C, st);
  out.presets.forEach((p, i) => {
    assert.deepStrictEqual(p.list, cfg.presets[i].list);
    for (const k of ['handle', 'shake', 'lfo', 'trigger']) assert.ok(!(k in p));
  });
  // the exemption is by name only: an unknown chain without SAMPLE is still refused
  assert.deepStrictEqual(M.presetErrors(C.rules, { name: 'SOMETHING ELSE', list: [{ effect: 'LOWPASS', cutoff: 0.5 }] }), ['no SAMPLE block']);
});

// ------------------------------------------------------------------ website files
test('website: card, nav, news and comparison column on the hub; page sections and local links resolve', () => {
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.strictEqual(idx.split('<article class="coll" id="bloodborne">').length, 2, 'exactly one card');
  assert.ok(idx.includes('href="bloodborne.html"'));
  assert.ok(idx.includes('<th>bloodborne: the old blood</th>'));
  const pg = fs.readFileSync(path.join(ROOT, 'bloodborne.html'), 'utf8');
  assert.ok(pg.includes('The night is long. The hunt is eternal.'));
  assert.ok(/no custom samples/i.test(pg));
  assert.ok(/not affiliated with or endorsed by fromsoftware or sony interactive entertainment/i.test(pg), 'fan disclaimer');
  for (const id of ['voice-only', 'yharnams-last-breath', 'choir-of-the-healing-church', 'eyes-beyond-the-veil', 'the-red-moon-descends', 'install', 'safety', 'trouble', 'compat', 'specs', 'validation', 'downloads', 'disclaimer'])
    assert.ok(pg.includes(`id="${id}"`), `#${id} section`);
  const refs = [...pg.matchAll(/\b(?:href|src)="([^"]+)"|url\(([^)'"]+)\)/g)].map(m => m[1] || m[2])
    .filter(u => !/^(https?:|mailto:|#|data:|\.\/(\?|#|$)|\.\/$)/.test(u)).map(u => u.split(/[?#]/)[0]).filter(Boolean);
  for (const u of new Set(refs)) assert.ok(fs.existsSync(path.join(ROOT, u)), `missing ${u}`);
  for (const m of pg.matchAll(/href="#([^"]+)"/g)) assert.ok(pg.includes(`id="${m[1]}"`), `anchor #${m[1]}`);
  for (const [f, v] of [...pg.matchAll(/href="(bloodborne\/[^"?]+)\?v=([0-9a-f]{8})"/g)].map(m => [m[1], m[2]]))
    assert.strictEqual(v, crc8(fs.readFileSync(path.join(ROOT, f))), `${f} version`);
});

test('15 · existing collections untouched in the registry and still valid', () => {
  const ids = CAT.map(c => c.id);
  assert.deepStrictEqual(ids.slice(0, -1), ['nola', 'witch', 'medieval', 'lofi', 'industrial', 'dream-eater', 'house-music', 'dj-booth', 'hip-hop', 'techno', 'dnb', 'lands-between']);
  assert.strictEqual(ids[ids.length - 1], 'bloodborne', 'added at the end, nothing reordered');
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
