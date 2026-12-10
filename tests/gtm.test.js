// Every page on the hub must carry the Nola Drift Google Tag Manager container,
// GTM-NVW5WT8J, exactly once: the script in <head> and the noscript iframe right
// after <body>. A new page without it fails this test.
//   node tests/gtm.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ROOT = path.join(__dirname, '..');
const GTM = 'GTM-NVW5WT8J';
const pages = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    if (f === '.git' || f === 'node_modules') continue;
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p);
  }
})(ROOT);

for (const p of pages) {
  const h = fs.readFileSync(p, 'utf8'), at = path.relative(ROOT, p);
  if (/http-equiv="refresh"/.test(h)) continue; // redirects are left untagged so a visit isn't counted twice
  assert.strictEqual((h.match(/googletagmanager\.com\/gtm\.js\?id=/g) || []).length, 1, `${at}: GTM script should appear exactly once`);
  assert.ok(h.slice(0, h.indexOf('</head>')).includes(`'dataLayer','${GTM}'`), `${at}: GTM script should be in <head> with ${GTM}`);
  assert.strictEqual((h.match(/googletagmanager\.com\/ns\.html\?id=/g) || []).length, 1, `${at}: GTM noscript should appear exactly once`);
  assert.ok(new RegExp(`<body[^>]*>\\s*(<!--[^>]*-->\\s*)?<noscript><iframe src="https://www\\.googletagmanager\\.com/ns\\.html\\?id=${GTM}"`).test(h), `${at}: GTM noscript should come right after <body>`);
  const cDefault = h.indexOf("gtag('consent','default'");
  assert.ok(cDefault > -1 && cDefault < h.indexOf(`'dataLayer','${GTM}'`), `${at}: consent defaults must come before the GTM script`);
  assert.ok(/<script src="\/hub\/consent\.js[^"]*"/.test(h), `${at}: missing the privacy-choices banner (/hub/consent.js)`);
  assert.ok(!/gtag\/js|gtag\('config'/.test(h), `${at}: no direct gtag.js Analytics tag (Analytics belongs inside GTM)`);
  const others = [...h.matchAll(/\b(GTM-[A-Z0-9]+|G-[A-Z0-9]{6,}|UA-\d{4,}-\d+)\b/g)].map((m) => m[1]).filter((id) => id !== GTM);
  assert.deepStrictEqual(others, [], `${at}: only ${GTM} belongs here`);
}
console.log(`  ✓ ${GTM} once on each of ${pages.length} pages (consent defaults first, head script, noscript after <body>, privacy banner)`);
