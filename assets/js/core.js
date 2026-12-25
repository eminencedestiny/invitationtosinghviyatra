/*! core.js - shared helpers (namespace Yatra). No Gujarati text lives in code: labels come from config/ui.json. */
(function (w) {
  'use strict';
  var Y = w.Yatra = w.Yatra || {};
  Y.cfg = null; Y.ui = {}; Y.state = { offline: false, lastOk: null, serverSkew: 0, debugNow: null };

  /* ---------- DOM ---------- */
  Y.$ = function (s, r) { return (r || document).querySelector(s); };
  Y.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  Y.esc = function (s) { return FontEngine.esc(s); };
  /** el('div.cls#id', {attr}, children...) ; children: string(text) | Node | {html:'..'} */
  Y.el = function (sel, attrs) {
    var m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(sel) || [];
    var node = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, function (_, t, n) { if (t === '.') node.classList.add(n); else node.id = n; });
    var start = 1;
    if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !attrs.html && !Array.isArray(attrs)) {
      start = 2;
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k]; if (v == null || v === false) return;
        if (k === 'on') { Object.keys(v).forEach(function (ev) { node.addEventListener(ev, v[ev]); }); }
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else node.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = start; i < arguments.length; i++) { Y.append(node, arguments[i]); }
    return node;
  };
  Y.append = function (node, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { Y.append(node, x); }); }
    else if (c instanceof Node) node.appendChild(c);
    else if (typeof c === 'object' && c.html != null) node.insertAdjacentHTML('beforeend', c.html);
    else node.appendChild(document.createTextNode(String(c)));
  };
  Y.icon = function (name, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"/></svg>'; };
  Y.orn = function (name, cls) { return '<svg class="orn orn-' + name + ' ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#o-' + name + '"/></svg>'; };
  Y.gu = function (s) { return FontEngine.html(s); };
  Y.setGu = function (el, s) { el.innerHTML = FontEngine.html(s); return el; };

  /* ---------- i18n (config/ui.json) ---------- */
  Y.setUi = function (ui) { Y.ui = {}; ((ui && ui.strings) || []).forEach(function (s) { Y.ui[s.key] = s; }); };
  Y.t = function (key) { var s = Y.ui[key]; return s ? s.gu : ''; };       // Gujarati Unicode
  Y.te = function (key) { var s = Y.ui[key]; return s ? s.en : ''; };      // English
  Y.tHtml = function (key) { return Y.gu(Y.t(key)); };
  /** label with Gujarati main + small English caption */
  Y.bi = function (key) { var s = Y.ui[key] || { gu: '', en: '' }; return Y.gu(s.gu) + (s.en ? '<small class="en">' + Y.esc(s.en) + '</small>' : ''); };

  /* ---------- storage (never throws) ---------- */
  Y.store = {
    get: function (k, d) { try { var v = localStorage.getItem('yatra.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('yatra.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- time (all schedule logic uses the configured zone, Asia/Kolkata by default) ---------- */
  Y.tz = function () { return (Y.cfg && Y.cfg.app && Y.cfg.app.timezone) || 'Asia/Kolkata'; };
  var fmtCache = {};
  function fmt(tz) { return fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })); }
  Y.partsIn = function (ms, tz) {
    var o = {}; fmt(tz || Y.tz()).formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  };
  /** wall-clock time in the zone -> epoch ms */
  Y.zonedEpoch = function (y, mo, d, h, mi, tz) {
    var guess = Date.UTC(y, mo - 1, d, h, mi, 0), p = Y.partsIn(guess, tz);
    var as = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, 0);
    return guess - (as - guess);
  };
  Y.epochOf = function (dateStr, timeStr) {
    var d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || ''), t = /^(\d{2}):(\d{2})$/.exec(timeStr || '00:00');
    if (!d || !t) return NaN;
    return Y.zonedEpoch(+d[1], +d[2], +d[3], +t[1], +t[2], Y.tz());
  };
  Y.now = function () { return Y.state.debugNow != null ? Y.state.debugNow + (Date.now() - Y.state.debugStart) : Date.now() + Y.state.serverSkew; };
  Y.todayStr = function () { var p = Y.partsIn(Y.now()); return p.y + '-' + String(p.mo).padStart(2, '0') + '-' + String(p.d).padStart(2, '0'); };
  Y.setServerNow = function (iso) { var t = Date.parse(iso); if (!isNaN(t)) Y.state.serverSkew = t - Date.now(); };
  Y.enDate = function (dateStr, opts) { var e = Y.epochOf(dateStr, '12:00'); return new Intl.DateTimeFormat('en-IN', Object.assign({ timeZone: Y.tz(), day: 'numeric', month: 'short', year: 'numeric' }, opts || {})).format(new Date(e)); };
  Y.hhmm12 = function (t) { var m = /^(\d{2}):(\d{2})$/.exec(t || ''); if (!m) return ''; var h = +m[1], ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + m[2] + ' ' + ap; };
  (function () { var m = /[?&]debug=(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(location.search); if (m) { Y.state.debugStart = Date.now(); Y.state.debugNowPending = m; } })();
  Y.applyDebugNow = function () { var m = Y.state.debugNowPending; if (m) Y.state.debugNow = Y.zonedEpoch(+m[1].slice(0, 4), +m[1].slice(5, 7), +m[1].slice(8, 10), +m[2], +m[3], Y.tz()); };

  /* ---------- API ---------- */
  var etags = {};
  Y.api = function (url) {
    var h = { 'Accept': 'application/json' }; if (etags[url]) h['If-None-Match'] = etags[url];
    return fetch(url, { headers: h, cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
      if (r.status === 304) return { notModified: true };
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var e = r.headers.get('ETag'); if (e) etags[url] = e;
      return r.json();
    });
  };

  /* ---------- schedule model ---------- */
  var CAT_ICON = { departure: 'bus', arrival: 'sunrise', darshan: 'landmark', navkarshi: 'sunrise', sevapuja: 'flame', breakfast: 'coffee', lunch: 'utensils', dinner: 'moon', hitea: 'coffee', bhakti: 'music', accommodation: 'bed-double', travel: 'route', 'return': 'house', special: 'sparkles', instruction: 'info' };
  Y.catIcon = function (c) { return CAT_ICON[c] || 'star'; };

  /** Flatten itinerary into events with epoch start (only when an EXACT time exists). */
  Y.model = function () {
    var it = (Y.cfg && Y.cfg.itinerary) || { days: [], trip: {} };
    var days = (it.days || []).map(function (d) {
      var evs = (d.events || []).map(function (e, i) {
        var s = e.time ? Y.epochOf(d.date, e.time) : NaN;
        var en = e.endTime ? Y.epochOf(d.date, e.endTime) : NaN;
        return Object.assign({}, e, { dayId: d.id, date: d.date, idx: i, start: s, end: en, timed: !isNaN(s) });
      });
      return Object.assign({}, d, { events: evs });
    });
    return { trip: it.trip || {}, days: days };
  };
  /** Live status. Only events with an exact time can be 'now'/'next'/'past'. Returns {phase, currentId, nextId, today}. */
  Y.liveStatus = function () {
    var m = Y.model(), now = Y.now(), res = { phase: 'before', currentId: null, nextId: null, today: Y.todayStr(), pastIds: {}, pastDays: {}, firstStart: NaN, lastDayEnd: NaN, model: m };
    var timed = [];
    m.days.forEach(function (d) { d.events.forEach(function (e) { if (e.timed && e.status !== 'cancelled') timed.push(e); }); });
    timed.sort(function (a, b) { return a.start - b.start; });
    var firstDay = m.days[0], lastDay = m.days[m.days.length - 1];
    var tripStart = m.trip.startDate && m.trip.departureTime ? Y.epochOf(m.trip.startDate, m.trip.departureTime) : (timed[0] ? timed[0].start : NaN);
    res.firstStart = tripStart;
    var tripEnd = lastDay ? Y.epochOf(lastDay.date, '23:59') : NaN;
    res.lastDayEnd = tripEnd;
    if (Y.state.offline) { res.phase = 'unknown'; return res; }       // never present stale data as live
    if (!isNaN(tripStart) && now < tripStart) { res.phase = 'before'; res.nextId = timed[0] && timed[0].id; return res; }
    if (!isNaN(tripEnd) && now > tripEnd) { res.phase = 'after'; return res; }
    res.phase = 'during';
    m.days.forEach(function (d) { if (d.date < res.today) res.pastDays[d.id] = true; });
    for (var i = 0; i < timed.length; i++) {
      var e = timed[i], nx = timed[i + 1];
      if (e.start <= now) {
        res.pastIds[e.id] = true;
        var until = !isNaN(e.end) ? e.end : (nx && nx.date === e.date ? nx.start : Y.epochOf(e.date, '23:59'));
        if (now < until) res.currentId = e.id;
      } else if (!res.nextId) res.nextId = e.id;
    }
    if (res.currentId) delete res.pastIds[res.currentId];
    return res;
  };

  /* ---------- ICS ---------- */
  function icsEsc(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsUtc(ms) { var d = new Date(ms); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function icsFold(line) { var out = [], b = line; while (b.length > 70) { out.push(b.slice(0, 70)); b = ' ' + b.slice(70); } out.push(b); return out.join('\r\n'); }
  function eventLines(e, d, tripTitle, uidBase) {
    var L = ['BEGIN:VEVENT', 'UID:' + uidBase + '-' + e.id + '@yatra', 'DTSTAMP:' + icsUtc(Date.now())];
    if (e.timed) { L.push('DTSTART:' + icsUtc(e.start)); if (!isNaN(e.end)) L.push('DTEND:' + icsUtc(e.end)); }
    else { var ymd = d.date.replace(/-/g, ''); var nxt = new Date(Date.UTC(+d.date.slice(0, 4), +d.date.slice(5, 7) - 1, +d.date.slice(8, 10) + 1)).toISOString().slice(0, 10).replace(/-/g, ''); L.push('DTSTART;VALUE=DATE:' + ymd, 'DTEND;VALUE=DATE:' + nxt); }
    var desc = [e.timeLabel, e.text].filter(Boolean).join('\n');
    L.push('SUMMARY:' + icsEsc(e.title || e.en || tripTitle), 'DESCRIPTION:' + icsEsc(desc));
    if (e.mapUrl) L.push('URL:' + e.mapUrl);
    L.push('END:VEVENT'); return L.map(icsFold);
  }
  Y.buildIcs = function (onlyEventId) {
    var m = Y.model(), title = (m.trip.title || 'Yatra'), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tirth Sparshna//Yatra//GU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(title)];
    m.days.forEach(function (d) { d.events.forEach(function (e) { if (!onlyEventId || e.id === onlyEventId) { if (e.status !== 'cancelled') L = L.concat(eventLines(e, d, title, 'tirth')); } }); });
    L.push('END:VCALENDAR'); return L.join('\r\n');
  };
  Y.downloadText = function (name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
  };

  /* ---------- misc ---------- */
  Y.toast = function (msgGu, isHtml) {
    var t = Y.$('#toast'); if (!t) return; t.innerHTML = isHtml ? msgGu : Y.gu(msgGu); t.classList.add('show');
    clearTimeout(Y._tt); Y._tt = setTimeout(function () { t.classList.remove('show'); }, 2200);
  };
  /** small text before the invitee name (configurable; empty = hidden) */
  Y.preLabel = function () { var r = (Y.cfg && Y.cfg.app && Y.cfg.app.recipient) || {}; return r.preLabel || ''; };
  /** fixed inviter (નિમંત્રક) from Website Settings; null when disabled/empty */
  Y.inviter = function () { var i = (Y.cfg && Y.cfg.app && Y.cfg.app.inviter) || {}; return i.enabled !== false && i.name ? i : null; };
  Y.inviterHtml = function (cls) { var i = Y.inviter(); if (!i) return ''; return '<div class="' + (cls || 'b-inviter') + '"><div class="iv-l">' + Y.gu(i.label || '') + '</div><div class="iv-n gold-text">' + Y.gu(i.name) + '</div>' + (i.nameEn ? '<div class="iv-e">' + Y.esc(i.nameEn) + '</div>' : '') + '</div>'; };
  /** Gujarati weekday name (from config/ui.json wd.0..wd.6) for a YYYY-MM-DD date */
  Y.weekdayGu = function (dateStr) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || ''); if (!m) return ''; var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay(); return Y.t('wd.' + d) || ''; };
  Y.copyrightText = function () { var c = (Y.cfg && Y.cfg.app && Y.cfg.app.copyright) || {}; return '\u00A9 ' + (c.year || new Date().getFullYear()) + ' ' + (c.owner || 'Divera International Group') + '. All rights reserved.'; };
  Y.footerHtml = function () {
    var app = (Y.cfg && Y.cfg.app) || {}, c = app.copyright || {}, h = '';
    if (Y.flag('enableFooter')) { if (app.footer && app.footer.gu) h += '<div>' + Y.gu(app.footer.gu) + '</div>'; if (app.footer && app.footer.en) h += '<div class="en">' + Y.esc(app.footer.en) + '</div>'; }
    if (Y.flag('enableCopyright')) { var nm = c.url ? '<a href="' + Y.esc(c.url) + '" target="_blank" rel="noopener">' + Y.esc(Y.copyrightText()) + '</a>' : Y.esc(Y.copyrightText()); h += '<div class="copy">' + nm + '</div>' + (c.text ? '<div class="copy sub">' + Y.esc(c.text) + '</div>' : ''); }
    return h ? '<footer class="app-foot">' + h + '</footer>' : '';
  };
  Y.track = function (type, extra) {
    return;
  };
  Y.trackOnce = function (key, type, extra) { try { if (sessionStorage.getItem('t_' + key)) return; sessionStorage.setItem('t_' + key, '1'); } catch (e) {} Y.track(type, extra); };
  Y.flag = function (k) { return !(Y.cfg && Y.cfg.app) || Y.cfg.app[k] !== false; };
  /** Temple artwork URL, versioned by file time so an updated drawing is never served from the 30-day browser cache. */
  Y.templeSvg = function () { return './assets/images/ornaments/' + 'temple-scene.svg' + '?v=' + ((document.documentElement.dataset && document.documentElement.dataset.sv) || '1'); };
  Y.reduced = function () { return !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  Y.debounce = function (fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; };
  Y.mapsLink = function (o) { return o.mapsUrl || o.mapUrl || (o.mapsQuery ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.mapsQuery) : ''); };
  Y.siteUrl = function () { var u = (Y.cfg && Y.cfg.app && Y.cfg.app.siteUrl) || location.origin + '/'; return u; };
  Y.trapFocus = function (container) {
    container.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = Y.$$('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])', container).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return; var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  };
})(window);
