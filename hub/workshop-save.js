/* SAVE TO MY WORKSHOP · the one save dialog every tool uses
 * A tool calls NDWorkshopSave.open({ kind, name, payload, source, … }) and this file does the rest:
 * name, description, category, draft or finished, the FX Stability Guard's gate for a finished
 * creation, and a clear confirmation with a link to My Workshop. One data model (workshop-core.js),
 * one store, whichever tool saves. Needs workshop/workshop-core.js; uses hub/guard-ui.js when present.
 *
 * When a creation was opened from My Workshop, the workshop leaves a note in sessionStorage
 * ("nd-workshop-editing"), so saving offers "update it (the old state is kept as a version)" or
 * "save as a new creation". Nothing is ever overwritten without that choice.
 */
(function (root) {
  'use strict';
  const W = () => root.NDWorkshop;
  const EDIT_KEY = 'nd-workshop-editing';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const CSS = `
.ndw-modal{position:fixed;inset:0;z-index:9998;background:rgba(8,6,14,.8);display:flex;align-items:center;justify-content:center;padding:14px}
.ndw-dlg{background:#141218;border:1px solid #3d3456;border-radius:16px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:22px;color:#ecebe6;font:14px/1.5 "Inter","Helvetica Neue",Arial,sans-serif;box-shadow:0 0 0 1px rgba(169,139,255,.08),0 24px 90px rgba(120,80,255,.22)}
.ndw-dlg h3{margin:0 0 4px;font-size:20px;letter-spacing:-.01em;text-transform:lowercase}
.ndw-dlg .ey{font:11px ui-monospace,Menlo,monospace;color:#a98bff;text-transform:lowercase;letter-spacing:.04em}
.ndw-dlg label{display:block;font:11px ui-monospace,Menlo,monospace;color:#8d8b84;text-transform:lowercase;margin:14px 0 5px}
.ndw-dlg input[type=text],.ndw-dlg textarea{width:100%;box-sizing:border-box;background:#0e0d11;border:1px solid #343040;border-radius:9px;color:#ecebe6;font:15px/1.4 "Inter",Arial,sans-serif;padding:11px 12px;min-height:44px}
.ndw-dlg textarea{min-height:76px;resize:vertical}
.ndw-dlg input:focus,.ndw-dlg textarea:focus{outline:2px solid #a98bff;outline-offset:1px}
.ndw-seg{display:flex;gap:8px;flex-wrap:wrap}
.ndw-seg label{margin:0;display:flex;align-items:center;gap:8px;border:1px solid #343040;border-radius:10px;padding:10px 12px;min-height:44px;cursor:pointer;color:#ecebe6;font:13px "Inter",Arial,sans-serif;text-transform:none;flex:1 1 200px}
.ndw-seg input{width:18px;height:18px;accent-color:#a98bff}
.ndw-seg small{display:block;color:#8d8b84;font-size:11px}
.ndw-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
.ndw-btn{font:12px ui-monospace,Menlo,monospace;text-transform:lowercase;border:1px solid #4a4458;background:#221f2a;color:#ecebe6;border-radius:9px;padding:11px 14px;min-height:44px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.ndw-btn.v{background:#a98bff;border-color:#a98bff;color:#120f1a;font-weight:700}
.ndw-btn:disabled{opacity:.45;cursor:not-allowed}
.ndw-note{font-size:12px;color:#8d8b84;margin:10px 0 0}
.ndw-ok{border:1px solid rgba(63,191,127,.5);background:rgba(63,191,127,.07);border-radius:12px;padding:14px;margin-top:6px}
.ndw-err{color:#ff8a7d;font-size:13px;margin-top:10px}
.ndw-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;background:#1c1824;border:1px solid #a98bff;color:#ecebe6;border-radius:999px;padding:10px 16px;font:13px "Inter",Arial,sans-serif;box-shadow:0 10px 40px rgba(120,80,255,.3);max-width:92vw}
.ndw-toast a{color:#cbb8ff}
`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); };
  function toast(html) { style(); const t = document.createElement('div'); t.className = 'ndw-toast'; t.setAttribute('role', 'status'); t.innerHTML = html; document.body.appendChild(t); setTimeout(() => t.remove(), 5200); }
  function editing(tool) { try { const e = JSON.parse(sessionStorage.getItem(EDIT_KEY) || 'null'); return e && (!tool || e.tool === tool) ? e : null; } catch (_) { return null; } }
  function setEditing(e) { try { if (e) sessionStorage.setItem(EDIT_KEY, JSON.stringify(e)); else sessionStorage.removeItem(EDIT_KEY); } catch (_) {} }

  // opts: { kind, name, description, category, payload, source, tool, status }
  async function open(opts) {
    style();
    const WS = W();
    if (!WS) { alert('My Workshop isn\'t loaded on this page. Reload and try again.'); return null; }
    const store = WS.store, kind = WS.KINDS[opts.kind];
    if (!kind) throw new Error('unknown creation kind ' + opts.kind);
    const ed = editing(opts.tool), prev = ed ? await store.get(ed.id).catch(() => null) : null;
    const draftC = (() => { try { return WS.normalize({ kind: opts.kind, name: opts.name || 'untitled', payload: opts.payload }); } catch (e) { return { error: e.message }; } })();
    const G = root.NDGuard, GUI = root.NDGuardUI;
    const cfg = !draftC.error ? WS.configOf(draftC) : null, rep = cfg && G ? G.check(cfg) : null;
    const u = await store.ready().then(() => store.usage()).catch(() => null);
    const persistent = u ? u.persistent : true;
    return new Promise(done => {
      const m = document.createElement('div'); m.className = 'ndw-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'ndw-t');
      const cats = WS.CATEGORIES.map(c => `<option value="${esc(c)}">`).join('');
      m.innerHTML = `<div class="ndw-dlg"><div class="ey">${esc(kind.glyph)} ${esc(kind.label)}</div><h3 id="ndw-t">save to my workshop</h3>
        ${draftC.error ? `<p class="ndw-err">can't save this: ${esc(draftC.error)}</p><div class="ndw-row"><button class="ndw-btn" data-x="close">close</button></div>` : `
        ${prev ? `<div class="ndw-seg" role="radiogroup" aria-label="update or new"><label><input type="radio" name="ndw-mode" value="update" checked><span>update “${esc(prev.name)}”<small>the current state is kept in its version history</small></span></label><label><input type="radio" name="ndw-mode" value="new"><span>save as a new creation<small>“${esc(prev.name)}” stays as it is</small></span></label></div>` : ''}
        <label for="ndw-name">name</label><input type="text" id="ndw-name" maxlength="${WS.LIM.name}" value="${esc((prev && prev.name) || opts.name || '')}" autocomplete="off">
        <label for="ndw-desc">description <span style="text-transform:none">(optional)</span></label><textarea id="ndw-desc" maxlength="${WS.LIM.description}" placeholder="what it sounds like, how you use it…">${esc((prev && prev.description) || opts.description || '')}</textarea>
        <label for="ndw-cat">category</label><input type="text" id="ndw-cat" list="ndw-cats" maxlength="${WS.LIM.category}" value="${esc((prev && prev.category) || opts.category || '')}" placeholder="witch house, experimental…"><datalist id="ndw-cats">${cats}</datalist>
        <label>status</label><div class="ndw-seg" role="radiogroup" aria-label="status">
          <label><input type="radio" name="ndw-st" value="draft" ${opts.status === 'finished' ? '' : 'checked'}><span>draft<small>keep working on it. saved even if it doesn't pass yet</small></span></label>
          <label><input type="radio" name="ndw-st" value="finished" ${opts.status === 'finished' ? 'checked' : ''} ${rep && rep.outcome === 'blocked' ? 'disabled' : ''}><span>finished<small>${rep && rep.outcome === 'blocked' ? 'blocked by the stability guard: fix it first' : 'checked by the stability guard first'}</small></span></label></div>
        ${rep ? `<div style="margin-top:14px">${GUI ? GUI.badge(rep) : esc(rep.label)} <span class="ndw-note" style="display:inline">${esc(rep.summary)}</span></div>` : ''}
        <p class="ndw-note">${persistent ? 'saved in this browser on this device. it doesn\'t sync to other devices: use export in My Workshop to move it.' : '<b style="color:#e0a800">this browser isn\'t keeping storage (private window?). it will be gone when you close it: export it from My Workshop.</b>'}</p>
        <div class="ndw-err" id="ndw-err" role="alert"></div>
        <div class="ndw-row"><button class="ndw-btn v" data-x="save">save</button><button class="ndw-btn" data-x="close">cancel</button></div>`}</div>`;
      const prevFocus = document.activeElement;
      const close = v => { m.remove(); document.removeEventListener('keydown', key); if (prevFocus && prevFocus.focus) prevFocus.focus(); done(v); };
      const key = e => { if (e.key === 'Escape') close(null); };
      document.addEventListener('keydown', key);
      m.addEventListener('click', async e => {
        if (e.target === m) return close(null);
        const b = e.target.closest('[data-x]'); if (!b) return;
        if (b.dataset.x === 'close') return close(m._saved || null);
        if (b.dataset.x !== 'save') return;
        const err = m.querySelector('#ndw-err'); err.textContent = '';
        const name = m.querySelector('#ndw-name').value.trim();
        if (!name) { err.textContent = 'give it a name'; return m.querySelector('#ndw-name').focus(); }
        const status = (m.querySelector('[name=ndw-st]:checked') || {}).value || 'draft';
        const asNew = !prev || (m.querySelector('[name=ndw-mode]:checked') || {}).value === 'new';
        let reviewed = null;
        if (status === 'finished' && cfg) {
          if (!GUI) { err.textContent = 'the stability guard isn\'t loaded, so it can only be saved as a draft.'; return; }
          const g = await GUI.require(cfg, { action: 'save' });
          if (!g.allowed) { err.textContent = 'not saved as finished. you can save it as a draft and fix it later.'; return; }
          if (g.mode !== 'normal') reviewed = { mode: g.mode, at: new Date().toISOString(), rules: G.VERSION };
        }
        b.disabled = true;
        try {
          const input = { kind: opts.kind, name, description: m.querySelector('#ndw-desc').value, category: m.querySelector('#ndw-cat').value, status, reviewed, payload: opts.payload, source: opts.source || { kind: 'tool', tool: opts.tool } };
          let c;
          if (!asNew) c = await store.save(Object.assign({}, prev, input, { source: prev.source, favorite: prev.favorite }), { expect: ed.modified, note: 'saved from ' + (opts.tool || 'a tool') });
          else c = await store.save(input);
          setEditing({ id: c.id, tool: opts.tool, modified: c.modified });
          m._saved = c;
          m.querySelector('.ndw-dlg').innerHTML = `<div class="ey">${esc(kind.glyph)} ${esc(kind.label)}</div><h3 id="ndw-t">saved to my workshop</h3>
            <div class="ndw-ok"><b>${esc(c.name)}</b> · ${esc(c.status)}${c.demoted ? ' (back to draft: ' + esc(c.demoted) + ')' : ''}<br><span class="ndw-note" style="margin:0">${asNew ? 'a new creation' : 'updated; the previous state is in its version history'} · ${esc(c.compat.label.toLowerCase())}</span></div>
            <div class="ndw-row"><a class="ndw-btn v" href="workshop.html#c=${encodeURIComponent(c.id)}">open in my workshop</a><button class="ndw-btn" data-x="close">keep working</button></div>`;
          toast(`saved “${esc(c.name)}” to <a href="workshop.html#c=${encodeURIComponent(c.id)}">my workshop</a>`);
        } catch (er) {
          b.disabled = false;
          err.textContent = er.code === 'conflict' ? er.message : 'couldn\'t save: ' + er.message;
        }
      });
      document.body.appendChild(m);
      const f = m.querySelector('#ndw-name') || m.querySelector('[data-x]'); if (f) f.focus();
    });
  }
  root.NDWorkshopSave = { open, editing, setEditing, toast, EDIT_KEY };
})(typeof self !== 'undefined' ? self : this);
