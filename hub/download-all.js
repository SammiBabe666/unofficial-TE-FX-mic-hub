/* DOWNLOAD ALL COLLECTIONS
 * Builds one zip of every fx-mic collection, in the browser, from each collection's own download
 * (the same links as the "download ↓" buttons), so it's always in step with the packs.
 * Each collection gets its own numbered folder. If a collection can't be fetched, the rest still
 * download and the missing ones are listed with their own links.
 * Optional: forge/chain-core.js (NDChain) adds a SIGNAL CHAIN EXAMPLES folder, built locally.
 * Optional: characters/library-core.js + its data files (NDVoice, ND_VOICE_SOUNDS) add the VOCAL CHARACTER
 *   LIBRARY folder, built locally from the same validated data as characters.html, with each character's
 *   generated signature sounds when they can be fetched.
 * Needs: assistant/collections.js (ND_COLLECTIONS), assistant/assistant-core.js (NDAssist.readZip),
 *        forge/forge-core.js (NDForge.zip)
 */
(() => {
  'use strict';
  const CAT = window.ND_COLLECTIONS || [], A = window.NDAssist, F = window.NDForge;
  const btns = [...document.querySelectorAll('[data-dlall]')];
  if (!btns.length || !CAT.length || !A || !F) return;
  // every button has a status line next to it, so progress shows wherever you clicked
  const lines = [...document.querySelectorAll('[data-dlall-status]')];
  const say = (html) => lines.forEach(l => { l.innerHTML = html; l.hidden = false; });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mb = n => (n / 1048576).toFixed(1) + ' MB';
  // github.com/…/raw/… redirects without the header browsers need; the raw host serves it directly
  const url = u => u.replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/raw\/([^/]+)\//, 'https://raw.githubusercontent.com/$1/$2/$3/');
  // plain ascii folder names, so every computer unzips them the same way
  const folder = (i, name) => String(i + 1).padStart(2, '0') + ' ' + name.normalize('NFKD').replace(/[‐-―]/g, '-').replace(/[^\x20-\x7E]/g, '').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().toUpperCase();
  const junk = p => /(^|\/)(__MACOSX|\.DS_Store|\._[^/]*|Thumbs\.db)(\/|$)/.test(p);
  let busy = false;

  async function run() {
    if (busy) return;
    busy = true;
    btns.forEach(b => { b.disabled = true; b.setAttribute('aria-busy', 'true'); });
    const files = [], got = [], failed = [];
    let bytes = 0;
    try {
      for (let i = 0; i < CAT.length; i++) {
        const c = CAT[i], dir = folder(i, c.name);
        say(`fetching ${i + 1} of ${CAT.length} · <b>${esc(c.name)}</b>…`);
        try {
          const r = await fetch(url(c.download), { cache: 'no-cache' });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const u8 = new Uint8Array(await r.arrayBuffer());
          let entries;
          try { entries = A.readZip(u8).filter(e => !junk(e.path)); }
          catch (e) { throw new Error('not a zip'); }
          // a collection zip usually has one top folder: drop it and use the numbered one instead
          const tops = new Set(entries.map(e => e.path.split('/')[0]));
          const strip = tops.size === 1 && entries.every(e => e.path.includes('/'));
          const mine = [];
          try {
            for (const e of entries) mine.push([dir + '/' + (strip ? e.path.slice(e.path.indexOf('/') + 1) : e.path), await e.bytes()]);
          } catch (e) {
            if (e.message !== 'NO_INFLATE') throw e;
            mine.length = 0; mine.push([dir + '.zip', u8]); // this browser can't unpack: keep the collection's own zip
          }
          files.push(...mine);
          bytes += u8.length;
          got.push(c);
        } catch (e) { failed.push({ c, why: e.message }); }
      }
      if (!got.length) {
        say(`couldn't fetch the collections right now. you can still download each one: ${CAT.map(c => `<a href="${esc(c.download)}">${esc(c.name)} ↓</a>`).join(' · ')}`);
        return;
      }
      // signal chain examples (forge 2.5): built here from chain-core, not downloaded, so they never duplicate a collection
      let chainsAdded = 0;
      try {
        const CH = window.NDChain;
        if (CH) {
          const dir = 'SIGNAL CHAIN EXAMPLES', enc = new TextEncoder(), ex = Object.keys(CH.EXAMPLES).map(CH.example);
          files.push([dir + '/signal-chain-examples.ndchain.json', enc.encode(CH.recipeText(ex))]);
          ex.forEach(c => { const k = CH.check(c); if (k.exportable) files.push([`${dir}/effects/${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`, enc.encode(k.presetText)]); });
          files.push([dir + '/README.txt', enc.encode(['SIGNAL CHAIN EXAMPLES · ND CUSTOM FX FORGE 2.5', '', 'five example chains from the Signal Chain Designer. they are starting points, not finished packs.', 'signal-chain-examples.ndchain.json: import it in the designer (my signal chains > import chains).', 'effects/: each compatible example as a single effect, the same format as the FX folders in the collections. not installable on their own: put them in a pack with the Forge or the designer.', 'Underground Warehouse uses a conceptual tremolo stage, so it is only in the recipe file.', '', 'designer: https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/chain.html', 'checked in a browser against the EP-2350 guide. not tested on hardware.', ''].join('\n'))]);
          chainsAdded = ex.length;
        }
      } catch (_) {}
      // vocal character library: built here from NDVoice, so every config is validated on the way in
      let voiceAdded = 0, voiceSounds = false;
      try {
        const VC = window.NDVoice, SND = window.ND_VOICE_SOUNDS || [];
        if (VC && VC.characters.length) {
          say('adding the vocal character library…');
          const vs = new Map();
          try {
            for (const s of SND) {
              const w = await Promise.all(s.micReady.map(async p => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return new Uint8Array(await r.arrayBuffer()); }));
              vs.set(s.id, { sound: s, wavs: w });
            }
            voiceSounds = vs.size > 0;
          } catch (_) { vs.clear(); }
          files.push(...VC.libraryFiles('VOCAL CHARACTER LIBRARY', voiceSounds ? id => vs.get(id) || null : null));
          voiceAdded = VC.characters.length;
        }
      } catch (_) {}
      say('packing the zip…');
      const date = new Date().toISOString().slice(0, 10);
      const readme = [
        'NOLA DRIFT · EP-2350 FX-MIC · ALL COLLECTIONS',
        `downloaded ${date} from https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/`,
        '',
        ...got.map((c, i) => `${folder(CAT.indexOf(c), c.name)}  ·  ${c.packs.map(p => p.name).join(', ')}`),
        ...(chainsAdded ? ['SIGNAL CHAIN EXAMPLES  ·  ' + chainsAdded + ' example chains for the signal chain designer (forge 2.5)'] : []),
        ...(voiceAdded ? ['VOCAL CHARACTER LIBRARY  ·  ' + voiceAdded + ' characters in 5 families, a pack each' + (voiceSounds ? ' (with their generated signature sounds)' : '')] : []),
        '',
        'HOW TO INSTALL',
        'the mic holds one pack at a time. open a pack\'s folder and copy its config.json and 1.wav-4.wav',
        'to the top level of the "fx-mic disk", replacing what\'s there, then eject.',
        '(some packs keep them in a samples or fx-mic-disk folder: copy the files, not the folder.)',
        'back up the files already on the mic first.',
        'THE LANDS BETWEEN is voice only (no samples, for legal reasons): copy just its config.json.',
        'BLOODBORNE: THE OLD BLOOD is voice only (no samples, for legal reasons): copy just its config.json.',
        '',
        'installation assistant: https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/#assistant',
        'recovery & safety center: https://sammibabe666.github.io/unofficial-TE-FX-mic-hub/recovery.html',
        '',
        'unofficial fan project. ep-2350 and fx-mic are products of teenage engineering.',
        'free forever. if they bring you joy: https://buymeacoffee.com/sammibabe666',
        ''
      ].join('\n');
      files.unshift(['README.txt', new TextEncoder().encode(readme)]);
      const zip = F.zip(files);
      const name = `NOLA_DRIFT_FX-MIC_ALL_COLLECTIONS_${date}.zip`;
      const href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      count();
      say(`✓ ${got.length} of ${CAT.length} collections · ${mb(zip.length)} · saved as <span class="files">${esc(name)}</span>. didn't start? <a href="${href}" download="${esc(name)}">save it here</a>.` +
        (failed.length ? `<br>couldn't fetch ${failed.map(f => `<a href="${esc(f.c.download)}">${esc(f.c.name)} ↓</a>`).join(' · ')}: download ${failed.length > 1 ? 'those' : 'that one'} on ${failed.length > 1 ? 'their' : 'its'} own.` : ''));
    } catch (e) {
      say(`something went wrong packing the zip (${esc(e.message)}). each collection can still be downloaded on its own below.`);
    } finally {
      busy = false;
      btns.forEach(b => { b.disabled = false; b.removeAttribute('aria-busy'); });
    }
  }
  // same counter as the other download buttons; adds to the lifetime total
  function count() {
    try { fetch('https://countapi.mileshilliard.com/api/v1/hit/noladrift_fxmic_dl_allpacks', { keepalive: true, mode: 'cors' }); } catch (_) {}
    try { window.goatcounter && window.goatcounter.count && window.goatcounter.count({ path: 'download-all-collections', title: 'Download: all collections', event: true }); } catch (_) {}
  }
  btns.forEach(b => b.addEventListener('click', run));
})();
