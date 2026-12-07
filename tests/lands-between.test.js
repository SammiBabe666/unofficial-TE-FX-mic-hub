/* THE LANDS BETWEEN · collection validation
 * run: node tests/lands-between.test.js
 *
 * Checks the pack against the hub's own validators (ND Custom FX Forge, ND FX Maker, the
 * Installation Assistant) and against stricter limits of its own for live use. It is effects-only:
 * no samples are provided (legal reasons), so the audio checks confirm there are no WAVs at all.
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
const DIR = path.join(ROOT, 'lands-between');
const PACK = path.join(DIR, 'the-lands-between');
const ZIP = path.join(DIR, 'THE_LANDS_BETWEEN.zip');
const NAMES = ['TARNISHED VOICE', 'GRACE ECHO', 'SPIRIT VESSEL', 'THE LANDS BETWEEN'];
const FX_FILES = ['1-tarnished-voice.json', '2-grace-echo.json', '3-spirit-vessel.json', '4-the-lands-between.json'];
const ZIP_FILES = ['THE_LANDS_BETWEEN/config.json', 'THE_LANDS_BETWEEN/README.md', 'THE_LANDS_BETWEEN/LICENSE.txt', ...FX_FILES.map(f => 'THE_LANDS_BETWEEN/fx/' + f)];
// stricter than the hub's limits, for a calm live-performance pack
const LIVE = { loop: 0.3, reverbTime: 0.7, distAmount: 10, distMix: 0.5, lfoSpeed: 0.5, minLowpass: 0.5 };

const text = fs.readFileSync(path.join(PACK, 'config.json'), 'utf8');
const cfg = JSON.parse(text);
const crc8 = b => (F.crc32(new Uint8Array(b)) >>> 0).toString(16).padStart(8, '0');
// every value a modulation block can reach (handle and shake one way, lfo both ways), per row/param
function reach(p, row, param) {
  const b = p.list[row][param];
  let lo = b, hi = b;
  for (const k of ['handle', 'shake', 'lfo']) {
    const m = p[k]; if (!m || m.row !== row || m.param !== param) continue;
    if (k === 'lfo') { lo -= m.depth; hi += m.depth; } else if (m.depth > 0) hi += m.depth; else lo += m.depth;
  }
  return [lo, hi];
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ------------------------------------------------------------------ json
test('config.json parses and has only "name" and "presets" (no samples block)', () => {
  assert.deepStrictEqual(Object.keys(cfg), ['name', 'presets']);
  assert.strictEqual(cfg.name, 'THE LANDS BETWEEN');
  assert.ok(!('samples' in cfg), 'no samples are provided, so there must be no samples block');
  assert.ok(!/\.wav/i.test(text), 'config must not reference any wav file');
});

test('ND Custom FX Forge validation: only the intended voice-only flag, no warnings', () => {
  // voice only by design: the forge flags a chain without SAMPLE (grey button silent), nothing else
  const r = F.validate(text);
  assert.deepStrictEqual(r.errors.map(e => e.msg), Array(4).fill('no SAMPLE block: the grey button would make no sound in this slot'));
  assert.deepStrictEqual(r.warnings, []);
});

test('four presets at pos 0–3 with the planned names, required fields present', () => {
  assert.strictEqual(cfg.presets.length, 4);
  cfg.presets.forEach((p, i) => {
    assert.strictEqual(p.pos, i);
    assert.strictEqual(p.name, NAMES[i]);
    assert.ok(typeof p.comment === 'string' && p.comment.length > 20);
    assert.ok(Array.isArray(p.list) && p.list.length >= 2);
    for (const k of ['handle', 'shake', 'lfo']) assert.ok(p[k], `${p.name} has ${k}`);
  });
});

test('effect identifiers are uppercase EP-2350 effects; parameters documented and in range', () => {
  for (const p of cfg.presets) for (const x of p.list) {
    assert.ok(A.KNOWN_EFFECTS.includes(x.effect), x.effect);
    assert.strictEqual(x.effect, x.effect.toUpperCase());
    const reg = F.REGISTRY[x.effect];
    assert.ok(reg, `${x.effect} is in the forge registry`);
    for (const [k, v] of Object.entries(x)) {
      if (k === 'effect') continue;
      assert.notStrictEqual(k, 'BUS', `${p.name}: no parallel routing`);
      const pr = reg.params[k];
      assert.ok(pr, `${x.effect} has parameter ${k}`);
      assert.ok(typeof v === 'number' && v >= pr.min && v <= pr.max, `${p.name} ${x.effect} ${k}=${v} in ${pr.min}–${pr.max}`);
    }
  }
});

test('voice only: no SAMPLE block and no trigger in any chain', () => {
  for (const p of cfg.presets) {
    assert.ok(!p.list.some(x => x.effect === 'SAMPLE'), p.name);
    assert.ok(!('trigger' in p), p.name);
  }
});

test('modulation targets exist, are documented, stay in range, and never share a parameter', () => {
  for (const p of cfg.presets) {
    const seen = new Set();
    for (const k of ['handle', 'shake', 'lfo']) {
      const m = p[k];
      assert.ok(Number.isInteger(m.row) && m.row >= 0 && m.row < p.list.length, `${p.name} ${k} row`);
      const x = p.list[m.row], pr = F.REGISTRY[x.effect].params[m.param];
      assert.ok(pr, `${p.name} ${k}: ${m.param} is a parameter of ${x.effect}`);
      assert.ok(m.param in x, `${p.name} ${k}: ${m.param} has a base value`);
      const key = m.row + ':' + m.param;
      assert.ok(!seen.has(key), `${p.name}: two controls on ${x.effect} ${m.param}`);
      seen.add(key);
      const [lo, hi] = reach(p, m.row, m.param);
      assert.ok(lo >= pr.min && hi <= pr.max, `${p.name} ${k} reaches ${lo}–${hi}, outside ${pr.min}–${pr.max}`);
    }
    assert.ok(F.LFO_SHAPES.includes(p.lfo.shape));
    assert.ok(p.lfo.speed <= LIVE.lfoSpeed, `${p.name}: lfo kept slow`);
    assert.strictEqual(p.lfo.phase, 0);
  }
});

test('no duplicate once-per-chain effects, no duplicate chains', () => {
  for (const p of cfg.presets) for (const e of ['DELAY', 'REVERB', 'HARMONY', 'SSB', 'SAMPLE'])
    assert.ok(p.list.filter(x => x.effect === e).length <= 1, `${p.name}: ${e} once`);
  const chains = cfg.presets.map(p => JSON.stringify(p.list));
  assert.strictEqual(new Set(chains).size, 4);
});

// ------------------------------------------------------------------ stability audit
test('feedback audit: hub limits hold, and the stricter live limits too', () => {
  for (const p of cfg.presets) {
    for (const fb of F.feedbackReport(p)) {
      assert.ok(fb.ok, `${p.name} row ${fb.row} over the hub limit`);
      if (fb.effect === 'DELAY') assert.ok(fb.loop <= LIVE.loop, `${p.name}: delay loop ${fb.loop} > ${LIVE.loop}`);
      if (fb.effect === 'REVERB') assert.ok(fb.time <= LIVE.reverbTime + 1e-9, `${p.name}: reverb time ${fb.time} > ${LIVE.reverbTime}`);
    }
  }
  assert.strictEqual(JSON.stringify(F.feedbackSafe(cfg)), JSON.stringify(cfg), 'feedbackSafe would change nothing');
});

test('distortion moderate, filters never close off the voice, eq boosts gentle', () => {
  for (const p of cfg.presets) p.list.forEach((x, r) => {
    if (x.effect === 'DIST') {
      assert.ok(reach(p, r, 'amount')[1] <= LIVE.distAmount, `${p.name}: drive`);
      assert.ok(reach(p, r, 'mix')[1] <= LIVE.distMix, `${p.name}: drive mix`);
    }
    if (x.effect === 'LOWPASS') assert.ok(reach(p, r, 'cutoff')[0] >= LIVE.minLowpass, `${p.name}: lowpass stays open`);
    if (x.effect === 'HIGHPASS') assert.ok(x.cutoff <= 0.15, `${p.name}: highpass leaves the body`);
    if (x.effect === 'EQUALISER') assert.ok(Math.abs(x.GAIN) <= 0.2, `${p.name}: eq gentle`);
    if (x.effect === 'REVERB' || x.effect === 'DELAY') assert.ok(x['dry-level'] >= 0.9, `${p.name}: voice stays dry and in front`);
    if (x.effect === 'RING') assert.ok(reach(p, r, 'mix')[1] <= 0.2, `${p.name}: ring stays a halo`);
  });
});

test('ND FX Maker preset rules pass for every preset', () => {
  const h = fs.readFileSync(path.join(ROOT, 'build.html'), 'utf8');
  const C = JSON.parse(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(h)[1]);
  const coll = C.collections.find(c => c.id === 'lands');
  assert.ok(coll && coll.page === 'lands-between.html', 'collection in the FX Maker catalog');
  const fx = C.fx.filter(f => f.c === 'lands');
  assert.strictEqual(fx.length, 4);
  fx.forEach((f, i) => {
    assert.deepStrictEqual(f.bad, []);
    assert.deepStrictEqual(M.presetErrors(C.rules, f.preset), []);
    const p = cfg.presets[i];
    assert.strictEqual(f.preset.name, p.name);
    assert.deepStrictEqual(f.preset.list, p.list, `${p.name}: FX Maker chain matches the pack`);
    for (const k of ['handle', 'shake', 'lfo']) assert.deepStrictEqual(f.preset[k], p[k]);
    assert.ok(f.voice && C.rules.VOICE_ONLY.includes(p.name), `${p.name} marked voice only`);
  });
  assert.strictEqual(C.sounds.filter(s => s.c === 'lands').length, 0, 'no sounds offered: none are provided');
  // a pack built in FX Maker from these four fx (with sounds from elsewhere) is still valid
  const st = { name: 'test', fx: fx.map(f => f.id), s: C.sounds.slice(0, 4).map(s => ({ id: s.id, mode: s.mode })) };
  const out = M.config(C, st);
  assert.strictEqual(out.presets.length, 4);
  const v = F.validate(JSON.stringify(out));
  assert.deepStrictEqual(v.errors.filter(e => !/^sound /.test(e.where) && !/no SAMPLE block/.test(e.msg)), [], 'only the (unattached) wavs and the voice-only flag');
});

test('fx/*.json files match the presets in config.json', () => {
  assert.deepStrictEqual(fs.readdirSync(path.join(PACK, 'fx')).sort(), FX_FILES);
  FX_FILES.forEach((f, i) => assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(PACK, 'fx', f), 'utf8')), cfg.presets[i]));
});

// ------------------------------------------------------------------ audio + storage
test('audio: no WAV files anywhere in the collection (none are provided)', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [e.name]);
  assert.deepStrictEqual(walk(DIR).filter(n => /\.(wav|wave|mp3|aif|aiff|flac|ogg|m4a)$/i.test(n)), []);
});

test('storage: the whole pack is a few kb of the ~1 MB limit', () => {
  const sp = F.storage(Buffer.byteLength(text), []);
  assert.strictEqual(sp.wav, 0);
  assert.ok(sp.used <= 8192, `uses ${sp.used} bytes`);
  assert.ok(sp.free > 900000);
});

// ------------------------------------------------------------------ zip + installation
const zipBytes = new Uint8Array(fs.readFileSync(ZIP));
test('zip opens, CRCs check out, expected files in one top folder, config identical', async () => {
  const ents = A.readZip(zipBytes);
  assert.deepStrictEqual(ents.map(e => e.path), ZIP_FILES);
  for (const e of ents) await e.bytes();                  // throws on a CRC mismatch
  const z = Buffer.from(await ents[0].bytes()).toString('utf8');
  assert.strictEqual(z, text);
  for (const [i, f] of FX_FILES.entries()) assert.deepStrictEqual(JSON.parse(Buffer.from(await ents[3 + i].bytes())), cfg.presets[i]);
});

test('Installation Assistant: zip recognised, config-only, no failures', async () => {
  const sets = await A.locate(A.readZip(zipBytes));
  assert.strictEqual(sets.length, 1);
  assert.ok(sets[0].config && sets[0].wavs.length === 0);
  for (const type of ['collection', 'auto', 'config']) {
    const r = await A.checkSet(sets[0], A.readZip(zipBytes), { type }, CAT);
    assert.notStrictEqual(r.status, 'fail', `${type}: ${JSON.stringify(r.rows.filter(x => x.state === 'fail'))}`);
    assert.ok(r.rows.some(x => x.state === 'warn' && /no SAMPLE block/.test(x.text || x.msg || JSON.stringify(x))), 'voice-only noted as a warning');
    assert.ok(r.recognised && r.recognised.collection.id === 'lands-between' && r.recognised.exact, 'recognised as this pack');
    assert.deepStrictEqual(r.presets, NAMES);
  }
});

test('registry entry: ids, names and download link match the published files', () => {
  const c = CAT.find(x => x.id === 'lands-between');
  assert.ok(c);
  assert.strictEqual(c.page, 'lands-between.html');
  assert.ok(fs.existsSync(path.join(ROOT, c.page)));
  const [file, v] = c.download.split('?v=');
  assert.ok(fs.existsSync(path.join(ROOT, file)));
  assert.strictEqual(v, crc8(fs.readFileSync(ZIP)), 'cache-busting version matches the zip');
  assert.strictEqual(c.packs.length, 1);
  assert.strictEqual(c.packs[0].configName, cfg.name);
  assert.deepStrictEqual(c.packs[0].presets, NAMES);
  assert.strictEqual(new Set(CAT.map(x => x.id)).size, CAT.length, 'collection ids unique');
});

// ------------------------------------------------------------------ website files
test('hub page has the card, nav link, and every local link on the collection page resolves', () => {
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('<article class="coll" id="lands-between">'));
  assert.ok(idx.includes('href="lands-between.html"'));
  const pg = fs.readFileSync(path.join(ROOT, 'lands-between.html'), 'utf8');
  assert.ok(/no samples are provided, for legal reasons/i.test(pg), 'legal note on the page');
  assert.ok(/not made, endorsed or supported by fromsoftware, bandai namco or teenage engineering/i.test(pg), 'fan disclaimer');
  for (const id of ['tarnished-voice', 'grace-echo', 'spirit-vessel', 'the-lands-between', 'install', 'safety', 'trouble', 'compat', 'specs', 'disclaimer'])
    assert.ok(pg.includes(`id="${id}"`), `#${id} section`);
  const refs = [...pg.matchAll(/\b(?:href|src)="([^"]+)"|url\(([^)'"]+)\)/g)].map(m => m[1] || m[2])
    .filter(u => !/^(https?:|mailto:|#|data:|\.\/(\?|#|$)|\.\/$)/.test(u)).map(u => u.split(/[?#]/)[0]).filter(Boolean);
  assert.ok(refs.length > 5);
  for (const u of new Set(refs)) assert.ok(fs.existsSync(path.join(ROOT, u)), `missing ${u}`);
  for (const m of pg.matchAll(/href="#([^"]+)"/g)) assert.ok(pg.includes(`id="${m[1]}"`), `anchor #${m[1]}`);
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
