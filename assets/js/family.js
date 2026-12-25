/*! family.js - renders a family's private travel table (name, bus, seat, 3 stays) for the book and the Info tab. */
(function (w) {
  'use strict';
  var Y = w.Yatra, F = Y.Family = {};
  var FLOOR = /^(GF|FF|SF|TF|\d+F)$/i;

  /** "B-09 / GF", "612 / FF", "07 / GF / J", "A-39/FF" -> {room, floor, code}. Unknown shapes are shown as typed. */
  F.parse = function (raw) {
    var r = { room: '', floor: '', code: '' }, s = String(raw == null ? '' : raw).trim();
    if (!s) return r;
    var parts = s.split('/').map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length >= 3 && /^[A-Za-z]$/.test(parts[0]) && /^\d+$/.test(parts[1])) { parts = [parts[0] + '-' + parts[1]].concat(parts.slice(2)); }
    r.room = parts[0] || '';
    parts.slice(1).forEach(function (p) { if (!r.floor && FLOOR.test(p)) r.floor = p.toUpperCase(); else if (!r.code) r.code = p; });
    return r;
  };
  function stayCell(raw) {
    var p = F.parse(raw);
    if (!p.room) return '<span class="fc-empty">&ndash;</span>';
    return '<span class="fc-room">' + Y.esc(p.room) + '</span>' + ((p.floor || p.code) ? '<span class="fc-b">' + (p.floor ? '<span class="fc-fl">' + Y.esc(p.floor) + '</span>' : '') + (p.code ? '<span class="fc-cd">' + Y.esc(p.code) + '</span>' : '') + '</span>' : '');
  }
  function head(key) { return '<span class="fh-g">' + Y.gu(Y.t(key)) + '</span>' + (Y.te(key) ? '<small class="fh-e">' + Y.esc(Y.te(key)) + '</small>' : ''); }
  F.headRow = function () {
    return '<div class="fam-r fam-h"><div class="c-n">' + head('fam.member') + '</div><div class="c-b">' + head('fam.bus') + '</div><div class="c-q">' + head('fam.seat') + '</div><div class="c-s">' + head('fam.stay1') + '</div><div class="c-s">' + head('fam.stay2') + '</div><div class="c-s">' + head('fam.stay3') + '</div></div>';
  };
  function lab(key) { return '<small class="fc-lab">' + Y.gu(Y.t(key)) + '</small>'; }
  F.row = function (m) {
    var dash = '<span class="fc-empty">&ndash;</span>';
    return '<div class="fam-r"><div class="c-n">' + (m.name ? Y.gu(m.name) : dash) + '</div>' +
      '<div class="c-b">' + lab('fam.bus') + (m.bus ? '<span class="fc-bus">' + Y.esc(m.bus) + '</span>' : dash) + '</div>' +
      '<div class="c-q">' + lab('fam.seat') + (m.seat ? '<span class="fc-seat">' + Y.esc(m.seat) + '</span>' : dash) + '</div>' +
      '<div class="c-s">' + lab('fam.stay1') + stayCell(m.s1) + '</div><div class="c-s">' + lab('fam.stay2') + stayCell(m.s2) + '</div><div class="c-s">' + lab('fam.stay3') + stayCell(m.s3) + '</div></div>';
  };
  F.legend = function () { var t = Y.t('fam.legend'); return t ? '<div class="fam-legend">' + Y.gu(t) + '</div>' : ''; };
  F.table = function (members) { return '<div class="fam-tbl">' + F.headRow() + members.map(F.row).join('') + '</div>' + F.legend(); };
  F.has = function () { return !!(Y.family && Y.family.members && Y.family.members.length); };
})(window);
