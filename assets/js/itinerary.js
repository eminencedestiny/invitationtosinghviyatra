/*! itinerary.js - day-wise timeline, live status (exact times only), countdown, completed record, expandable events. */
(function (w) {
  'use strict';
  var Y = w.Yatra, I = Y.Itin = {};
  var sel = { day: null, cat: 'all' }, open = {}, root, tick = null, ls = null;

  I.mount = function (el) { root = el; I.render(true); startTick(); };

  function dayLabel(d) { return Y.t('common.day') + ' ' + Y.guDigits(d.n); }
  function dateShort(d) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d.date); return Y.guDigits(m[2] + '/' + m[1]); }

  function pickDefaultDay(m, status) {
    if (sel.day && m.days.some(function (d) { return d.id === sel.day; })) return sel.day;
    var t = status.today, hit = m.days.filter(function (d) { return d.date === t; })[0];
    return (hit || m.days[0] || {}).id || null;
  }

  I.render = function (scrollToNow) {
    if (!root) return;
    ls = Y.liveStatus(); var m = ls.model; sel.day = pickDefaultDay(m, ls);
    var day = m.days.filter(function (d) { return d.id === sel.day; })[0];
    var cats = {}; (day ? day.events : []).forEach(function (e) { cats[e.category] = 1; });
    var html = '';
    html += '<header class="it-hero"><div class="it-hero-in"><div class="it-title">' + Y.gu(m.trip.title || '') + '</div>' +
      (m.trip.titleEn ? '<div class="it-title-en">' + Y.esc(m.trip.titleEn) + '</div>' : '') + '<div class="it-dates">' + Y.esc(Y.enDate(m.trip.startDate, { day: 'numeric', month: 'short' }) + ' – ' + Y.enDate(m.trip.endDate)) + '</div></div>' + banner(ls, m) + '</header>';
    html += '<nav class="day-tabs" role="tablist" aria-label="' + Y.esc(Y.te('nav.itinerary')) + '">' + m.days.map(function (d) {
      var isToday = ls.phase === 'during' && d.date === ls.today, on = d.id === sel.day, done = ls.phase === 'after' || ls.pastDays[d.id];
      return '<button role="tab" type="button" class="dtab' + (on ? ' on' : '') + (isToday ? ' today' : '') + (done ? ' done' : '') + '" data-day="' + Y.esc(d.id) + '" aria-selected="' + on + '"><span class="dn">' + Y.gu(dayLabel(d)) + '</span><span class="dd">' + Y.gu(dateShort(d)) + '</span>' + (isToday ? '<span class="tag">' + Y.gu(Y.t('common.today')) + '</span>' : '') + (done ? Y.icon('check', 'dchk') : '') + '</button>';
    }).join('') + '</nav>';
    if (day) {
      html += '<div class="day-head"><h3>' + Y.gu(day.heading) + '</h3><div class="dsub">' + Y.gu((day.weekday || '') + ' · ' + Y.t('common.dateAbbr') + ' ' + Y.guDigits(day.date.slice(8, 10) + '.' + day.date.slice(5, 7) + '.' + day.date.slice(0, 4))) + '</div>' + (day.subtitle ? '<div class="dsub2">' + Y.gu(day.subtitle) + '</div>' : '') + (day.venue && day.venue.gu ? '<div class="dvenue">' + Y.icon('map-pin') + Y.gu(day.venue.gu) + '</div>' : '') + '</div>';
      var cl = Object.keys(cats);
      if (cl.length > 1) html += '<div class="chips" role="group" aria-label="' + Y.esc(Y.te('it.filter')) + '"><button type="button" class="chip' + (sel.cat === 'all' ? ' on' : '') + '" data-cat="all">' + Y.gu(Y.t('common.all')) + '</button>' + cl.map(function (c) { return '<button type="button" class="chip' + (sel.cat === c ? ' on' : '') + '" data-cat="' + c + '">' + Y.icon(Y.catIcon(c)) + '<span>' + Y.esc(catName(c)) + '</span></button>'; }).join('') + '</div>';
      html += '<ol class="timeline">' + (day.events.filter(function (e) { return sel.cat === 'all' || e.category === sel.cat; }).map(function (e) { return card(e, day); }).join('') || '<li class="empty">' + Y.gu(Y.t('it.empty')) + '</li>') + '</ol>';
    }
    if (Y.flag('enableCalendar')) html += '<div class="it-foot"><button type="button" class="btn gold" id="icsAll">' + Y.icon('calendar-plus') + '<span>' + Y.gu(Y.t('it.addAll')) + '</span></button></div>';
    root.innerHTML = html; bind();
    if (scrollToNow) { var cur = Y.$('.ev-card.now', root) || Y.$('.ev-card.next', root); if (cur && w.requestAnimationFrame) requestAnimationFrame(function () { cur.scrollIntoView({ block: 'center', behavior: Y.reduced() ? 'auto' : 'smooth' }); }); }
    tickNow();
  };

  var CAT_EN = { departure: 'Departure', arrival: 'Arrival', darshan: 'Darshan', navkarshi: 'Navkarshi', sevapuja: 'Seva Puja', breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', hitea: 'Hi-Tea', bhakti: 'Bhakti', accommodation: 'Stay', travel: 'Travel', 'return': 'Return', special: 'Special', instruction: 'Note' };
  function catName(c) { return CAT_EN[c] || c; }

  function banner(ls, m) {
    if (ls.phase === 'unknown') return '<div class="it-banner off">' + Y.icon('triangle-alert') + '<span>' + Y.gu(Y.t('it.offline')) + ' ' + Y.esc(Y.state.lastOk ? new Date(Y.state.lastOk).toLocaleString('en-IN', { timeZone: Y.tz(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—') + '</span></div>';
    if (ls.phase === 'before' && (Y.cfg.app.enableCountdown !== false) && !isNaN(ls.firstStart)) return '<div class="it-banner cd"><div class="cd-l">' + Y.gu(Y.t('it.countdown')) + '</div><div class="cd-t" id="cdTiles" aria-live="off">' + cdTiles(ls.firstStart - Y.now()) + '</div></div>';
    if (ls.phase === 'after') return '<div class="it-banner done">' + Y.orn('lotus', 'bn-ic') + '<div><div class="bn-t gold-text">' + Y.gu(Y.t('it.complete')) + '</div><div class="bn-s">' + Y.gu(Y.t('it.completeMsg')) + '</div></div></div>';
    if (ls.phase === 'during') {
      var cur = findEv(m, ls.currentId), nx = findEv(m, ls.nextId), h = '';
      if (cur) h += '<div class="live-card now"><span class="lc-k">' + Y.icon('flame') + Y.gu(Y.t('it.now')) + '</span><span class="lc-t">' + Y.gu(cur.title) + '</span></div>';
      if (nx) h += '<div class="live-card nx"><span class="lc-k">' + Y.icon('timer') + Y.gu(Y.t('it.next')) + '</span><span class="lc-t">' + Y.gu(nx.title) + '</span>' + (nx.timeLabel ? '<span class="lc-w">' + Y.gu(nx.timeLabel) + '</span>' : '') + '</div>';
      return h ? '<div class="it-banner live">' + h + '</div>' : '';
    }
    return '';
  }
  function findEv(m, id) { var f = null; if (!id) return null; m.days.forEach(function (d) { d.events.forEach(function (e) { if (e.id === id) f = e; }); }); return f; }
  function cdTiles(ms) {
    if (ms < 0) ms = 0; var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60), sc = s % 60;
    function t(v, k) { return '<div class="cd-i"><b>' + Y.gu(Y.guDigits(String(v).padStart(2, '0'))) + '</b><span>' + Y.gu(Y.t(k)) + '</span></div>'; }
    return t(d, 'it.days') + t(h, 'it.hours') + t(mi, 'it.minutes') + t(sc, 'it.seconds');
  }
  function card(e, day) {
    var st = '', state = '';
    if (e.status === 'cancelled') { state = 'cancelled'; st = '<span class="badge bad">' + Y.gu(Y.t('it.cancelled')) + '</span>'; }
    else if (e.status === 'completed') { state = 'done'; st = '<span class="badge ok">' + Y.icon('circle-check') + Y.gu(Y.t('it.done')) + '</span>'; }
    else if (ls.phase === 'after') { state = 'done'; st = '<span class="badge ok">' + Y.icon('circle-check') + Y.gu(Y.t('it.done')) + '</span>'; }
    else if (ls.phase === 'during') {
      if (e.id === ls.currentId) { state = 'now'; st = '<span class="badge now">' + Y.gu(Y.t('it.now')) + '</span>'; }
      else if (e.id === ls.nextId) { state = 'next'; st = '<span class="badge nx">' + Y.gu(Y.t('it.next')) + '</span>'; }
      else if (ls.pastIds[e.id] || (!e.timed && ls.pastDays[day.id])) { state = 'done'; st = '<span class="badge ok">' + Y.icon('circle-check') + Y.gu(Y.t('it.done')) + '</span>'; }
    }
    if (e.status === 'rescheduled') st += '<span class="badge warn">' + Y.gu(Y.t('it.rescheduled')) + '</span>';
    var isOpen = !!open[e.id], map = Y.mapsLink(e), hasMore = !!(e.text || e.note || (e.details && e.details.length) || map);
    return '<li class="ev-card ' + state + ' cat-' + e.category + (isOpen ? ' open' : '') + '" data-id="' + Y.esc(e.id) + '"><span class="dot">' + Y.icon(Y.catIcon(e.category)) + '</span><div class="ec-main">' +
      '<div class="ec-top">' + (e.timeLabel ? '<span class="ec-time">' + Y.gu(e.timeLabel) + '</span>' : '') + (e.timed ? '<span class="ec-clock">' + Y.esc(Y.hhmm12(e.time)) + '</span>' : '') + st + '</div>' +
      '<button type="button" class="ec-head" aria-expanded="' + isOpen + '" aria-controls="x-' + Y.esc(e.id) + '"><span class="ec-title">' + Y.gu(e.title) + '</span>' + (e.en ? '<span class="ec-en">' + Y.esc(e.en) + '</span>' : '') + (hasMore ? Y.icon('chevron-right', 'chev') : '') + '</button>' +
      '<div class="ec-more" id="x-' + Y.esc(e.id) + '"' + (isOpen ? '' : ' hidden') + '>' +
      (e.text ? '<p class="ec-text">' + Y.gu(e.text) + '</p>' : '') + (e.note ? '<p class="ec-note">' + Y.gu(e.note) + (e.noteEn ? ' <small class="en">' + Y.esc(e.noteEn) + '</small>' : '') + '</p>' : '') +
      (e.details || []).map(function (x) { return '<div class="ec-det"><b>' + Y.gu(x.label) + '</b> ' + Y.gu(x.value) + '</div>'; }).join('') +
      '<div class="ec-act">' + (map && Y.flag('enableMapLinks') ? '<a class="btn small" href="' + Y.esc(map) + '" target="_blank" rel="noopener">' + Y.icon('map-pin') + '<span>' + Y.gu(Y.t('common.map')) + '</span></a>' : '') + (Y.flag('enableCalendar') ? '<button type="button" class="btn small" data-ics="' + Y.esc(e.id) + '">' + Y.icon('calendar-plus') + '<span>' + Y.gu(Y.t('it.addCal')) + '</span></button>' : '') + '</div></div></div></li>';
  }

  function bind() {
    Y.$$('.dtab', root).forEach(function (b) { b.addEventListener('click', function () { sel.day = b.getAttribute('data-day'); sel.cat = 'all'; I.render(false); var t = Y.$('.dtab.on', root); if (t && t.scrollIntoView) t.scrollIntoView({ inline: 'center', block: 'nearest' }); }); });
    Y.$$('.chip', root).forEach(function (b) { b.addEventListener('click', function () { sel.cat = b.getAttribute('data-cat'); I.render(false); }); });
    Y.$$('.ec-head', root).forEach(function (b) { b.addEventListener('click', function () { var li = b.closest('.ev-card'), id = li.getAttribute('data-id'), o = !open[id]; open[id] = o; li.classList.toggle('open', o); b.setAttribute('aria-expanded', o); var more = Y.$('.ec-more', li); if (more) more.hidden = !o; }); });
    Y.$$('[data-ics]', root).forEach(function (b) { b.addEventListener('click', function () { Y.downloadText('yatra-event.ics', Y.buildIcs(b.getAttribute('data-ics')), 'text/calendar'); }); });
    var all = Y.$('#icsAll', root); if (all) all.addEventListener('click', function () { Y.track('act', { act: 'calendar' }); Y.downloadText('tirth-sparshna.ics', Y.buildIcs(), 'text/calendar'); });
  }
  function tickNow() { var c = Y.$('#cdTiles'); if (c && ls && ls.phase === 'before') { var ms = ls.firstStart - Y.now(); if (ms <= 0) { I.render(false); return; } c.innerHTML = cdTiles(ms); } }
  function startTick() { clearInterval(tick); tick = setInterval(function () { if (!root || !root.closest('.view.active')) return; tickNow(); }, 1000); setInterval(function () { if (root && root.closest('.view.active')) I.render(false); }, 30000); }
  I.status = function () { return ls || Y.liveStatus(); };
})(window);
