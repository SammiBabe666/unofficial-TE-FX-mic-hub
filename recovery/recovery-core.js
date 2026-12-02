/* RECOVERY & SAFETY CENTER · core
 *
 * The checks behind the hub's recovery center. It doesn't bring its own rulebook:
 *   · effect names, parameter names and ranges come from ND Custom FX Forge's registry
 *     (forge/forge-core.js), which is checked against teenage engineering's EP-2350 guide
 *   · the list of effect names packs actually use, file classification, zip reading and
 *     pack checks come from the Installation Assistant (assistant/assistant-core.js)
 *   · WAV parsing and storage maths are the Forge's
 * So the recovery center, the assistant and the Forge can never disagree about what an effect
 * or a parameter is. Where they differ on purpose (the Forge also enforces its own stricter house
 * rules for what it writes), the recovery center follows the assistant: it flags what the guide
 * documents and leaves the Forge's house rules out, because working packs don't all follow them.
 *
 * Three layers, kept apart on purpose:
 *   1. syntax      is this valid JSON? (line + column + a plain-words reason)
 *   2. structure   does it have the shape the guide describes (name / samples / presets)?
 *   3. documented  effect names, parameter names, ranges, modulation rows, play modes
 * None of them can say the mic will start. Only the mic can.
 *
 * Nothing here changes the user's text. correct() returns a NEW text plus a list of every change,
 * and the page only offers it after the user has read and accepted the list.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../forge/forge-core.js'), require('../assistant/assistant-core.js'));
  else root.NDRecover = factory(root.NDForge, root.NDAssist);
})(typeof self !== 'undefined' ? self : this, function (F, A) {
  'use strict';
  const R = F.REGISTRY;
  const KNOWN = (A && A.KNOWN_EFFECTS) || Object.keys(R);
  const PLAYMODES = F.PLAYMODES;
  const CAP = F.STORAGE.cap, SAFE = F.STORAGE.cap - F.STORAGE.reserve;
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const EPS = 1e-9;
  // names people type for an effect that has a different name on the mic
  const ALIASES = { EQUALIZER: 'EQUALISER', EQ: 'EQUALISER', DISTORTION: 'DIST', 'RING-MOD': 'RING', RINGMOD: 'RING', ECHO: 'DELAY', LPF: 'LOWPASS', HPF: 'HIGHPASS', 'LOW-PASS': 'LOWPASS', 'HIGH-PASS': 'HIGHPASS' };

  // ================================================================ 1 · syntax
  // A small strict JSON reader that says WHERE and WHY, in words. JSON.parse only says "unexpected token".
  function lineCol(text, at) {
    const before = text.slice(0, at), line = before.split('\n').length;
    return { line, col: at - before.lastIndexOf('\n') };
  }
  function snippet(text, at) {
    const { line, col } = lineCol(text, at), lines = text.split('\n');
    const show = [];
    for (let n = Math.max(1, line - 1); n <= Math.min(lines.length, line + 1); n++) show.push({ n, text: lines[n - 1].replace(/\r$/, ''), here: n === line });
    return { line, col, lines: show };
  }
  function strictParse(text) {
    const s = text;
    let i = 0;
    const stack = [];
    const dupes = [];
    const fail = (kind, msg, hint, at) => { const e = new Error(msg); e.kind = kind; e.hint = hint; e.at = at == null ? i : at; throw e; };
    const word = () => { const m = /^[A-Za-z_$][\w$-]*/.exec(s.slice(i)); return m ? m[0] : s[i]; };
    function ws() {
      for (;;) {
        const c = s[i];
        if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
        if (c === '﻿' && i === 0) fail('bom', 'the file starts with an invisible "byte order mark".', 'some editors add it when saving. the corrected copy removes it.');
        if (c === '/' && (s[i + 1] === '/' || s[i + 1] === '*')) fail('comment', 'JSON doesn\'t allow comments (// or /* */).', 'delete the comment. if you want notes, the guide allows a "comment" field inside a preset.');
        return;
      }
    }
    function value() {
      ws();
      const c = s[i];
      if (c === undefined) fail('eof', 'the file ends before the configuration is finished.', closeHint());
      if (c === '{') return obj();
      if (c === '[') return arr();
      if (c === '"') return str();
      if (c === '-' || (c >= '0' && c <= '9')) return num();
      if (c === '+' || c === '.') fail('number', `numbers can't start with "${c}".`, c === '.' ? 'write 0.5, not .5.' : 'leave out the + sign.');
      if (c === '\'') fail('single-quote', 'text is in single quotes (\'…\').', 'JSON only accepts double quotes: "like this".');
      if (c === '“' || c === '”' || c === '‘' || c === '’') fail('smart-quote', 'there\'s a curly “smart” quote here.', 'word processors and notes apps swap " for “ ”. use a plain-text editor, or accept the corrected copy.');
      if (c === '}' || c === ']') fail('extra-comma', `a value is missing before this "${c}".`, 'there\'s probably an extra comma just before it.');
      if (c === ',') fail('double-comma', 'there are two commas in a row.', 'delete one of them.');
      const w = word();
      if (s.startsWith('true', i)) { i += 4; return true; }
      if (s.startsWith('false', i)) { i += 5; return false; }
      if (s.startsWith('null', i)) { i += 4; return null; }
      if (['NaN', 'undefined', 'Infinity'].includes(w)) fail('bad-literal', `"${w}" isn't allowed in JSON.`, 'put a real number here.');
      fail('unquoted', `"${w}" isn't in quotes.`, `text values need double quotes: "${w}".`);
    }
    function closeHint() {
      const open = stack[stack.length - 1];
      if (!open) return 'the file may have been cut off while copying.';
      const { line } = lineCol(s, open.at);
      return `a closing ${open.c === '{' ? '}' : ']'} is missing (it was opened on line ${line}). the file may also have been cut off while copying.`;
    }
    function obj() {
      stack.push({ c: '{', at: i }); i++;
      const out = {}, seen = new Set();
      ws();
      if (s[i] === '}') { i++; stack.pop(); return out; }
      for (;;) {
        ws();
        const c = s[i];
        if (c === undefined) fail('eof', 'the file ends inside an object.', closeHint());
        if (c === '}') fail('trailing-comma', 'there\'s a comma before this closing }.', 'the last item in a list or object has no comma after it. delete the comma.', lastComma);
        if (c === '\'') fail('single-quote', 'a name is in single quotes (\'…\').', 'JSON only accepts double quotes.');
        if (c === '“' || c === '”') fail('smart-quote', 'there\'s a curly “smart” quote here.', 'replace it with a plain " quote.');
        if (c !== '"') {
          const w = word();
          if (/^[A-Za-z_$]/.test(w)) fail('unquoted-key', `the name "${w}" needs double quotes around it.`, `write "${w}": …`);
          fail('unexpected', `unexpected "${c}" where a "name" should be.`, 'each item in { } is "name": value.');
        }
        const keyAt = i, k = str();
        if (seen.has(k)) dupes.push({ key: k, at: keyAt });
        seen.add(k);
        ws();
        if (s[i] !== ':') {
          if (s[i] === '=') fail('colon', `use a colon after "${k}", not =.`, `"${k}": value`);
          fail('colon', `a colon is missing after "${k}".`, `write "${k}": value`);
        }
        i++;
        out[k] = value();
        const end = i;
        ws();
        if (s[i] === ',') { lastComma = i; i++; continue; }
        if (s[i] === '}') { i++; stack.pop(); return out; }
        if (s[i] === undefined) fail('eof', 'the file ends inside an object.', closeHint());
        if (s[i] === ']') fail('bracket', 'this ] closes a list, but the open thing here is an object { }.', 'a } is probably missing before it, or a [ was never opened.');
        if (s[i] === '"' || s[i] === '{' || s[i] === '[') fail('missing-comma', 'a comma is missing here, at the end of this item.', 'items in an object are separated by commas. add a , where the arrow points.', end);
        fail('unexpected', `unexpected "${s[i]}" after the value of "${k}".`, 'a comma or a closing } should come next.');
      }
    }
    let lastComma = -1;
    function arr() {
      stack.push({ c: '[', at: i }); i++;
      const out = [];
      ws();
      if (s[i] === ']') { i++; stack.pop(); return out; }
      for (;;) {
        ws();
        if (s[i] === ']') fail('trailing-comma', 'there\'s a comma before this closing ].', 'the last item in a list has no comma after it. delete the comma.', lastComma);
        out.push(value());
        const end = i;
        ws();
        if (s[i] === ',') { lastComma = i; i++; continue; }
        if (s[i] === ']') { i++; stack.pop(); return out; }
        if (s[i] === undefined) fail('eof', 'the file ends inside a list.', closeHint());
        if (s[i] === '}') fail('bracket', 'this } closes an object, but the open thing here is a list [ ].', 'a ] is probably missing before it.');
        if (s[i] === '"' || s[i] === '{' || s[i] === '[' || /[-\d]/.test(s[i])) fail('missing-comma', 'a comma is missing here, at the end of this item.', 'items in a list are separated by commas. add a , where the arrow points.', end);
        fail('unexpected', `unexpected "${s[i]}" in a list.`, 'a comma or a closing ] should come next.');
      }
    }
    function str() {
      const start = i; i++;
      let out = '';
      for (;;) {
        const c = s[i];
        if (c === undefined) fail('string', 'a text value is never closed with a ".', 'add the closing " quote.', start);
        if (c === '\n') fail('string', 'a text value runs onto the next line.', 'a closing " quote is probably missing at the end of this line.', start);
        if (c === '"') { i++; return out; }
        if (c === '\\') {
          const n = s[i + 1], map = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
          if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) { out += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16)); i += 6; continue; }
          if (!(n in map)) fail('escape', `"\\${n || ''}" isn't a valid escape in JSON.`, 'use / instead of \\ in names, or write \\\\.');
          out += map[n]; i += 2; continue;
        }
        if (c < ' ') fail('string', 'a text value contains a hidden control character.', 'retype this text value.');
        out += c; i++;
      }
    }
    function num() {
      const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(s.slice(i));
      if (!m) fail('number', 'this number isn\'t written the way JSON expects.', 'write numbers like 0.5, 12.0 or -3.');
      const after = s[i + m[0].length];
      if (after === '.' || (after >= '0' && after <= '9')) fail('number', `"${s.slice(i, i + m[0].length + 1)}…" isn't a valid number.`, /^-?0\d/.test(s.slice(i)) ? 'numbers can\'t have a leading zero like 05: write 5 or 0.5.' : 'write numbers like 0.5 or 12.0, and use a dot, not a comma, for decimals.');
      i += m[0].length;
      return +m[0];
    }
    const v = value();
    ws();
    if (i < s.length) {
      if (s[i] === '}' || s[i] === ']') fail('extra-close', `there's an extra "${s[i]}" after the end of the configuration.`, 'delete it, or check the brackets above it match up.');
      if (s[i] === ',') fail('extra-close', 'there\'s a comma after the end of the configuration.', 'delete it.');
      fail('extra', 'there\'s more text after the end of the configuration.', 'everything has to sit inside the outer { }. did two configs get pasted together?');
    }
    return { value: v, dupes };
  }

  function syntax(text) {
    text = String(text == null ? '' : text);
    if (!text.trim()) return { ok: false, empty: true, msg: 'nothing to check yet.', hint: 'paste your config.json, or choose the file.' };
    try {
      const r = strictParse(text);
      const dupes = r.dupes.map(d => Object.assign({ key: d.key }, lineCol(text, d.at)));
      return { ok: true, value: r.value, dupes };
    } catch (e) {
      if (!e.kind) throw e;
      const sn = snippet(text, Math.max(0, Math.min(e.at, text.length)));
      return { ok: false, kind: e.kind, msg: e.message, hint: e.hint, at: e.at, line: sn.line, col: sn.col, lines: sn.lines };
    }
  }

  // Safe, mechanical syntax repairs only. Each one has exactly one sensible meaning.
  // Anything else (a missing quote, a missing bracket, single quotes around text) is left for the person.
  const SAFE_SYNTAX = new Set(['bom', 'trailing-comma', 'missing-comma', 'smart-quote', 'double-comma']);
  function repairSyntax(text) {
    let t = String(text);
    const changes = [];
    for (let n = 0; n < 200; n++) {
      const r = syntax(t);
      if (r.ok) return { ok: true, text: t, changes };
      if (!SAFE_SYNTAX.has(r.kind)) return { ok: false, text: t, changes, stuck: r };
      const where = `line ${r.line}`;
      if (r.kind === 'bom') { t = t.slice(1); changes.push({ layer: 'syntax', where: 'line 1', what: 'removed the invisible byte order mark at the start.' }); continue; }
      if (r.kind === 'trailing-comma' && t[r.at] === ',') { t = t.slice(0, r.at) + t.slice(r.at + 1); changes.push({ layer: 'syntax', where, what: 'removed a comma before a closing bracket.' }); continue; }
      if (r.kind === 'double-comma' && t[r.at] === ',') { t = t.slice(0, r.at) + t.slice(r.at + 1); changes.push({ layer: 'syntax', where, what: 'removed a doubled comma.' }); continue; }
      if (r.kind === 'missing-comma') { t = t.slice(0, r.at) + ',' + t.slice(r.at); changes.push({ layer: 'syntax', where, what: 'added a missing comma between two items.' }); continue; }
      if (r.kind === 'smart-quote') {
        // swap every curly double quote; curly single quotes inside text are left alone
        const before = t; t = t.replace(/[“”]/g, '"');
        if (t === before) return { ok: false, text: t, changes, stuck: r };
        changes.push({ layer: 'syntax', where: 'whole file', what: 'changed curly “smart” quotes to plain " quotes.' }); continue;
      }
      return { ok: false, text: t, changes, stuck: r };
    }
    return { ok: false, text: t, changes, stuck: syntax(t) };
  }

  // ================================================================ 2 + 3 · structure and documented rules
  function lev(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const nearest = (w, list) => { let best = null, bd = 99; for (const x of list) { const d = lev(String(w), x); if (d < bd) { bd = d; best = x; } } return bd <= Math.max(2, Math.floor(String(w).length / 3)) ? best : null; };
  function effectFix(name) {
    if (typeof name !== 'string') return null;
    const up = name.trim().toUpperCase();
    if (KNOWN.includes(up) && up !== name) return { to: up, why: 'effect names are written in capitals.' };
    if (ALIASES[up]) return { to: ALIASES[up], why: `the EP‑2350 calls this effect ${ALIASES[up]}.`, alias: true };
    return null;
  }
  const paramKeys = e => R[e] ? Object.keys(R[e].params) : [];
  function paramFix(effect, key) {
    const keys = paramKeys(effect);
    const hit = keys.find(k => k.toLowerCase() === String(key).toLowerCase() || k.toLowerCase().replace(/-/g, '') === String(key).toLowerCase().replace(/[-_ ]/g, ''));
    return hit && hit !== key ? hit : null;
  }
  const numberish = v => typeof v === 'string' && v.trim() !== '' && isFinite(+v.trim().replace(/,(?=\d+$)/, '.'));
  const toNum = v => +String(v).trim().replace(/,(?=\d+$)/, '.');

  // Every finding: { layer, state: 'fail'|'warn'|'info'|'ok', where, msg, fix? }
  // fix (when present) is something correct() will do if the user accepts it.
  function check(text, opts) {
    opts = opts || {};
    const out = { syntax: null, items: [], config: null, summary: null };
    const add = (layer, state, where, msg, fix) => out.items.push({ layer, state, where, msg, fix: fix || null });
    const syn = syntax(text);
    out.syntax = syn;
    if (!syn.ok) {
      out.repair = repairSyntax(text);
      out.summary = summarize(out);
      return out;
    }
    for (const d of syn.dupes) add('syntax', 'warn', `line ${d.line}`, `"${d.key}" appears twice in the same object. only the last one counts, which is easy to miss.`);
    const cfg = syn.value;
    out.config = cfg;

    // ---- structure
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
      add('structure', 'fail', 'whole file', Array.isArray(cfg) ? 'the file is a list [ ], but a config is one object { } with "name", "samples" and "presets".' : 'the file isn\'t an object { }. a config is one object with "name", "samples" and "presets".');
      out.summary = summarize(out); return out;
    }
    if (Array.isArray(cfg.list) && !cfg.presets) {
      add('structure', 'fail', 'whole file', 'this is a single effect (it has a "list"), not a whole config. the mic reads a config.json with a "presets" list. put this effect into a pack with ND FX Maker or the Forge.');
      out.summary = summarize(out); return out;
    }
    const extra = Object.keys(cfg).filter(k => !['name', 'samples', 'presets'].includes(k));
    if (extra.length) {
      const near = extra.map(k => ({ k, n: nearest(k, ['name', 'samples', 'presets']) }));
      near.forEach(({ k, n }) => add('structure', 'warn', 'top level', n ? `"${k}" looks like a misspelling of "${n}". the guide's config has "name", "samples" and "presets".` : `"${k}" isn't one of the guide's three sections ("name", "samples", "presets"). it's probably ignored, but it's worth checking it's not a typo.`, n && !(n in cfg) ? { kind: 'rename-key', path: [], from: k, to: n } : null));
    }
    if (typeof cfg.name !== 'string' || !cfg.name.trim()) add('structure', 'warn', 'top level', 'there\'s no "name" for the pack. the guide\'s config starts with one.');
    else add('structure', 'ok', 'top level', `pack name: "${cfg.name}".`);

    const P = cfg.presets;
    if (P === undefined) add('structure', 'fail', 'top level', 'there\'s no "presets" list, so the orange button has no effects to load.');
    else if (!Array.isArray(P)) add('structure', 'fail', '"presets"', '"presets" should be a list [ ] of effects.');
    else if (!P.length) add('structure', 'fail', '"presets"', 'the "presets" list is empty.');
    else {
      if (P.length !== 4) add('structure', 'warn', '"presets"', `${P.length} preset${P.length === 1 ? '' : 's'} found. the guide's presets section describes four slots (pos 0–3).`);
      else add('structure', 'ok', '"presets"', '4 presets: one for each orange-button slot.');
      const seenPos = new Map();
      P.forEach((p, i) => checkPreset(p, i, add, seenPos));
    }

    // ---- samples block
    if ('samples' in cfg) {
      const S = cfg.samples;
      if (!Array.isArray(S)) add('structure', 'fail', '"samples"', '"samples" should be a list [ ] of sample entries.');
      else {
        if (S.length > 4) add('structure', 'warn', '"samples"', `${S.length} sample entries: the mic has four white-button slots.`);
        const seen = new Map();
        S.forEach((s, i) => checkSample(s, i, add, seen));
        out.wanted = S.map(s => s && typeof s.file === 'string' ? s.file : null).filter(Boolean);
      }
    } else add('structure', 'info', '"samples"', 'no "samples" block, so the white button uses the mic\'s built-in sounds (that\'s how the guide describes it).');

    // ---- referenced files, when the page knows what's on hand
    if (opts.files && out.wanted) {
      const have = new Set(opts.files.map(n => String(n).toLowerCase()));
      const miss = out.wanted.filter(n => !have.has(String(n).toLowerCase()));
      if (miss.length) add('samples', 'fail', '"samples"', `config.json asks for ${miss.join(', ')}, which ${miss.length > 1 ? 'aren\'t' : 'isn\'t'} with the files you chose.`);
      else add('samples', 'ok', '"samples"', 'every sound the config asks for is there.');
    }

    // ---- size of the config itself
    const bytes = new TextEncoder().encode(text).length;
    if (bytes > 64 * 1024) add('structure', 'warn', 'whole file', `this config is ${Math.round(bytes / 1024)} KB. it shares the ~1 MB with your sounds.`);
    out.summary = summarize(out);
    return out;
  }

  function checkPreset(p, i, add, seenPos) {
    const w = `preset ${i + 1}`;
    if (!p || typeof p !== 'object' || Array.isArray(p)) return add('structure', 'fail', w, 'isn\'t a preset object { }.');
    const known = ['pos', 'name', 'comment', 'list', 'handle', 'shake', 'lfo', 'trigger'];
    for (const k of Object.keys(p)) if (!known.includes(k)) {
      const n = nearest(k, known);
      add('structure', 'warn', w, n ? `"${k}" looks like a misspelling of "${n}".` : `"${k}" isn't a preset field the guide describes.`, n && !(n in p) ? { kind: 'rename-key', path: ['presets', i], from: k, to: n } : null);
    }
    if (!('pos' in p)) add('structure', 'warn', w, `no "pos". the guide gives each preset a pos from 0 to 3 (this one would be ${i}).`);
    else if (!Number.isInteger(p.pos) || p.pos < 0 || p.pos > 3) add('structure', 'fail', w, `"pos": ${JSON.stringify(p.pos)} should be a whole number from 0 to 3.`, numberish(p.pos) && Number.isInteger(toNum(p.pos)) && toNum(p.pos) >= 0 && toNum(p.pos) <= 3 ? { kind: 'set', path: ['presets', i, 'pos'], to: toNum(p.pos), why: 'numbers are written without quotes.' } : null);
    else if (seenPos.has(p.pos)) add('structure', 'warn', w, `pos ${p.pos} is also used by preset ${seenPos.get(p.pos) + 1}. each slot should have its own pos.`);
    if (Number.isInteger(p.pos)) seenPos.set(p.pos, i);
    if ('name' in p && typeof p.name !== 'string') add('structure', 'warn', w, '"name" should be text in double quotes.');
    if ('comment' in p && typeof p.comment !== 'string') add('structure', 'warn', w, '"comment" should be text in double quotes.');
    const L = p.list;
    if (L === undefined) return add('structure', 'fail', w, 'no "list" of effects, so this slot has nothing to run.');
    if (!Array.isArray(L)) return add('structure', 'fail', w, '"list" should be a list [ ] of effects.');
    if (!L.length) return add('structure', 'fail', w, 'the effect "list" is empty.');
    const label = typeof p.name === 'string' && p.name.trim() ? `${w} · ${p.name.toLowerCase()}` : w;
    const names = [];
    let rowsBad = 0;
    L.forEach((x, r) => {
      const where = `${label} · row ${r}`;
      if (!x || typeof x !== 'object' || Array.isArray(x)) { rowsBad++; names.push(null); return add('effects', 'fail', where, 'isn\'t an effect object { "effect": … }.'); }
      let e = x.effect;
      if (e === undefined) {
        const k = Object.keys(x).find(k => k.toLowerCase() === 'effect');
        if (k) { add('effects', 'fail', where, `"${k}" should be written "effect", lowercase.`, { kind: 'rename-key', path: ['presets', i, 'list', r], from: k, to: 'effect' }); e = x[k]; }
        else { rowsBad++; names.push(null); return add('effects', 'fail', where, 'this row has no "effect" name.'); }
      }
      if (typeof e !== 'string') { rowsBad++; names.push(null); return add('effects', 'fail', where, '"effect" should be a name in double quotes, like "REVERB".'); }
      const fx = effectFix(e);
      let real = e;
      if (fx) { add('effects', 'fail', where, `"${e}" → the mic expects "${fx.to}". ${fx.why}`, { kind: 'set', path: ['presets', i, 'list', r, 'effect'], to: fx.to, why: fx.why }); real = fx.to; }
      else if (!KNOWN.includes(e)) {
        const n = nearest(e, KNOWN);
        rowsBad++; names.push(null);
        return add('effects', 'fail', where, `"${e}" isn't an EP‑2350 effect name${n ? `. did you mean "${n}"?` : '.'} the documented effects are ${Object.keys(R).join(', ')}.`);
      }
      names.push(real);
      if (!R[real]) {
        // SPRING: used in working packs, but its parameters aren't in the documented table the Forge uses
        add('effects', 'info', where, `${real} is used in working packs, but its parameters aren't in the table this checker uses, so they weren't checked.`);
        return;
      }
      for (const [k, v] of Object.entries(x)) {
        if (k.toLowerCase() === 'effect') continue;
        if (k === 'BUS' || k.toLowerCase() === 'bus') {
          if (k !== 'BUS') add('effects', 'fail', where, `"${k}" is written "BUS", in capitals.`, { kind: 'rename-key', path: ['presets', i, 'list', r], from: k, to: 'BUS' });
          if (v !== 1 && v !== 2) add('effects', 'fail', where, `BUS ${JSON.stringify(v)}: the guide's bus routing uses "BUS": 1 or "BUS": 2.`, (v === '1' || v === '2') ? { kind: 'set', path: ['presets', i, 'list', r, k], to: +v, why: 'numbers are written without quotes.' } : null);
          continue;
        }
        let key = k;
        const pf = paramFix(real, k);
        if (!R[real].params[k]) {
          if (pf) { add('effects', 'fail', where, `"${k}" → ${real}'s parameter is called "${pf}". parameter names have to match exactly.`, { kind: 'rename-key', path: ['presets', i, 'list', r], from: k, to: pf }); key = pf; }
          else { const n = nearest(k, paramKeys(real)); add('effects', 'fail', where, `${real} has no parameter "${k}"${n ? ` (did you mean "${n}"?)` : ''}. its parameters are ${paramKeys(real).join(', ')}.`); continue; }
        }
        const pr = R[real].params[key];
        let val = v;
        if (!isNum(v)) {
          if (numberish(v)) { val = toNum(v); add('effects', 'fail', where, `${key} is "${v}" in quotes. numbers are written without quotes${/,/.test(v) ? ' and with a dot for decimals' : ''}.`, { kind: 'set', path: ['presets', i, 'list', r, k], to: val, why: 'numbers are written without quotes.' }); }
          else { add('effects', 'fail', where, `${key} should be a number (${pr.min} to ${pr.max}), not ${JSON.stringify(v)}.`); continue; }
        }
        if (val < pr.min - EPS || val > pr.max + EPS) {
          const c = Math.min(pr.max, Math.max(pr.min, val));
          add('effects', 'fail', where, `${key} is ${val}, outside the documented range ${pr.min} to ${pr.max}.`, { kind: 'set', path: ['presets', i, 'list', r, k], to: c, why: `brought inside ${pr.min}–${pr.max}. this changes how the effect sounds.`, sound: true });
        }
      }
    });
    for (const e of Object.keys(R)) if (R[e].once && names.filter(n => n === e).length > 1) add('effects', 'fail', label, `${e} appears more than once. the guide marks it "use once per effect chain".`);
    if (!names.includes('SAMPLE') && !rowsBad) add('effects', 'warn', label, 'no SAMPLE block. without one, the grey button makes no sound in this slot (your voice still works).');
    if (!rowsBad && names.every(Boolean)) add('effects', 'ok', label, `${L.length} effect${L.length > 1 ? 's' : ''}: ${names.join(' → ')}.`);

    // ---- modulation
    for (const kind of ['handle', 'shake', 'lfo']) {
      if (!(kind in p)) continue;
      const m = p[kind], where = `${label} · ${kind}`;
      if (!m || typeof m !== 'object' || Array.isArray(m)) { add('modulation', 'fail', where, `"${kind}" should be an object like { "row": 1, "param": "cutoff", "depth": 0.5 }.`); continue; }
      const mk = kind === 'lfo' ? ['row', 'param', 'depth', 'shape', 'speed', 'phase', 'target'] : ['row', 'param', 'depth', 'target'];
      for (const k of Object.keys(m)) if (!mk.includes(k)) add('modulation', 'warn', where, `"${k}" isn't a ${kind} field the guide describes.`);
      if (!isNum(m.depth)) add('modulation', 'fail', where, `"depth" should be a number, not ${JSON.stringify(m.depth)}.`, numberish(m.depth) ? { kind: 'set', path: ['presets', i, kind, 'depth'], to: toNum(m.depth), why: 'numbers are written without quotes.' } : null);
      else if (m.depth === 0) add('modulation', 'warn', where, 'depth is 0, so this does nothing.');
      if (kind === 'lfo') {
        if (!F.LFO_SHAPES.includes(m.shape)) {
          const lc = typeof m.shape === 'string' && F.LFO_SHAPES.includes(m.shape.toLowerCase()) ? m.shape.toLowerCase() : null;
          add('modulation', 'fail', where, `shape ${JSON.stringify(m.shape)}: the guide's lfo shapes are ${F.LFO_SHAPES.join(', ')}.`, lc ? { kind: 'set', path: ['presets', i, 'lfo', 'shape'], to: lc, why: 'lfo shapes are lowercase.' } : null);
        }
        if (!isNum(m.speed)) add('modulation', 'fail', where, `"speed" should be a number, not ${JSON.stringify(m.speed)}.`, numberish(m.speed) ? { kind: 'set', path: ['presets', i, 'lfo', 'speed'], to: toNum(m.speed), why: 'numbers are written without quotes.' } : null);
        if ('phase' in m && !isNum(m.phase)) add('modulation', 'fail', where, '"phase" should be a number (the guide\'s example uses 0).');
      }
      if ('target' in m) {
        if (m.target !== 'lfo') add('modulation', 'fail', where, `"target": ${JSON.stringify(m.target)}. the guide only describes "target": "lfo", used on the handle to control the lfo.`);
        else {
          if (kind !== 'handle') add('modulation', 'warn', where, 'the guide shows "target": "lfo" on the handle only.');
          if (!p.lfo) add('modulation', 'fail', where, '"target": "lfo" controls this preset\'s lfo, but the preset has no lfo.');
          if (m.param !== 'speed') add('modulation', 'warn', where, `the guide's example of "target": "lfo" moves "speed", not ${JSON.stringify(m.param)}.`);
        }
        continue;
      }
      if (!('row' in m)) { add('modulation', 'fail', where, 'no "row", so the mic can\'t know which effect this moves.'); continue; }
      const row = isNum(m.row) ? m.row : numberish(m.row) ? toNum(m.row) : NaN;
      if (!isNum(m.row) && numberish(m.row)) add('modulation', 'fail', where, '"row" is a number in quotes.', { kind: 'set', path: ['presets', i, kind, 'row'], to: row, why: 'numbers are written without quotes.' });
      if (!Number.isInteger(row) || row < 0 || row >= L.length) {
        add('modulation', 'fail', where, `row ${JSON.stringify(m.row)} doesn't exist. rows count from 0, so this chain has rows 0 to ${L.length - 1}.${Number.isInteger(row) && row === L.length ? ' (counting from 1 by mistake is the usual cause.)' : ''}`);
        continue;
      }
      const eff = names[row];
      if (!eff || !R[eff]) continue;
      let param = m.param;
      if (!R[eff].params[param]) {
        const pf = paramFix(eff, param);
        if (pf) { add('modulation', 'fail', where, `"${param}" → ${eff}'s parameter is "${pf}".`, { kind: 'set', path: ['presets', i, kind, 'param'], to: pf, why: 'parameter names have to match exactly.' }); param = pf; }
        else {
          const other = names.findIndex(n => n && R[n] && R[n].params[param]);
          add('modulation', 'fail', where, `row ${row} is ${eff}, which has no "${param}"${other >= 0 ? `. ${names[other]} on row ${other} does: did the rows shift when an effect was added or removed?` : ''}. ${eff}'s parameters are ${paramKeys(eff).join(', ') || 'none'}.`);
          continue;
        }
      }
      add('modulation', 'ok', where, `moves ${eff} ${param} (row ${row}).`);
      const pr = R[eff].params[param];
      const bk = Object.keys(L[row]).find(k => k === param) || Object.keys(L[row]).find(k => k.toLowerCase() === param.toLowerCase());
      const base = bk === undefined ? undefined : isNum(L[row][bk]) ? L[row][bk] : numberish(L[row][bk]) ? toNum(L[row][bk]) : NaN;
      if (base === undefined) { add('modulation', 'info', where, `${eff} ${param} has no starting value written in the chain, so the mic uses its own.`); continue; }
      if (!isNum(m.depth) || !isNum(base)) continue;
      const ends = kind === 'lfo' ? [base - Math.abs(m.depth), base + Math.abs(m.depth)] : [base + m.depth];
      const out = ends.find(v => v < pr.min - EPS || v > pr.max + EPS);
      if (out !== undefined) add('modulation', 'warn', where, `${kind === 'lfo' ? 'base ± depth' : 'base + depth'} reaches ${+out.toFixed(4)}, past ${eff} ${param}'s documented ${pr.min} to ${pr.max}. the guide gives no rule for this; ND Custom FX Forge keeps inside the range.`);
    }
    if ('trigger' in p) {
      const t = p.trigger;
      if (!t || typeof t !== 'object' || !Number.isInteger(t.row)) add('modulation', 'warn', `${label} · trigger`, 'trigger should look like { "row": 0 }, pointing at the SAMPLE row.');
      else if (names[t.row] !== 'SAMPLE') add('modulation', 'warn', `${label} · trigger`, `trigger points at row ${t.row}${names[t.row] ? ` (${names[t.row]})` : ''}, but the hub's packs point it at the SAMPLE row${names.indexOf('SAMPLE') >= 0 ? ` (row ${names.indexOf('SAMPLE')})` : ''}. the guide shows trigger in an example without explaining it.`);
    }
  }

  function checkSample(s, i, add, seen) {
    const w = `sample entry ${i + 1}`;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return add('samples', 'fail', w, 'should be an object like { "file": "1.wav", "playmode": "oneshot" }.');
    for (const k of Object.keys(s)) if (!['file', 'playmode', 'pos'].includes(k)) {
      const n = nearest(k, ['file', 'playmode', 'pos']);
      add('samples', 'warn', w, n ? `"${k}" looks like a misspelling of "${n}".` : `"${k}" isn't a sample field the guide describes.`, n && !(n in s) ? { kind: 'rename-key', path: ['samples', i], from: k, to: n } : null);
    }
    if (typeof s.file !== 'string' || !s.file) add('samples', 'fail', w, 'no "file" name.');
    else {
      const f = s.file, lc = f.toLowerCase();
      if (/[\\/]/.test(f)) add('samples', 'fail', w, `"${f}" includes a folder. the mic reads files from the top level of its drive: use just the file name.`);
      else if (!/\.wav$/.test(lc)) add('samples', 'fail', w, `"${f}" isn't a .wav. the mic only plays WAV files.`);
      else if (f !== lc && /^[1-4]\.wav$/.test(lc)) add('samples', 'warn', w, `"${f}": the guide names the slots ${lc}, lowercase. some computers don't mind; the mic might.`, { kind: 'set', path: ['samples', i, 'file'], to: lc, why: 'the guide\'s file names are lowercase.' });
      else if (!/^[1-4]\.wav$/.test(lc)) add('samples', 'warn', w, `"${f}": the guide's sample slots are named 1.wav to 4.wav, and every pack on the hub uses those names.`);
    }
    if (!PLAYMODES.includes(s.playmode)) {
      const lc = typeof s.playmode === 'string' ? s.playmode.toLowerCase().replace(/[\s_/-]/g, '') : '';
      const fix = PLAYMODES.includes(lc) ? lc : null;
      add('samples', 'fail', w, `play mode ${JSON.stringify(s.playmode)}: the guide's modes are oneshot, hold and startstop.`, fix ? { kind: 'set', path: ['samples', i, 'playmode'], to: fix, why: 'play modes are written exactly oneshot, hold or startstop.' } : null);
    }
    if ('pos' in s) {
      if (!Number.isInteger(s.pos) || s.pos < 0 || s.pos > 3) add('samples', 'fail', w, `"pos": ${JSON.stringify(s.pos)} should be 0, 1, 2 or 3.`);
      else if (seen.has(s.pos)) add('samples', 'warn', w, `pos ${s.pos} is also used by entry ${seen.get(s.pos) + 1}.`);
      if (Number.isInteger(s.pos)) seen.set(s.pos, i);
    }
  }

  function summarize(out) {
    const n = st => out.items.filter(x => x.state === st).length;
    const fixable = out.items.filter(x => x.fix).length;
    let status;
    if (!out.syntax || !out.syntax.ok) status = 'syntax';
    else if (n('fail')) status = 'fail';
    else if (n('warn')) status = 'warn';
    else status = 'ok';
    return { status, fail: n('fail'), warn: n('warn'), fixable, layers: {
      syntax: out.syntax && out.syntax.ok ? (out.items.some(x => x.layer === 'syntax') ? 'warn' : 'ok') : 'fail',
      structure: worst(out, 'structure'), effects: worst(out, 'effects'), modulation: worst(out, 'modulation'), samples: worst(out, 'samples')
    } };
  }
  function worst(out, layer) {
    if (!out.syntax || !out.syntax.ok) return 'skipped';
    const xs = out.items.filter(x => x.layer === layer);
    if (!xs.length) return 'none';
    return xs.some(x => x.state === 'fail') ? 'fail' : xs.some(x => x.state === 'warn') ? 'warn' : 'ok';
  }

  // ================================================================ corrections
  // Returns { ok, text, changes, left } — `left` lists the problems no rule can safely fix.
  function correct(text) {
    const rep = repairSyntax(text);
    const changes = rep.changes.slice();
    if (!rep.ok) return { ok: false, text: null, changes, stuck: rep.stuck, left: [] };
    // apply semantic fixes until nothing changes (a renamed key can reveal a range problem)
    let t = rep.text;
    for (let pass = 0; pass < 6; pass++) {
      const r = check(t);
      const fixes = r.items.filter(x => x.fix);
      if (!fixes.length) break;
      const cfg = r.config;
      for (const x of fixes) {
        const f = x.fix;
        const parent = f.kind === 'rename-key' ? at(cfg, f.path) : at(cfg, f.path.slice(0, -1));
        if (!parent || typeof parent !== 'object') continue;
        if (f.kind === 'rename-key') {
          if (!(f.from in parent) || f.to in parent) continue;
          renameKey(parent, f.from, f.to);
          changes.push({ layer: x.layer, where: x.where, what: `renamed "${f.from}" to "${f.to}".` });
        } else {
          const key = f.path[f.path.length - 1];
          const before = parent[key];
          if (before === f.to) continue;
          parent[key] = f.to;
          changes.push({ layer: x.layer, where: x.where, what: `${key}: ${JSON.stringify(before)} → ${JSON.stringify(f.to)}${f.why ? '. ' + f.why : ''}`, sound: !!f.sound });
        }
      }
      t = write(cfg);
    }
    const final = check(t);
    return { ok: true, text: t, changes, left: final.items.filter(x => x.state === 'fail'), result: final };
  }
  function at(o, path) { let x = o; for (const k of path) { if (x == null) return null; x = x[k]; } return x; }
  function renameKey(obj, from, to) {
    const entries = Object.entries(obj);
    for (const k of Object.keys(obj)) delete obj[k];
    for (const [k, v] of entries) obj[k === from ? to : k] = v;
  }
  // Same writer the Forge uses (decimal points on parameter values, like the guide's examples);
  // falls back to plain JSON when the config holds something it doesn't write (true/false/null).
  function write(cfg) {
    try { return F.serialize(cfg); } catch (_) { return JSON.stringify(cfg, null, 2) + '\n'; }
  }

  // ================================================================ files
  // What a file really is, from its first bytes — a renamed MP3 still says it's an MP3.
  function sniff(u8) {
    if (!u8 || u8.length < 4) return 'empty';
    const t = (o, n) => String.fromCharCode(...u8.subarray(o, o + n));
    if (t(0, 4) === 'RIFF' && u8.length >= 12 && t(8, 4) === 'WAVE') return 'wav';
    if (t(0, 4) === 'RF64') return 'rf64';
    if (t(0, 3) === 'ID3' || (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0)) return 'mp3';
    if (t(0, 4) === 'FORM' && u8.length >= 12 && /AIF[FC]/.test(t(8, 4))) return 'aiff';
    if (t(0, 4) === 'fLaC') return 'flac';
    if (t(0, 4) === 'OggS') return 'ogg';
    if (u8.length >= 12 && t(4, 4) === 'ftyp') return 'm4a';
    if (t(0, 4) === 'caff') return 'caf';
    if (u8[0] === 0x7B || (u8[0] === 0xEF && u8[1] === 0xBB)) return 'text';
    if (t(0, 2) === 'PK') return 'zip';
    return 'unknown';
  }
  const KIND_WORDS = { mp3: 'an MP3', aiff: 'an AIFF', flac: 'a FLAC', ogg: 'an OGG', m4a: 'an M4A/AAC', caf: 'a CAF', rf64: 'an RF64 (very large WAV)', text: 'a text file', zip: 'a zip', unknown: 'not an audio format the hub recognises', empty: 'empty' };

  // The name the mic would need, and why the file's own name isn't it.
  function slotName(name) {
    const b = String(name).split('/').pop(), lc = b.toLowerCase();
    if (/^[1-4]\.wav$/.test(b)) return { slot: +b[0], exact: true };
    let m = /^([1-4])\.wav$/.exec(lc);
    if (m) return { slot: +m[1], exact: false, why: `"${b}" has capitals in the extension. rename it to ${m[1]}.wav.` };
    m = /^([1-4])\.wav\.wav$/.exec(lc);
    if (m) return { slot: +m[1], exact: false, why: `"${b}" ends in .wav.wav. your computer may be hiding extensions: rename it to ${m[1]}.wav.` };
    m = /^([1-4])\s*(\(\d+\)|-?\s*copy|\s\d+)\.wav$/.exec(lc);
    if (m) return { slot: +m[1], exact: false, why: `"${b}" looks like a duplicate your computer renamed. rename it to ${m[1]}.wav (and remove the old one).` };
    m = /^([1-4])\.(wave|aif|aiff|mp3|flac|m4a|ogg)$/.exec(lc);
    if (m) return { slot: +m[1], exact: false, why: m[2] === 'wave' ? `rename "${b}" to ${m[1]}.wav.` : `"${b}" isn't a WAV. convert it with Sample Forge.`, wrongType: m[2] !== 'wave' };
    m = /^(?:sample|slot|sound)?[\s_-]*0?([1-4])[\s_-].*\.wav$/.exec(lc) || /^(?:sample|slot|sound)[\s_-]*0?([1-4])\.wav$/.exec(lc);
    if (m) return { slot: +m[1], exact: false, guess: true, why: `"${b}" might be meant for slot ${m[1]}, but the mic only reads files named exactly ${m[1]}.wav.` };
    return null;
  }

  // files: [{ name, size, bytes: async () => Uint8Array }]. cfgText: optional config.json text.
  async function inspectSamples(files, cfgText) {
    const rows = [], add = (state, label, msg, slot) => rows.push({ state, label, msg, slot: slot || null });
    const slots = [null, null, null, null];
    const extras = [];
    let cfg = null;
    if (cfgText) { const s = syntax(cfgText); if (s.ok) cfg = s.value; }
    for (const f of files) {
      const sn = slotName(f.name);
      if (!sn) { extras.push(f); continue; }
      const k = sn.slot - 1;
      if (slots[k] && slots[k].name.exact && !sn.exact) { extras.push(Object.assign(f, { dupOf: sn.slot })); continue; }
      if (slots[k]) extras.push(Object.assign(slots[k].file, { dupOf: sn.slot }));
      slots[k] = { file: f, name: sn };
    }
    const info = [null, null, null, null], sizes = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const s = slots[k];
      if (!s) continue;
      const f = s.file, n = `${k + 1}.wav`;
      sizes[k] = f.size;
      if (!s.name.exact) add(s.name.guess ? 'warn' : 'fail', n, s.name.why, k + 1);
      let u8 = null;
      try { u8 = await f.bytes(); } catch (e) { add('fail', n, `couldn't read "${f.name}" (${e.message}).`, k + 1); continue; }
      const kind = sniff(u8);
      if (kind !== 'wav') {
        add('fail', n, `"${f.name}" is really ${KIND_WORDS[kind] || kind}${/\.wav$/i.test(f.name) ? ', renamed to .wav' : ''}. the mic only plays real WAV files: convert it with Sample Forge.`, k + 1);
        info[k] = { ok: false, kind };
        continue;
      }
      const w = F.parseWav(u8);
      info[k] = w;
      if (!w.ok) add('fail', n, `"${f.name}": ${w.err}.`, k + 1);
      else add('ok', n, `${w.float ? '32-bit float' : w.bits + '-bit'}, ${w.channels === 1 ? 'mono' : 'stereo'}, ${+(w.rate / 1000).toFixed(3)} kHz, ${w.duration.toFixed(2)} s, ${kb(f.size)}.`, k + 1);
    }
    // what's missing
    const wanted = cfg && Array.isArray(cfg.samples) ? cfg.samples.map(s => s && typeof s.file === 'string' ? s.file.toLowerCase() : null).filter(Boolean) : null;
    for (let k = 0; k < 4; k++) if (!slots[k]) {
      const n = `${k + 1}.wav`;
      if (wanted) add(wanted.includes(n) ? 'fail' : 'info', n, wanted.includes(n) ? `missing, and your config.json asks for it.` : 'not here, and your config.json doesn\'t ask for it.', k + 1);
      else if (cfg && !('samples' in cfg)) add('info', n, 'not here. your config uses the built-in sounds, so that\'s fine.', k + 1);
      else add('warn', n, 'missing. a full set is 1.wav to 4.wav.', k + 1);
    }
    if (wanted) for (const w of wanted) if (!/^[1-4]\.wav$/.test(w) && !files.some(f => f.name.toLowerCase() === w)) add('fail', w, `your config.json asks for "${w}", and it isn't among the files you chose.`);
    if (cfg && !('samples' in cfg) && slots.some(Boolean)) add('warn', 'config', 'your config.json has no "samples" block, so the mic plays its built-in sounds and ignores these wavs. add a samples block (Sample Forge and the Forge write one).');
    for (const e of extras) {
      if (e.dupOf) add('warn', e.name, `another file is already being used for slot ${e.dupOf}. keep only one ${e.dupOf}.wav on the drive.`);
      else if (/\.json$/i.test(e.name)) continue;
      else if (A && A.classify && A.classify(e.name) === 'system') add('warn', e.name, 'a hidden file your computer made. don\'t copy it: it only uses up space.');
      else add('info', e.name, 'the mic doesn\'t read this file (it only reads 1.wav to 4.wav). leave it off the drive.');
    }
    // storage, same maths as the assistant and the Forge (4 KB blocks)
    const cfgBytes = cfgText ? new TextEncoder().encode(cfgText).length : 0;
    const sp = F.storage(cfgBytes, sizes.filter(Boolean));
    const total = sizes.reduce((a, b) => a + b, 0);
    let storage;
    if (sp.used > CAP) storage = { state: 'fail', msg: `about ${kb(sp.used)} on the drive${cfgBytes ? ' with config.json' : ''}. the mic holds about 1 MB: ${kb(sp.used - CAP)} too much. shorten the sounds, make them mono or lower the sample rate (Sample Forge does all three).` };
    else if (sp.used > SAFE) storage = { state: 'warn', msg: `about ${kb(sp.used)} of ~1 MB. right at the limit: hidden files your computer adds may push it over.` };
    else storage = { state: total ? 'ok' : 'info', msg: total ? `about ${kb(sp.used)} of ~1 MB (${Math.round(sp.used / CAP * 100)}%).` : 'no sounds chosen yet.' };
    rows.push({ state: storage.state, label: 'size', msg: storage.msg });
    const has = s => rows.some(x => x.state === s);
    return { rows, slots: slots.map((s, k) => s ? { name: s.file.name, size: sizes[k], info: info[k] } : null), storage: Object.assign(sp, { total, cap: CAP }), status: has('fail') ? 'fail' : has('warn') ? 'warn' : 'ok' };
  }

  // A backup, a pack folder or the drive itself: what's there, and does it look complete?
  // entries: [{ path, size, bytes() }] (folder picker or zip). Top level only matters for the drive.
  async function inspectBackup(entries) {
    const rows = [], add = (state, label, msg) => rows.push({ state, label, msg });
    const classify = A && A.classify ? A.classify : () => 'other';
    // a folder picker puts the folder's own name first: strip it
    const tops = new Set(entries.map(e => e.path.split('/')[0]));
    const strip = tops.size === 1 && entries.length && entries.every(e => e.path.includes('/'));
    const rel = e => strip ? e.path.slice(e.path.indexOf('/') + 1) : e.path;
    const list = entries.map(e => ({ e, path: rel(e), base: rel(e).split('/').pop(), kind: classify(rel(e)), top: !rel(e).includes('/') }));
    const top = list.filter(x => x.top);
    const cfgs = list.filter(x => x.kind === 'config');
    const cfgTop = top.find(x => x.kind === 'config');
    const slotsTop = [1, 2, 3, 4].map(n => top.find(x => x.base.toLowerCase() === n + '.wav') || null);
    const system = list.filter(x => x.kind === 'system');
    const misnamed = top.filter(x => x.kind === 'config-misnamed' || x.kind === 'slot-misnamed');
    const nested = list.filter(x => !x.top && (x.kind === 'config' || x.kind === 'slot'));
    let cfgText = null, cfgCheck = null;
    if (cfgTop) {
      try { cfgText = new TextDecoder().decode(await cfgTop.e.bytes()); } catch (_) {}
      if (cfgText != null) {
        cfgCheck = check(cfgText);
        if (!cfgCheck.syntax.ok) add('fail', 'config.json', `found, but it isn't valid JSON (line ${cfgCheck.syntax.line}: ${cfgCheck.syntax.msg}). if this is your backup of a working setup, that's surprising: check the copy finished.`);
        else add(cfgCheck.summary.fail ? 'warn' : 'ok', 'config.json', `found and readable${cfgCheck.config && cfgCheck.config.name ? `: "${cfgCheck.config.name}"` : ''}${cfgCheck.summary.fail ? `. the config checker has ${cfgCheck.summary.fail} thing${cfgCheck.summary.fail > 1 ? 's' : ''} to look at` : ''}.`);
      }
    } else if (cfgs.length) add('warn', 'config.json', `found inside a folder (${cfgs[0].path}), not at the top level.`);
    else add('warn', 'config.json', 'not found. that\'s fine if the mic had no custom config (it then uses its own), but if you had one, it didn\'t get copied.');
    const wavInfo = [];
    for (let k = 0; k < 4; k++) {
      const x = slotsTop[k];
      if (!x) { wavInfo.push(null); continue; }
      let w = null;
      try { const u8 = await x.e.bytes(); w = sniff(u8) === 'wav' ? F.parseWav(u8) : { ok: false, err: 'not a real WAV file' }; } catch (e) { w = { ok: false, err: e.message }; }
      wavInfo.push(w);
    }
    const nWav = slotsTop.filter(Boolean).length, badWav = wavInfo.map((w, k) => w && !w.ok ? `${k + 1}.wav (${w.err})` : null).filter(Boolean);
    const cfgWants = cfgCheck && cfgCheck.config && Array.isArray(cfgCheck.config.samples);
    if (nWav === 4 && !badWav.length) add('ok', 'sounds', '1.wav to 4.wav found, all readable WAVs.');
    else if (nWav) add(badWav.length ? 'fail' : 'warn', 'sounds', `${nWav} of 4 found${badWav.length ? `; ${badWav.join(', ')}` : ''}.${nWav < 4 && cfgWants ? ' your config.json uses custom sounds, so a full backup needs all four.' : ''}`);
    else add(cfgWants ? 'fail' : 'info', 'sounds', cfgWants ? 'no 1.wav to 4.wav, but the config.json asks for them. copy the wavs too.' : 'no 1.wav to 4.wav. fine if the mic was using its built-in sounds.');
    if (misnamed.length) add('warn', 'file names', `${misnamed.map(x => '"' + x.base + '"').join(', ')}: duplicates or renamed copies. they won't be used by the mic; keep them out of a restore.`);
    if (nested.length) add('warn', 'folders', `${nested.slice(0, 3).map(x => x.path).join(', ')} ${nested.length > 1 ? 'are' : 'is'} inside a folder. on the drive, the mic only reads the top level.`);
    if (system.length) add('info', 'hidden files', `${system.length} hidden system file${system.length > 1 ? 's' : ''} (${[...new Set(system.map(x => x.base))].slice(0, 3).join(', ')}). harmless in a backup, but don't copy them back to the mic.`);
    const used = F.storage(cfgTop ? cfgTop.e.size : 0, slotsTop.filter(Boolean).map(x => x.e.size)).used;
    add(used > CAP ? 'warn' : 'info', 'size', `the mic's files come to about ${kb(used)} of ~1 MB.`);
    const has = s => rows.some(x => x.state === s);
    return {
      rows, status: has('fail') ? 'fail' : has('warn') ? 'warn' : 'ok',
      files: list.map(x => ({ path: x.path, size: x.e.size, kind: x.kind, top: x.top })),
      mic: [cfgTop, ...slotsTop].filter(Boolean).map(x => x.e),
      hasConfig: !!cfgTop, wavs: nWav, cfgCheck, total: list.reduce((a, x) => a + x.e.size, 0)
    };
  }

  // The drive itself, for "not enough disk space": everything on it, hidden files included.
  function diskReport(entries) {
    const classify = A && A.classify ? A.classify : () => 'other';
    const tops = new Set(entries.map(e => e.path.split('/')[0]));
    const strip = tops.size === 1 && entries.length && entries.every(e => e.path.includes('/'));
    const rel = e => strip ? e.path.slice(e.path.indexOf('/') + 1) : e.path;
    const groups = { mic: [], system: [], duplicate: [], nested: [], other: [] };
    for (const e of entries) {
      const p = rel(e), k = classify(p), top = !p.includes('/');
      const x = { path: p, size: e.size };
      if (top && (k === 'config' || k === 'slot')) groups.mic.push(x);
      else if (k === 'system' || /(^|\/)\./.test(p) || /^System Volume Information\//i.test(p)) groups.system.push(x);
      else if (k === 'config-misnamed' || k === 'slot-misnamed') groups.duplicate.push(x);
      else if (k === 'config' || k === 'slot') groups.nested.push(x);
      else groups.other.push(x);
    }
    const sum = xs => xs.reduce((a, x) => a + (x.size || 0), 0);
    const used = sum(entries.map(e => ({ size: e.size })));
    return { groups, sizes: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, sum(v)])), used, cap: CAP, count: entries.length };
  }

  const kb = n => n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(0, Math.round(n / 1024)) + ' KB';

  return { syntax, repairSyntax, check, correct, write, sniff, slotName, inspectSamples, inspectBackup, diskReport, kb, KNOWN, CAP };
});
