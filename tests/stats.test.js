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
console.log(`\n✓ ${n} checks passed`);
