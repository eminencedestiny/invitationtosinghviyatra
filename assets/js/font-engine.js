/*!
 * font-engine.js - renders Gujarati Unicode text with the legacy GHANSHYAM font (payal.TTF).
 *
 * Components NEVER contain Gujarati glyph codes.  They pass Unicode Gujarati (from config) to
 *   FontEngine.html(str)      -> safe HTML: Gujarati runs become <span class="gu">legacy</span>, Latin stays normal
 *   FontEngine.set(el, str)   -> el.innerHTML = html(str)
 *   FontEngine.plain(str)     -> the Unicode string itself (for aria-label, <title>, share text, ICS)
 *   FontEngine.fromLegacy(s)  -> Unicode from legacy-typed text (admin "Ghanshyam keys" input mode)
 * If the converter is not loaded, text falls back to Unicode with the .gu-fallback class (system Gujarati font).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FontEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var conv = null, cache = Object.create(null), cacheN = 0;
  var GU = /[\u0A80-\u0AFF]/;
  var RUN = /([\u0A80-\u0AFF\u200C\u200D]+(?:[ \u00A0]+[\u0A80-\u0AFF\u200C\u200D]+)*)/;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function init(converter) { conv = converter; cache = Object.create(null); cacheN = 0; }
  function ready() { return !!conv; }
  function toLegacy(u) { return conv.unicodeToLegacy(u); }

  function html(str) {
    if (str == null || str === '') return '';
    str = String(str);
    var key = str;
    if (cache[key] !== undefined) return cache[key];
    var out = '';
    var lines = str.split(/\r?\n/);
    for (var l = 0; l < lines.length; l++) {
      if (l) out += '<br>';
      var parts = lines[l].split(RUN);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (!p) continue;
        if (GU.test(p)) {
          out += '<span class="gu-fallback" lang="gu">' + esc(p) + '</span>';
        } else out += esc(p);
      }
    }
    if (cacheN > 4000) { cache = Object.create(null); cacheN = 0; }
    cache[key] = out; cacheN++;
    return out;
  }
  function set(el, str) { if (el) el.innerHTML = html(str); return el; }
  function plain(str) { return str == null ? '' : String(str); }
  function fromLegacy(s) { return conv ? conv.legacyToUnicode(s).text : s; }
  function hasGujarati(s) { return GU.test(String(s || '')); }

  /** Convert every [data-gu] element (Unicode in the attribute) and [data-gu-html]. Used for static shell text. */
  function hydrate(scope) {
    var els = (scope || document).querySelectorAll('[data-gu]');
    for (var i = 0; i < els.length; i++) { els[i].innerHTML = html(els[i].getAttribute('data-gu')); }
  }
  return { init: init, ready: ready, html: html, set: set, plain: plain, fromLegacy: fromLegacy, hasGujarati: hasGujarati, hydrate: hydrate, esc: esc };
});
