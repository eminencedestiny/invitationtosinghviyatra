/*! announcements.js - live notices with priority, schedule/expiry (server-filtered), history, unread dot, one-time critical overlay. */
(function (w) {
  'use strict';
  var Y = w.Yatra, A = Y.Ann = {};
  var data = { current: [], history: [] }, root, showHist = false, queue = [], overlayOpen = false;
  var CATN = { schedule: 'Schedule', travel: 'Bus / Travel', food: 'Food', stay: 'Stay', religious: 'Programme', other: 'Notice' };

  function seen() { return Y.store.get('annSeen', {}); }
  function shown() { return Y.store.get('annCrit', {}); }
  A.unreadCount = function () { var s = seen(); return data.current.filter(function (a) { return s[a.id] !== a.rev; }).length; };
  A.mount = function (el) { root = el; };
  A.set = function (d, first) {
    var before = JSON.stringify(data.current.map(function (a) { return a.id + a.rev; }));
    data = d || { current: [], history: [] };
    badge(); if (root) A.render();
    var after = JSON.stringify(data.current.map(function (a) { return a.id + a.rev; }));
    if (first || before !== after) queueCritical();
  };
  function badge() {
    var n = A.unreadCount();
    Y.$$('[data-ann-dot]').forEach(function (d) { d.hidden = n === 0; d.textContent = n > 9 ? '9+' : String(n); });
    var bell = Y.$('#btnBell'); if (bell) bell.classList.toggle('has', n > 0);
  }
  A.markAllSeen = function () { var s = seen(); data.current.forEach(function (a) { s[a.id] = a.rev; }); Y.store.set('annSeen', s); badge(); };

  function when(a) { return new Date(a.publishedTs * 1000).toLocaleString('en-IN', { timeZone: Y.tz(), day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function item(a, expired) {
    var s = seen(), isNew = !expired && s[a.id] !== a.rev, p = a.priority || 'general';
    return '<article class="an-card p-' + p + (expired ? ' expired' : '') + '"><header><span class="an-pri">' + Y.icon(p === 'critical' ? 'shield-alert' : p === 'important' ? 'triangle-alert' : 'megaphone') + Y.gu(Y.t('an.' + p)) + '</span>' +
      (isNew ? '<span class="an-new">' + Y.gu(Y.t('an.new')) + '</span>' : '') + '<span class="an-cat">' + Y.esc(CATN[a.category] || '') + '</span><time>' + Y.esc(when(a)) + '</time></header>' +
      '<h4>' + Y.gu(a.title) + '</h4>' + (a.titleEn ? '<div class="an-en">' + Y.esc(a.titleEn) + '</div>' : '') +
      '<div class="an-msg">' + Y.gu(a.message || '') + '</div>' + (a.messageEn ? '<div class="an-msg-en">' + Y.esc(a.messageEn).replace(/\n/g, '<br>') + '</div>' : '') +
      (a.image ? '<img class="an-img" loading="lazy" src="' + Y.esc(a.image) + '" alt="">' : '') + (expired ? '<div class="an-exp">' + Y.gu(Y.t('an.expired')) + '</div>' : '') + '</article>';
  }
  A.render = function () {
    if (!root) return;
    var past = data.history.filter(function (a) { return a.expired; });
    root.innerHTML = '<div class="sheet-title">' + Y.orn('swastika', 'st-sw') + '<h2>' + Y.bi('an.title') + '</h2></div>' +
      (data.current.length ? data.current.map(function (a) { return item(a, false); }).join('') : '<div class="empty-state">' + Y.orn('lotus', 'es-ic') + '<p>' + Y.gu(Y.t('an.empty')) + '</p></div>') +
      (past.length ? '<button type="button" class="btn ghost" id="anHist" aria-expanded="' + showHist + '">' + Y.icon('clock') + '<span>' + Y.gu(Y.t('an.history')) + ' (' + past.length + ')</span></button>' + (showHist ? '<div class="an-hist">' + past.map(function (a) { return item(a, true); }).join('') + '</div>' : '') : '');
    var h = Y.$('#anHist', root); if (h) h.addEventListener('click', function () { showHist = !showHist; A.render(); });
  };

  function queueCritical() {
    var s = shown(); data.current.forEach(function (a) { if (a.priority === 'critical' && s[a.id] !== a.rev && !queue.some(function (q) { return q.id === a.id; })) queue.push(a); });
    pump();
  }
  function pump() {
    if (overlayOpen || !queue.length || !A.ready) return;
    var a = queue.shift(); overlayOpen = true;
    var ov = Y.$('#critical'); ov.innerHTML = '<div class="crit-box" role="alertdialog" aria-modal="true" aria-labelledby="critT"><div class="crit-ic">' + Y.icon('shield-alert') + '</div><div class="crit-k">' + Y.gu(Y.t('an.critical')) + '</div><h3 id="critT">' + Y.gu(a.title) + '</h3><div class="crit-m">' + Y.gu(a.message || '') + '</div>' +
      (a.messageEn ? '<div class="an-msg-en">' + Y.esc(a.messageEn).replace(/\n/g, '<br>') + '</div>' : '') + '<button type="button" class="btn gold" id="critOk">' + Y.gu(Y.t('an.ack')) + '</button></div>';
    ov.hidden = false; ov.classList.add('open'); var ok = Y.$('#critOk'); ok.focus(); Y.trapFocus(ov);
    ok.addEventListener('click', function () { var s = shown(); s[a.id] = a.rev; Y.store.set('annCrit', s); var n = seen(); n[a.id] = a.rev; Y.store.set('annSeen', n); ov.classList.remove('open'); ov.hidden = true; overlayOpen = false; badge(); if (root) A.render(); setTimeout(pump, 300); });
  }
  A.enable = function () { A.ready = true; pump(); };
})(window);
