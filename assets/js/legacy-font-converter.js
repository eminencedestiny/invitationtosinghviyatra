/*!
 * legacy-font-converter.js
 * Two-way converter between GHANSHYAM (payal.TTF) legacy-encoded text and Gujarati Unicode.
 * All glyph knowledge lives in /assets/data/legacy-font-map.json - this file contains only logic.
 *
 *   const C = LegacyConverter.create(mapJson);
 *   C.legacyToUnicode("p&·yv>ti")      -> { text: "પુણ્યવંતા", unknown: [] }
 *   C.unicodeToLegacy("પુણ્યવંતા")      -> "p&·yv>ti"
 *
 * Works in the browser (window.LegacyConverter) and Node (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LegacyConverter = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VIRAMA = '્';
  var RE_GU_CONS = /[ક-હ]/;
  var GU_DIGITS = '૦૧૨૩૪૫૬૭૮૯';

  function invert(obj) { var o = {}; Object.keys(obj).forEach(function (k) { o[obj[k]] = k; }); return o; }
  function isCons(ch) { return !!ch && RE_GU_CONS.test(ch); }

  function create(map) {
    // ---------- tables ----------
    var cons = map.consonants, halves = map.halves, ligs = map.ligatures;
    var consRev = invert(cons);                         // legacy -> unicode consonant
    var halfRev = invert(halves);                       // legacy -> unicode consonant (needs virama)
    Object.keys(map.digitHalves || {}).forEach(function (k) { delete halfRev[k]; });   // digit glyphs are context-resolved below
    var ligRev = invert(ligs);                          // legacy -> unicode cluster
    Object.keys(map.reverseOnly || {}).forEach(function (k) { ligRev[k] = map.reverseOnly[k]; });
    var ligMatraRev = invert(map.ligatureWithMatra);    // legacy -> consonant+matra
    var matraRev = invert(map.matras);                  // legacy -> matra (single-char legacy only)
    var vowelRev = invert(map.independentVowels);
    var roundBases = map.rafala.roundBases || [];
    var rafalaChars = ['\\', '^', '`', '|'];
    var ligKeys = Object.keys(ligs).sort(function (a, b) { return b.length - a.length; });
    var ctx = map.contextRules || [];
    var punctRev = invert(map.punctuation);
    var symRev = invert(map.symbols);

    // ================= Unicode -> legacy =================
    function rafalaFor(base) {
      if (map.rafala.overrides[base]) return map.rafala.overrides[base];
      return roundBases.indexOf(base) >= 0 ? map.rafala.round : map.rafala['default'];
    }

    // encode a list of consonants (one cluster, joined by virama) -> legacy string
    function encodeCluster(cl) {
      var out = '', i = 0, n = cl.length;
      while (i < n) {
        var matched = false;
        // longest ligature starting here
        for (var k = 0; k < ligKeys.length; k++) {
          var key = ligKeys[k], parts = key.split(VIRAMA);
          if (i + parts.length > n) continue;
          var ok = true;
          for (var p = 0; p < parts.length; p++) if (cl[i + p] !== parts[p]) { ok = false; break; }
          if (ok) { out += ligs[key]; i += parts.length; matched = true; break; }
        }
        if (matched) continue;
        var c = cl[i], last = (i === n - 1);
        if (!last) {
          if (i === n - 2 && cl[n - 1] === 'ર') {           // C + ra-fala at the end
            out += cons[c] + rafalaFor(c); i += 2; continue;
          }
          var hb = map.halvesBefore && map.halvesBefore[c] && map.halvesBefore[c][cl[i + 1]];
          out += hb ? hb : (halves[c] ? halves[c] : (cons[c] + map.virama));   // half form, else full + visible virama
          i++;
        } else { out += cons[c]; i++; }
      }
      return out;
    }

    function unicodeToLegacy(str) {
      var fb = map.unicodeFallbacks || {};
      var chars = Array.from(str.normalize('NFC')).map(function (c) { return Object.prototype.hasOwnProperty.call(fb, c) && c !== '_about' ? fb[c] : c; }).join('').split(''), out = '', i = 0, n;
      chars = Array.from(chars.join('')); n = chars.length;
      while (i < n) {
        var ch = chars[i];
        if (isCons(ch)) {
          // gather cluster
          var cl = [ch]; i++;
          while (i + 1 < n && chars[i] === VIRAMA && isCons(chars[i + 1])) { cl.push(chars[i + 1]); i += 2; }
          var trailingVirama = false;
          if (i < n && chars[i] === VIRAMA) { trailingVirama = true; i++; }
          // reph: leading ર + virama + more consonants
          var reph = false;
          if (cl.length > 1 && cl[0] === 'ર') { reph = true; cl = cl.slice(1); }
          // matras
          var pre = '', post = '', rest = '';
          var mset = '';
          while (i < n && /[ા-ૌઁ-ઃૅૉ]/.test(chars[i])) { mset += chars[i]; i++; }
          var tail = '';
          for (var m = 0; m < mset.length; m++) {
            var mc = mset[m];
            if (map.prefixMatra[mc]) pre = map.prefixMatra[mc];
            else if (mc === map.anusvara) tail += map.anusvaraLegacy;
            else if (mc === map.visarga) tail += map.visargaLegacy;
            else if (map.matras[mc]) post += map.matras[mc];
            else tail += mc;                                  // unsupported sign: keep (will show as fallback)
          }
          var body;
          // special single glyphs: રુ / રૂ , consonant+ી ligature (જી)
          if (cl.length === 1 && cl[0] === 'ર' && !reph && post === '*' && map.ruSpecial['રૂ']) {
            body = map.ruSpecial['રૂ']; post = '';
          } else if (cl.length === 1 && post === ')' && cl[0] === 'જ' && map.ligatureWithMatra['જી']) {
            body = map.ligatureWithMatra['જી']; post = '';
          } else body = encodeCluster(cl);
          if (trailingVirama) body += map.virama;
          out += pre + body + post + (reph ? map.reph : '') + tail;
          continue;
        }
        // independent vowels (with trailing matra combos handled via table)
        if (map.independentVowels[ch]) {
          var v = ch, j = i + 1;
          // આ/ઓ/ઔ/એ/ઐ are single code points in NFC, so direct lookup is enough
          out += map.independentVowels[v]; i++;
          var t2 = '';
          while (i < n && /[ઁ-ઃ]/.test(chars[i])) { t2 += chars[i] === map.anusvara ? map.anusvaraLegacy : map.visargaLegacy; i++; }
          out += t2; continue;
        }
        if (ch === map.anusvara) { out += map.anusvaraLegacy; i++; continue; }
        if (ch === map.visarga) { out += map.visargaLegacy; i++; continue; }
        var gd = GU_DIGITS.indexOf(ch);
        if (gd >= 0) { out += String(gd); i++; continue; }
        if (map.symbols[ch]) { out += map.symbols[ch]; i++; continue; }
        if (map.punctuation[ch] !== undefined) { out += map.punctuation[ch]; i++; continue; }
        if (ch === '‌' || ch === '‍') { i++; continue; }
        if (ch === '।') { out += '.'; i++; continue; }
        out += ch; i++;
      }
      return out;
    }

    // ================= legacy -> Unicode =================
    function legacyToUnicode(str, opts) {
      opts = opts || {};
      var chars = Array.from(str), n = chars.length;
      var unknown = [], res = '';
      var syl = null;      // current syllable {pre, cluster, matras, reph, open}

      function flush() {
        if (!syl) return;
        res += (syl.reph ? 'ર' + VIRAMA : '') + syl.cluster + (syl.pre ? 'િ' : '') + syl.matras + syl.tail;
        syl = null;
      }
      function begin() { if (!syl || !syl.open || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; } }
      function nextIs(i, ch) { return chars[i + 1] === ch; }

      for (var i = 0; i < n; i++) {
        var ch = chars[i];

        if (ch === '(' || ch === 'I') {                        // prefix short-i
          flush(); syl = { pre: true, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false };
          continue;
        }
        // '#' is the hook of ત્ર; the stem is the following 'i' (consumed here)
        if (map.ligatureTail && map.ligatureTail[ch] !== undefined) {
          if (!syl || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; }
          syl.cluster += invert(ligs)[ch + map.ligatureTail[ch]] || 'ત્ર'; syl.closed = true;
          if (chars[i + 1] === map.ligatureTail[ch]) i++;
          continue;
        }
        // a digit glyph that doubles as a half-consonant (9 = half-લ) when it sits between letters
        if (map.digitHalves && map.digitHalves[ch] !== undefined) {
          var pv = chars[i - 1] || '', nx = chars[i + 1] || '';
          var isLetterish = function (x) { return !!x && /[A-Za-z\u00a1-\u00ff()\[\]&*<>)]/.test(x) && !/[0-9]/.test(x); };
          if (isLetterish(pv) && isLetterish(nx)) {
            if (!syl || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; }
            syl.cluster += map.digitHalves[ch] + VIRAMA; continue;
          }
        }
        if (halfRev[ch] !== undefined) {
          if (!syl || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; }
          var hu = halfRev[ch];
          for (var r = 0; r < ctx.length; r++) if (ctx[r].legacy === ch && nextIs(i, ctx[r].next)) hu = ctx[r].unicode;
          syl.cluster += hu + VIRAMA; continue;
        }
        var cu = consRev[ch], isLig = false;
        if (cu === undefined && ligRev[ch] !== undefined) { cu = ligRev[ch]; isLig = true; }
        if (cu === undefined && ligMatraRev[ch] !== undefined) {
          if (!syl || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; }
          var cm = ligMatraRev[ch]; syl.cluster += cm[0]; syl.matras += cm.slice(1); syl.closed = true; continue;
        }
        if (cu !== undefined) {
          if (!syl || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; }
          syl.cluster += cu; syl.closed = true; syl.hasBase = true; continue;
        }
        if (ch === '@' || ch === '$') {                         // રુ / રૂ
          if (!syl || syl.closed) { flush(); syl = { pre: false, cluster: '', matras: '', reph: false, tail: '', open: true, closed: false, hasBase: false }; }
          syl.cluster += 'ર'; syl.matras += (ch === '@' ? 'ુ' : 'ૂ'); syl.closed = true; continue;
        }
        if (rafalaChars.indexOf(ch) >= 0) {
          if (syl && syl.cluster) { syl.cluster += VIRAMA + 'ર'; syl.closed = true; continue; }
        }
        if (ch === map.virama && syl && syl.cluster) { syl.cluster += VIRAMA; continue; }
        if (matraRev[ch] !== undefined && syl && syl.closed) { syl.matras += matraRev[ch]; continue; }
        if (ch === map.reph && syl) { syl.reph = true; continue; }
        if (ch === map.anusvaraLegacy && syl) { syl.tail += map.anusvara; continue; }
        if (ch === map.visargaLegacy) {
          var prevIsLetter = !!syl && syl.closed;
          if (prevIsLetter) { syl.tail += map.visarga; continue; }
          flush(); res += ':'; continue;
        }
        // independent vowels
        if (ch === 'a' || ch === 'e' || ch === 'E' || ch === 'u' || ch === 'U' || ch === map.independentVowels['ઋ'] || ch === map.independentVowels['ૐ']) {
          flush();
          // vowel acts as a closed syllable so that following matras (i, [, ], ...) attach to it: અ+ા=આ, અ+ા+ે=ઓ ...
          syl = { pre: false, cluster: vowelRev[ch], matras: '', reph: false, tail: '', open: true, closed: true, hasBase: true };
          continue;
        }
        // digits
        if (ch >= '0' && ch <= '9') { flush(); res += GU_DIGITS[+ch]; continue; }
        if (symRev[ch] !== undefined) { flush(); res += symRev[ch]; continue; }
        if (punctRev[ch] !== undefined) { flush(); res += punctRev[ch]; continue; }
        // plain punctuation / whitespace
        if (/[\s,.\-\/:;!?%+=_‘’“”"'|*<>\[\]\\@#&]/.test(ch) || ch.charCodeAt(0) < 0x80) {
          if (!/\s|[,.\-\/;!?%+=_"']/.test(ch)) unknown.push(ch);
          flush(); res += ch; continue;
        }
        unknown.push(ch); flush(); res += ch;
      }
      flush();

      // vowel / matra composition (visual-order leftovers)
      res = res
        .replace(/અાે/g, 'ઓ').replace(/અાૈ/g, 'ઔ').replace(/અા/g, 'આ')
        .replace(/અે/g, 'એ').replace(/અૈ/g, 'ઐ')
        .replace(/ાે/g, 'ો').replace(/ાૈ/g, 'ૌ');
      // unicode normalisation (e.g. composed vowels) for stable storage
      res = res.normalize('NFC');
      return { text: res, unknown: unknown.filter(function (v, i, a) { return a.indexOf(v) === i; }) };
    }

    return { legacyToUnicode: legacyToUnicode, unicodeToLegacy: unicodeToLegacy, map: map };
  }

  /** Browser helper: fetch the JSON map and resolve a ready converter. */
  function load(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(create);
  }
  return { create: create, load: load };
});
