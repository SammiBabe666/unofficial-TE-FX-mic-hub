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
  // Every hand-off passes the FX Stability Guard here, whichever tool sends it: a blocked
  // configuration never reaches the assistant, and a review-required one only after the person
  // confirmed it in the sending tool (item.guardAck) in a profile that allows it.
  function guardCheck(item) {
    const f = (item.files || []).find(x => x && x.name === 'config.json');
    if (!f) return null;
    const G = root.NDGuard;
    // a build sent to the recovery center only to be inspected: stamped, not gated (the assistant gates every install)
    if (item.purpose === 'check') return G ? { outcome: G.check(typeof f.bytes === 'string' ? f.bytes : new TextDecoder().decode(f.bytes)).outcome, mode: 'check-only', rules: G.VERSION } : { mode: 'check-only' };
    if (!G) throw new Error('the FX Stability Guard isn\'t loaded on this page, so nothing can be sent to the installation assistant. reload the page.');
    const text = typeof f.bytes === 'string' ? f.bytes : new TextDecoder().decode(f.bytes);
    const g = G.gate(text, { action: 'install', ack: !!item.guardAck });
    if (!g.allowed) { const e = new Error(g.message); e.guard = g; throw e; }
    return { outcome: g.outcome, mode: g.mode, profile: g.profile, rules: G.VERSION };
  }
  const put = async item => { const guard = guardCheck(item); return tx('readwrite', s => s.put(Object.assign({ created: Date.now() }, item, guard ? { guard } : {}), KEY)); };
  async function get() { try { const v = await tx('readonly', s => s.get(KEY)); return v && Date.now() - v.created < MAX_AGE ? v : null; } catch (_) { return null; } }
  const clear = () => tx('readwrite', s => s.delete(KEY)).catch(() => {});
  root.NDHandoff = { put, get, clear };
})(typeof self !== 'undefined' ? self : this);
