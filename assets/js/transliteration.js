/*!
 * transliteration.js - English (Latin) name -> Gujarati Unicode.
 * 1) exact dictionary word (data/names-gu.json)   2) compound of two dictionary words (e.g. "Chintankumar")
 * 3) phonetic rules.  The result is Unicode Gujarati; font-engine.js converts it to the payal.TTF legacy font at render time.
 * Always best-effort: a known-good Gujarati spelling can be supplied with ?gu= or edited in the admin URL generator.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Translit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var V_IND = { aa: 'આ', ai: 'ઐ', au: 'ઔ', ee: 'ઈ', oo: 'ઊ', a: 'અ', i: 'ઇ', u: 'ઉ', e: 'એ', o: 'ઓ' };
  var V_MAT = { aa: 'ા', ai: 'ૈ', au: 'ૌ', ee: 'ી', oo: 'ૂ', a: '', i: 'િ', u: 'ુ', e: 'ે', o: 'ો' };
  var VOWELS = ['aa', 'ai', 'au', 'ee', 'oo', 'a', 'i', 'u', 'e', 'o'];
  var CONS = { chh: 'છ', ksh: 'ક્ષ', shr: 'શ્ર', ch: 'ચ', kh: 'ખ', gh: 'ઘ', jh: 'ઝ', th: 'થ', dh: 'ધ', sh: 'શ', ph: 'ફ', bh: 'ભ', gn: 'જ્ઞ', tr: 'ત્ર',
    k: 'ક', g: 'ગ', c: 'ક', j: 'જ', z: 'ઝ', t: 'ત', d: 'દ', n: 'ન', p: 'પ', f: 'ફ', b: 'બ', m: 'મ', y: 'ય', r: 'ર', l: 'લ', v: 'વ', w: 'વ', s: 'સ', h: 'હ', q: 'ક', x: 'ક્સ' };
  var CKEYS = Object.keys(CONS).sort(function (a, b) { return b.length - a.length; });
  var VIRAMA = '્';
  var STOPS = 'kgcjtdpb';
  var data = { words: {}, initials: {} };

  function setData(d) { if (d && d.words) { data = d; } }
  function load(url) { return fetch(url).then(function (r) { return r.json(); }).then(function (d) { setData(d); return d; }); }

  function tokenize(w) {
    var out = [], i = 0;
    while (i < w.length) {
      var hit = null;
      for (var v = 0; v < VOWELS.length; v++) { if (w.substr(i, VOWELS[v].length) === VOWELS[v]) { hit = { t: 'v', k: VOWELS[v] }; break; } }
      if (!hit) { for (var c = 0; c < CKEYS.length; c++) { if (w.substr(i, CKEYS[c].length) === CKEYS[c]) { hit = { t: 'c', k: CKEYS[c] }; break; } } }
      if (!hit) { i++; continue; }
      out.push(hit); i += hit.k.length;
    }
    return out;
  }

  function phonetic(word) {
    var toks = tokenize(word), out = '';
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], prev = toks[i - 1], next = toks[i + 1];
      if (t.t === 'v') {
        if (!prev || prev.t === 'v') out += V_IND[t.k]; else out += V_MAT[t.k];
        continue;
      }
      // consonant
      var g = CONS[t.k];
      if (t.k === 'c' && next && next.t === 'v' && (next.k === 'e' || next.k === 'i')) g = 'સ';
      if ((t.k === 'n' || t.k === 'm') && prev && prev.t === 'v' && next && next.t === 'c' && STOPS.indexOf(next.k.charAt(0)) >= 0) { out += 'ં'; continue; }   // Chin-tan -> ચિંતન
      out += g;
      if (next && next.t === 'c') {
        var nk = next.k;
        var joinNext = nk === 'r' || nk === 'y' || nk === 'v' || nk === 'l' || ((t.k === 's' || t.k === 'sh') && 'tpkn'.indexOf(nk.charAt(0)) >= 0) || (t.k === 'k' && nk === 'sh');
        if (joinNext && g.indexOf(VIRAMA) < 0 && g.length === 1) out += VIRAMA;
      }
    }
    return out;
  }

  function word(raw) {
    var w = raw.toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return raw;
    if (data.words[w]) return data.words[w];
    // compound: <known-prefix><known-suffix> (chintan+kumar, jayesh+bhai ...)
    for (var i = w.length - 2; i >= 3; i--) {
      var a = data.words[w.slice(0, i)], b = data.words[w.slice(i)];
      if (a && b) return a + b;
    }
    return phonetic(w);
  }

  /** Transliterate a whole display name. Keeps Gujarati text, digits and basic punctuation as typed. */
  function name(input) {
    var s = String(input == null ? '' : input);
    var out = [];
    // split into words / separators
    var parts = s.match(/[A-Za-z]+\.?|[\u0A80-\u0AFF]+|[0-9]+|&|\+|[^\sA-Za-z0-9\u0A80-\u0AFF&+]+/g) || [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '&' || p === '+') { out.push('તથા'); continue; }
      if (/^[A-Za-z]+\.?$/.test(p)) {
        var bare = p.replace(/\./g, '');
        var lower = bare.toLowerCase();
        if (bare.length === 1 && /\.$/.test(p) || (bare.length === 1 && bare === bare.toUpperCase() && !data.words[lower])) { out.push((data.initials[lower] || bare) + (/\.$/.test(p) ? '.' : '')); continue; }
        if (data.words[lower + '.'] && /\.$/.test(p)) { out.push(data.words[lower + '.']); continue; }
        var g = word(bare);
        out.push(g + (/\.$/.test(p) && !/\.$/.test(g) && !data.words[lower] ? '' : (/\.$/.test(p) && /^(dr|ms|kum)$/.test(lower) ? '' : '')));
        continue;
      }
      out.push(p);
    }
    return out.join(' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }

  return { setData: setData, load: load, name: name, word: word, phonetic: phonetic };
});
