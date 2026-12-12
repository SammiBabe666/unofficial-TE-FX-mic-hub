/* MY WORKSHOP + FX STABILITY GUARD · end-to-end test in real Chrome (desktop and phone sizes)
 * run: node tests/workshop-e2e.js   (needs playwright-core and Chrome; serves the repo on localhost)
 * Proves the workshop page, the save dialog in the tools, the editors' hand-offs, backups and the
 * guard's gates work in a browser. It does NOT prove how anything sounds on an EP-2350.
 */
'use strict';
const path = require('path'), http = require('http'), fs = require('fs'), assert = require('assert');
let pw; try { pw = require('playwright-core'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const ROOT = path.join(__dirname, '..'), OUT = process.env.E2E_OUT || '/tmp/e2e-workshop';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  // the hub's collection sounds live in the collections' own repos (served from fx.noladrift.com); stand in a local mic-ready wav
  if (/\.wav$/i.test(p) && !fs.existsSync(p)) p = path.join(ROOT, 'characters/sounds/mic-ready/oracle/2.wav');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, (e.message || String(e)).split('\n')[0]]); } };
const B = 'http://localhost:8767/';
const okDialog = async p => { await p.waitForSelector('.ndg-modal [data-v="ok"]'); await p.click('.ndg-modal [data-v="ok"]'); };

(async () => {
  await new Promise(ok => server.listen(8767, ok));
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
  const browser = await pw.chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await ctx.route(/googletagmanager|countapi|goatcounter|fonts\.g|simpleicons/, r => r.abort());
  const newPage = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(p.url() + ': ' + e.message)); p.on('dialog', d => d.accept()); return p; };
  const page = await newPage();
  const all = () => page.evaluate(() => NDWorkshop.store.list());
  const noOverflow = async (p, label) => { const o = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth })); assert.ok(o.w <= o.v + 1, `${label}: ${o.w}px wide in a ${o.v}px viewport`); };

  await step('workshop opens: storage notice, empty states, the library and the guard rules', async () => {
    await page.goto(B + 'workshop.html'); await page.waitForSelector('#libList .li');
    assert.match(await page.textContent('#device'), /this device only/);
    assert.match(await page.textContent('#recentList'), /nothing yet/);
    assert.ok((await page.$$('#libList .li')).length >= 24, 'library presets listed');
    assert.ok((await page.$$('#grules tbody tr')).length >= 30, 'every rule is documented on the page');
    assert.ok(await page.$('a.ws-link[aria-current="page"]'), 'my workshop is in the navigation');
  });
  await step('duplicate & modify a Nola Drift preset: new identity, original credited, original unchanged', async () => {
    await page.click('[data-dupfx="nola0f0"]'); await okDialog(page);
    await page.waitForSelector('#drawer:not([hidden]) .editor');
    const l = await all(); assert.strictEqual(l.length, 1); assert.strictEqual(l[0].kind, 'preset');
    assert.strictEqual(l[0].source.original.id, 'nola0f0'); assert.strictEqual(l[0].versions[0].label, 'original copy');
    const cat = await page.evaluate(async () => { const t = await (await fetch('build.html')).text(); return JSON.parse(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/.exec(t)[1]).fx.find(f => f.id === 'nola0f0').preset; });
    assert.deepStrictEqual(l[0].payload.preset.list, cat.list, 'starts as an exact copy');
  });
  await step('live validation: pushing the echo past its limit turns the guard to blocked; saving keeps it a draft', async () => {
    const row = await page.$$eval('[data-p]', els => els.map(e => e.dataset.p)); const echo = row.find(r => /\|echo$/.test(r)); assert.ok(echo, 'echo slider');
    await page.$eval(`[data-p="${echo}"]`, e => { e.value = '1'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.match(await page.textContent('#liveGuard'), /blocked/i);
    assert.match(await page.textContent('#liveGuard'), /uncontrolled feedback/);
    await page.click('[data-a="savepreset"]'); await page.waitForTimeout(300);
    const c = (await all())[0]; assert.strictEqual(c.compat.outcome, 'blocked'); assert.strictEqual(c.status, 'draft'); assert.strictEqual(c.payload.preset.list[2].echo, 1);
  });
  await step('the guard refuses to export or install a blocked creation, in any profile', async () => {
    await page.click('[data-tab="overview"]'); await page.evaluate(() => NDGuard.setProfile('experimental'));
    await page.click('[data-a="install"]'); await page.waitForSelector('.ndg-modal');
    assert.match(await page.textContent('.ndg-modal'), /blocked/); await page.click('.ndg-modal [data-v="close"]');
    assert.ok(page.url().includes('workshop.html'), 'stayed on the page');
    await page.evaluate(() => NDGuard.setProfile('safe'));
  });
  await step('repair automatically: before/after list, applied only when accepted, previous state kept', async () => {
    await page.click('#dbody [data-ndg-repair]'); await page.waitForSelector('.ndg-modal .ndg-diff');
    assert.match(await page.textContent('.ndg-modal'), /echo/); await page.click('.ndg-modal [data-v="go"]'); await page.waitForTimeout(400);
    const c = (await all())[0]; assert.strictEqual(c.compat.outcome, 'pass'); assert.ok(c.payload.preset.list[2].echo <= 0.6); assert.ok(c.versions.length >= 3);
  });
  await step('version history: compare shows the change, restore brings it back', async () => {
    await page.click('[data-tab="versions"]');
    const ids = await page.$$eval('[data-vcmp]', els => els.map(e => e.dataset.vcmp));
    await page.click(`[data-vcmp="${ids[ids.length - 1]}"]`); assert.match(await page.textContent('#vdiff'), /echo/);
    await page.click(`[data-vres="${ids[ids.length - 1]}"]`); await page.click('.ndg-modal [data-v="go"]'); await page.waitForTimeout(400);
    const c = (await all())[0]; assert.strictEqual(c.payload.preset.list[2].echo, 0.35, 'the original copy is back');
    await page.click('[data-a="close"]');
  });
  await step('favourites: star a preset, a sound and a creation; filter and sort', async () => {
    await page.click('#libList [data-fav^="preset|nola0f1"]');
    await page.click('[data-lt="sounds"]'); await page.waitForSelector('#libList [data-fav^="sound|"]'); await page.click('#libList [data-fav^="sound|"]');
    await page.click('#cards [data-fc]'); await page.waitForTimeout(300);
    assert.strictEqual((await page.$$('#favList .fav')).length, 3);
    await page.click('[data-ft="sound"]'); assert.strictEqual((await page.$$('#favList .fav')).length, 1);
    await page.click('[data-ft=""]'); await page.selectOption('#fsort', 'name'); assert.strictEqual((await page.$$('#favList .fav')).length, 3);
  });
  await step('search and filter my creations', async () => {
    await page.evaluate(() => NDWorkshop.store.save({ kind: 'fx-config', name: 'industrial grinder', category: 'industrial', payload: { config: { name: 'G', presets: [0, 1, 2, 3].map(i => ({ pos: i, name: 'G' + i, list: [{ effect: 'SAMPLE' }, { effect: 'DIST', amount: 10, mix: 0.4 }], trigger: { row: 0 } })) } } }));
    await page.waitForFunction(() => document.querySelectorAll('#cards .card').length === 2);
    await page.fill('#q', 'grinder'); assert.strictEqual((await page.$$('#cards .card')).length, 1);
    await page.fill('#q', 'DIST'); assert.strictEqual((await page.$$('#cards .card')).length, 1, 'search reaches the effects inside');
    await page.fill('#q', ''); await page.selectOption('#fkind', 'preset'); assert.strictEqual((await page.$$('#cards .card')).length, 1);
    await page.selectOption('#fkind', ''); await page.selectOption('#fstat', 'fav'); assert.strictEqual((await page.$$('#cards .card')).length, 1);
    await page.selectOption('#fstat', ''); assert.strictEqual((await page.$$('#recentList .card')).length, 2, 'recent updates on save');
  });
  await step('collections: create, add from the library, build a pack checked by the guard', async () => {
    await page.click('[data-lt="presets"]'); await page.waitForSelector('#libList [data-addm^="preset|nola0f2"]');
    await page.click('#libList [data-addm^="preset|nola0f2"]'); await page.click('.ndg-modal [data-v="__new"]'); await page.waitForSelector('#p2'); await page.fill('#p2', 'midnight set'); await okDialog(page); await page.waitForTimeout(300);
    const coll = (await all()).find(c => c.kind === 'collection'); assert.ok(coll && coll.payload.members.length === 1);
    await page.evaluate(id => location.hash = 'c=' + id, coll.id); await page.waitForSelector('#drawer:not([hidden])');
    await page.click('[data-a="buildpack"]'); await page.waitForSelector('.ndg-modal .ndg-panel');
    assert.match(await page.textContent('.ndg-modal'), /stable/i); await page.click('.ndg-modal [data-v="save"]'); await page.waitForTimeout(400);
    const pack = (await all()).find(c => c.source && c.source.ref === coll.id); assert.ok(pack && pack.kind === 'fx-config' && pack.compat.outcome === 'pass');
    await page.click('[data-a="close"]');
  });
  let backup;
  await step('export all, delete with confirmation, undo from the local backup', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="exportall"]')]);
    backup = path.join(OUT, 'backup.ndworkshop.json'); await dl.saveAs(backup);
    const j = JSON.parse(fs.readFileSync(backup, 'utf8')); assert.strictEqual(j.format, 'nd-workshop'); assert.ok(j.creations.length >= 4);
    const n = (await all()).length, id = (await all())[0].id;
    await page.click(`#cards [data-delc="${id}"]`); await page.waitForSelector('.ndg-modal'); assert.match(await page.textContent('.ndg-modal'), /local backup/);
    await page.click('.ndg-modal [data-v="go"]'); await page.waitForTimeout(300); assert.strictEqual((await all()).length, n - 1);
    await page.click('#undoBtn'); await page.click('.ndg-modal [data-v="go"]'); await page.waitForTimeout(300); assert.strictEqual((await all()).length, n);
  });
  await step('import: a backup with a forged "stable" label and a malformed entry is revalidated and reported', async () => {
    const j = JSON.parse(fs.readFileSync(backup, 'utf8'));
    j.creations.push({ kind: 'fx-config', name: 'forged', status: 'finished', compat: { outcome: 'pass' }, payload: { config: { name: 'F', presets: [0, 1, 2, 3].map(i => ({ pos: i, name: 'F', list: [{ effect: 'SAMPLE' }, { effect: 'REVERB', time: 0.95, 'wet-level': 0.6 }], trigger: { row: 0 } })) } } }, { kind: 'nonsense' });
    const f = path.join(OUT, 'import.ndworkshop.json'); fs.writeFileSync(f, JSON.stringify(j));
    await page.click('#backup [data-a="import"]'); await page.setInputFiles('#impfile', f); await page.waitForSelector('.ndg-modal');
    assert.match(await page.textContent('.ndg-modal'), /1 left out/); assert.match(await page.textContent('.ndg-modal'), /1 blocked/);
    await page.click('.ndg-modal [data-v="skip"]'); await page.waitForTimeout(400);
    const forged = (await all()).find(c => c.name === 'forged'); assert.strictEqual(forged.compat.outcome, 'blocked'); assert.strictEqual(forged.status, 'draft');
  });
  await step('restore from a backup file replaces the workshop (after a local backup)', async () => {
    await page.click('#backup [data-a="restore"]'); await page.setInputFiles('#impfile', backup); await page.waitForSelector('.ndg-modal [data-v="replace"]');
    await page.click('.ndg-modal [data-v="replace"]'); await page.waitForTimeout(400);
    assert.strictEqual((await all()).length, JSON.parse(fs.readFileSync(backup, 'utf8')).creations.length);
    assert.match(await page.textContent('#undoBtn'), /before restoring/);
  });

  // ---- tools
  await step('forge: ✦ save to my workshop, then open it back in the forge from the workshop', async () => {
    const f = await newPage(); await f.goto(B + 'forge.html'); await f.waitForSelector('#tows');
    await f.selectOption('#tpl', { index: 2 }).catch(() => {}); await f.waitForTimeout(300);
    await f.click('#tows'); await f.waitForSelector('#ndw-name'); await f.fill('#ndw-name', 'forge test pack'); await f.click('.ndw-modal [data-x="save"]');
    await f.waitForSelector('.ndw-ok'); assert.match(await f.textContent('.ndw-ok'), /forge test pack/);
    assert.ok(await f.$('#guardp .ndg-badge'), 'the forge shows the live stability status');
    await f.close();
    await page.goto(B + 'workshop.html'); await page.waitForSelector('#cards .card');
    const c = (await all()).find(x => x.name === 'forge test pack'); assert.ok(c && c.kind === 'fx-config' && c.payload.forge, 'lossless forge build stored');
    await page.click(`#cards [data-edit="${c.id}"]`); await page.waitForURL(/forge\.html/); await page.waitForTimeout(800);
    assert.match(await page.textContent('body'), /forge backup: forge test pack/);
  });
  await step('forge: exporting a pack still works and passes the guard silently', async () => {
    const f = await newPage(); await f.goto(B + 'forge.html'); await f.waitForSelector('#buildzip');
    const [dl] = await Promise.all([f.waitForEvent('download', { timeout: 8000 }), f.click('#dljson')]);
    const t = fs.readFileSync(await dl.path(), 'utf8'); assert.ok(JSON.parse(t).presets.length === 4); await f.close();
  });
  await step('ND FX Maker: a pack still downloads (no trigger field, like every published pack) and saves to the workshop', async () => {
    const x = await newPage(); await x.goto(B + 'build.html'); await x.waitForFunction(() => window.__builder);
    await x.selectOption('#start', { index: 1 }); await x.fill('#pname', 'FXM TEST'); await x.waitForTimeout(300);
    assert.match(await x.textContent('#notes'), /stable/i, 'the guard badge shows stable');
    const [dl] = await Promise.all([x.waitForEvent('download', { timeout: 20000 }), x.click('#dl')]);
    assert.ok(/\.zip$/.test(dl.suggestedFilename()));
    await x.click('#tows'); await x.waitForSelector('#ndw-name'); await x.click('.ndw-modal [data-x="save"]'); await x.waitForSelector('.ndw-ok'); await x.close();
    await page.goto(B + 'workshop.html'); await page.waitForSelector('#cards .card');
    const c = (await all()).find(y => y.source && y.source.tool === 'fxmaker'); assert.ok(c && c.compat.outcome === 'pass' && c.payload.fxmaker && c.payload.sounds.length === 4);
  });
  await step('signal chain designer: save a chain, reopen it from the workshop through the import preview', async () => {
    const c = await newPage(); await c.goto(B + 'chain.html'); await c.waitForSelector('[data-x="workshop"]');
    await c.click('[data-x="workshop"]'); await c.waitForSelector('#ndw-name'); await c.click('.ndw-modal [data-x="save"]'); await c.waitForSelector('.ndw-ok');
    assert.ok(await c.$('#compatb .ndg-badge'), 'the designer shows the guard'); await c.close();
    await page.goto(B + 'workshop.html'); await page.waitForSelector('#cards .card');
    const ch = (await all()).find(x => x.kind === 'signal-chain'); assert.ok(ch && ch.payload.chain.modules.length);
    await page.click(`#cards [data-edit="${ch.id}"]`); await page.waitForURL(/chain\.html/); await page.waitForTimeout(800);
    assert.match(await page.textContent('body'), /ready to import/);
  });
  await step('vocal character library: save a character to the workshop', async () => {
    const v = await newPage(); await v.goto(B + 'characters.html#/c/oracle'); await v.waitForSelector('[data-act="workshop"]');
    await v.click('[data-act="workshop"]'); await v.waitForSelector('#ndw-name'); await v.click('.ndw-modal [data-x="save"]'); await v.waitForSelector('.ndw-ok'); await v.close();
    await page.goto(B + 'workshop.html'); await page.waitForSelector('#cards .card');
    const c = (await all()).find(x => x.kind === 'character'); assert.ok(c && c.compat.outcome === 'pass' && c.source.original.id === 'oracle');
  });
  await step('the guard on the assistant: a blocked pack is refused at the hand-off', async () => {
    const res = await page.evaluate(async () => { try { await NDHandoff.put({ source: 'forge', name: 'x', files: [{ name: 'config.json', bytes: new TextEncoder().encode(JSON.stringify({ name: 'X', presets: [0, 1, 2, 3].map(i => ({ pos: i, name: 'A', list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.95 }], trigger: { row: 0 } })) })) }] }); return 'stored'; } catch (e) { return e.message; } });
    assert.match(res, /blocked/);
  });
  await step('no page errors on any tool page', async () => {
    for (const p of ['index.html', 'build.html', 'share.html', 'recovery.html', 'sample-forge.html']) { const x = await newPage(); await x.goto(B + p); await x.waitForTimeout(700); await x.close(); }
    assert.deepStrictEqual(errors, []);
  });
  await page.screenshot({ path: OUT + '/desktop.png' });

  // ---- phone
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await phone.route(/googletagmanager|countapi|goatcounter|fonts\.g|simpleicons/, r => r.abort());
  const m = await phone.newPage(); m.on('pageerror', e => errors.push('phone: ' + e.message));
  await step('phone: workshop has no horizontal overflow, touch-sized controls, menu works', async () => {
    await m.goto(B + 'workshop.html'); await m.waitForSelector('#libList .li');
    await m.evaluate(() => NDWorkshop.store.save({ kind: 'preset', name: 'a preset with a really quite long name for a phone screen', payload: { preset: { name: 'P', list: [{ effect: 'SAMPLE' }, { effect: 'DELAY', echo: 0.4 }], trigger: { row: 0 } } } }));
    await m.waitForSelector('#cards .card'); await noOverflow(m, 'workshop');
    const small = await m.$$eval('#cards .card button, .qa, #favorites .chip', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 36; }).length);
    assert.strictEqual(small, 0, 'every control is at least 36px tall');
    await m.tap('.navtoggle'); assert.ok(await m.isVisible('#topnav a[href="forge.html"]'));
    await m.screenshot({ path: OUT + '/phone.png', fullPage: false });
  });
  await step('phone: a creation page (drawer) fits, saves, and the save confirmation shows', async () => {
    const id = (await m.evaluate(() => NDWorkshop.store.list()))[0].id;
    await m.evaluate(i => location.hash = 'c=' + i, id); await m.waitForSelector('#drawer:not([hidden])');
    await noOverflow(m, 'drawer'); await m.click('[data-tab="edit"]'); await noOverflow(m, 'editor');
    await m.click('[data-tab="overview"]'); await m.fill('#eDesc', 'played it on the bus home'); await m.click('[data-a="savemeta"]');
    await m.waitForSelector('.toast.show'); assert.match(await m.textContent('.toast'), /saved/);
    await m.screenshot({ path: OUT + '/phone-drawer.png' });
  });
  await step('phone: export works', async () => {
    const [dl] = await Promise.all([m.waitForEvent('download', { timeout: 8000 }), m.evaluate(() => document.querySelector('[data-a="close"]').click()).then(() => m.click('[data-a="exportall"]'))]);
    assert.ok(JSON.parse(fs.readFileSync(await dl.path(), 'utf8')).creations.length === 1);
  });

  await browser.close(); server.close();
  for (const r of results) console.log(r[0] + ' ' + r[1] + (r[2] ? '\n    ' + r[2] : ''));
  const failed = results.filter(r => r[0] === '✗').length;
  console.log(`\n${results.length - failed} of ${results.length} passed · screenshots in ${OUT}`);
  if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  process.exit(failed || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
