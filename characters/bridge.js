/* VOCAL CHARACTER LIBRARY · bridge to ND FX Maker and the installation assistant
 *
 * The library's characters (characters/data/*.js, through NDVoice) stay the only source of truth.
 * This file defines no character, preset or sound. It only reads them and turns them into:
 *   · ND FX Maker catalog entries (one "vocal characters" collection: four fx and up to four sounds per character)
 *   · installable files (config.json + 1.wav–4.wav) for the installation assistant, built and validated by NDVoice
 *   · character packages (the same zip the library page downloads)
 * It also reads "my characters" from the library's own IndexedDB store (nd-voice / chars), read-only,
 * so a saved, customised, evolved or mashed-up character is installed or combined exactly as saved.
 *
 * Loaded by characters.html, build.html (ND FX Maker) and index.html (the assistant), and by the tests in node.
 * Needs: NDVoice (characters/library-core.js + data files) and ND_VOICE_SOUNDS (characters/data/sounds.js).
 *
 * Catalog ids (stable, used in ND FX Maker share links):
 *   vc:<character>:<0-3>   a library character's preset       vs:<character>:<0-3>   its signature sound
 *   vu:<uid>:<0-3>         a preset of one of my characters   (sounds: the base character's vs: ids)
 *   vt:<n>:<0-3>           a character handed over unsaved from the library page (this tab only)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NDVoiceBridge = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COLLECTION = { id: 'voice', name: 'vocal characters', glyph: '◈', color: '#5b3f8c', page: 'characters.html', commercial: true };
  const VARIANTS = ['', 'short hit', 'reversed', 'octave down'];
  const TRANSIENT = 'nd-voice-to-fxmaker';
  const shortSound = s => String(s || '').replace(/^(a|an|the)\s+/i, '').replace(/,.*$/, '').trim();

  // the signature sound of a character (library, variant, mashup or saved), by its base character
  function soundFor(SOUNDS, ch) {
    if (!ch || !Array.isArray(SOUNDS)) return null;
    const id = ch.kind === 'library' ? ch.id : ch.base || (ch.recipe && (ch.recipe.base || (ch.recipe.mashup && ch.recipe.mashup[0]))) || (ch.mashup && ch.mashup[0]);
    return SOUNDS.find(s => s.id === id && Array.isArray(s.micReady) && s.micReady.length === 4) || null;
  }

  function meta(V, ch, key) {
    const fam = V.family(ch.family);
    return {
      key, id: ch.id || null, uid: ch.uid || null, name: ch.name, family: fam ? fam.name : 'my characters',
      tagline: ch.tagline || '', traits: (ch.traits || []).slice(), genres: (ch.genres || []).slice(),
      difficulty: ch.difficulty || '', stage: ch.stage || 'origin', kind: ch.kind || 'library'
    };
  }

  // a character's four presets as ND FX Maker fx entries. The preset is exactly what NDVoice writes into the
  // character's own config.json (V.epPreset: name, comment, list, handle, shake, lfo, trigger), minus "pos",
  // which ND FX Maker sets from the slot it lands in.
  function fxEntries(V, ch, prefix, errorsFor) {
    const m = meta(V, ch, prefix);
    return ch.presets.map((p, i) => {
      const ep = V.epPreset(p, i); delete ep.pos;
      const list = ep.list || [];
      return {
        id: `${prefix}:${i}`, c: COLLECTION.id, pack: ch.name, name: String(p.name).toLowerCase(),
        desc: p.comment || V.chainWords(p),
        chain: list.map(b => String(b.effect).toLowerCase()), sfirst: !!list.length && list[0].effect === 'SAMPLE',
        preset: ep, bad: errorsFor ? errorsFor(ep) : [],
        vc: Object.assign({ slot: i, role: p.role || V.SLOT_ROLES[i] }, m)
      };
    });
  }

  // the four signature sound files as ND FX Maker sound entries (urls are relative to the hub root)
  function soundEntries(V, ch, sound, prefix) {
    if (!sound) return [];
    const m = meta(V, ch, prefix), base = shortSound(sound.sound);
    return sound.micReady.map((url, i) => ({
      id: `${prefix}:${i}`, c: COLLECTION.id, pack: ch.name, name: VARIANTS[i] ? `${base} · ${VARIANTS[i]}` : base,
      url, bytes: sound.bytes[i], dur: sound.seconds[i], sr: 22050, mode: sound.playmodes[i],
      vc: Object.assign({ slot: i, sound: sound.sound, generated: true }, m)
    }));
  }

  // add the library to an ND FX Maker catalog. Safe to call twice: it never adds a second copy.
  function extendCatalog(CAT, V, SOUNDS, FXM) {
    if (!CAT || !V || !V.characters || !V.characters.length) return CAT;
    if (CAT.collections.some(c => c.id === COLLECTION.id)) return CAT;
    const errorsFor = FXM && CAT.rules ? (p => FXM.presetErrors(CAT.rules, p)) : null;
    CAT.collections.push(Object.assign({}, COLLECTION));
    for (const ch of V.characters) {
      CAT.fx.push(...fxEntries(V, ch, 'vc:' + ch.id, errorsFor));
      CAT.sounds.push(...soundEntries(V, ch, soundFor(SOUNDS, ch), 'vs:' + ch.id));
    }
    return CAT;
  }

  // add one saved or handed-over character (its fx only: its sounds are its base character's vs: entries)
  function addCharacter(CAT, V, ch, prefix, FXM) {
    if (CAT.fx.some(f => f.id === prefix + ':0')) return [];
    const errorsFor = FXM && CAT.rules ? (p => FXM.presetErrors(CAT.rules, p)) : null;
    const list = fxEntries(V, ch, prefix, errorsFor);
    list.forEach(f => { f.vc.mine = true; });
    CAT.fx.push(...list);
    return list;
  }

  // ND FX Maker state for a character: its four presets and, if it has them, its four sounds
  function fxmakerState(V, SOUNDS, ch, prefix) {
    const snd = soundFor(SOUNDS, ch);
    return {
      name: V.packName(ch.name),
      fx: [0, 1, 2, 3].map(i => `${prefix}:${i}`),
      s: snd ? snd.playmodes.map((m, i) => ({ id: `vs:${snd.id}:${i}`, mode: m })) : [null, null, null, null]
    };
  }
  function fxmakerHash(st) {
    const h = new URLSearchParams();
    if (st.name) h.set('n', st.name);
    h.set('fx', st.fx.map(x => x || '').join(','));
    h.set('s', st.s.map(x => x ? x.id + ':' + x.mode : '').join(','));
    return '#' + h.toString();
  }

  // ------------------------------------------------------------------ my characters (read-only)
  // Opens the library's own store with the library's own schema, so it can never create a second store.
  function idbAll() {
    return new Promise(ok => {
      try {
        if (typeof indexedDB === 'undefined') return ok([]);
        const r = indexedDB.open('nd-voice', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('chars', { keyPath: 'uid' });
        r.onerror = () => ok([]);
        r.onsuccess = () => {
          try {
            const t = r.result.transaction('chars', 'readonly'), q = t.objectStore('chars').getAll();
            q.onsuccess = () => { ok(q.result || []); r.result.close(); };
            q.onerror = () => { ok([]); r.result.close(); };
          } catch (_) { ok([]); }
        };
      } catch (_) { ok([]); }
    });
  }
  // → [{ key: 'u:<uid>', uid, character }] newest first. Records that no longer validate are skipped, not repaired.
  async function loadMine(V) {
    const recs = await idbAll(), out = [];
    recs.sort((a, b) => (b.updatedAt || b.savedAt || '').localeCompare(a.updatedAt || a.savedAt || ''));
    for (const rec of recs) {
      try {
        const r = V.importText(JSON.stringify(rec.envelope));
        if (r.characters.length) out.push({ key: 'u:' + rec.uid, uid: rec.uid, character: Object.assign(r.characters[0], { uid: rec.uid }) });
      } catch (_) {}
    }
    return out;
  }

  // a character handed to ND FX Maker from the library page without being saved (sessionStorage, this tab only)
  function putTransient(V, ch) {
    const all = getTransient(V, true);
    const env = V.envelope(ch), n = Date.now().toString(36);
    all.push({ n, envelope: env });
    sessionStorage.setItem(TRANSIENT, JSON.stringify(all.slice(-6)));
    return 'vt:' + n;
  }
  function getTransient(V, raw) {
    let all = [];
    try { all = JSON.parse(sessionStorage.getItem(TRANSIENT) || '[]'); } catch (_) {}
    if (!Array.isArray(all)) all = [];
    if (raw) return all;
    const out = [];
    for (const t of all) {
      try { const r = V.importText(JSON.stringify(t.envelope)); if (r.characters.length) out.push({ prefix: 'vt:' + t.n, character: r.characters[0] }); } catch (_) {}
    }
    return out;
  }

  // ------------------------------------------------------------------ files for the assistant and downloads
  const wavCache = new Map();
  async function wavs(sound, fetchFn) {
    if (wavCache.has(sound.id)) return wavCache.get(sound.id);
    const get = fetchFn || (typeof fetch === 'function' ? fetch : null);
    if (!get) throw new Error('no way to fetch the sound files here');
    const out = await Promise.all(sound.micReady.map(async p => { const r = await get(p); if (!r.ok) throw new Error(`couldn't fetch ${p} (HTTP ${r.status})`); return new Uint8Array(await r.arrayBuffer()); }));
    wavCache.set(sound.id, out);
    return out;
  }
  // the exact files that go on the mic. NDVoice validates (with the wavs, when there are sounds) and throws
  // if anything fails: an invalid or incomplete character never gets this far.
  async function installFiles(V, SOUNDS, ch, withSounds, fetchFn) {
    const snd = withSounds ? soundFor(SOUNDS, ch) : null;
    const pkg = snd ? V.characterFiles(ch, '', { sound: snd, wavs: await wavs(snd, fetchFn) }) : V.characterFiles(ch, '');
    const files = pkg.filter(([n]) => /^(config\.json|[1-4]\.wav)$/.test(n)).map(([name, bytes]) => ({ name, bytes }));
    if (!files.some(f => f.name === 'config.json')) throw new Error('no config.json was built');
    if (snd && files.filter(f => /^[1-4]\.wav$/.test(f.name)).length !== 4) throw new Error('the four sound files are incomplete');
    return files;
  }
  // the hand-off item the assistant loads (same shape as assistant/handoff.js stores)
  async function handoffItem(V, SOUNDS, ch, withSounds, fetchFn) {
    const files = await installFiles(V, SOUNDS, ch, withSounds, fetchFn);
    return { source: 'characters', name: ch.name, folder: V.folderName(ch.name).replace(/ /g, '_'), files, meta: { stage: ch.stage || 'origin', sounds: files.length === 5, character: ch.id || ch.uid || null } };
  }
  // the full character package (config, sounds, single fx, .ndvoice.json, artwork, readme) as a zip
  async function packageZip(V, SOUNDS, ch, withSounds, fetchFn) {
    const snd = withSounds ? soundFor(SOUNDS, ch) : null, dir = V.folderName(ch.name);
    const files = snd ? V.characterFiles(ch, dir, { sound: snd, wavs: await wavs(snd, fetchFn) }) : V.characterFiles(ch, dir);
    return { name: `${dir.replace(/ /g, '_')}${snd ? '_WITH_SOUNDS' : ''}.zip`, bytes: V.zip(files) };
  }

  return { COLLECTION, TRANSIENT, soundFor, meta, fxEntries, soundEntries, extendCatalog, addCharacter, fxmakerState, fxmakerHash, loadMine, putTransient, getTransient, wavs, installFiles, handoffItem, packageZip };
});
