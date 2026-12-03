/* FX SHARE STUDIO · unit tests (node 22+)
 * run: node tests/share.test.js
 * QR codes are decoded with OpenCV when python3 + opencv are installed (pip install opencv-python-headless);
 * without them the QR decode checks are skipped and say so.
 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const S = require('../share/share-core.js'), Q = require('../share/qr.js'), MK = require('../hub/fxmaker-core.js');
const CAT = JSON.parse(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(ROOT, 'build.html'), 'utf8'))[1]);
const results = [];
const test = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); } };
const BASE = 'https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/';
const META = { metadata: { title: 'Haunted Static Lullaby', creator: 'Nola Drift', genre: 'witch house', description: 'Whispered vocals into a drowned cathedral.', license: 'remix' }, controls: { handle: 'pull to open the room', shake: 'shake floods the hall' }, hardwareTested: true };
const packs = S.collectionPacks(CAT).filter(p => p.fx.length === 4 && p.fx.every(Boolean));
const fxm = p => ({ tool: 'fxmaker', name: p.pack.toUpperCase().slice(0, 32), fx: p.fx, sounds: p.sounds });
const share = async env => S.shareUrl(BASE, await S.encodePayload(env));
const back = async url => S.normalize(await S.decodePayload(S.payloadFrom(url)), CAT);

function cv2Decode(list) {
  // list: [{text, modules}] → decoded strings ('' when unreadable). null if OpenCV isn't available.
  const py = `
import json,sys,cv2,numpy as np
out=[]
for q in json.load(sys.stdin):
    a=np.array([[0 if c else 255 for c in r] for r in q['m']],np.uint8);a=np.pad(a,4,constant_values=255)
    img=cv2.resize(a,None,fx=max(3,900//a.shape[0]),fy=max(3,900//a.shape[0]),interpolation=cv2.INTER_NEAREST);t=''
    for d in (cv2.QRCodeDetectorAruco(),cv2.QRCodeDetector()):
        for im in (img,cv2.GaussianBlur(img,(3,3),0)):
            t=d.detectAndDecode(im)[0]
            if t: break
        if t: break
    out.append(t)
print(json.dumps(out))`;
  try { return JSON.parse(execFileSync('python3', ['-c', py], { input: JSON.stringify(list.map(q => ({ m: q.modules }))), maxBuffer: 1 << 26 }).toString()); }
  catch (_) { return null; }
}

(async () => {
  await test('qr: every version and error level decodes back to the exact text (OpenCV)', () => {
    const items = [];
    let k = 0;
    for (const n of [1, 17, 60, 150, 300, 500, 800, 1100, 1270, 1700, 2300]) for (const ecl of ['L', 'M', 'Q', 'H']) {
      let t = BASE + '#fxshare=1z.'; while (t.length < n) t += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[(k++ * 7919) % 64]; t = t.slice(0, Math.max(n, 1));
      try { const q = Q.encode(t, { ecl, boost: false }); items.push({ text: t, modules: q.modules, v: q.version }); } catch (e) { assert.strictEqual(e.message, 'TOO_LONG'); }
    }
    const out = cv2Decode(items);
    if (!out) { results.push(['–', 'qr decode skipped: python3 + opencv not installed']); return; }
    const bad = items.filter((q, i) => out[i] !== q.text).map(q => 'v' + q.v);
    assert.strictEqual(bad.length, 0, 'unreadable: ' + bad.join(' '));
    assert.ok(new Set(items.map(q => q.v)).size > 25, 'covers many versions');
  });
  await test('qr: capacity table matches the standard (v1-M 14, v10-M 213, v25-L 1273, v40-L 2953)', () => {
    assert.deepStrictEqual([Q.capacity(1, 1), Q.capacity(10, 1), Q.capacity(25, 0), Q.capacity(40, 0)], [14, 213, 1273, 2953]);
  });
  await test('fx maker: the shared generator\'s output passes the ep-2350 rules for every complete pack', () => {
    for (const p of packs) { const c = MK.config(CAT, { name: 'X', fx: p.fx, s: p.sounds }); assert.strictEqual(c.presets.length, 4); c.presets.forEach(pr => assert.deepStrictEqual(MK.presetErrors(CAT.rules, pr), [])); }
  });
  await test(`round trip: all ${packs.length} complete collection packs survive link → decode with an identical config`, async () => {
    for (const p of packs) {
      const r = S.create(CAT, fxm(p), META); assert.ok(r.errors.length === 0 && r.unsupported.length === 0, p.key + ': ' + r.errors.concat(r.unsupported));
      const url = await share(r.env), b = await back(url);
      assert.strictEqual(S.fingerprint(b.config), S.fingerprint(r.config), p.key);
      assert.deepStrictEqual([b.env.id, b.env.metadata.title, b.env.metadata.creator, b.env.recipe.controls.handle, b.env.compatibility.hardwareTested], [r.env.id, r.env.metadata.title, r.env.metadata.creator, r.env.recipe.controls.handle, true]);
      assert.ok(S.qrPlan(url).ok, p.key + ' fits a qr');
    }
  });
  await test('round trip: a custom config.json survives the json file exactly as written', async () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'techno/neon-euphoria/config.json'), 'utf8'));
    const r = S.create(CAT, { tool: 'config', configuration: cfg }, META); assert.deepStrictEqual(r.errors, []);
    const file = JSON.stringify(S.forFile(r.env)), b = S.normalize(JSON.parse(file), CAT);
    assert.strictEqual(S.stable(b.config), S.stable(cfg));
  });
  await test('oversized: a big recipe is refused for qr, never truncated, and the link still decodes whole', async () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'dream-eater/lucid-dreams/config.json'), 'utf8'));
    let seed = 7; const word = () => { seed = (seed * 48271) % 2147483647; return 'abcdefghijklmnopqrstuvwxyz'.slice(seed % 20, seed % 20 + 3 + seed % 5); };
    cfg.presets.forEach(p => { p.comment = Array.from({ length: 60 }, word).join(' ').slice(0, 300); });
    const r = S.create(CAT, { tool: 'config', configuration: cfg }, META), url = await share(r.env), plan = S.qrPlan(url);
    assert.strictEqual(plan.ok, false); assert.ok(plan.bytes > plan.limit);
    assert.strictEqual(S.stable((await back(url)).config), S.stable(cfg));
  });
  await test('malformed links are rejected with a message, never a crash', async () => {
    const r = S.create(CAT, fxm(packs[0]), META), url = await share(r.env), p = S.payloadFrom(url);
    for (const bad of ['', 'hello', '1z.', '1z.' + p.slice(3, 40), p.slice(0, -12), '1q.abc', '1z.ab$c', '1j.' + S.b64url(new TextEncoder().encode('{nope')), '9z.' + p.slice(3)]) {
      let threw = false; try { const o = await S.decodePayload(bad); S.normalize(o, CAT); } catch (e) { threw = true; assert.ok(e.message.length > 10); }
      assert.ok(threw, 'accepted: ' + bad.slice(0, 20));
    }
  });
  await test('a payload that inflates past 64 kb is stopped (zip bomb guard)', async () => {
    const big = new TextEncoder().encode(JSON.stringify({ m: { t: 'x'.repeat(200000) } }));
    const z = new Uint8Array(await new Response(new Blob([big]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    await assert.rejects(S.decodePayload('1z.' + S.b64url(z)), /larger than any recipe/);
  });
  await test('newer schemas are refused with an explanation; schema 0 drafts are migrated', () => {
    assert.throws(() => S.normalize({ format: S.FORMAT, schemaVersion: 2, recipe: {} }, CAT), /newer FX Share Studio/);
    const r = S.normalize({ metadata: { title: 'old draft', creator: 'me' }, recipe: { source: fxm(packs[0]) } }, CAT);
    assert.deepStrictEqual(r.notes, ['upgraded from schema 0 to 1']); assert.deepStrictEqual(r.errors, []);
  });
  await test('untrusted text: control and bidi characters removed, lengths capped, html left as inert text', () => {
    const r = S.normalize({ format: S.FORMAT, schemaVersion: 1, metadata: { title: '<img src=x onerror=alert(1)>‮evil\u0000' + 'y'.repeat(200), creator: 'a\nb' }, recipe: { source: fxm(packs[0]), references: { audio: [{ label: 'ok', url: 'javascript:alert(1)' }, { label: 'sc', url: 'https://soundcloud.com/x' }, { url: 'http://insecure.example' }] } } }, CAT);
    assert.ok(!/[‮\u0000]/.test(r.env.metadata.title)); assert.strictEqual(Array.from(r.env.metadata.title).length, S.LIM.title);
    assert.strictEqual(S.esc(r.env.metadata.title).includes('<img'), false);
    assert.strictEqual(r.env.metadata.creator, 'a b');
    assert.deepStrictEqual(r.env.recipe.references.audio.map(a => a.url), [null, 'https://soundcloud.com/x']);
  });
  await test('unknown effects and sounds are reported as unsupported, not invented', () => {
    const r = S.normalize({ format: S.FORMAT, schemaVersion: 1, metadata: { title: 't', creator: 'c' }, recipe: { source: { tool: 'fxmaker', name: 'X', fx: ['nope', packs[0].fx[1], packs[0].fx[2], packs[0].fx[3]], sounds: packs[0].sounds } } }, CAT);
    assert.ok(r.unsupported.some(u => /"nope" isn't an effect/.test(u))); assert.strictEqual(r.config, null); assert.strictEqual(r.env.compatibility.schemaValidated, false);
  });
  await test('configs that break the ep-2350 rules are flagged (unknown effect, out-of-range, missing SAMPLE)', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'techno/neon-euphoria/config.json'), 'utf8'));
    cfg.presets[1].list[1].cutoff = 7; cfg.presets[2].list.push({ effect: 'WOBBLE' }); cfg.presets[3].list = cfg.presets[3].list.filter(x => x.effect !== 'SAMPLE');
    const r = S.create(CAT, { tool: 'config', configuration: cfg }, META);
    assert.ok(r.errors.some(e => /outside/.test(e)) && r.errors.some(e => /unknown effect WOBBLE/.test(e)) && r.errors.some(e => /no SAMPLE/.test(e)));
  });
  await test('variation: keeps the original creator, source recipe and lineage; records changes', () => {
    const a = S.create(CAT, fxm(packs[0]), META).env;
    const v = S.variation(a, 'Second Artist');
    assert.notStrictEqual(v.id, a.id); assert.strictEqual(v.attribution.originalCreator, 'Nola Drift');
    assert.deepStrictEqual(v.attribution.sourceRecipe, { id: a.id, title: a.metadata.title, creator: 'Nola Drift', version: 1 });
    const src2 = fxm(packs[0]); src2.sounds = src2.sounds.slice(); src2.sounds[1] = Object.assign({}, src2.sounds[1], { mode: src2.sounds[1].mode === 'hold' ? 'oneshot' : 'hold' });
    const b = S.create(CAT, src2, { metadata: Object.assign({}, v.metadata, { creator: 'Second Artist' }), controls: v.recipe.controls }, v).env;
    const ch = S.diff(a, b, CAT); assert.ok(ch.some(c => /sound 2: play mode/.test(c)), ch.join());
    const w = S.variation(b, 'Third'); assert.strictEqual(w.attribution.originalCreator, 'Nola Drift'); assert.strictEqual(w.attribution.lineage.length, 2);
  });
  await test('sharing preferences: no-remix blocks variations; variations can\'t loosen the preference', () => {
    const m = JSON.parse(JSON.stringify(META)); m.metadata.license = 'no-remix';
    const a = S.create(CAT, fxm(packs[0]), m).env;
    assert.throws(() => S.variation(a, 'x'), /no remixing/);
    assert.ok(S.licenseOk('personal', 'no-remix') && !S.licenseOk('personal', 'remix') && S.licenseOk('remix', 'remix'));
  });
  await test('fx maker links parse back into the same source', () => {
    const src = fxm(packs[3]), h = S.fxmakerHash(src), p = S.parseFxMakerLink(BASE + 'build.html#' + h);
    assert.deepStrictEqual([p.fx, p.sounds], [src.fx, src.sounds]);
  });
  await test('payloadFrom finds the recipe in a full url, a hub-root url and a bare payload', () => {
    assert.strictEqual(S.payloadFrom(BASE + '#fxshare=1z.abc'), '1z.abc');
    assert.strictEqual(S.payloadFrom(BASE + 'share.html#fxshare=1z.abc'), '1z.abc');
    assert.strictEqual(S.payloadFrom('1z.abc'), '1z.abc'); assert.strictEqual(S.payloadFrom('nothing here'), null);
  });

  results.forEach(r => console.log(r.join('  ')));
  const failed = results.filter(r => r[0] === '✗').length;
  console.log(failed ? `\n${failed} failed` : `\nall ${results.filter(r => r[0] === '✓').length} passed`);
  process.exit(failed ? 1 : 0);
})();
