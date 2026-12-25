/*!
 * personalization.js - reads the invitee from the URL and returns Gujarati Unicode for display.
 *   ?to=Chintankumar%20K.%20Shah%20%26%20Family      automatic transliteration (dictionary + phonetic)
 *   ?to=ચિંતનકુમાર શાહ                               Gujarati typed directly (Unicode)
 *   ?gu=ચિંતનકુમાર કે. શાહ તથા પરિવાર                  explicit Gujarati override (wins over ?to=)
 *   ?gl=<legacy-typed text>                          explicit Ghanshyam-keys override
 *   ?r=CODE                                          private pilgrim record (bus/seat/room) - fetched separately
 * A raw "&" that was not encoded (…?to=A & Family) is repaired: the stray key is re-attached to the name.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Personalization = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var KNOWN = { to: 1, gu: 1, gl: 1, r: 1, lang: 1, utm_source: 1, utm_medium: 1, utm_campaign: 1, utm_content: 1, utm_term: 1, fbclid: 1, gclid: 1, src: 1, ref: 1, debug: 1 };

  function sanitize(s, max) {
    s = String(s == null ? '' : s);
    try { s = s.normalize('NFC'); } catch (e) {}
    s = s.replace(/[\u0000-\u001F\u007F<>`"\\{}\[\]|^]/g, ' ').replace(/javascript:/gi, '').replace(/\s+/g, ' ').trim();
    if (s.length > (max || 80)) s = s.slice(0, max || 80).replace(/\s+\S*$/, '').trim() || s.slice(0, max || 80);
    return s;
  }

  function parse(search, opts) {
    opts = opts || {};
    var max = opts.maxLength || 80;
    var p;
    try { p = new URLSearchParams(search || ''); } catch (e) { p = new URLSearchParams(''); }
    var to = p.get('to'), gu = p.get('gu'), gl = p.get('gl'), r = p.get('r');
    // repair raw '&' inside ?to=
    if (to !== null) {
      p.forEach(function (v, k) { if (!KNOWN[k] && v === '' && k) { to += ' & ' + k; } });
    }
    var res = { raw: to || gu || gl || '', display: '', source: 'none', code: null, latin: '' };
    if (r && /^[A-Za-z0-9]{6,24}$/.test(r)) res.code = r;

    if (gu && opts.allowGujaratiOverride !== false) { res.display = sanitize(gu, max); res.source = 'gu'; }
    else if (gl && opts.allowGujaratiOverride !== false && opts.converter) { res.display = sanitize(opts.converter.legacyToUnicode(gl).text, max); res.source = 'gl'; }
    else if (to) {
      var clean = sanitize(to, max);
      if (/[\u0A80-\u0AFF]/.test(clean)) { res.display = clean; res.source = 'to-gujarati'; }
      else if (opts.translit) { res.display = sanitize(opts.translit.name(clean), max); res.latin = clean; res.source = 'to-auto'; }
    }
    if (!res.display) { res.source = 'none'; }
    return res;
  }

  /** Build an invitation URL (used by the admin generator). */
  function buildUrl(base, o) {
    var q = [];
    if (o.gu) q.push('gu=' + encodeURIComponent(o.gu));
    else if (o.to) q.push('to=' + encodeURIComponent(o.to));
    if (o.code) q.push('r=' + encodeURIComponent(o.code));
    return base + (q.length ? '?' + q.join('&') : '');
  }
  return { parse: parse, sanitize: sanitize, buildUrl: buildUrl };
});
