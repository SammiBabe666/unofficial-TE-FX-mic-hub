/*
 * Download tracking for the FX Mic Hub.
 * Every download on the hub ends in a click on a link: a real file (a pack zip, a .wav, a config)
 * or a file the page builds in the browser (Download All, ND FX Maker, the Forge, Sample Forge,
 * Share Studio, My Workshop…). This notices both and sends one event, `nd_download`, to the
 * Nola Drift Google Tag Manager container (GTM-NVW5WT8J), which passes it on to Google Analytics
 * under the visitor's privacy choice (see hub/consent.js).
 *
 * Sent with each event:
 *   download_item   what was downloaded: the pack (from data-goatcounter-click / data-nd-item, e.g.
 *                   "factory-of-the-damned"), else the file name for the hub's own files, else the tool
 *   download_tool   "file" for the hub's own files, or the tool that built it ("nd-fx-maker", …)
 *   file_name       only for the hub's own files. Files built in the browser can carry names a
 *                   visitor typed, so their names are never sent.
 *   file_extension  zip, wav, json, png…
 * Nothing a visitor types, uploads or records is ever sent.
 *   Add it to a page: <script src="/hub/downloads.js?v=1" defer></script>, next to hub/consent.js.
 */
(function () {
  if (window.__ndDownloads) return;
  window.__ndDownloads = true;

  var FILE = /\.(zip|wav|mp3|json|pdf|epub|txt|knl|csv)$/i; // pictures count only with a download attribute (otherwise it is someone viewing them)
  var TOOLS = {
    'build.html': 'nd-fx-maker', 'forge.html': 'custom-fx-forge', 'chain.html': 'signal-chain-designer',
    'sample-forge.html': 'sample-forge', 'share.html': 'fx-share-studio', 'characters.html': 'vocal-character-library',
    'workshop.html': 'my-workshop', 'recovery.html': 'recovery-center', 'academy.html': 'performance-academy',
    '': 'download-all', 'index.html': 'download-all'
  };
  var page = location.pathname.split('/').pop();
  var last = { a: null, t: 0 };

  function send(a) {
    var now = Date.now();
    if (last.a === a && now - last.t < 1500) return; // one click, one event
    last = { a: a, t: now };
    var href = a.href || '';
    var generated = /^(blob|data):/i.test(href);
    var path = generated ? '' : href.split(/[?#]/)[0];
    var name = (a.getAttribute('download') || path.split('/').pop() || '');
    var ext = ((name.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
    var label = a.getAttribute('data-nd-item') || (a.getAttribute('data-goatcounter-click') || '').replace(/^download-/, '');
    var tool = generated ? (TOOLS[page] || page.replace(/\.html$/, '') || 'hub') : 'file';
    var ev = {
      event: 'nd_download',
      download_site: 'fx-mic-hub',
      download_item: label || (generated ? tool : name),
      download_tool: tool,
      file_extension: ext
    };
    if (!generated) ev.file_name = name;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(ev);
  }

  function isDownload(a) {
    if (!a || !a.href) return false;
    if (a.hasAttribute('download')) return true;
    var path = a.href.split(/[?#]/)[0];
    return FILE.test(path) && !/\.html?$/i.test(path);
  }

  // Clicks on links in the page (real and scripted clicks both bubble up to here).
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (isDownload(a)) send(a);
  }, true);

  // A script that clicks a link without putting it in the page: that click never bubbles.
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    try { if (!this.isConnected && isDownload(this)) send(this); } catch (_) {}
    return click.apply(this, arguments);
  };
})();
