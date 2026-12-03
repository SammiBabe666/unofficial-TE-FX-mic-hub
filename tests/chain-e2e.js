/* SIGNAL CHAIN DESIGNER · end-to-end test in real Chrome (desktop and phone sizes)
 * run: node tests/chain-e2e.js   (needs playwright-core and Chrome; serves the repo on localhost)
 * Proves the page, the hand-offs and the saved library work in a browser. It does NOT prove
 * the EP-2350 plays the result: that needs a mic (assistant/HARDWARE-TESTING.md).
 */
'use strict';
const path = require('path'), http = require('http'), fs = require('fs'), assert = require('assert');
let pw; try { pw = require('playwright-core'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const F = require('../forge/forge-core.js');
const ROOT = path.join(__dirname, '..'), OUT = process.env.E2E_OUT || '/tmp/e2e-chain';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); } };
const B = 'http://localhost:8766/';

(async () => {
  await new Promise(ok => server.listen(8766, ok));
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
  const browser = await pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  const errors = [];
  const newPage = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(p.url() + ': ' + e.message)); p.on('dialog', d => d.type() === 'prompt' ? d.accept('Renamed Chain') : d.accept()); return p; };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await newPage(ctx);
  const st = () => page.evaluate(() => ({ names: window.__chain.ch.slot.chain.map(b => b.concept ? '◇' + b.concept : b.effect), state: window.__chain.C.check(window.__chain.ch).state, saved: window.__chain.lib.list().length }));
  const noOverflow = async (p, label) => { const o = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth })); assert.ok(o.w <= o.v + 1, `${label}: ${o.w}px wide in a ${o.v}px viewport`); };

  await step('designer opens with an example chain, no errors, horizontal path on desktop', async () => {
    await page.goto(B + 'chain.html'); await page.waitForSelector('.mod');
    const s = await st(); assert.deepStrictEqual(s.names, ['SAMPLE', 'HIGHPASS', 'DIST', 'LOWPASS', 'REVERB']); assert.strictEqual(s.state, 'compatible');
    assert.strictEqual(await page.$eval('#flow', e => getComputedStyle(e).flexDirection), 'row');
    assert.strictEqual(await page.$eval('.state', e => e.textContent.trim()), 'compatible');
    await page.screenshot({ path: OUT + '/desktop.png', fullPage: true });
  });
  await step('add from the library, reorder with the arrows and by drag and drop, remove', async () => {
    await page.click('.mod[data-i="0"]'); await page.click('[data-add="DELAY"]');
    assert.deepStrictEqual((await st()).names, ['SAMPLE', 'DELAY', 'HIGHPASS', 'DIST', 'LOWPASS', 'REVERB']);
    await page.click('[data-mv="1,1"]'); assert.deepStrictEqual((await st()).names.slice(0, 3), ['SAMPLE', 'HIGHPASS', 'DELAY']);
    await page.$eval('#flowwrap', e => { e.scrollLeft = 0; }); await page.dragAndDrop('.mod[data-i="1"]', '.mod[data-i="2"]', { targetPosition: { x: 160, y: 40 } });
    { const n = (await st()).names; assert.deepStrictEqual(n, ['SAMPLE', 'DELAY', 'HIGHPASS', 'DIST', 'LOWPASS', 'REVERB'], 'after drag: ' + n); }
    await page.click('.mod[data-i="1"] [data-rm]'); await page.waitForTimeout(300);
    assert.deepStrictEqual((await st()).names, ['SAMPLE', 'HIGHPASS', 'DIST', 'LOWPASS', 'REVERB']);
    await page.click('#undo'); assert.strictEqual((await st()).names.length, 6); await page.click('#redo'); assert.strictEqual((await st()).names.length, 5);
  });
  await step('editing a parameter updates the module card and the exported preset', async () => {
    await page.click('.mod[data-i="2"] .mn');
    await page.$eval('[data-p="amount"]', e => { e.value = '22'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
    assert.match(await page.$eval('.mod[data-i="2"] .mp', e => e.textContent), /amount 22/);
    assert.strictEqual(await page.evaluate(() => window.__chain.C.presetOf(window.__chain.ch).list[2].amount), 22);
  });
  await step('bypass → needs attention; a concept → conceptual only; translate → compatible', async () => {
    await page.click('.mod[data-i="1"] [data-on]'); assert.strictEqual((await st()).state, 'attention');
    assert.match(await page.$eval('#compatb', e => e.textContent), /HIGHPASS is bypassed/);
    await page.click('.mod[data-i="1"] [data-on]');
    await page.fill('#libq', 'crush'); await page.click('[data-add="concept:bitcrush"]');
    assert.strictEqual((await st()).state, 'conceptual'); assert.ok(await page.$('.mod.concept'));
    assert.ok(await page.$eval('[data-x="fxjson"]', e => e.disabled));
    await page.click('.mod.concept .mn'); await page.click('[data-translate]'); await page.click('#choice [data-choice="0"]');
    const s = await st(); assert.strictEqual(s.state, 'compatible'); assert.ok(!s.names.some(n => n.startsWith('◇')));
    await page.fill('#libq', '');
  });
  await step('save, rename, duplicate, delete with confirmation, restore local backup', async () => {
    await page.fill('#cname', 'Test Broadcast'); await page.click('#saveChain'); assert.strictEqual((await st()).saved, 1);
    await page.click('[data-ren]'); assert.strictEqual(await page.evaluate(() => window.__chain.lib.list()[0].name), 'Renamed Chain');
    await page.click('[data-dupc]'); assert.strictEqual((await st()).saved, 2);
    await page.click('.mine:last-child [data-del]'); await page.click('#choice [data-choice="0"]'); assert.strictEqual((await st()).saved, 1);
    await page.click('#undoLocal'); await page.click('#choice [data-choice="0"]'); assert.strictEqual((await st()).saved, 2);
  });
  let recipe;
  await step('recipe export downloads valid JSON; import previews before adding', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-x="recipe"]')]);
    recipe = fs.readFileSync(await dl.path(), 'utf8'); const j = JSON.parse(recipe);
    assert.strictEqual(j.format, 'nd-signal-chain'); assert.strictEqual(j.chains[0].compatibility.hardwareTested, false); assert.ok(j.chains[0].ep2350Preset);
    fs.writeFileSync(OUT + '/one.ndchain.json', recipe);
    await page.setInputFiles('#impfile', OUT + '/one.ndchain.json');
    await page.waitForSelector('#choice:not([hidden])'); assert.match(await page.$eval('#choice', e => e.textContent), /1 chain ready to import.*nothing has been added yet/s);
    assert.strictEqual((await st()).saved, 2); await page.click('#choice [data-choice="0"]'); assert.strictEqual((await st()).saved, 3);
  });
  await step('an invalid import is rejected with a reason and changes nothing', async () => {
    const bad = JSON.parse(recipe); bad.chains[0].modules.push({ effect: 'SPRING', on: true, params: {} }); fs.writeFileSync(OUT + '/bad.ndchain.json', JSON.stringify(bad));
    await page.setInputFiles('#impfile', OUT + '/bad.ndchain.json'); await page.waitForSelector('#choice:not([hidden])');
    const t = await page.$eval('#choice', e => e.textContent); assert.match(t, /0 chains ready/); assert.match(t, /SPRING/);
    await page.click('#choice [data-choice="0"]'); assert.strictEqual((await st()).saved, 3);
    fs.writeFileSync(OUT + '/junk.json', '{nope'); await page.setInputFiles('#impfile', OUT + '/junk.json'); await page.waitForSelector('#choice:not([hidden])');
    assert.match(await page.$eval('#choice', e => e.textContent), /valid JSON/); await page.click('#choice [data-choice="0"]');
  });
  await step('pack from picked chains downloads a config.json the Forge validator accepts', async () => {
    await page.click('#mine'); const ids = await page.$$eval('[data-pick]:not([disabled])', a => a.map(e => e.dataset.pick));
    for (const id of ids.slice(0, 2)) await page.click(`[data-pick="${id}"]`);
    assert.strictEqual(await page.$eval('#packn', e => e.textContent), '2');
    await page.fill('#packname', 'E2E PACK');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#packJson')]);
    const text = fs.readFileSync(await dl.path(), 'utf8'), v = F.validate(text);
    assert.ok(v.ok, JSON.stringify(v.errors)); assert.strictEqual(JSON.parse(text).presets[2].name, 'CLEAN SIGNAL');
  });
  await step('pack → Forge: opens in the Forge\'s import review and loads', async () => {
    await page.click('#packForge'); await page.waitForURL(/forge\.html/); await page.waitForSelector('#choice:not([hidden])');
    await page.click('#choice [data-choice="0"]');
    const names = await page.evaluate(() => window.NDFXForge.state().slots.map(s => s.name));
    assert.strictEqual(names[2], 'CLEAN SIGNAL'); assert.ok(await page.evaluate(() => window.NDFXForge.validate().ok));
  });
  await step('Forge 2.5: version label, mode links, slot → designer', async () => {
    assert.match(await page.title(), /2\.5/);
    await page.click('[data-f25="advanced"]'); assert.ok(await page.evaluate(() => document.body.classList.contains('mode-adv')));
    await page.goto(B + 'forge.html?mode=quick'); await page.waitForTimeout(300); assert.ok(await page.evaluate(() => document.body.classList.contains('mode-quick')));
    await page.click('#tochain'); await page.waitForURL(/chain\.html/); await page.waitForSelector('#choice:not([hidden])');
    assert.match(await page.$eval('#choice', e => e.textContent), /1 chain ready/);
    await page.click('#choice button:has-text("open")'); assert.ok((await st()).names.length >= 1);
  });
  await step('chain → FX Share Studio arrives as a config with the words filled in', async () => {
    await page.selectOption('#startEx', 'dream-transmission'); await page.click('[data-x="share"]'); await page.waitForURL(/share\.html/); await page.waitForTimeout(800);
    assert.strictEqual(await page.$eval('#fTitle', e => e.value), 'Dream Transmission');
    assert.ok(await page.$eval('input[name=src][value=config]', e => e.checked));
    assert.match(await page.$eval('#fHandle', e => e.value), /REVERB wet-level/);
  });
  await step('chain → installation assistant hand-off', async () => {
    await page.goto(B + 'chain.html'); await page.waitForSelector('.mod'); await page.selectOption('#startEx', 'ghost-in-the-telephone');
    await page.click('[data-x="asst"]'); await page.waitForURL(/assist=handoff/); await page.waitForTimeout(1200);
    const h = await page.evaluate(() => window.NDHandoff.get()); assert.ok(h && h.files.some(f => f.name === 'config.json'));
    assert.match(await page.evaluate(() => document.body.textContent), /GHOST IN THE TELEPHONE/);
  });
  await step('ND FX Maker → designer and back', async () => {
    await page.goto(B + 'build.html'); await page.waitForSelector('.chainlink');
    const href = await page.$eval('.chainlink', e => e.getAttribute('href')); await page.goto(B + href); await page.waitForTimeout(1500);
    const s = await st(); assert.strictEqual(s.state, 'compatible');
    await page.waitForSelector('#expb a[href^="build.html#fx="]');
  });
  await step('hub, academy lesson, recovery path and download all wiring load without errors', async () => {
    await page.goto(B + 'index.html'); await page.waitForTimeout(500);
    assert.ok(await page.$('a[href="chain.html"]')); assert.ok(await page.evaluate(() => !!window.NDChain));
    await page.goto(B + 'academy.html#/l/signal-chains-effect-order'); await page.waitForTimeout(600);
    assert.match(await page.evaluate(() => document.body.textContent), /why effect order changes everything/);
    assert.ok(await page.$('a[href="chain.html"]'));
    await page.goto(B + 'recovery.html?issue=chain#wizard'); await page.waitForTimeout(500);
    assert.match(await page.evaluate(() => document.body.textContent), /signal chain won't import/);
  });
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  const m = await newPage(mctx);
  await step('phone: vertical path, collapsed library, touch controls, no horizontal overflow', async () => {
    await m.goto(B + 'chain.html'); await m.waitForSelector('.mod');
    assert.strictEqual(await m.$eval('#flow', e => getComputedStyle(e).flexDirection), 'column');
    assert.strictEqual(await m.$eval('#libp', e => e.open), false);
    await noOverflow(m, 'chain.html');
    await m.tap('.mod[data-i="1"] [data-mv="1,1"]');
    assert.strictEqual(await m.evaluate(() => window.__chain.ch.slot.chain[2].effect), 'HIGHPASS');
    const box = await m.$eval('.mod[data-i="1"] [data-rm]', e => e.getBoundingClientRect().height); assert.ok(box >= 40, 'tap target ' + box);
    await m.tap('#libp summary'); await m.tap('[data-add="REVERB"]').catch(() => {}); // REVERB already there: disabled
    await m.tap('[data-add="EQUALISER"]'); assert.ok((await m.evaluate(() => window.__chain.ch.slot.chain.map(b => b.effect))).includes('EQUALISER'));
    await m.tap('#saveChain'); assert.strictEqual(await m.evaluate(() => window.__chain.lib.list().length), 1);
    await noOverflow(m, 'chain.html after edits');
    await m.screenshot({ path: OUT + '/phone.png', fullPage: true });
    for (const u of ['forge.html', 'index.html', 'share.html', 'build.html']) { await m.goto(B + u); await m.waitForTimeout(400); await noOverflow(m, u); }
  });
  await step('no page errors anywhere', async () => { assert.deepStrictEqual(errors, []); });

  await browser.close(); server.close();
  const bad = results.filter(r => r[0] === '✗');
  for (const r of results) console.log(r[0] + '  ' + r[1] + (r[2] ? '\n     ' + r[2] : ''));
  console.log(`\n${bad.length ? bad.length + ' of ' + results.length + ' FAILED' : 'all ' + results.length + ' passed'} · screenshots in ${OUT}`);
  process.exit(bad.length ? 1 : 0);
})();
