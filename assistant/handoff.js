/* Shared hand-off between the hub's tools and the Installation Assistant.
 * A finished build (its config.json and any WAVs) is stored in this browser's IndexedDB under
 * one key, then the assistant opens with ?assist=handoff and reads it back. Nothing goes in the
 * URL and nothing leaves the device. A new hand-off replaces the previous one.
 */
(function (root) {
  'use strict';
  const DB = 'nd-fxmic-handoff', ST = 'h', KEY = 'latest', MAX_AGE = 1000 * 60 * 60 * 24 * 7;
  const open = () => new Promise((ok, no) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
  const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(ST, mode), q = fn(t.objectStore(ST)); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
  // item: { source:'forge'|'fxmaker'|'sampleforge', name, files:[{name, bytes:Uint8Array}], meta:{} }
  const put = item => tx('readwrite', s => s.put(Object.assign({ created: Date.now() }, item), KEY));
  async function get() { try { const v = await tx('readonly', s => s.get(KEY)); return v && Date.now() - v.created < MAX_AGE ? v : null; } catch (_) { return null; } }
  const clear = () => tx('readwrite', s => s.delete(KEY)).catch(() => {});
  root.NDHandoff = { put, get, clear };
})(typeof self !== 'undefined' ? self : this);
