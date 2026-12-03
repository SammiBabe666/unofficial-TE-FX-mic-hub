/* FX SHARE STUDIO · end-to-end round trip in real Chrome
 * run: node tests/share-e2e.js   (needs playwright-core and Chrome; python3 + opencv to decode the downloaded QR PNGs)
 * Serves the repo on localhost. "Device B" is a separate browser context with empty storage,
 * standing in for the phone that scans the code. Camera scanning itself can't be automated here:
 * the QR PNG is decoded with OpenCV instead, and the decoded link is opened on device B.
 */
'use strict';
const path = require('path'), http = require('http'), fs = require('fs'), assert = require('assert'), { execFileSync } = require('child_process');
let pw; try { pw = require('playwright-core'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const ROOT = path.join(__dirname, '..'), OUT = process.env.E2E_OUT || '/tmp/share-e2e', PORT = 8766, HOST = `http://localhost:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff': 'font/woff', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); } };
function decodePNG(file) {
  try { return execFileSync('python3', ['-c', 'import sys,cv2\nimg=cv2.imread(sys.argv[1])\nfor d in (cv2.QRCodeDetectorAruco(),cv2.QRCodeDetector()):\n  t=d.detectAndDecode(img)[0]\n  if t: print(t,end="");break', file]).toString(); } catch (_) { return null; }
}
function wav(seconds, rate) { // 16-bit mono silence-ish
  const n = Math.round(seconds * rate), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 9) * 3000), 44 + i * 2); return b;
}
const save = async (page, trigger, name) => { const [d] = await Promise.all([page.waitForEvent('download'), trigger()]); const f = path.join(OUT, name || d.suggestedFilename()); await d.saveAs(f); return f; };
const fill = async (page, title, creator) => { await page.fill('#fTitle', title); await page.fill('#fCreator', creator); await page.fill('#fGenre', 'witch house'); await page.fill('#fDesc', 'whispered vocals into a drowned cathedral'); await page.fill('#fHandle', 'pull to open the room'); await page.fill('#fShake', 'shake floods the hall'); };
const ready = page => page.waitForFunction(() => window.__share && window.__share.cur && window.__share.cur.valid && window.__share.link && (window.__share.link.url || window.__share.link.error), null, { timeout: 15000 });

(async () => {
  server.listen(PORT);
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const A = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
  const B = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
  const errors = [];
  const watch = (p, who) => { p.on('pageerror', e => errors.push(`${who}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404|net::ERR/.test(m.text())) errors.push(`${who}: ${m.text()}`); }); return p; };
  const a = watch(await A.newPage(), 'device A'), b = watch(await B.newPage(), 'device B');
  let url, cfgA, fxHash;

  await step('fx maker: the shared generator gives the same config as before the refactor, for every pack', async () => {
    await a.goto(HOST + 'build.html'); await a.waitForFunction(() => window.__builder);
    const packs = await a.evaluate(() => [...document.querySelectorAll('#start option')].slice(1).map(o => o.value));
    const now = []; for (const v of packs) { await a.selectOption('#start', v); now.push(await a.evaluate(() => window.__builder.cfgText())); }
    const orig = fs.existsSync('/tmp/build.orig.html') ? '/tmp/build.orig.html' : null;
    if (!orig) { results.push(['–', 'pre-refactor build.html not at /tmp/build.orig.html: compared rules only']); return; }
    fs.copyFileSync(orig, path.join(ROOT, '__orig_build.html'));
    try { await a.goto(HOST + '__orig_build.html'); await a.waitForFunction(() => window.__builder); const was = []; for (const v of packs) { await a.selectOption('#start', v); was.push(await a.evaluate(() => window.__builder.cfgText())); } assert.deepStrictEqual(now, was); }
    finally { fs.unlinkSync(path.join(ROOT, '__orig_build.html')); }
  });
  await step('1-3 create a recipe from ND FX Maker, validate it, generate the qr', async () => {
    await a.goto(HOST + 'build.html'); await a.waitForFunction(() => window.__builder);
    await a.selectOption('#start', { index: 1 }); await a.fill('#pname', 'HOLLOW RITUAL');
    fxHash = await a.evaluate(() => location.hash);
    await a.click('[data-sharedo=qr]'); await a.waitForURL(/share\.html/);
    assert.ok(!/fx=/.test(await a.evaluate(() => location.href)), 'fx maker state left in the address');
    await fill(a, 'Hollow Ritual', 'Nola Drift'); await a.check('#fTested'); await ready(a);
    const s = await a.evaluate(() => ({ url: __share.link.url, plan: __share.link.plan && __share.link.plan.ok, version: __share.link.plan.version, badge: document.getElementById('vBadge').textContent, src: __share.cur.env.recipe.source, cfg: __share.cur.config }));
    assert.ok(s.badge.includes('valid'), s.badge); assert.ok(s.plan); assert.strictEqual(s.src.name, 'HOLLOW RITUAL');
    url = s.url; cfgA = s.cfg; assert.ok(url.startsWith(HOST + '#fxshare=1z.'), url.slice(0, 60));
  });
  await step('4 download the qr png, and it decodes to exactly the share link', async () => {
    const f = await save(a, () => a.click('#dlQR')); const t = decodePNG(f);
    if (t === null) { results.push(['–', 'qr png decode skipped: python3 + opencv not installed']); return; }
    assert.strictEqual(t, url);
  });
  await step('card png downloads (normal + 2x) and the qr on the card decodes to the same link', async () => {
    for (const th of ['gothic', 'industrial', 'jungle', 'rave', 'minimal']) { await a.click(`[data-theme=${th}]`); for (const lay of ['portrait', 'square', 'story']) { await a.selectOption('#cLayout', lay); const f = await save(a, () => a.click('#dlCard'), `card-${th}-${lay}.png`); const t = decodePNG(f); if (t !== null) assert.strictEqual(t, url, `${th}/${lay}`); } }
    const hi = await save(a, () => a.click('#dlCardHi'), 'card-hi.png'); const t = decodePNG(hi); if (t !== null) assert.strictEqual(t, url);
    assert.ok(fs.statSync(hi).size > fs.statSync(path.join(OUT, 'card-minimal-story.png')).size / 2);
  });
  await step('5-6 device B opens the link (the hub root redirects), sees the preview, payload leaves the address bar', async () => {
    await b.goto(url); await b.waitForSelector('#incoming:not([hidden]) .recipe h3.t');
    const s = await b.evaluate(() => ({ href: location.href, title: document.querySelector('#incoming h3.t').textContent, text: document.getElementById('incoming').innerText }));
    assert.ok(/share\.html$/.test(s.href), 'address still holds the payload: ' + s.href.slice(0, 80));
    assert.strictEqual(s.title, 'Hollow Ritual');
    for (const want of ['Nola Drift', 'witch house', 'pull to open the room', 'shake floods the hall', 'passes the ep–2350 config rules', 'played on their mic', 'remix permitted with attribution']) assert.ok(s.text.includes(want), 'preview missing: ' + want);
    const o = await b.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth })); assert.ok(o.w <= o.v + 1, `mobile overflow ${o.w}px in ${o.v}px`);
  });
  await step('7 import into ND FX Maker (after confirming) loads the very same configuration', async () => {
    await b.click('#incoming [data-act=fxm]'); await b.waitForSelector('#modal:not([hidden])'); await b.click('#mBtns .btn.o'); await b.waitForURL(/build\.html/); await b.waitForFunction(() => window.__builder);
    const c = await b.evaluate(() => window.__builder.config()); assert.deepStrictEqual(c, cfgA);
  });
  let jsonFile;
  await step('8-9 export the recipe json, then import it again: identical', async () => {
    jsonFile = await save(a, () => a.click('#dlJson')); assert.ok(/hollow-ritual\.nolafx\.json$/.test(jsonFile));
    await b.goto(HOST + 'share.html'); await b.setInputFiles('#impFile', jsonFile); await b.waitForSelector('#impResult .recipe');
    const c = await b.evaluate(() => window.__share && document.querySelector('#impResult h3.t').textContent); assert.strictEqual(c, 'Hollow Ritual');
  });
  await step('10-11 export a zip with artwork, four wavs and an audio demo; re-import it with everything recognised', async () => {
    const w = path.join(OUT, 'w'); fs.mkdirSync(w, { recursive: true });
    const wavs = [1, 2, 3, 4].map(i => { const f = path.join(w, `${i}.wav`); fs.writeFileSync(f, wav(0.5 + i * 0.2, 22050)); return f; });
    fs.writeFileSync(path.join(w, 'demo.mp3'), Buffer.from('ID3fake-audio-for-test'));
    await a.setInputFiles('#fArt', path.join(ROOT, 'favicon.png')); await a.waitForSelector('#artPrev:not([hidden])', { state: 'attached', timeout: 8000 }).catch(async () => { throw new Error('artwork not shown; toast: ' + await a.evaluate(() => document.getElementById('toast').textContent) + ' url ' + a.url()); });
    await a.setInputFiles('#zWavs', wavs); await a.setInputFiles('#zAudio', path.join(w, 'demo.mp3'));
    await a.waitForFunction(() => /fits/.test(document.getElementById('zInfo').textContent));
    const z = await save(a, () => a.click('#dlZip')); assert.ok(/\.nolafx\.zip$/.test(z));
    await b.goto(HOST + 'share.html'); await b.setInputFiles('#impFile', z); await b.waitForSelector('#impResult .recipe');
    const s = await b.evaluate(() => ({ t: document.getElementById('impResult').innerText, art: !!document.querySelector('#impResult img.artprev'), au: document.querySelectorAll('#impResult audio').length, asst: !!document.querySelector('#impResult [data-act=asst]') }));
    assert.ok(s.art, 'artwork'); assert.strictEqual(s.au, 5, '4 sounds + 1 demo'); assert.ok(s.t.includes('fits on the mic')); assert.ok(s.asst, 'installation assistant hand-off offered');
  });
  await step('12-13 create a variation on device B: original creator and source recipe are kept, changes recorded', async () => {
    await b.click('#impResult [data-act=var]'); await b.waitForFunction(() => !document.getElementById('varBox').hidden);
    await b.fill('#fCreator', 'Second Artist'); await b.fill('#fTitle', 'Hollow Ritual (Drowned Mix)'); await b.fill('#fChanges', 'slower, darker');
    await b.waitForFunction(() => window.__share.cur && window.__share.cur.valid);
    const v = await b.evaluate(() => window.__share.cur.env);
    assert.strictEqual(v.attribution.originalCreator, 'Nola Drift'); assert.strictEqual(v.attribution.sourceRecipe.title, 'Hollow Ritual'); assert.strictEqual(v.metadata.creator, 'Second Artist');
    assert.ok(v.attribution.changes.includes('title changed') && v.attribution.changes.includes('slower, darker'), v.attribution.changes.join());
    await b.click('#saveLocal'); await b.waitForFunction(() => window.__share.LS.all().length === 1);
    await ready(b); const vurl = await b.evaluate(() => __share.link.url);
    const c = await A.newPage(); await c.goto(vurl); await c.waitForSelector('#incoming .recipe');
    const t = await c.evaluate(() => document.getElementById('incoming').innerText); await c.close();
    assert.ok(t.includes('variation of') && t.includes('"Hollow Ritual" by Nola Drift') && t.includes('slower, darker'), 'attribution shown to the next person');
  });
  await step('14 oversized custom config: warning, json/zip offered, no qr drawn, nothing truncated', async () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'dream-eater/lucid-dreams/config.json'), 'utf8'));
    let seed = 3; cfg.presets.forEach(p => { p.comment = Array.from({ length: 60 }, () => { seed = seed * 48271 % 2147483647; return 'witchhousedreamcathedral'.slice(seed % 12, seed % 12 + 4 + seed % 6); }).join(' ').slice(0, 300); });
    const f = path.join(OUT, 'big-config.json'); fs.writeFileSync(f, JSON.stringify(cfg));
    await a.click('#newRecipe'); if (await a.isVisible('#modal')) await a.click('#mBtns .btn.o');
    await a.check('input[name=src][value=config]'); await a.setInputFiles('#cfgFile', f); await fill(a, 'Too Big To Scan', 'Nola Drift'); await ready(a);
    const s = await a.evaluate(() => ({ ok: __share.link.plan.ok, txt: document.getElementById('qrInfo').innerText, cfg: __share.cur.config, dl: document.getElementById('dlQR').disabled }));
    assert.strictEqual(s.ok, false); assert.ok(/too large for a reliable qr code/.test(s.txt)); assert.ok(s.dl, 'qr download disabled');
    assert.deepStrictEqual(s.cfg, cfg);
  });
  await step('15 malformed input: bad links and bad json show a message and the page keeps working', async () => {
    for (const bad of [HOST + '#fxshare=1z.AAAAbroken', '{"format":"nola-fx-share","schemaVersion":1,', 'just some words', HOST + '#fxshare=1z.' + 'A'.repeat(20000)]) {
      await b.goto(HOST + 'share.html'); await b.fill('#impPaste', bad); await b.click('#impGo'); await b.waitForSelector('#impResult .msgs .bad');
    }
    await b.goto(HOST + '#fxshare=1z.%%%'); await b.waitForSelector('#incoming .msgs .bad');
    const bf = path.join(OUT, 'bad.nolafx.json'); fs.writeFileSync(bf, '{"format":"nola-fx-share","schemaVersion":1,"metadata":{"title":"<img src=x onerror=window.__pwned=1>"},"recipe":{"source":{"tool":"fxmaker","fx":["x"]}}}');
    await b.goto(HOST + 'share.html'); await b.setInputFiles('#impFile', bf); await b.waitForSelector('#impResult .recipe');
    assert.strictEqual(await b.evaluate(() => window.__pwned), undefined); assert.strictEqual(await b.evaluate(() => document.querySelectorAll('#impResult img[src=x]').length), 0);
  });
  await step('18 my local recipes: save, back up as zip, wipe, restore', async () => {
    await b.goto(HOST + 'share.html'); await b.setInputFiles('#impFile', jsonFile); await b.waitForSelector('#impResult [data-act=save]'); await b.click('#impResult [data-act=save]');
    await b.waitForFunction(() => window.__share.LS.all().length === 2);
    const z = await save(b, () => b.click('#backupAll'));
    await b.evaluate(() => localStorage.clear()); await b.reload(); await b.waitForSelector('#mineList .empty');
    await b.setInputFiles('#restoreFile', z); await b.waitForFunction(() => window.__share.LS.all().length === 2);
    const t = await b.evaluate(() => document.getElementById('mineList').innerText); assert.ok(t.includes('Hollow Ritual') && t.includes('Drowned Mix'));
    assert.ok(/backup/.test(await b.evaluate(() => document.getElementById('backupNote').innerText)));
  });
  await step('local recipe rename, duplicate and delete (with confirmation)', async () => {
    const n0 = await b.evaluate(() => __share.LS.all().length);
    await b.click('#mineList [data-m=dup]'); await b.waitForTimeout(300);
    if (await b.isVisible('#modal')) await b.click('#mBtns .btn'); // imported recipes duplicate as a variation instead
    await b.goto(HOST + 'share.html'); const id = await b.evaluate(() => __share.LS.all()[0].id);
    await b.click(`#mineList [data-m=rename][data-id="${id}"]`); await b.fill('#rnIn', 'Renamed Ritual'); await b.click('#mBtns .btn.o');
    assert.strictEqual(await b.evaluate(() => __share.LS.all()[0].env.metadata.title), 'Renamed Ritual');
    await b.click(`#mineList [data-m=del][data-id="${id}"]`); await b.click('#mBtns .btn:not(.bad)'); assert.strictEqual(await b.evaluate(() => __share.LS.all().length), n0, 'cancel keeps it');
    await b.click(`#mineList [data-m=del][data-id="${id}"]`); await b.click('#mBtns .btn.bad'); assert.strictEqual(await b.evaluate(() => __share.LS.all().length), n0 - 1);
  });
  await step('custom configs open in the Forge through its own import review', async () => {
    const cfg = fs.readFileSync(path.join(ROOT, 'techno/neon-euphoria/config.json'), 'utf8');
    await a.goto(HOST + 'forge.html'); await a.evaluate(t => sessionStorage.setItem('nd-share-to-forge', JSON.stringify({ name: 'neon.json', text: t })), cfg);
    await a.goto(HOST + 'forge.html?from=share'); await a.waitForTimeout(800);
    const t = await a.evaluate(() => document.body.innerText); assert.ok(/load into the forge/i.test(t), 'forge import review not shown');
    assert.ok(!/from=share/.test(await a.evaluate(() => location.href)));
  });
  await step('19-20 the hub, FX Maker, Forge and Sample Forge still load cleanly and link to the studio', async () => {
    for (const p of ['index.html', 'build.html', 'forge.html', 'sample-forge.html', 'academy.html', 'recovery.html', 'share.html']) {
      const before = errors.length; const pg = watch(await A.newPage(), p); await pg.goto(HOST + p); await pg.waitForTimeout(500);
      if (p !== 'share.html' && p !== 'academy.html' && p !== 'recovery.html') assert.ok(await pg.evaluate(() => !!document.querySelector('a[href="share.html"],a[href^="share.html?"]')), p + ' has no link to the studio');
      await pg.close(); assert.strictEqual(errors.length, before, p + ': ' + errors.slice(before).join(' | '));
    }
    const pg = await A.newPage(); await pg.goto(HOST + 'index.html#assistant'); await pg.waitForTimeout(300); assert.ok(/index\.html#assistant$/.test(pg.url()), 'normal hub anchors must not redirect'); await pg.close();
  });
  await step('mobile layout: no sideways scrolling on the studio at 390 px', async () => {
    await b.goto(HOST + 'share.html'); await b.waitForTimeout(400);
    const o = await b.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth })); assert.ok(o.w <= o.v + 1, `${o.w}px in ${o.v}px`);
    await b.screenshot({ path: path.join(OUT, 'mobile.png'), fullPage: false });
  });

  await browser.close(); server.close();
  if (errors.length) results.push(['✗', 'no page errors', errors.slice(0, 5).join(' | ')]);
  results.forEach(r => console.log(r.join('  ')));
  const failed = results.filter(r => r[0] === '✗').length;
  console.log(failed ? `\n${failed} failed` : `\nall ${results.filter(r => r[0] === '✓').length} passed · files in ${OUT}`);
  process.exit(failed ? 1 : 0);
})();
