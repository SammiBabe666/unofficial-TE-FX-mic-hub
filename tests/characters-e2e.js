/* Vocal Character Library · end-to-end in real Chrome
 * node tests/characters-e2e.js   (needs playwright-core and Chrome; screenshots go to $E2E_OUT or /tmp/e2e-characters)
 */
'use strict';
const path = require('path'), http = require('http'), fs = require('fs'), assert = require('assert');
let pw; try { pw = require('playwright-core'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const ROOT = path.join(__dirname, '..'), OUT = process.env.E2E_OUT || '/tmp/e2e-characters';
fs.mkdirSync(OUT, { recursive: true });
const F = require(path.join(ROOT, 'forge/forge-core.js')), A = require(path.join(ROOT, 'assistant/assistant-core.js'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.zip': 'application/zip', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); } };
const noOverflow = async (page, label) => { const o = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(o[0] <= o[1] + 1, `${label}: ${o[0]}px wide in ${o[1]}px`); };
const saved = async (page, fn) => { const [d] = await Promise.all([page.waitForEvent('download'), fn()]); const p = await d.path(); return { name: d.suggestedFilename(), bytes: new Uint8Array(fs.readFileSync(p)) }; };

server.listen(0, async () => {
  const URL = `http://localhost:${server.address().port}/`;
  const browser = await pw.chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1360, height: 900 } });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|countapi|goatcounter|ERR_/.test(m.text())) errors.push(m.text()); });
  const go = async h => { await page.goto(URL + 'characters.html' + h); await page.waitForTimeout(250); };

  await step('library shows 5 families and 20 character cards', async () => {
    await go('');
    assert.strictEqual(await page.locator('.fam').count(), 5);
    assert.strictEqual(await page.locator('.card').count(), 20);
    assert.ok((await page.textContent('#count')).includes('80 presets'));
    await page.screenshot({ path: OUT + '/library.png' });
  });
  await step('search and filters (family, genre, personality, difficulty)', async () => {
    await page.fill('#fq', 'ghost'); await page.waitForTimeout(80);
    assert.strictEqual(await page.locator('.card').count(), 1);
    await page.fill('#fq', ''); await page.selectOption('#ffam', 'synthetic'); assert.strictEqual(await page.locator('.card').count(), 4);
    await page.selectOption('#fdif', 'advanced'); assert.strictEqual(await page.locator('.card').count(), 1);
    await page.selectOption('#ffam', ''); await page.selectOption('#fdif', ''); await page.selectOption('#fgen', 'witch house'); assert.ok(await page.locator('.card').count() >= 2);
    await page.selectOption('#fgen', ''); await page.selectOption('#ftr', 'metallic'); assert.ok(await page.locator('.card').count() >= 1);
    await page.selectOption('#ftr', '');
  });
  await step('favourites persist across reloads and filter', async () => {
    await page.click('[data-fav="oracle"]'); await page.click('[data-fav="mc"]');
    await page.reload(); await page.waitForTimeout(200);
    assert.strictEqual(await page.getAttribute('[data-fav="oracle"]', 'aria-pressed'), 'true');
    await page.click('#ffav'); assert.strictEqual(await page.locator('.card').count(), 2); await page.click('#ffav');
  });
  await step('every profile opens, validates, and has its sections', async () => {
    const ids = await page.evaluate(() => NDVoice.characters.map(c => c.id));
    for (const id of ids) {
      await go('#/c/' + id);
      assert.strictEqual(await page.locator('.slot').count(), 4, id);
      assert.ok((await page.textContent('#valid')).includes('passes'), id);
      for (const s of ['#editor', '#tech', '#perf', '#samples']) assert.ok(await page.locator(s).count(), id + s);
    }
    await go('#/c/oracle'); await page.screenshot({ path: OUT + '/profile.png' });
  });
  await step('recently opened appears in the library', async () => {
    await go('#/'); assert.ok(await page.locator('#recent a').count() >= 3);
  });
  await step('personality editor: sliders change the preset, preview stays a check (no JSON dump)', async () => {
    await go('#/c/glitch');
    await page.click('[data-act="customize"]');
    const before = await page.evaluate(() => JSON.stringify(document.querySelector('#slots').textContent));
    await page.evaluate(() => { const r = document.getElementById('s-intensity'); r.value = 95; r.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('[data-set="space"][data-v="cavernous"]'); await page.click('[data-set="texture"][data-v="metallic"]');
    await page.evaluate(() => { const r = document.getElementById('s-aggression'); r.value = -80; r.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForTimeout(150);
    assert.ok((await page.textContent('#prevb')).includes('valid'));
    assert.ok(await page.locator('#prevb .changes li').count() > 5);
    assert.strictEqual(await page.locator('#prevb pre').count(), 0, 'no config dump');
    assert.notStrictEqual(await page.evaluate(() => JSON.stringify(document.querySelector('#slots').textContent)), before);
    const ok = await page.evaluate(() => NDForge.validate(NDVoice.configText({ presets: [] }) || '').ok === false);
    assert.ok(ok);
    await (await page.$('#editor')).screenshot({ path: OUT + '/editor.png' });
  });
  await step('download configuration matches the edits and validates', async () => {
    await page.click('.kv [data-snd="0"]');
    const f = await saved(page, () => page.click('[data-act="config"]'));
    const text = new TextDecoder().decode(f.bytes), v = F.validate(text);
    assert.ok(v.ok, JSON.stringify(v.errors)); assert.ok(!('samples' in JSON.parse(text)));
    assert.ok(JSON.parse(text).presets.some(p => p.list.some(b => b.effect === 'RING')));
  });
  await step('restore original', async () => {
    await page.click('[data-act="restore"]'); await page.waitForTimeout(100);
    assert.ok((await page.textContent('#prevb')).includes('no edits'));
  });
  await step('evolution stages change the presets and the guide', async () => {
    await go('#/c/vessel');
    const o = await page.textContent('#techb');
    await page.click('[data-stage="transcendence"]'); await page.waitForTimeout(100);
    assert.notStrictEqual(await page.textContent('#techb'), o);
    assert.ok((await page.textContent('#stagenote')).includes('transcendence'));
    assert.ok((await page.textContent('#perfb')).toLowerCase().includes('transcendence'));
  });
  await step('character package with signature sounds: config + 1–4.wav + fx + ndvoice + art', async () => {
    await go('#/c/hollow');
    const f = await saved(page, () => page.click('[data-act="package"]'));
    const z = A.readZip(f.bytes), names = z.map(e => e.path);
    for (const n of ['config.json', '1.wav', '4.wav', 'fx/01-empty.json', 'the-hollow.ndvoice.json', 'artwork.svg', 'README.txt']) assert.ok(names.some(p => p.endsWith('/' + n)), n);
    const cfg = new TextDecoder().decode(await z.find(e => e.path.endsWith('config.json')).bytes());
    const wavs = await Promise.all([1, 2, 3, 4].map(async i => { const b = await z.find(e => e.path.endsWith(`/${i}.wav`)).bytes(); return { name: i + '.wav', bytes: b.length, info: F.parseWav(b) }; }));
    assert.ok(F.validate(cfg, { wavs }).ok);
  });
  await step('single preset download is a single effect', async () => {
    const f = await saved(page, () => page.click('[data-preset="1"]'));
    const j = JSON.parse(new TextDecoder().decode(f.bytes)); assert.strictEqual(j.name, 'THE WELL'); assert.ok(Array.isArray(j.list));
  });
  await step('signature sound player is labelled generated, and the audio file loads', async () => {
    await page.evaluate(() => { document.getElementById('samples').open = true; });
    const t = await page.textContent('#samplesb'); assert.ok(/generated in code/.test(t) && /not a recording/.test(t));
    const src = await page.getAttribute('#samplesb audio', 'src'); const r = await page.request.get(URL + src); assert.strictEqual(r.status(), 200);
  });
  await step('installation assistant receives the character', async () => {
    await go('#/c/operator');
    await page.click('[data-act="assist"]'); await page.waitForURL(/assist=handoff/); await page.waitForTimeout(1500);
    const txt = await page.textContent('body');
    assert.ok(/Vocal Character Library|the operator/i.test(txt), 'handoff shown');
    await page.screenshot({ path: OUT + '/assistant.png' });
  });
  await step('open in fx forge hands the config over', async () => {
    await go('#/c/android'); await page.click('[data-act="forge"]'); await page.waitForURL(/forge\.html/); await page.waitForTimeout(800);
    assert.ok(/vocal character|THE ANDROID|android/i.test(await page.textContent('body')));
  });
  await step('mashup: named example builds, shows rules, saves', async () => {
    await go('#/mashup'); await page.click('[data-ex="angel|glitch"]'); await page.waitForTimeout(150);
    assert.ok((await page.textContent('#mxout')).includes('Broken Divinity'));
    assert.ok(await page.locator('.rules li').count() > 0);
    await page.selectOption('#mxa', 'oracle'); await page.selectOption('#mxb', 'oracle'); await page.click('#mxgo');
    assert.ok(await page.locator('.refuse').count() === 1, 'self-mashup refused');
    await page.click('.refuse [data-ex]'); assert.strictEqual(await page.locator('.refuse').count(), 0);
    await page.selectOption('#mxa', 'ghost'); await page.selectOption('#mxb', 'machine'); await page.click('#mxgo');
    await page.click('#mxsave'); await page.waitForURL(/#\/u\//); await page.waitForTimeout(200);
    assert.ok((await page.textContent('#pname')).includes('Digital Haunting'));
  });
  await step('save a variation, see it in my characters, rename, duplicate, delete', async () => {
    await go('#/c/diva'); await page.click('[data-act="customize"]'); await page.click('[data-set="space"][data-v="vast"]'); await page.locator('[data-act="save"]').first().click();
    await page.waitForURL(/#\/u\//); await page.waitForTimeout(200);
    await go('#/mine');
    assert.ok(await page.locator('.myrow').count() >= 2);
    const uid = await page.locator('.myrow', { hasText: 'Diva' }).first().getAttribute('data-uid'), row = page.locator(`.myrow[data-uid="${uid}"]`);
    await row.locator('[data-m="rename"]').click(); await row.locator('input').fill('Stage Diva'); await row.locator('input').press('Enter'); await page.waitForTimeout(250);
    assert.ok((await page.textContent('#mylist')).includes('Stage Diva'));
    const n = await page.locator('.myrow').count();
    await page.locator('.myrow', { hasText: 'Stage Diva' }).first().locator('[data-m="dup"]').click(); await page.waitForTimeout(250);
    assert.strictEqual(await page.locator('.myrow').count(), n + 1);
    const del = page.locator('.myrow', { hasText: 'copy' }).first().locator('[data-m="del"]'); await del.click(); await del.click(); await page.waitForTimeout(250);
    assert.strictEqual(await page.locator('.myrow').count(), n);
    await page.reload(); await page.waitForTimeout(300); assert.strictEqual(await page.locator('.myrow').count(), n, 'persists');
  });
  let backup;
  await step('export all (JSON backup) and re-import it', async () => {
    const f = await saved(page, () => page.click('#mexp'));
    backup = f; const j = JSON.parse(new TextDecoder().decode(f.bytes)); assert.strictEqual(j.format, 'nd-vocal-character-collection');
    const before = await page.locator('.myrow').count();
    const p = path.join(OUT, 'backup.json'); fs.writeFileSync(p, f.bytes);
    await page.setInputFiles('#impfile', p); await page.waitForTimeout(500);
    assert.strictEqual(await page.locator('.myrow').count(), before * 2);
    const z = await saved(page, () => page.click('#mzip')); assert.ok(A.readZip(z.bytes).some(e => e.path.endsWith('config.json')));
  });
  await step('import rejects a broken file with a message', async () => {
    const p = path.join(OUT, 'broken.ndvoice.json'); fs.writeFileSync(p, '{"format":"nd-vocal-character","schemaVersion":1,"presets":[]}');
    const before = await page.locator('.myrow').count();
    await page.setInputFiles('#impfile', p); await page.waitForTimeout(400);
    assert.strictEqual(await page.locator('.myrow').count(), before);
  });
  await step('creator: pick four presets, save, open', async () => {
    await go('#/create?from=coven');
    await page.fill('#crn', 'The Night Choir');
    await page.selectOption('[data-pick="3"]', 'angel:3');
    assert.ok((await page.textContent('#crst')).includes('passes'));
    await page.click('#crsave'); await page.waitForURL(/#\/u\//); await page.waitForTimeout(200);
    assert.ok((await page.textContent('#pname')).includes('The Night Choir'));
    assert.ok((await page.textContent('#slots')).includes('SERAPH'));
  });
  let link;
  await step('share: QR card renders, link opens the same character elsewhere', async () => {
    await go('#/c/seer'); await page.click('[data-act="customize"]'); await page.click('[data-set="movement"][data-v="glitchy"]'); await page.click('[data-act="share"]');
    await page.waitForFunction(() => document.getElementById('qrimg') && document.getElementById('qrimg').naturalWidth > 0, null, { timeout: 8000 });
    link = await page.textContent('#lnk'); assert.ok(/#voice=1\./.test(link));
    const png = await saved(page, () => page.click('#sh-png')); fs.writeFileSync(OUT + '/share-card.png', png.bytes);
    const cfgHere = await page.evaluate(() => document.querySelector('#techb').textContent);
    const p2 = await ctx.newPage(); await p2.goto(link.replace(/^https:\/\/[^/]+\/[^/]+\//, URL)); await p2.waitForTimeout(400);
    assert.ok(/#\/shared/.test(p2.url())); assert.strictEqual(await p2.evaluate(() => document.querySelector('#techb').textContent), cfgHere);
    await p2.close(); await page.keyboard.press('Escape');
  });
  await step('downloads view: family and library zips', async () => {
    await go('#/downloads');
    const f = await saved(page, () => page.click('[data-dlfam="transmission"][data-snd="1"]'));
    const z = A.readZip(f.bytes); assert.strictEqual(z.filter(e => e.path.endsWith('config.json')).length, 4); assert.strictEqual(z.filter(e => /\/[1-4]\.wav$/.test(e.path)).length, 16);
    const all = await saved(page, () => page.click('#dlall')); assert.strictEqual(A.readZip(all.bytes).filter(e => e.path.endsWith('config.json')).length, 20);
  });
  await step('hub download-all includes the library (collections served locally)', async () => {
    const fake = F.zip([['PACK/config.json', new TextEncoder().encode('{}')]]);
    await page.route(/^https:\/\/(?!localhost)/, r => r.request().url().endsWith('.zip') ? r.fulfill({ status: 200, body: Buffer.from(fake), contentType: 'application/zip' }) : r.fulfill({ status: 200, body: '{}', contentType: 'application/json' }));
    await page.goto(URL + 'index.html'); await page.waitForTimeout(400);
    const f = await saved(page, () => page.locator('[data-dlall]').first().click());
    const z = A.readZip(f.bytes);
    assert.strictEqual(z.filter(e => /^VOCAL CHARACTER LIBRARY\/.*config\.json$/.test(e.path)).length, 20);
    assert.strictEqual(z.filter(e => /^VOCAL CHARACTER LIBRARY\/.*\/1\.wav$/.test(e.path)).length, 20);
    const readme = new TextDecoder().decode(await z.find(e => e.path === 'README.txt').bytes()); assert.ok(/VOCAL CHARACTER LIBRARY/.test(readme));
    await page.unroute(/^https:\/\/(?!localhost)/);
    assert.ok(await page.locator('a[href="characters.html"]').count() >= 2);
  });
  await step('academy shows the vocal characters category', async () => {
    await page.goto(URL + 'academy.html#/c/chars'); await page.waitForTimeout(400);
    assert.ok(/Vocal Characters/.test(await page.textContent('body')));
    assert.ok(await page.locator('a[href*="chars-ethereal"]').count() >= 1);
  });
  await step('mobile: every view fits 390 px with no horizontal overflow', async () => {
    const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    m.on('pageerror', e => errors.push('mobile: ' + e.message));
    for (const h of ['', '#/c/numbers-station', '#/mashup', '#/create', '#/mine', '#/downloads']) {
      await m.goto(URL + 'characters.html' + h); await m.waitForTimeout(300);
      if (h === '#/c/numbers-station') { await m.evaluate(() => ['editor', 'tech', 'perf', 'samples'].forEach(id => document.getElementById(id).open = true)); await m.waitForTimeout(100); }
      await noOverflow(m, h || 'library');
      await m.screenshot({ path: `${OUT}/mobile-${(h.replace(/[#/]/g, '') || 'library')}.png`, fullPage: h === '#/c/numbers-station' });
    }
    await m.goto(URL + 'characters.html#/c/oracle'); await m.waitForTimeout(200);
    const box = await m.locator('#s-intensity').boundingBox(); assert.ok(box.height >= 30, 'touch-sized slider');
    await m.close();
  });
  await step('no page errors', async () => { assert.deepStrictEqual(errors, [], errors.join(' | ')); });

  await browser.close(); server.close();
  const bad = results.filter(r => r[0] !== '✓');
  for (const r of results) console.log(r[0] + '  ' + r[1] + (r[2] ? '\n     ' + r[2] : ''));
  console.log(bad.length ? `\n${bad.length} of ${results.length} failed · screenshots in ${OUT}` : `\nall ${results.length} passed · screenshots in ${OUT}`);
  process.exit(bad.length ? 1 : 0);
});
