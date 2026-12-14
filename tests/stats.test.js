// The numbers written into the hub's pages must match assistant/collections.js.
//   node tests/stats.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const C = require('../assistant/collections.js');
const { count, word } = require('../hub/stats.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const t = count(C);
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('  ✓ ' + name); };

ok(`collections.js counts: ${t.collections} collections, ${t.packs} packs, ${t.effects} effects, ${t.samples} samples`, () => {
  assert.strictEqual(t.collections, C.length, 'every listed collection should be valid');
});
ok('index.html figures match', () => {
  const h = read('index.html');
  for (const k of ['collections', 'packs', 'effects', 'samples'])
    for (const m of h.matchAll(new RegExp(`data-stat="${k}">(\\d+)<`, 'g'))) assert.strictEqual(+m[1], t[k], `index.html ${k}: ${m[1]} ≠ ${t[k]}`);
  for (const m of h.matchAll(/data-stat-word="collections">([a-z]+)</g)) assert.strictEqual(m[1], word(t.collections));
});
ok('build.html figures match', () => {
  for (const m of read('build.html').matchAll(/data-stat-word="collections">([a-z]+)</g)) assert.strictEqual(m[1], word(t.collections));
});
ok('README figures match', () => {
  const r = read('README.md');
  const m = r.match(/(\w+) collections, (\d+) packs, (\d+) effects, (\d+) samples\./);
  assert.ok(m, 'README summary line not found');
  assert.strictEqual(m[1].toLowerCase(), word(t.collections));
  assert.deepStrictEqual([+m[2], +m[3], +m[4]], [t.packs, t.effects, t.samples]);
  for (const x of r.matchAll(/all (\w+) collections/g)) assert.strictEqual(x[1], word(t.collections));
});
ok('index.html description and loose number words match', () => {
  const h = read('index.html');
  const d = /<meta name="description" content="([^"]+)"/.exec(h)[1];
  const m = d.match(/(\d+) effects in (\d+) packs across (\w+) collections/);
  assert.ok(m, 'index.html description should state effects, packs and collections');
  assert.deepStrictEqual([+m[1], +m[2], m[3]], [t.effects, t.packs, word(t.collections)], 'index.html description: ' + m[0]);
  // A collection count written as a word outside data-stat-word goes stale silently ("download all twelve").
  const visible = h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<span data-stat-word="collections">[a-z]+<\/span>/g, '');
  const WORDS = 'ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty';
  for (const x of visible.matchAll(new RegExp(`\\b(?:all|see all|download all) (${WORDS})\\b`, 'g')))
    assert.strictEqual(x[1], word(t.collections), `index.html says "${x[0]}" but there are ${word(t.collections)} collections; wrap it in data-stat-word`);
});
ok('every page has one canonical address on fx.noladrift.com', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..')).filter((x) => x.endsWith('.html'))) {
    const h = read(f);
    const c = [...h.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map((x) => x[1]);
    // A forwarding page (meta refresh) points its canonical at where it forwards to.
    const fwd = h.match(/<meta http-equiv="refresh" content="0; url=([^"]+)">/);
    const want = fwd ? new URL(fwd[1], 'https://fx.noladrift.com/' + f).href : 'https://fx.noladrift.com/' + (f === 'index.html' ? '' : f);
    assert.deepStrictEqual(c, [want], f + ' canonical');
  }
});
console.log(`\n✓ ${n} checks passed`);
