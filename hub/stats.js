/* Hub statistics, counted from assistant/collections.js (the one list of every collection).
 * Fills <… data-stat="collections|packs|effects|samples"> with a number and
 * <… data-stat-word="collections"> with a word ("thirteen"). The HTML already holds the
 * right figures, so nothing breaks if this file doesn't load; tests/stats.test.js keeps
 * those written-in figures honest. NolaDrift.com counts the same list with the same rules
 * (scripts/sync-hub-stats.mjs in that repository).
 *
 * Rules: a collection needs an id, a name, a download and at least one valid pack; a pack
 * needs an id, a name, a configName and 1–4 presets; an effect is a preset slot that is not
 * a "clean signal" position; a sample is one entry in a pack's playmodes.
 */
(function (root) {
  'use strict';
  var CLEAN = /^clean( signal)?$/i;
  var str = function (s) { return typeof s === 'string' && s.trim().length > 0; };
  function count(list) {
    var t = { collections: 0, packs: 0, effects: 0, samples: 0 };
    (Array.isArray(list) ? list : []).forEach(function (c) {
      if (!c || !str(c.id) || !str(c.name) || !str(c.download)) return;
      var packs = (Array.isArray(c.packs) ? c.packs : []).filter(function (p) {
        var pr = p && Array.isArray(p.presets) ? p.presets.filter(str) : [];
        return p && str(p.id) && str(p.name) && str(p.configName) && pr.length >= 1 && pr.length <= 4;
      });
      if (!packs.length) return;
      t.collections++;
      packs.forEach(function (p) {
        t.packs++;
        t.effects += p.presets.filter(function (x) { return str(x) && !CLEAN.test(x.trim()); }).length;
        t.samples += Math.min(4, (Array.isArray(p.playmodes) ? p.playmodes : []).filter(str).length);
      });
    });
    return t;
  }
  var WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  var word = function (n) { return WORDS[n] || String(n); };
  var api = { count: count, word: word };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.ND_STATS = api;
  if (!root.ND_COLLECTIONS || typeof document === 'undefined') return;
  var t = count(root.ND_COLLECTIONS);
  if (!t.collections) return;
  var apply = function () {
    document.querySelectorAll('[data-stat]').forEach(function (el) { var n = t[el.getAttribute('data-stat')]; if (n) el.textContent = n; });
    document.querySelectorAll('[data-stat-word]').forEach(function (el) { var n = t[el.getAttribute('data-stat-word')]; if (n) el.textContent = word(n); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})(typeof self !== 'undefined' ? self : this);
