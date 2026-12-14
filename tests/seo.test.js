// Google indexing: every page Google should find is in sitemap.xml, and says so the same way.
//   node tests/seo.test.js
// A hub page (a top-level .html file) must have:
//   - a canonical pointing at itself (https://fx.noladrift.com/<file>.html, or / for the home page)
//   - no noindex
//   - its own <title> and description
//   - an entry in sitemap.xml, exactly once
// A page that points its canonical at another site on purpose (the older copy of The Low Way,
// whose real home is noladrift.com/the-low-way/) is listed in ELSEWHERE and stays out of the sitemap.
// Adding a page? Add its address to sitemap.xml too, or this test fails.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://fx.noladrift.com/';
const ELSEWHERE = { 'the-low-way/index.html': 'https://noladrift.com/the-low-way/' };

const pages = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    if (['.git', 'node_modules', 'tests'].includes(f)) continue;
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
})(ROOT);

const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
assert.ok(/^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">[\s\S]*<\/urlset>\s*$/.test(sm), 'sitemap.xml is malformed');
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.strictEqual(new Set(locs).size, locs.length, 'sitemap.xml lists a URL twice');

const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
assert.ok(/^Sitemap: https:\/\/fx\.noladrift\.com\/sitemap\.xml$/m.test(robots), 'robots.txt must point at the sitemap');
assert.ok(!/^Disallow: \/\S*/m.test(robots), 'robots.txt must not block anything on the hub');

const titles = new Map(), indexable = new Set();
for (const at of pages) {
  const h = fs.readFileSync(path.join(ROOT, at), 'utf8');
  if (/http-equiv="refresh"/.test(h)) continue; // forwarding pages are not pages of their own
  const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const robotsMeta = (h.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || '';
  assert.ok(!/noindex/i.test(robotsMeta), `${at}: marked noindex, so Google will leave it out`);
  assert.ok((h.match(/<meta name="description" content="[^"]+"/) || []).length, `${at}: missing description`);
  if (ELSEWHERE[at]) { assert.strictEqual(canon, ELSEWHERE[at], `${at}: canonical should be ${ELSEWHERE[at]}`); continue; }
  const own = ORIGIN + (at === 'index.html' ? '' : at);
  assert.strictEqual(canon, own, `${at}: canonical should be its own address ${own}`);
  const title = (h.match(/<title>([^<]+)<\/title>/) || [])[1];
  assert.ok(title, `${at}: missing <title>`);
  assert.ok(!titles.has(title), `${at}: same <title> as ${titles.get(title)}`);
  titles.set(title, at);
  indexable.add(own);
  assert.ok(locs.includes(own), `${at}: missing from sitemap.xml (add <url><loc>${own}</loc></url>)`);
}
for (const l of locs) assert.ok(indexable.has(l), `sitemap.xml: ${l} is not an indexable hub page`);
console.log(`  ✓ ${indexable.size} pages, each self-canonical and in sitemap.xml; robots.txt points at it; no noindex`);
