/* USB DIRECT INSTALL · end-to-end test in real Chrome
 * run: node tests/browser-e2e.js   (needs playwright-core and Chrome; serves the repo on localhost)
 *
 * The "fx-mic" here is a folder in Chrome's origin-private file system: a real
 * FileSystemDirectoryHandle with real createWritable(), standing in for the mounted drive.
 * It proves the page drives the File System Access API correctly. It does NOT prove the
 * EP-2350 accepts the files: see assistant/HARDWARE-TESTING.md for that.
 */
'use strict';
const path = require('path'), http = require('http'), fs = require('fs'), assert = require('assert');
let pw; try { pw = require('playwright-core'); } catch (_) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const ROOT = path.join(__dirname, '..'), OUT = process.env.E2E_OUT || '/tmp/e2e';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.zip': 'application/zip', '.wav': 'audio/wav', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});

// a fake picker that hands back a folder in the origin-private file system, pre-filled like a used mic
const MIC = `
  window.__micSetup = async (files) => {
    const root = await navigator.storage.getDirectory();
    try { await root.removeEntry('fx-mic disk', { recursive: true }); } catch (_) {}
    const d = await root.getDirectoryHandle('fx-mic disk', { create: true });
    for (const [n, text] of Object.entries(files || {})) { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(new TextEncoder().encode(text)); await w.close(); }
  };
  window.__micRead = async () => {
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('fx-mic disk');
    const out = {}; for await (const [n, h] of d.entries()) { const b = new Uint8Array(await (await h.getFile()).arrayBuffer()); let c = 0; for (const x of b) c = (c * 31 + x) >>> 0; out[n] = b.length + ':' + c; } return out;
  };
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('fx-mic disk');
`;

const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message.split('\n')[0]]); } };
const noOverflow = async (page, label) => {
  const o = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, v: innerWidth, a: (document.querySelector('.asst') || {}).scrollWidth || 0, aw: (document.querySelector('.asst') || {}).clientWidth || 0 }));
  assert.ok(o.w <= o.v + 1, `${label}: page ${o.w}px wide in a ${o.v}px viewport`);
  assert.ok(o.a <= o.aw + 1, `${label}: assistant ${o.a}px wide inside ${o.aw}px`);
};

(async () => {
  await new Promise(r => server.listen(8765, r));
  const base = 'http://localhost:8765/';
  const browser = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

  // ------------------------------------------------ desktop chrome: full usb direct install
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await ctx.addInitScript(MIC);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(base + 'index.html');
  await page.evaluate(async () => { localStorage.clear(); await window.__micSetup({ 'config.json': '{"name":"MY OLD SETUP","presets":[]}', '1.wav': 'not really a wav', 'notes.txt': 'keep me' }); });
  await page.reload();
  const app = page.locator('#asst-app');

  await step('easy install button sits below download all and opens usb direct install', async () => {
    const order = await page.evaluate(() => { const a = document.querySelector('[data-dlall]'), b = document.querySelector('[data-easyinstall]'); return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); });
    assert.ok(order);
    await page.click('[data-easyinstall]');
    await app.getByText('usb direct install', { exact: false }).first().waitFor();
    await app.getByRole('button', { name: 'connect my fx‑mic' }).waitFor();
  });
  await step('connect: picks the drive, recognises it, never claims more than "looks like"', async () => {
    await app.getByRole('button', { name: 'connect my fx‑mic' }).click();
    await app.getByText('looks like the fx‑mic disk').waitFor();
    await page.screenshot({ path: OUT + '/01-connect-desktop.png', fullPage: false, clip: await app.boundingBox() });
    await app.getByRole('button', { name: 'choose your pack →' }).click();
  });
  await step('pack: lo-fi / tape culture fetched from the hub into the page', async () => {
    await app.locator('[data-type="collection"]').click();
    await app.locator('[data-coll="lofi"]').click();
    await app.locator('[data-pack="tape-culture"]').click();
    await app.locator('[data-act="fetchpack"]').click();
    await app.locator('.a-loaded').waitFor({ timeout: 15000 });
    const t = await app.locator('.a-loaded').innerText();
    assert.ok(/config\.json/.test(t) && /4\.wav/.test(t), t);
    await app.getByRole('button', { name: 'inspect my fx‑mic →' }).click();
  });
  await step('inspect: lists what is on the drive and warns before replacing', async () => {
    await app.getByText('what\'s on your fx‑mic now').waitFor();
    const t = await app.innerText();
    assert.ok(/notes\.txt/.test(t) && /left alone/.test(t)); assert.ok(/installing replaces what's there/.test(t));
    await app.getByRole('button', { name: 'back up →' }).click();
  });
  await step('backup: zip generated, checked and downloaded before install can continue', async () => {
    assert.ok(await app.getByRole('button', { name: 'validate the pack →' }).isDisabled());
    const [dl] = await Promise.all([page.waitForEvent('download'), app.getByRole('button', { name: 'make my backup zip' }).click()]);
    assert.ok(/^fx-mic-backup-\d{4}-\d\d-\d\d_\d{6}\.zip$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    await dl.saveAs(OUT + '/' + dl.suggestedFilename());
    await app.getByText('backup made and checked').waitFor();
    await app.getByRole('button', { name: 'validate the pack →' }).click();
  });
  await step('validate: report with PASS / WARNING / ERROR and a status', async () => {
    await app.locator('.a-badges').waitFor();
    assert.ok(/COMPATIBLE|REVIEW/.test(await app.locator('.a-status').first().innerText()));
    await app.getByRole('button', { name: 'review →' }).click();
  });
  await step('review: shows every field and needs explicit approval', async () => {
    const t = (await app.locator('.a-review').innerText()).toLowerCase();
    for (const k of ['pack name', 'collection', 'device', 'files to install', 'files to replace', 'backup status', 'validation status']) assert.ok(t.includes(k), k);
    const btn = app.getByRole('button', { name: 'install to my fx‑mic' });
    assert.ok(await btn.isDisabled(), 'install enabled before approval');
    for (const cb of await app.locator('.a-check input[type=checkbox]').all()) await cb.check();
    assert.ok(await btn.isEnabled());
    await page.screenshot({ path: OUT + '/06-review-desktop.png', clip: await app.boundingBox() });
    await btn.click();
  });
  await step('install + eject: files written, read back, "your files are installed."', async () => {
    await app.getByText('your files are installed.').waitFor({ timeout: 15000 });
    const onDrive = await page.evaluate(() => window.__micRead());
    assert.deepStrictEqual(Object.keys(onDrive).sort(), ['1.wav', '2.wav', '3.wav', '4.wav', 'config.json', 'notes.txt']);
    assert.ok(onDrive['notes.txt'].startsWith('7:'), 'unrelated file kept');
    // byte-for-byte against the pack inside the hub's own zip
    const want = await page.evaluate(async () => {
      const u8 = new Uint8Array(await (await fetch('lofi/TAPE_CULTURE.zip')).arrayBuffer());
      const sets = await NDAssist.locate(NDAssist.readZip(u8)); const out = {};
      for (const f of await NDUsb.packFiles(sets[0])) { let c = 0; for (const x of f.bytes) c = (c * 31 + x) >>> 0; out[f.name] = f.bytes.length + ':' + c; } return out;
    });
    for (const n of Object.keys(want)) assert.strictEqual(onDrive[n], want[n], n);
    await page.screenshot({ path: OUT + '/08-eject-desktop.png', clip: await app.boundingBox() });
    await app.getByRole('button', { name: 'verify →' }).click();
  });
  await step('verify: compares the drive with the pack, hardware stays unverified', async () => {
    await app.getByRole('button', { name: 'check the drive' }).click();
    await app.getByText('FILES ON THE DRIVE MATCH THE PACK').waitFor();
    assert.ok(/hardware not verified/i.test(await app.innerText()));
    await app.getByRole('button', { name: 'finish →' }).click();
    await app.getByText('back to making music.').waitFor();
  });
  await step('restore: backup goes back, added files removed, notes.txt untouched', async () => {
    await page.click('[data-go="8"]').catch(() => {});
    await page.locator('.a-prog button[data-go="8"]').click();
    await app.getByRole('button', { name: 'restore my backup' }).click();
    await app.getByRole('button', { name: 'restore now' }).click();
    await app.getByText('your backup is back on the drive').waitFor();
    const d = await page.evaluate(() => window.__micRead());
    assert.deepStrictEqual(Object.keys(d).sort(), ['1.wav', 'config.json', 'notes.txt']);
  });
  await step('no page errors during the usb flow', async () => assert.deepStrictEqual(errs, []));

  // ------------------------------------------------ hand-off from a tool lands in the usb flow
  await step('hand-off (Sample Forge shape) arrives loaded in the usb flow', async () => {
    await page.evaluate(async () => {
      const w = n => { const b = new Uint8Array(44 + 400); const t = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0)); const v = new DataView(b.buffer); t(0, 'RIFF'); v.setUint32(4, 36 + 400, true); t(8, 'WAVE'); t(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, 400, true); b[50] = n; return b; };
      await NDHandoff.put({ source: 'sampleforge', name: 'sample forge pack', folder: 'EP2350_SAMPLE_FORGE', files: [1, 2, 3, 4].map(i => ({ name: i + '.wav', bytes: w(i) })) });
    });
    await page.goto(base + 'index.html?assist=handoff#assistant');
    await page.locator('.a-progm, .a-prog').first().waitFor();
    await page.locator('.a-prog button[data-go="2"]').click();
    await app.locator('.a-loaded').waitFor();
    assert.ok(/Sample Forge/.test(await app.locator('.a-loaded').innerText()));
  });

  // ------------------------------------------------ manual install still works (firefox-like browser)
  const ff = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  await ff.addInitScript(() => { delete window.showDirectoryPicker; });
  const p2 = await ff.newPage();
  await p2.goto(base + 'index.html#assistant');
  const a2 = p2.locator('#asst-app');
  await step('no File System Access API: no usb button, zip install offered first, manual works', async () => {
    assert.strictEqual(await a2.locator('[data-method="usb"]').count(), 0);
    assert.strictEqual(await a2.locator('[data-method]').first().getAttribute('data-method'), 'mobile');
    assert.ok(/zip install/.test(await a2.locator('[data-method="mobile"]').innerText()));
    assert.ok(/why there's no usb direct install here/i.test(await a2.innerText()));
    await a2.locator('[data-method="manual"]').click();
    await a2.locator('[data-type="collection"]').click();
    await a2.locator('[data-coll="lofi"]').click();
    await a2.locator('[data-pack="digital-decay"]').click();
    await a2.getByRole('button', { name: 'check my files →' }).click();
    await a2.locator('#a-files').setInputFiles(path.join(ROOT, 'lofi/DIGITAL_DECAY.zip'));
    await a2.getByText('compatibility report').waitFor();
    await a2.getByRole('button', { name: /prepare to install/ }).click();
    await a2.getByText('before you install').first().waitFor();
  });

  // ------------------------------------------------ safari / firefox on a computer: zip install with folder picks
  for (const [label, ua] of [['mac safari', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'], ['windows firefox', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0']]) {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: ua, acceptDownloads: true });
    await c.addInitScript(() => { delete window.showDirectoryPicker; });
    const p = await c.newPage(); const pe = []; p.on('pageerror', e => pe.push(e.message));
    await p.goto(base + 'index.html');
    const a = p.locator('#asst-app');
    // a stand-in for the mounted drive: pack files on top, a folder and hidden files the mic ignores
    const disk = path.join(OUT, 'disk-' + label.replace(/\W/g, ''), 'fx-mic disk');
    fs.rmSync(path.dirname(disk), { recursive: true, force: true }); fs.mkdirSync(path.join(disk, 'old stuff'), { recursive: true });
    fs.writeFileSync(path.join(disk, 'config.json'), '{"name":"OLD","presets":[]}'); fs.writeFileSync(path.join(disk, '1.wav'), 'old wav');
    fs.writeFileSync(path.join(disk, 'old stuff', '2.wav'), 'nested: not on the mic'); fs.writeFileSync(path.join(disk, '._1.wav'), 'mac junk');
    await step(`${label}: zip install end to end with the drive picked as a folder`, async () => {
      await p.click('[data-easyinstall]');
      await a.locator('.a-prog.n7 button.on').waitFor();
      const t1 = await a.innerText();
      assert.ok(label.startsWith('mac') ? /finder/.test(t1) : /file explorer/.test(t1), 'desktop wording');
      assert.ok(!/files app/.test(t1), 'no phone wording on a computer');
      await a.locator('[data-mtick="seen"]').check();
      await a.getByRole('button', { name: 'choose your pack →' }).click();
      await a.locator('[data-type="collection"]').click(); await a.locator('[data-coll="lofi"]').click(); await a.locator('[data-pack="tape-culture"]').click();
      await a.getByRole('button', { name: 'prepare my files →' }).click();
      await a.locator('[data-act="fetchpack"]').click(); await a.locator('.a-loaded').waitFor({ timeout: 15000 });
      await a.getByRole('button', { name: 'back up →' }).click();
      const [dl] = await Promise.all([p.waitForEvent('download'), a.locator('#a-bkfiles-dir').setInputFiles(disk)]);
      const bz = OUT + '/' + label.replace(/\W/g, '') + '-' + dl.suggestedFilename(); await dl.saveAs(bz);
      const inBackup = await p.evaluate(async b64 => NDAssist.readZip(Uint8Array.from(atob(b64), c => c.charCodeAt(0))).map(e => e.path), fs.readFileSync(bz).toString('base64'));
      assert.deepStrictEqual(inBackup, ['config.json', '1.wav', 'BACKUP-README.txt'], 'top level only: nested 2.wav and ._ files left out');
      await a.getByRole('button', { name: 'check compatibility →' }).click();
      await a.getByRole('button', { name: 'install or download →' }).click();
      const t6 = await a.innerText();
      assert.ok(label.startsWith('mac') ? /dot_clean/.test(t6) && /⏏/.test(t6) : /extract all/.test(t6) && /eject/.test(t6));
      const [z] = await Promise.all([p.waitForEvent('download'), a.getByRole('button', { name: 'download my install zip' }).click()]);
      const zp = OUT + '/' + label.replace(/\W/g, '') + '-' + z.suggestedFilename(); await z.saveAs(zp);
      await p.screenshot({ path: `${OUT}/d6-install-${label.replace(/\W/g, '')}.png`, fullPage: false });
      // "drag the files across": unzip onto the stand-in drive, replacing what's there
      const files = await p.evaluate(async b64 => { const out = []; for (const e of NDAssist.readZip(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))) { const b = await e.bytes(); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); out.push([e.path, btoa(t)]); } return out; }, fs.readFileSync(zp).toString('base64'));
      for (const [n, b] of files) fs.writeFileSync(path.join(disk, n), Buffer.from(b, 'base64'));
      await a.getByRole('button', { name: 'verify my files →' }).click();
      await a.locator('#a-vfiles-dir').setInputFiles(disk);
      await a.getByText('FILES ON THE DRIVE MATCH THE PACK').waitFor();
      await a.getByRole('button', { name: 'finish →' }).click();
      await a.getByText('back to making music.').waitFor();
    });
    await step(`${label}: verify catches a file that didn't copy`, async () => {
      fs.writeFileSync(path.join(disk, '3.wav'), 'half copied');
      await p.locator('.a-prog button[data-go="7"]').click();
      await a.locator('#a-vfiles-dir').setInputFiles(disk);
      await a.getByText('THE DRIVE DOESN\'T MATCH YET').waitFor();
    });
    await step(`${label}: no page errors`, async () => assert.deepStrictEqual(pe, []));
    await c.close();
  }

  // ------------------------------------------------ phones
  const phones = [
    ['iphone', { viewport: { width: 375, height: 812 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
    ['android', { viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36', isMobile: true, hasTouch: true }]
  ];
  for (const [name, opts] of phones) {
    const c = await browser.newContext(Object.assign({ acceptDownloads: true }, opts));
    await c.addInitScript(() => { delete window.showDirectoryPicker; });
    const p = await c.newPage(); const pe = []; p.on('pageerror', e => pe.push(e.message));
    await p.goto(base + 'index.html');
    const a = p.locator('#asst-app');
    await step(`${name}: offers mobile zip install, not usb`, async () => {
      await p.click('[data-easyinstall]');
      await a.getByText('mobile zip install').first().waitFor();
      assert.strictEqual(await a.locator('[data-method="usb"]').count(), 0);
      await noOverflow(p, name + ' method');
    });
    await step(`${name}: full mobile flow to a checked install zip`, async () => {
      if (await a.locator('[data-method="mobile"]').count()) await a.locator('[data-method="mobile"]').click();
      await a.getByText('step 1 of 7').waitFor();
      assert.ok(name === 'iphone' ? /browse/.test(await a.innerText()) : /usb storage/.test(await a.innerText()));
      await a.getByRole('button', { name: 'choose your pack →' }).click();
      await a.locator('[data-type="collection"]').click(); await a.locator('[data-coll="industrial"]').click(); await a.locator('[data-pack="factory"]').click();
      await noOverflow(p, name + ' pack');
      await a.getByRole('button', { name: 'prepare my files →' }).click();
      await a.locator('[data-act="fetchpack"]').click(); await a.locator('.a-loaded').waitFor({ timeout: 15000 });
      await p.screenshot({ path: `${OUT}/m3-prepare-${name}.png`, fullPage: false });
      await a.getByRole('button', { name: 'back up →' }).click();
      // back up by picking the drive's files (the iOS/Android picker can browse the usb drive)
      const [dl] = await Promise.all([p.waitForEvent('download'), a.locator('#a-bkfiles').setInputFiles([{ name: 'config.json', mimeType: 'application/json', buffer: Buffer.from('{"name":"OLD","presets":[]}') }])]);
      assert.ok(/^fx-mic-backup-/.test(dl.suggestedFilename()));
      await a.getByText('backup made and checked').waitFor();
      await a.getByRole('button', { name: 'check compatibility →' }).click();
      await a.locator('.a-badges').waitFor();
      await a.getByRole('button', { name: 'install or download →' }).click();
      const [z] = await Promise.all([p.waitForEvent('download'), a.getByRole('button', { name: 'download my install zip' }).click()]);
      assert.strictEqual(z.suggestedFilename(), 'FX-MIC-INSTALL-FACTORY-OF-THE-DAMNED.zip');
      const zp = OUT + '/' + name + '-' + z.suggestedFilename(); await z.saveAs(zp);
      const names = await p.evaluate(async b64 => NDAssist.readZip(Uint8Array.from(atob(b64), c => c.charCodeAt(0))).map(e => e.path), fs.readFileSync(zp).toString('base64'));
      assert.deepStrictEqual(names, ['1.wav', '2.wav', '3.wav', '4.wav', 'config.json']);
      await noOverflow(p, name + ' install');
      await p.screenshot({ path: `${OUT}/m6-install-${name}.png`, fullPage: false });
      // sticky action bar + 44px targets
      const small = await p.evaluate(() => [...document.querySelectorAll('#asst-app button, #asst-app .a-btn, #asst-app .a-check label')].filter(e => e.offsetParent).map(e => [e.textContent.trim().slice(0, 30), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
      assert.deepStrictEqual(small, []);
      // verify by picking the files back
      const zipFiles = await p.evaluate(async b64 => { const es = NDAssist.readZip(Uint8Array.from(atob(b64), c => c.charCodeAt(0))); const o = []; for (const e of es) { const b = await e.bytes(); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); o.push([e.path, btoa(t)]); } return o; }, fs.readFileSync(zp).toString('base64'));
      await a.getByRole('button', { name: 'verify my files →' }).click();
      await a.locator('#a-vfiles').setInputFiles(zipFiles.map(([n, b]) => ({ name: n, mimeType: 'application/octet-stream', buffer: Buffer.from(b, 'base64') })));
      await a.getByText('FILES ON THE DRIVE MATCH THE PACK').waitFor();
      await a.getByRole('button', { name: 'finish →' }).click();
      await a.getByText('back to making music.').waitFor();
    });
    await step(`${name}: no page errors`, async () => assert.deepStrictEqual(pe, []));
    await c.close();
  }

  // ------------------------------------------------ widths: no horizontal overflow anywhere in the usb review
  for (const w of [320, 375, 390, 430, 768, 1024, 1440]) {
    await step(`width ${w}px: hub and usb review screen fit`, async () => {
      const c = await browser.newContext({ viewport: { width: w, height: 900 } });
      await c.addInitScript(MIC);
      const p = await c.newPage();
      await p.goto(base + 'index.html');
      await p.evaluate(async () => { localStorage.clear(); await window.__micSetup({ 'config.json': '{"name":"OLD","presets":[]}' }); });
      await p.reload();
      const a = p.locator('#asst-app');
      await noOverflow(p, 'hub');
      await p.click('[data-easyinstall]');
      await a.getByRole('button', { name: 'connect my fx‑mic' }).click();
      await a.getByRole('button', { name: 'choose your pack →' }).click();
      await a.locator('[data-type="collection"]').click(); await a.locator('[data-coll="lofi"]').click(); await a.locator('[data-pack="digital-decay"]').click();
      await a.locator('[data-act="fetchpack"]').click(); await a.locator('.a-loaded').waitFor({ timeout: 15000 });
      await noOverflow(p, 'pack');
      for (const s of [3, 4]) await p.evaluate(s => document.querySelector(`[data-go="${s}"].a-btn`).click(), s);
      await Promise.all([p.waitForEvent('download'), a.getByRole('button', { name: 'make my backup zip' }).click()]);
      await a.getByRole('button', { name: 'validate the pack →' }).click();
      await a.getByRole('button', { name: 'review →' }).click();
      await a.locator('.a-review').waitFor();
      await noOverflow(p, 'review');
      if (w === 375 || w === 1024) await p.screenshot({ path: `${OUT}/review-${w}.png`, fullPage: false });
      await c.close();
    });
  }

  await browser.close(); server.close();
  for (const r of results) console.log(`  ${r[0]} ${r[1]}${r[2] ? '\n      ' + r[2] : ''}`);
  const bad = results.filter(r => r[0] === '✗').length;
  console.log(`\n${results.length - bad} of ${results.length} passed · screenshots in ${OUT}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
