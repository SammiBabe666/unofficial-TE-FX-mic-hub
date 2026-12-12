/* Vocal Character Library · node tests
 * node tests/characters.test.js
 * Every preset, editor setting, evolution stage, mashup, sound pack, import/export path and share link
 * goes through the Forge's EP-2350 validator here. Nothing in this file talks to a mic.
 */
'use strict';
const path = require('path'), fs = require('fs'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const F = require(path.join(ROOT, 'forge/forge-core.js'));
const V = require(path.join(ROOT, 'characters/library-core.js'));
for (const f of ['families', 'a-ethereal', 'b-synthetic', 'c-occult', 'd-underground', 'e-transmission']) require(path.join(ROOT, 'characters/data', f + '.js'));
const SOUNDS = require(path.join(ROOT, 'characters/data/sounds.js'));
const Q = require(path.join(ROOT, 'share/qr.js'));

const results = [];
const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
const valid = (ch, label) => { const v = V.check(ch); assert.ok(v.ok, `${label || ch.id}: ${v.errors.map(e => e.where + ' ' + e.msg).join('; ')}`); return v; };

t('five families, twenty characters, four presets each', () => {
  assert.strictEqual(V.families.length, 5);
  assert.strictEqual(V.characters.length, 20);
  for (const f of V.families) assert.strictEqual(f.characters.length, 4, f.id);
  for (const c of V.characters) assert.strictEqual(c.presets.length, 4, c.id);
  const want = ['oracle', 'ghost', 'angel', 'dreamer', 'machine', 'android', 'glitch', 'broadcast', 'coven', 'vessel', 'seer', 'hollow', 'raver', 'warehouse', 'diva', 'mc', 'numbers-station', 'operator', 'archivist', 'lost-frequency'];
  assert.deepStrictEqual(V.characters.map(c => c.id), want);
});

t('every character profile is complete', () => {
  for (const c of V.characters) {
    for (const k of ['name', 'tagline', 'description', 'extended', 'difficulty']) assert.ok(c[k], `${c.id} ${k}`);
    assert.ok(V.DIFFICULTY.includes(c.difficulty), c.id);
    assert.ok(c.traits.length >= 3 && c.genres.length >= 3, c.id + ' traits/genres');
    assert.ok(c.art && c.art.glyph, c.id + ' art');
    for (const k of ['approach', 'delivery', 'handle', 'shake', 'switching', 'transitions', 'beginner', 'advanced', 'anyGenre']) assert.ok(c.performance[k], `${c.id} performance.${k}`);
    assert.ok(c.performance.scenarios.length >= 2 && c.performance.exercises.length >= 2, c.id + ' scenarios/exercises');
    assert.strictEqual(c.samples.length, 4, c.id + ' samples');
    for (const s of c.samples) assert.ok(s.title && s.desc && s.how && F.PLAYMODES.includes(s.mode), c.id + ' sample ' + s.title);
    assert.ok(c.notes.length >= 1, c.id + ' notes');
    for (const st of ['transformation', 'transcendence']) assert.ok(c.evolve[st].desc && c.evolve[st].perf, `${c.id} ${st}`);
  }
});

t('no voice anywhere in the sound ideas or signature sounds', () => {
  const vocal = /\b(sing|sings|singing|sung|whisper\w*|hum|humming|hummed|voices?|vocals?|spoken|speak|speaking|say|says|chant\w*|breath\w*)\b/i;
  for (const c of V.characters) for (const s of c.samples) assert.ok(!vocal.test((s.title + ' ' + s.desc).replace(/singing bowl/gi, '')), `${c.id}: "${s.title}" sounds vocal`);
  for (const s of SOUNDS) assert.ok(!vocal.test(s.sound.replace(/singing bowl/gi, '')), s.id);
});

t('all 80 presets pass the EP-2350 validator, with no warnings', () => {
  for (const c of V.characters) { const v = valid(c); assert.strictEqual(v.warnings.length, 0, c.id + ' ' + JSON.stringify(v.warnings)); }
});

t('every preset is unique (no renamed copies)', () => {
  const seen = new Map();
  for (const c of V.characters) c.presets.forEach((p, i) => {
    const k = JSON.stringify(p.list);
    assert.ok(!seen.has(k), `${c.id} ${i + 1} has the same chain as ${seen.get(k)}`);
    seen.set(k, c.id + ' ' + (i + 1));
  });
});

t('library rules: SAMPLE first, ≤ 8 blocks, handle in every slot, echo ≤ 0.7, names fit', () => {
  for (const c of V.characters) c.presets.forEach((p, i) => {
    assert.strictEqual(p.list[0].effect, 'SAMPLE', `${c.id} ${i}`);
    assert.ok(p.list.length <= V.MAX_BLOCKS, `${c.id} ${i}`);
    assert.ok(p.handle, `${c.id} ${i} handle`);
    assert.ok(p.name.length <= F.PRESET_NAME_MAX && /^[\x20-\x7E]+$/.test(p.name), `${c.id} ${i} name`);
    assert.ok(p.comment.length <= F.COMMENT_MAX, `${c.id} ${i} comment ${p.comment.length}`);
    for (const b of p.list) if (b.effect === 'DELAY') {
      assert.ok(b.echo <= V.ECHO_SAFE + 1e-9, `${c.id} ${i} echo ${b.echo}`);
      for (const k of ['handle', 'shake']) if (p[k] && p[k].param === 'echo' && p.list[p[k].row] === b) assert.ok(b.echo + p[k].depth <= V.ECHO_SAFE + 1e-9, `${c.id} ${i} ${k} pushes echo to ${b.echo + p[k].depth}`);
    }
  });
});

t('editor at its defaults changes nothing', () => {
  for (const c of V.characters) { const r = V.customize(c, {}); assert.ok(r.ok); assert.strictEqual(JSON.stringify(V.config(r.character)), JSON.stringify(V.config(c)), c.id); }
});

t('editor: every setting really changes the configuration', () => {
  const c = V.get('oracle'), base = JSON.stringify(V.config(c));
  const tries = [{ intensity: 0 }, { intensity: 100 }, { space: 'intimate' }, { space: 'vast' }, { space: 'cavernous' }, { movement: 'drifting' }, { movement: 'pulsing' }, { movement: 'glitchy' },
    { texture: 'ethereal' }, { texture: 'metallic' }, { texture: 'distorted' }, { texture: 'broadcast' }, { wet: -100 }, { wet: 100 }, { rhythm: -100 }, { rhythm: 100 }, { experimental: -100 }, { experimental: 100 }, { aggression: -100 }, { aggression: 100 }];
  for (const s of tries) { const r = V.customize(c, s); assert.ok(r.ok, JSON.stringify(s)); assert.notStrictEqual(JSON.stringify(V.config(r.character)), base, JSON.stringify(s) + ' changed nothing'); assert.ok(r.changes.flat().length > 0, JSON.stringify(s)); }
});

t('editor: 24,000 combinations across all characters stay valid', () => {
  let n = 0;
  for (const c of V.characters) for (const it of [0, 25, 50, 75, 100]) for (const sp of V.OPTIONS.space) for (const mv of V.OPTIONS.movement) for (const tx of V.OPTIONS.texture) for (const bp of [[-100, 100, -100, 100], [100, -100, 100, -100], [0, 0, 0, 0]]) {
    const r = V.customize(c, { intensity: it, space: sp, movement: mv, texture: tx, wet: bp[0], rhythm: bp[1], experimental: bp[2], aggression: bp[3] });
    assert.ok(r.ok, `${c.id} ${it} ${sp} ${mv} ${tx} ${bp}: ${r.limits.join(' ')}`);
    for (const p of r.character.presets) assert.ok(p.list.length <= V.MAX_BLOCKS);
    n++;
  }
  assert.strictEqual(n, 24000);
});

t('editor explains what it can\'t do instead of faking it', () => {
  const r = V.customize(V.get('operator'), { space: 'intimate' }); // Line One has no reverb or delay
  assert.ok(r.limits.some(l => /intimate/.test(l)), r.limits.join(' | '));
  const p = V.customize(V.get('raver'), { movement: 'pulsing' });
  assert.ok(p.limits.some(l => /tempo sync/.test(l)));
  const full = V.customize(V.get('machine'), { texture: 'metallic', aggression: 100, space: 'vast', experimental: 100, rhythm: -100 });
  assert.ok(full.ok);
});

t('settings are sanitised', () => {
  const s = V.cleanSettings({ intensity: 900, space: 'outer', wet: 'x', aggression: -500, nonsense: 1 });
  assert.deepStrictEqual(s, Object.assign({}, V.DEFAULTS, { intensity: 100, aggression: -100 }));
});

t('evolution: both stages valid, different from origin and from each other, same chains', () => {
  for (const c of V.characters) {
    const o = JSON.stringify(V.config(c)), a = V.evolve(c, 'transformation'), b = V.evolve(c, 'transcendence');
    assert.ok(a.ok && b.ok, c.id);
    valid(a.character, c.id + ' transformation'); valid(b.character, c.id + ' transcendence');
    const ta = JSON.stringify(V.config(a.character)), tb = JSON.stringify(V.config(b.character));
    assert.ok(o !== ta && ta !== tb && o !== tb, c.id);
    // identity: every original block is still there, in order
    c.presets.forEach((p, i) => { const eff = a.character.presets[i].list.map(x => x.effect); let j = 0; for (const x of p.list) { j = eff.indexOf(x.effect, j); assert.ok(j >= 0, `${c.id} ${i} lost ${x.effect}`); j++; } });
  }
});

t('mashup: all 380 pairs are valid or refused with a reason', () => {
  let ok = 0;
  for (const a of V.characters) for (const b of V.characters) {
    if (a === b) continue;
    const m = V.mashup(a, b);
    if (m.ok) { valid(m.character, a.id + '+' + b.id); ok++; for (const p of m.character.presets) assert.ok(p.list.length <= V.MAX_BLOCKS); }
    else assert.ok(m.why && m.why.length > 10, a.id + '+' + b.id);
  }
  assert.ok(ok > 300, `${ok} mashups built`);
});

t('mashup: named examples, conflict rules, refusal of self-mashup', () => {
  const names = { 'ghost+machine': 'Digital Haunting', 'angel+glitch': 'Broken Divinity', 'oracle+broadcast': 'Forbidden Transmission', 'coven+warehouse': 'Ritual Frequency' };
  for (const [k, n] of Object.entries(names)) { const [a, b] = k.split('+'), m = V.mashup(a, b); assert.ok(m.ok); assert.strictEqual(m.character.name, n); assert.ok(m.notes.length > 0); }
  const self = V.mashup('oracle', 'oracle'); assert.ok(!self.ok && self.suggestions.length);
  // one REVERB per chain survives the merge (Oracle Prophecy + Coven Three Voices both have reverb)
  const m = V.mashup('oracle', 'coven');
  for (const p of m.character.presets) for (const e of ['DELAY', 'REVERB', 'HARMONY', 'SSB', 'SAMPLE']) assert.ok(p.list.filter(x => x.effect === e).length <= 1, e);
  // order is by stage
  for (const p of m.character.presets) { const r = p.list.map(x => V.STAGE_RANK[x.effect]); assert.deepStrictEqual(r, [...r].sort((x, y) => x - y)); }
  // the lead keeps its handle target type, the shake comes from the other where it can
  assert.ok(m.character.presets.every(p => p.handle));
});

t('signature sounds: 20 sets, valid WAVs, fit the mic with their config', () => {
  assert.strictEqual(SOUNDS.length, 20);
  for (const c of V.characters) {
    const s = SOUNDS.find(x => x.id === c.id); assert.ok(s, c.id);
    assert.ok(fs.existsSync(path.join(ROOT, s.preview)), s.preview);
    const w = s.micReady.map(p => new Uint8Array(fs.readFileSync(path.join(ROOT, p))));
    w.forEach((b, i) => { const info = F.parseWav(b); assert.ok(info.ok, `${c.id} ${i + 1}.wav ${info.err}`); assert.strictEqual(info.channels, 1); assert.strictEqual(info.rate, 22050); });
    const v = V.checkWithSounds(c, s, w);
    assert.ok(v.ok, c.id + ' ' + v.errors.map(e => e.msg).join('; '));
    assert.ok(v.checks.storage.free > 300000, c.id + ' leaves room');
    // and with the heaviest evolution
    assert.ok(V.checkWithSounds(V.evolve(c, 'transcendence').character, s, w).ok);
  }
});

t('packages: character, family and library zips hold valid configs and readable files', () => {
  const A = require(path.join(ROOT, 'assistant/assistant-core.js'));
  const files = V.characterFiles(V.get('ghost'), 'THE GHOST');
  const names = files.map(f => f[0]);
  for (const n of ['THE GHOST/config.json', 'THE GHOST/fx/01-faint.json', 'THE GHOST/fx/04-the-veil.json', 'THE GHOST/the-ghost.ndvoice.json', 'THE GHOST/artwork.svg', 'THE GHOST/README.txt']) assert.ok(names.includes(n), n);
  const cfg = files.find(f => f[0].endsWith('config.json'))[1];
  assert.ok(F.validate(new TextDecoder().decode(cfg)).ok);
  const fam = V.familyFiles('occult'); assert.strictEqual(fam.filter(f => /config\.json$/.test(f[0])).length, 4);
  const lib = V.libraryFiles(); assert.strictEqual(lib.filter(f => /config\.json$/.test(f[0])).length, 20);
  const z = V.zip(lib), back = A.readZip(z);
  assert.strictEqual(back.length, lib.length);
  for (const e of back.filter(e => /config\.json$/.test(e.path))) assert.ok(e.path.startsWith('VOCAL CHARACTER LIBRARY/'));
  // with sounds
  const s = SOUNDS.find(x => x.id === 'ghost'), w = s.micReady.map(p => new Uint8Array(fs.readFileSync(path.join(ROOT, p))));
  const ws = V.characterFiles(V.get('ghost'), 'G', { sound: s, wavs: w }).map(f => f[0]);
  for (const n of ['G/1.wav', 'G/2.wav', 'G/3.wav', 'G/4.wav']) assert.ok(ws.includes(n), n);
  const wcfg = JSON.parse(new TextDecoder().decode(V.characterFiles(V.get('ghost'), 'G', { sound: s, wavs: w })[0][1]));
  assert.deepStrictEqual(wcfg.samples.map(x => x.playmode), s.playmodes);
  // a preset file is a single effect, like the collections' fx folders
  const one = JSON.parse(new TextDecoder().decode(files.find(f => f[0].endsWith('01-faint.json'))[1]));
  assert.strictEqual(one.name, 'FAINT'); assert.ok(Array.isArray(one.list)); assert.deepStrictEqual(one.trigger, { row: 0 });
});

t('.ndvoice.json round trip: library, variation, mashup, collection', () => {
  const lib = V.get('seer');
  const r1 = V.importText(V.envelopeText(lib)); assert.strictEqual(r1.characters.length, 1); assert.strictEqual(r1.characters[0].matchesRecipe, true);
  assert.strictEqual(JSON.stringify(V.config(r1.characters[0])), JSON.stringify(V.config(lib)));
  const varr = V.resolve({ base: 'seer', stage: 'transformation', settings: { space: 'vast', aggression: 40 }, name: 'My Seer' });
  assert.strictEqual(varr.kind, 'variant'); assert.strictEqual(varr.name, 'My Seer');
  const r2 = V.importText(V.envelopeText(varr)).characters[0];
  assert.strictEqual(r2.matchesRecipe, true); assert.strictEqual(JSON.stringify(V.config(r2)), JSON.stringify(V.config(varr)));
  const mx = V.resolve({ mashup: ['ghost', 'machine'] });
  const r3 = V.importText(V.envelopeText(mx)).characters[0]; assert.strictEqual(r3.matchesRecipe, true);
  const col = V.importText(V.collectionText([lib, varr, mx], ['oracle']));
  assert.strictEqual(col.characters.length, 3); assert.deepStrictEqual(col.favorites, ['oracle']);
  // a plain config.json imports too
  const cfg = V.importText(V.configText(V.get('diva'))); assert.strictEqual(cfg.characters.length, 1);
});

t('import refuses broken or hostile files, and never auto-corrects', () => {
  assert.throws(() => V.importText('{nope'), /JSON/);
  const e = JSON.parse(V.envelopeText(V.get('oracle')));
  const bad = JSON.parse(JSON.stringify(e)); bad.presets[0].list[1].cutoff = 4; // outside 0–1
  assert.ok(/fail the EP-2350 checks/.test(V.importText(JSON.stringify(bad)).problems[0]));
  const newer = Object.assign({}, e, { schemaVersion: 9 }); assert.ok(/newer/.test(V.importText(JSON.stringify(newer)).problems[0]));
  const three = JSON.parse(JSON.stringify(e)); three.presets.pop(); assert.ok(/four presets/.test(V.importText(JSON.stringify(three)).problems[0]));
  const unknown = JSON.parse(JSON.stringify(e)); unknown.presets[1].list.push({ effect: 'CHORUS' }); assert.ok(V.importText(JSON.stringify(unknown)).problems.length);
  const long = JSON.parse(JSON.stringify(e)); long.character.name = '<script>' + 'x'.repeat(500); const r = V.importText(JSON.stringify(long)).characters[0];
  assert.ok(r.name.length <= 40);
  assert.throws(() => V.importText('x'.repeat(3 * 1024 * 1024)), /too large/);
});

t('share links: round trip, short, scannable, and damage is reported', () => {
  const recipes = [{ base: 'oracle' }, { base: 'mc', stage: 'transcendence' }, { base: 'angel', settings: { intensity: 80, space: 'cavernous', movement: 'glitchy', texture: 'metallic', wet: 40, rhythm: -30, experimental: 60, aggression: -20 }, name: 'Glass Angel', author: 'someone' }, { mashup: ['coven', 'warehouse'], stage: 'transformation' }];
  for (const r of recipes) {
    const link = V.shareLink(r), back = V.decodeLink(link);
    assert.deepStrictEqual(back, V.cleanRecipe(r));
    assert.ok(link.length < 400, link.length + ' chars');
    const qr = Q.encode(link, { ecl: 'M', maxVersion: 25 }); assert.ok(qr.version <= 12, 'qr v' + qr.version);
    assert.strictEqual(JSON.stringify(V.config(V.resolve(back))), JSON.stringify(V.config(V.resolve(r))));
  }
  assert.throws(() => V.decodeLink('https://x/#voice=1.@@@'), /no character|damaged/);
  assert.throws(() => V.decodeLink('#voice=2.abc'), /newer/);
  assert.throws(() => V.resolve({ base: 'not-a-character' }), /isn't a character/);
});

t('artwork: one distinct, well-formed SVG per character', () => {
  const seen = new Set();
  for (const c of V.characters) {
    const s = V.artwork(c);
    assert.ok(s.startsWith('<svg') && s.endsWith('</svg>'), c.id);
    assert.ok(!/NaN|undefined/.test(s), c.id);
    assert.ok(!seen.has(s), c.id + ' duplicate art'); seen.add(s);
  }
});

t('hub integration: download-all, index, academy and the assistant know the library', () => {
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const f of ['characters/library-core.js', 'characters/data/families.js', 'characters/data/e-transmission.js', 'characters/data/sounds.js']) assert.ok(idx.includes(f), 'index loads ' + f);
  assert.ok(idx.indexOf('characters/data/sounds.js') < idx.indexOf('hub/download-all.js'));
  assert.ok(/href="characters.html"/.test(idx));
  const dla = fs.readFileSync(path.join(ROOT, 'hub/download-all.js'), 'utf8'); assert.ok(/VOCAL CHARACTER LIBRARY/.test(dla) && /libraryFiles/.test(dla));
  const page = fs.readFileSync(path.join(ROOT, 'characters.html'), 'utf8');
  for (const f of ['families', 'a-ethereal', 'b-synthetic', 'c-occult', 'd-underground', 'e-transmission']) assert.ok(page.includes(`characters/data/${f}.js`), f);
  assert.ok(/characters: 'Vocal Character Library'/.test(fs.readFileSync(path.join(ROOT, 'assistant/assistant.js'), 'utf8')));
  assert.ok(/from=\(share\|chain\|voice[|)]/.test(fs.readFileSync(path.join(ROOT, 'forge/forge-studio.js'), 'utf8')));
  assert.ok(fs.readFileSync(path.join(ROOT, 'academy.html'), 'utf8').includes('09-vocal-characters.js'));
});

const bad = results.filter(r => r[0] !== '✓');
for (const r of results) console.log(r[0] + '  ' + r[1] + (r[2] ? '\n     ' + r[2] : ''));
console.log(bad.length ? `\n${bad.length} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(bad.length ? 1 : 0);
