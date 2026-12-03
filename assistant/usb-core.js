/* FX-MIC INSTALLATION ASSISTANT · usb direct install core
 *
 * The EP-2350 shows up on a computer as a small USB drive (the "fx-mic disk"). Where the browser
 * has the File System Access API (Chrome and Edge on a computer), the person picks that drive
 * with the browser's own folder picker and this file reads and writes it:
 *   window.showDirectoryPicker() → FileSystemDirectoryHandle → getFileHandle() → createWritable() / getFile()
 * No WebUSB, no MIDI, no serial: the mic is a mounted disk, nothing more.
 *
 * What this file can and can't know:
 *   · it can read and write files in the folder the person chose, and read them back to check
 *   · it can't prove that folder is the mic (it looks for safe signs and asks when unsure)
 *   · it can't eject the drive and it can't tell whether the mic loaded the pack
 *
 * Safety rules kept everywhere below:
 *   · only config.json and 1.wav–4.wav at the top level are ever written
 *   · nothing is formatted, no firmware is touched, unrelated files are never deleted
 *   · a file is only removed to make room when it's one being replaced and a checked backup exists
 *   · WAV bytes are passed through untouched (Uint8Array in, the same bytes out)
 *   · samples are written first and config.json last, so a failed install never leaves a new
 *     config pointing at missing sounds
 *
 * Shared with the rest of the assistant: file rules (assistant-core.js), zip + crc + storage maths
 * (forge/forge-core.js). Runs in the browser and in Node (tests use mock handles).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../forge/forge-core.js'), require('./assistant-core.js'));
  else root.NDUsb = factory(root.NDForge, root.NDAssist);
})(typeof self !== 'undefined' ? self : this, function (F, A) {
  'use strict';

  const SLOTS = ['1.wav', '2.wav', '3.wav', '4.wav'];
  const PACK_FILES = ['config.json'].concat(SLOTS);
  const CAP = F.STORAGE.cap, BLOCK = F.STORAGE.block;
  const rnd = n => Math.ceil((n || 0) / BLOCK) * BLOCK;
  const PICKER_ID = 'nd-fxmic';

  // ------------------------------------------------------------------ what this browser can do
  // Capability detection only. The platform is used to pick the right instructions (files app
  // on a phone, finder/explorer on a computer), never to decide whether direct install works.
  function capabilities(env) {
    env = env || (typeof window !== 'undefined' ? window : {});
    const nav = env.navigator || {};
    const ua = nav.userAgent || '';
    const ios = /iPhone|iPad|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    let top = true;
    try { top = env.self === env.top; } catch (_) { top = false; }
    const direct = typeof env.showDirectoryPicker === 'function' && env.isSecureContext !== false && top &&
      typeof (env.FileSystemFileHandle || function () {}).prototype.createWritable === 'function';
    return {
      direct,
      os: ios ? 'ios' : android ? 'android' : 'desktop',
      mobile: ios || android,
      inflate: typeof env.DecompressionStream !== 'undefined',
      why: direct ? null : typeof env.showDirectoryPicker !== 'function' ? 'no-api' : !top ? 'frame' : env.isSecureContext === false ? 'insecure' : 'no-write'
    };
  }

  // the install methods worth showing on this device, best first
  function methods(cap) {
    const out = [];
    if (cap.os === 'desktop') {
      // chrome / edge write straight to the drive; safari, firefox and the rest get zip install,
      // which reads the drive for backup and checking and leaves only the drag-and-drop to you
      out.push(cap.direct ? 'usb' : 'mobile');
      out.push('manual');
    } else if (cap.os === 'android') {
      if (cap.direct) out.push('usb');
      out.push('mobile');
    } else {
      out.push('mobile', 'manual');
    }
    return out;
  }

  // ------------------------------------------------------------------ errors in plain words
  const named = (name, message) => Object.assign(new Error(message || name), { name });
  function explain(e) {
    const n = e && e.name, m = e && e.message;
    if (n === 'AbortError') return { code: 'cancelled', msg: 'no drive chosen. that\'s fine: press connect again when the fx‑mic disk is showing.' };
    if (n === 'SecurityError') return { code: 'blocked', msg: 'your browser won\'t open that folder (it protects some system folders). choose the fx‑mic disk itself.' };
    if (n === 'NotAllowedError') return { code: 'permission', msg: 'permission to change files on the drive wasn\'t given. press connect again and choose "edit files" / "allow" when the browser asks.' };
    if (n === 'NotFoundError' || n === 'NotReadableError' || n === 'InvalidStateError') return { code: 'disconnected', msg: 'the drive can\'t be reached any more. it may have been unplugged, ejected or gone to sleep. connect the mic again and press reconnect.' };
    if (n === 'QuotaExceededError') return { code: 'full', msg: 'the drive is full. the fx‑mic holds about 1 MB: delete hidden files on it (see "not enough disk space" in the recovery center) or use smaller sounds.' };
    if (n === 'NoModificationAllowedError' || n === 'InvalidModificationError') return { code: 'locked', msg: 'the drive wouldn\'t let that file be changed. it may be read‑only, or another app has it open. close other apps using the drive and try again.' };
    if (n === 'VerifyError') return { code: 'verify', msg: 'the file was written but reading it back gave different bytes. the drive may be failing or was unplugged mid‑write. try again.' };
    if (n === 'TypeError' && /removeEntry|getFileHandle/.test(m || '')) return { code: 'unknown', msg: 'the drive refused that file name.' };
    return { code: 'unknown', msg: 'something unexpected happened' + (m ? ' (' + m + ')' : '') + '.' };
  }

  // ------------------------------------------------------------------ connect
  async function permission(h, ask) {
    const o = { mode: 'readwrite' };
    if (!h || typeof h.queryPermission !== 'function') return 'granted';
    let p = await h.queryPermission(o);
    if (p !== 'granted' && ask && typeof h.requestPermission === 'function') p = await h.requestPermission(o);
    return p;
  }
  // must be called straight from a click: browsers only open the picker for a real interaction
  async function connect(env) {
    env = env || window;
    if (typeof env.showDirectoryPicker !== 'function') throw named('NotSupportedError', 'this browser can\'t write to a drive');
    const h = await env.showDirectoryPicker({ id: PICKER_ID, mode: 'readwrite' });
    const p = await permission(h, true);
    if (p !== 'granted') throw named('NotAllowedError');
    await probe(h);
    return h;
  }
  // a cheap read that fails fast when the drive has gone away
  async function probe(h) { const it = h.entries(); await it.next(); return true; }

  // ------------------------------------------------------------------ inspect the drive
  // Top level only: the mic only reads the top level. Sub-folders are listed but never opened.
  const SYS_DIRS = /^(\.Spotlight-V100|\.Trashes|\.fseventsd|\.TemporaryItems|System Volume Information|\$RECYCLE\.BIN|\.DocumentRevisions-V100)$/i;
  async function inspect(h) {
    const files = [], dirs = [];
    for await (const [name, e] of h.entries()) {
      if (e.kind === 'directory') { dirs.push({ name, system: SYS_DIRS.test(name) }); continue; }
      let size = null;
      try { size = (await e.getFile()).size; } catch (_) {}
      files.push({ name, size, kind: A.classify(name), handle: e });
    }
    files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    // FAT drives ignore case: Config.JSON is the same file as config.json
    const pack = {};
    for (const n of PACK_FILES) pack[n] = files.find(f => f.name === n) || files.find(f => f.name.toLowerCase() === n) || null;
    const present = PACK_FILES.filter(n => pack[n]);
    const other = files.filter(f => !present.some(n => pack[n] === f));
    const visibleOther = other.filter(f => f.kind !== 'system');
    const userDirs = dirs.filter(d => !d.system);
    const used = files.reduce((a, f) => a + rnd(f.size), 0);
    const bytes = files.reduce((a, f) => a + (f.size || 0), 0);

    // is this the fx-mic disk? safe signs only; when in doubt, ask the person
    const signs = [], doubts = [];
    const nm = String(h.name || '');
    if (/fx.?mic|ting/i.test(nm)) signs.push(`the drive is called "${nm}"`);
    if (present.length) signs.push(`it holds ${present.join(', ')}, the files the fx‑mic uses`);
    if (bytes > CAP * 1.5) doubts.push(`it holds ${Math.round(bytes / 1024)} KB of files, far more than the fx‑mic's ~${Math.round(CAP / 1024)} KB`);
    if (userDirs.length > 2) doubts.push(`it has ${userDirs.length} folders, and the fx‑mic disk normally has none`);
    if (visibleOther.length > 12) doubts.push(`it has ${visibleOther.length} other files`);
    const looks = doubts.length ? 'unlikely' : signs.length ? 'likely' : 'unsure';
    return { name: nm, files, dirs, pack, present, other, visibleOther, userDirs, used, bytes, looks, signs, doubts, empty: !present.length };
  }

  // ------------------------------------------------------------------ backup
  async function readFile(fileHandle) {
    const f = await fileHandle.getFile();
    const u8 = new Uint8Array(await f.arrayBuffer());
    if (u8.length !== f.size) throw named('VerifyError');
    return u8;
  }
  // reads the pack files currently on the drive (the ones an install could replace)
  async function readBackup(insp) {
    const out = [];
    for (const n of PACK_FILES) { const f = insp.pack[n]; if (f) out.push({ name: n, bytes: await readFile(f.handle) }); }
    return out;
  }
  // backup files picked by hand (phones): entries from NDAssist.entriesFromFiles, top level names only
  async function backupFromEntries(entries) {
    const out = [];
    for (const n of PACK_FILES) {
      const e = entries.find(x => x.path.split('/').pop().toLowerCase() === n);
      if (e) out.push({ name: n, bytes: await e.bytes() });
    }
    return out;
  }
  function stamp(d) {
    d = d || new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }
  // builds the backup zip and opens it again to prove every file is in it, byte for byte.
  // Only after that check passes does anything call it a backup.
  async function makeBackup(files, meta) {
    meta = meta || {};
    if (!files.length) throw named('EmptyBackup', 'nothing to back up');
    const when = stamp(meta.date);
    const name = `fx-mic-backup-${when}.zip`;
    const readme = [
      `fx-mic backup · ${when.replace('_', ' ')}${meta.drive ? ' · from "' + meta.drive + '"' : ''}`,
      '',
      'made in your browser by the installation assistant on the nola drift fx-mic hub,',
      'right before installing' + (meta.pack ? ' "' + meta.pack + '"' : ' a pack') + '.',
      '',
      `files: ${files.map(f => f.name + ' (' + f.bytes.length + ' bytes)').join(', ')}`,
      '',
      'to restore: copy these files to the top level of the "fx-mic disk", replacing what is there, then eject.',
      'or open the installation assistant with the mic connected and use "restore my backup".',
      'this zip was checked in the browser after it was made. it was not checked on the fx-mic itself.',
      ''
    ].join('\n');
    const zip = F.zip(files.map(f => [f.name, f.bytes]).concat([['BACKUP-README.txt', new TextEncoder().encode(readme)]]));
    await verifyZip(zip, files);
    return { name, zip, files, when, bytes: files.reduce((a, f) => a + f.bytes.length, 0) };
  }
  async function verifyZip(zip, files) {
    const ents = A.readZip(zip);
    for (const f of files) {
      const e = ents.find(x => x.path === f.name);
      if (!e) throw named('VerifyError', f.name + ' missing from zip');
      const b = await e.bytes(); // crc checked inside
      if (!same(b, f.bytes)) throw named('VerifyError', f.name + ' differs in zip');
    }
    return true;
  }
  function same(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // ------------------------------------------------------------------ the pack, as files
  // set: one install set from NDAssist.locate(); only the files the mic reads are taken.
  async function packFiles(set) {
    const out = [];
    if (set.config) out.push({ name: 'config.json', bytes: await set.config.bytes() });
    const seen = new Set();
    for (const w of set.wavs) {
      const n = w.path.split('/').pop().toLowerCase();
      if (!SLOTS.includes(n) || seen.has(n)) continue;
      seen.add(n);
      out.push({ name: n, bytes: await w.bytes() });
    }
    return order(out);
  }
  // samples first, config.json last
  function order(files) {
    return files.slice().sort((a, b) => (a.name === 'config.json') - (b.name === 'config.json') || a.name.localeCompare(b.name));
  }
  // a flat zip of just the files the mic reads (for phones and for anyone copying by hand)
  function installZip(files, packName) {
    const slug = String(packName || 'pack').normalize('NFKD').replace(/[^\x20-\x7E]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase() || 'PACK';
    return { name: `FX-MIC-INSTALL-${slug}.zip`, zip: F.zip(order(files).map(f => [f.name, f.bytes])) };
  }

  // ------------------------------------------------------------------ plan
  function plan(insp, files) {
    const write = order(files).map(f => {
      const old = insp ? insp.pack[f.name] : null;
      return { name: f.name, size: f.bytes.length, old: old ? { name: old.name, size: old.size } : null };
    });
    const replace = write.filter(w => w.old);
    const add = write.filter(w => !w.old);
    const touched = new Set(write.map(w => w.old && w.old.name).filter(Boolean));
    const keep = insp ? insp.files.filter(f => !touched.has(f.name)) : [];
    const keepUsed = keep.reduce((a, f) => a + rnd(f.size), 0);
    const after = keepUsed + write.reduce((a, w) => a + rnd(w.size), 0);
    // stale samples: a sample pack leaves config.json alone; a config-only pack leaves old wavs
    const leaves = PACK_FILES.filter(n => insp && insp.pack[n] && !write.some(w => w.name === n));
    return { write, replace, add, keep, leaves, after, cap: CAP, fits: after <= CAP, hiddenUsed: keep.filter(f => f.kind === 'system').reduce((a, f) => a + rnd(f.size), 0) };
  }

  // ------------------------------------------------------------------ write
  // Writes one file at a time and reads each back. Stops at the first failure and says exactly
  // what was and wasn't written. opts.freeSpace lets it remove a file it is *replacing* (never
  // anything else) when the drive is too full for the browser's temporary copy, and only when
  // the caller has a checked backup. Returns { ok, done, failed, error, remaining }.
  async function writePack(h, files, opts) {
    opts = opts || {};
    const list = order(files), done = (opts.done || []).slice(), freed = [];
    const tell = (name, state) => { if (opts.onProgress) opts.onProgress({ name, state, done: done.slice() }); };
    for (const f of list) {
      if (done.includes(f.name)) continue;
      tell(f.name, 'writing');
      try {
        if (!(f.bytes instanceof Uint8Array)) throw named('TypeError', 'not binary');
        await writeOne(h, f, opts, freed);
        done.push(f.name);
        tell(f.name, 'written');
      } catch (e) {
        tell(f.name, 'failed');
        return { ok: false, done, freed, failed: f.name, error: explain(e), raw: e, remaining: list.map(x => x.name).filter(n => !done.includes(n)) };
      }
    }
    return { ok: true, done, freed };
  }
  async function writeOne(h, f, opts, freed) {
    let w = null;
    try {
      const fh = await h.getFileHandle(f.name, { create: true });
      w = await fh.createWritable({ keepExistingData: false });
      await w.write(f.bytes);
      await w.close();
      w = null;
    } catch (e) {
      if (w) { try { await w.abort(); } catch (_) {} }
      // Chrome writes to a temporary copy first; on a nearly full 1 MB drive that copy may not fit
      // next to the old file. The old file is in the checked backup, so remove it and try once more.
      const full = e && (e.name === 'QuotaExceededError' || e.name === 'NoModificationAllowedError');
      if (full && opts.freeSpace && !freed.includes(f.name) && opts.replacing && opts.replacing.includes(f.name)) {
        freed.push(f.name);
        await h.removeEntry(f.name);
        return writeOne(h, f, opts, freed);
      }
      throw e;
    }
    // read it back: same size, same bytes
    const back = await readFile(await h.getFileHandle(f.name));
    if (!same(back, f.bytes)) throw named('VerifyError');
  }

  // ------------------------------------------------------------------ restore
  // Writes the backup back and removes only the files this install added that weren't there before.
  async function restore(h, backupFiles, added, opts) {
    const r = await writePack(h, backupFiles, Object.assign({}, opts, { freeSpace: true, replacing: PACK_FILES }));
    if (!r.ok) return r;
    const removed = [];
    for (const n of added || []) {
      if (backupFiles.some(f => f.name === n) || !PACK_FILES.includes(n)) continue;
      try { await h.removeEntry(n); removed.push(n); }
      catch (e) { if (e && e.name !== 'NotFoundError') return Object.assign(r, { ok: false, failed: n, error: explain(e), removed }); }
    }
    return Object.assign(r, { removed });
  }

  // ------------------------------------------------------------------ verify
  // Compares what's on the drive with the files that were installed. A file check, nothing more:
  // whether the mic loads it is something only the mic can show.
  async function verify(h, files) {
    const insp = await inspect(h);
    return compare(insp.files.map(f => ({ name: f.name, size: f.size, bytes: () => readFile(f.handle) })), files, insp);
  }
  // also used on phones, where the person picks the files on the drive by hand
  async function compare(onDrive, files, insp) {
    const rows = [], add = (state, label, msg) => rows.push({ state, label, msg, verify: 'file' });
    const find = n => onDrive.find(x => x.name === n) || onDrive.find(x => x.name.toLowerCase() === n);
    const per = [];
    for (const f of order(files)) {
      const d = find(f.name);
      if (!d) { per.push({ name: f.name, state: 'missing', want: f.bytes.length }); continue; }
      let match = false;
      try { match = d.size === f.bytes.length && same(await d.bytes(), f.bytes); } catch (_) {}
      per.push({ name: f.name, state: match ? 'match' : 'differs', want: f.bytes.length, got: d.size });
    }
    const cfg = per.find(p => p.name === 'config.json');
    const wavs = per.filter(p => p.name !== 'config.json');
    if (cfg) add(cfg.state === 'match' ? 'ok' : 'fail', 'configuration', cfg.state === 'missing' ? 'config.json isn\'t at the top level of the drive.' : cfg.state === 'match' ? `config.json is there, ${cfg.got} bytes.` : `config.json is there but different from the pack's (${cfg.got} bytes, expected ${cfg.want}).`);
    if (wavs.length) {
      const miss = wavs.filter(p => p.state === 'missing').map(p => p.name), diff = wavs.filter(p => p.state === 'differs').map(p => p.name);
      if (!miss.length && !diff.length) add('ok', 'samples', `${wavs.map(p => p.name).join(', ')} are there: ${wavs.map(p => Math.max(1, Math.round(p.got / 1024)) + ' KB').join(', ')}.`);
      else add('fail', 'samples', [miss.length ? `${miss.join(', ')} missing` : '', diff.length ? `${diff.join(', ')} different from the pack` : ''].filter(Boolean).join('; ') + '.');
    }
    const all = per.every(p => p.state === 'match');
    add(all ? 'ok' : 'fail', 'pack match', all ? 'every file on the drive matches the pack byte for byte.' : 'the drive doesn\'t match the pack yet.');
    if (insp && insp.dirs.some(d => !d.system)) add('info', 'folders', 'there are folders on the drive. the mic ignores them, which is fine as long as the pack files are at the top level.');
    return { rows, per, ok: all, status: all ? 'ok' : 'fail' };
  }

  // ------------------------------------------------------------------ fetch a published pack
  // github.com/…/raw/… redirects without the header browsers need; the raw host serves it directly
  const fetchable = u => String(u).replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/raw\/([^/]+)\//, 'https://raw.githubusercontent.com/$1/$2/$3/');
  async function fetchZip(url, fetchFn) {
    const r = await (fetchFn || fetch)(fetchable(url), { cache: 'no-cache' });
    if (!r.ok) throw named('FetchError', 'HTTP ' + r.status);
    const u8 = new Uint8Array(await r.arrayBuffer());
    return { entries: A.readZip(u8), zips: [{ name: url.split('/').pop().split('?')[0], count: 0 }], bytes: u8.length };
  }

  return { SLOTS, PACK_FILES, CAP, PICKER_ID, capabilities, methods, explain, permission, connect, probe, inspect, readBackup, backupFromEntries, makeBackup, verifyZip, packFiles, order, installZip, plan, writePack, restore, verify, compare, fetchable, fetchZip, stamp, same };
});
