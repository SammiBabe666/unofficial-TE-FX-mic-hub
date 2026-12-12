/* FX STABILITY GUARD · interface
 * The compact indicator (Stable · Review Required · Blocked), the explanation panel, the
 * profile switch, the "repair automatically" before/after dialog and the confirmation that every
 * export, share, save and install goes through. Every decision comes from NDGuard
 * (forge/stability-guard.js); this file only shows it. Loaded by every tool page.
 */
(function (root) {
  'use strict';
  const G = () => root.NDGuard;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ICON = { pass: '●', warning: '▲', blocked: '■' };
  const CSS = `
.ndg-badge{display:inline-flex;align-items:center;gap:7px;font:600 11px/1 ui-monospace,"SF Mono",Menlo,Consolas,monospace;text-transform:lowercase;padding:6px 10px;border-radius:999px;border:1px solid currentColor;white-space:nowrap;cursor:default;background:transparent}
button.ndg-badge{cursor:pointer}
.ndg-badge.pass{color:#3fbf7f}.ndg-badge.warning{color:#e0a800}.ndg-badge.blocked{color:#ff4d3d}
.ndg-badge small{font-weight:400;opacity:.75}
.ndg-panel{border:1px solid #343432;border-radius:12px;background:#1b1b1a;padding:14px 16px;font:13px/1.5 "Inter","Helvetica Neue",Helvetica,Arial,sans-serif;color:#ecebe6;margin:10px 0}
.ndg-panel.pass{border-color:rgba(63,191,127,.45)}.ndg-panel.warning{border-color:rgba(224,168,0,.55)}.ndg-panel.blocked{border-color:rgba(255,77,61,.6);box-shadow:0 0 0 1px rgba(255,77,61,.12) inset}
.ndg-head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.ndg-sum{margin:8px 0 0;font-size:14px}
.ndg-list{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}
.ndg-list li{border-left:3px solid #343432;padding:4px 0 4px 10px}
.ndg-list li.block{border-color:#ff4d3d}.ndg-list li.review{border-color:#e0a800}.ndg-list li.note{border-color:#5f5d57}
.ndg-list b{font-weight:600}.ndg-list .w{font:11px ui-monospace,Menlo,monospace;color:#8d8b84;margin-left:6px}
.ndg-list .fix{display:block;color:#a98bff;font-size:12px}
.ndg-list .src{display:block;color:#8d8b84;font-size:11px}
.ndg-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}
.ndg-btn{font:12px ui-monospace,Menlo,monospace;text-transform:lowercase;border:1px solid #4a4946;background:#242423;color:#ecebe6;border-radius:8px;padding:9px 12px;min-height:40px;cursor:pointer}
.ndg-btn:hover{border-color:#a98bff}.ndg-btn.o{background:#ff5a1f;border-color:#ff5a1f;color:#111;font-weight:700}.ndg-btn.v{border-color:#a98bff;color:#cbb8ff}
.ndg-btn:disabled{opacity:.45;cursor:not-allowed}
.ndg-prof{display:inline-flex;border:1px solid #343432;border-radius:999px;overflow:hidden}
.ndg-prof button{font:11px ui-monospace,Menlo,monospace;background:none;border:0;color:#8d8b84;padding:8px 11px;min-height:36px;cursor:pointer}
.ndg-prof button[aria-pressed="true"]{background:#a98bff;color:#111;font-weight:700}
.ndg-more{font-size:12px;color:#8d8b84;margin-top:8px}.ndg-more summary{cursor:pointer}
.ndg-modal{position:fixed;inset:0;z-index:9999;background:rgba(8,6,12,.78);display:flex;align-items:center;justify-content:center;padding:16px}
.ndg-dlg{background:#161517;border:1px solid #3b3550;border-radius:14px;max-width:720px;width:100%;max-height:88vh;overflow:auto;padding:20px;color:#ecebe6;font:14px/1.5 "Inter","Helvetica Neue",Arial,sans-serif;box-shadow:0 20px 80px rgba(120,80,255,.18)}
.ndg-dlg h3{margin:0 0 6px;font-size:18px;text-transform:lowercase}
.ndg-diff{width:100%;border-collapse:collapse;font:12px ui-monospace,Menlo,monospace;margin-top:10px}
.ndg-diff td,.ndg-diff th{border-top:1px solid #2e2e2c;padding:6px 6px;text-align:left;vertical-align:top}
.ndg-diff s{color:#ff8a7d}.ndg-diff ins{color:#3fbf7f;text-decoration:none}
.ndg-diff .why{color:#8d8b84;font-family:"Inter",Arial,sans-serif}
.ndg-ack{display:flex;gap:10px;align-items:flex-start;margin-top:14px;padding:10px;border:1px dashed #e0a800;border-radius:10px}
.ndg-ack input{width:20px;height:20px;margin-top:2px;flex:none}
@media (max-width:600px){.ndg-dlg{padding:16px}.ndg-diff td:nth-child(1){display:none}.ndg-btn{flex:1 1 auto}}
`;
  let styled = false;
  function style() { if (styled || typeof document === 'undefined') return; styled = true; const s = document.createElement('style'); s.id = 'ndg-style'; s.textContent = CSS; document.head.appendChild(s); }

  function badge(rep, opts) {
    style(); opts = opts || {};
    const tag = opts.button ? 'button type="button"' : 'span';
    const n = rep.outcome === 'blocked' ? rep.blocks.length : rep.outcome === 'warning' ? rep.reviews.length : 0;
    return `<${tag} class="ndg-badge ${rep.outcome}" data-ndg-badge title="${esc(rep.summary)}" aria-label="stability: ${esc(rep.label)}. ${esc(rep.summary)}"><span aria-hidden="true">${ICON[rep.outcome]}</span>${esc(rep.label.toLowerCase())}${n ? ` <small>${n}</small>` : ''}</${opts.button ? 'button' : 'span'}>`;
  }
  function profileSwitch() {
    style(); const g = G(), cur = g.profile();
    return `<span class="ndg-prof" role="group" aria-label="stability profile">${Object.entries(g.PROFILES).map(([k, p]) => `<button type="button" data-ndg-profile="${k}" aria-pressed="${k === cur}" title="${esc(p.blurb)}">${p.label.toLowerCase()}</button>`).join('')}</span>`;
  }
  function issueList(rep, withNotes) {
    const items = rep.blocks.concat(rep.reviews, withNotes === false ? [] : rep.notes);
    if (!items.length) return '';
    return `<ul class="ndg-list">${items.map(i => `<li class="${i.severity}"><b>${esc(i.title)}</b><span class="w">${esc(i.where)}${i.severity === 'review' && i.profile ? ' · ' + esc(G().PROFILES[i.profile].label.toLowerCase()) + ' profile' : ''}</span><br>${esc(i.plain)} <span style="color:#b5b3ab">${esc(i.msg)}</span>${i.fix && i.severity !== 'note' ? `<span class="fix">→ ${esc(i.fix)}</span>` : ''}</li>`).join('')}</ul>`;
  }
  // panel: the full explanation. opts.repair shows "repair automatically"; opts.compact hides notes
  function panel(rep, opts) {
    style(); opts = opts || {};
    const fixable = rep.outcome !== 'pass' && opts.repair !== false;
    return `<div class="ndg-panel ${rep.outcome}" data-ndg-panel role="status" aria-live="polite">
      <div class="ndg-head">${badge(rep)}${opts.profile === false ? '' : profileSwitch()}</div>
      <p class="ndg-sum">${esc(rep.summary)}</p>
      ${issueList(rep, !opts.compact)}
      ${fixable ? `<div class="ndg-row"><button type="button" class="ndg-btn v" data-ndg-repair>repair automatically…</button><span class="ndg-more">shows every change before anything is applied</span></div>` : ''}
      <details class="ndg-more"><summary>what this can and can't check</summary><p>${rep.limitations.map(esc).join(' ')} Rules version ${esc(rep.rulesVersion)} (<a href="${esc(opts.rulesLink || 'workshop.html#guard')}">all rules</a>).</p></details>
    </div>`;
  }

  // ------------------------------------------------------------------ dialogs
  function modal(html) {
    style();
    return new Promise(done => {
      const m = document.createElement('div'); m.className = 'ndg-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = `<div class="ndg-dlg">${html}</div>`;
      const prev = document.activeElement;
      const close = v => { m.remove(); document.removeEventListener('keydown', key); if (prev && prev.focus) prev.focus(); done(v); };
      const key = e => { if (e.key === 'Escape') close(null); };
      document.addEventListener('keydown', key);
      m.addEventListener('click', e => { if (e.target === m) return close(null); const b = e.target.closest('[data-v]'); if (b && !b.disabled) close(b.dataset.v); });
      m.addEventListener('change', e => { if (e.target.matches('[data-ack]')) { const ok = m.querySelector('[data-v="go"]'); if (ok) ok.disabled = !e.target.checked; } });
      document.body.appendChild(m);
      const f = m.querySelector('[data-v="go"]:not([disabled]), [data-v]'); if (f) f.focus();
      modal.last = m;
    });
  }
  const VERB = { save: 'save it as a finished creation', export: 'export it', collection: 'package it into a collection', share: 'share it', install: 'send it to the installation assistant' };
  // The one call every tool makes before anything leaves it. Resolves { allowed, mode, report }.
  async function require_(input, opts) {
    opts = opts || {};
    const g = G(); if (!g) { alert('The FX Stability Guard isn\'t loaded. Reload the page.'); return { allowed: false }; }
    let res = g.gate(input, opts);
    if (res.allowed) return res;
    const rep = res.report, verb = VERB[opts.action] || VERB.export;
    if (res.mode === 'blocked') {
      const v = await modal(`<h3>■ blocked</h3><p>${esc(rep.summary)}</p>${issueList(rep, false)}<p class="ndg-more">no profile can ${esc(verb)} while this is blocked. ${opts.onRepair ? 'the guard can try a listed repair.' : 'change the settings it names, then try again.'}</p>
        <div class="ndg-row">${opts.onRepair ? '<button class="ndg-btn v" data-v="repair">repair automatically…</button>' : ''}<button class="ndg-btn" data-v="close">ok</button></div>`);
      if (v === 'repair' && opts.onRepair) opts.onRepair();
      return res;
    }
    if (res.mode === 'profile') {
      const need = g.PROFILES[rep.minProfile];
      const v = await modal(`<h3>▲ review required</h3><p>${esc(rep.summary)}</p>${issueList(rep, false)}<p>You're in the <b>${esc(g.PROFILES[res.profile].label)}</b> profile, which only lets configurations that pass every check ${esc(verb)}. <b>${esc(need.label)}</b>: ${esc(need.blurb)}</p>
        <div class="ndg-row"><button class="ndg-btn v" data-v="switch">switch to ${esc(need.label.toLowerCase())} and review</button>${opts.onRepair ? '<button class="ndg-btn" data-v="repair">bring it back into verified territory…</button>' : ''}<button class="ndg-btn" data-v="close">cancel</button></div>`);
      if (v === 'repair' && opts.onRepair) { opts.onRepair({ review: true }); return res; }
      if (v !== 'switch') return res;
      g.setProfile(rep.minProfile); syncProfiles();
      res = g.gate(input, Object.assign({}, opts, { report: rep }));
      if (res.allowed) return res;
    }
    // needs an explicit confirmation
    const install = opts.action === 'install';
    const v = await modal(`<h3>▲ review before you ${esc(verb)}</h3><p>${esc(rep.summary)}</p>${issueList(rep, false)}
      <label class="ndg-ack"><input type="checkbox" data-ack> <span>I've read why this needs a review. ${install ? 'Install it as a <b>reviewed, unverified</b> configuration, not a normal install.' : 'Mark it as reviewed (' + esc(g.PROFILES[rep.minProfile].label.toLowerCase()) + ') and continue.'} Software checks can't guarantee how it behaves on the mic: keep the volume down the first time.</span></label>
      <div class="ndg-row"><button class="ndg-btn o" data-v="go" disabled>continue</button><button class="ndg-btn" data-v="close">cancel</button></div>`);
    if (v !== 'go') return res;
    return g.gate(input, Object.assign({}, opts, { report: rep, ack: true }));
  }
  // before/after comparison; resolves with the repaired text, or null if the person keeps theirs
  async function repairDialog(input, opts) {
    opts = opts || {};
    const g = G(), r = g.repair(input, opts);
    if (!r.changes.length && r.after.outcome === r.before.outcome) { await modal(`<h3>nothing to repair automatically</h3><p>${esc(r.message)}</p>${issueList(r.after, false)}<div class="ndg-row"><button class="ndg-btn" data-v="close">ok</button></div>`); return null; }
    const rows = r.changes.map(c => `<tr><td>${esc(c.where)}</td><td>${c.before !== undefined ? `<s>${esc(c.before)}</s>` : ''}${c.before !== undefined && c.after !== undefined ? ' → ' : ''}${c.after !== undefined ? `<ins>${esc(c.after)}</ins>` : ''}</td><td class="why">${esc(c.why)}</td></tr>`).join('');
    const v = await modal(`<h3>repair: before and after</h3><p>${esc(r.message)} Before: <b>${esc(r.before.label.toLowerCase())}</b>. After: <b>${esc(r.after.label.toLowerCase())}</b>.</p>
      ${r.changes.length ? `<table class="ndg-diff"><thead><tr><th>where</th><th>change</th><th>why</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
      ${r.after.outcome !== 'pass' ? `<p class="ndg-more">still needs attention after the repair:</p>${issueList(r.after, false)}` : ''}
      <div class="ndg-row">${r.text ? '<button class="ndg-btn o" data-v="go">apply these changes</button>' : ''}<button class="ndg-btn" data-v="close">keep mine</button></div>`);
    return v === 'go' ? { text: r.text, config: r.config, changes: r.changes, report: r.after } : null;
  }
  async function importDialog(text, opts) {
    opts = opts || {};
    const g = G(), ir = g.importReport(text, opts), rep = ir.report, sym = { ok: '✓', warn: '▲', fail: '■' };
    const v = await modal(`<h3>imported file: ${esc(rep.label.toLowerCase())}</h3><p class="ndg-more">every imported file is treated as untrusted and checked again from scratch, whichever version of the hub exported it.</p>
      <ol class="ndg-list">${ir.steps.map(s => `<li class="${s.state === 'fail' ? 'block' : s.state === 'warn' ? 'review' : 'note'}"><b>${sym[s.state]} ${s.n}. ${esc(s.label)}</b><br><span style="color:#b5b3ab">${esc(s.detail)}</span></li>`).join('')}</ol>
      ${issueList(rep, false)}
      <div class="ndg-row">${rep.outcome !== 'blocked' || opts.allowBlocked ? `<button class="ndg-btn o" data-v="go">${esc(opts.goLabel || 'load it')}${rep.outcome === 'blocked' ? ' (stays blocked until fixed)' : ''}</button>` : ''}${rep.outcome !== 'pass' && opts.repair !== false ? '<button class="ndg-btn v" data-v="repair">repair automatically…</button>' : ''}<button class="ndg-btn" data-v="close">cancel</button></div>`);
    if (v === 'repair') { const r = await repairDialog(text, opts); return r ? { text: r.text, report: r.report, repaired: true } : null; }
    return v === 'go' ? { text, report: rep } : null;
  }

  function syncProfiles() {
    if (typeof document === 'undefined') return;
    const cur = G().profile();
    document.querySelectorAll('[data-ndg-profile]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ndgProfile === cur));
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-ndg-profile]');
      if (b) { G().setProfile(b.dataset.ndgProfile); syncProfiles(); }
    });
    addEventListener('nd-guard-profile', syncProfiles);
  }

  // Live indicator for an editor: call update(text|config) on every change.
  function live(el, opts) {
    style(); opts = opts || {};
    let last = null, timer = null;
    const draw = input => {
      const rep = G().check(input, opts);
      last = { input, rep };
      el.innerHTML = panel(rep, opts);
      const r = el.querySelector('[data-ndg-repair]');
      if (r) r.onclick = async () => { const x = await repairDialog(input, opts); if (x && opts.onRepair) opts.onRepair(x); };
      if (opts.onReport) opts.onReport(rep);
      return rep;
    };
    return {
      update(input) { clearTimeout(timer); if (opts.immediate) return draw(input); timer = setTimeout(() => draw(input), 80); return null; },
      now(input) { return draw(input); },
      get report() { return last && last.rep; }
    };
  }

  root.NDGuardUI = { badge, panel, profileSwitch, issueList, require: require_, repairDialog, importDialog, live, modal, esc, syncProfiles };
})(typeof self !== 'undefined' ? self : this);
