/*! info.js - pilgrim card, essentials checklist, contacts, emergency contacts, share, QR, calendar, install. */
(function (w) {
  'use strict';
  var Y = w.Yatra, N = Y.Info = {};
  var root, pilgrim = null, deferredInstall = null;
  w.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; var b = Y.$('#btnInstall'); if (b) b.hidden = false; });
  N.mount = function (el) { root = el; };
  N.setPilgrim = function (p) { pilgrim = p; if (root) N.render(); };
  function phoneHref(p) { return 'tel:' + String(p).replace(/[^\d+]/g, ''); }
  function waHref(p) { return 'https://wa.me/' + String(p).replace(/[^\d]/g, ''); }
  function shareUrl() { return Y.siteUrl().replace(/\?.*$/, ''); }
  function shareText() { return ((Y.cfg.app.share || {}).whatsappText || '') + ' ' + shareUrl(); }
  var ICON = { medicine: 'pill', warm: 'thermometer-snowflake', lock: 'lock', dress: 'shirt', water: 'droplets', check: 'check' };

  N.render = function () {
    if (!root) return;
    var app = Y.cfg.app, ess = Y.cfg.essentials || { items: [] }, done = Y.store.get('ess', {}), h = '<div class="sheet-title">' + Y.orn('swastika', 'st-sw') + '<h2>' + Y.bi('info.title') + '</h2></div>';
    if (pilgrim && Y.flag('enablePilgrimCard')) {
      var fam = Y.family || {}, fm = fam.family || {}, mem = fam.members || [], fname = fm.name || pilgrim.name || (Y.recipient && Y.recipient.display) || '';
      var meta = [];
      if (fm.group || pilgrim.group) meta.push('<span><b>' + Y.gu(Y.t('info.group')) + '</b>' + Y.gu(fm.group || pilgrim.group) + '</span>');
      if (fm.emergency || pilgrim.emergency) meta.push('<span><b>' + Y.gu(Y.t('info.emergency')) + '</b><a class="tel" href="' + phoneHref(fm.emergency || pilgrim.emergency) + '">' + Y.esc(fm.emergency || pilgrim.emergency) + '</a></span>');
      h += '<section class="card pilgrim fam-card"><h3>' + Y.icon('user') + Y.gu(Y.t('info.pilgrim')) + '</h3>' +
        (fname ? '<div class="fam-name">' + Y.gu(fname) + (fm.nameEn || pilgrim.nameEn ? '<span class="fam-name-en">' + Y.esc(fm.nameEn || pilgrim.nameEn) + '</span>' : '') + '</div>' : '') +
        (meta.length ? '<div class="fam-meta">' + meta.join('') + '</div>' : '') +
        (mem.length ? '<div class="fam-wrap">' + Y.Family.table(mem) + '</div><div class="fam-swipe">' + Y.gu(Y.t('fam.swipe')) + '</div>' : '') + '</section>';
    }
    if ((ess.items || []).length && Y.flag('enableEssentials')) h += '<section class="card"><h3>' + Y.icon('check') + Y.gu(ess.heading || Y.t('info.essentials')) + '</h3><ul class="ess">' + ess.items.map(function (it) {
      return '<li><label><input type="checkbox" data-ess="' + Y.esc(it.id) + '"' + (done[it.id] ? ' checked' : '') + '><span class="bx">' + Y.icon('check') + '</span><span class="et">' + Y.icon(ICON[it.icon] || 'check', 'eic') + '<span>' + Y.gu(it.text) + (it.en ? '<small class="en">' + Y.esc(it.en) + '</small>' : '') + '</span></span></label></li>'; }).join('') + '</ul></section>';
    var contacts = app.contacts || [], emerg = app.emergencyContacts || [];
    if (Y.flag('enableContacts')) h += '<section class="card"><h3>' + Y.icon('phone') + Y.gu(Y.t('info.contacts')) + '</h3>' + (contacts.length ? '<ul class="ct">' + contacts.map(function (c) { return '<li><div><b>' + Y.gu(c.name || c.nameEn) + '</b>' + (c.role ? '<span>' + Y.gu(c.role) + '</span>' : '') + '</div><div class="ct-a"><a class="btn small" href="' + phoneHref(c.phone) + '">' + Y.icon('phone') + '<span>' + Y.gu(Y.t('info.call')) + '</span></a><a class="btn small" href="' + waHref(c.phone) + '" target="_blank" rel="noopener">' + Y.icon('message-circle') + '<span>' + Y.gu(Y.t('info.whatsapp')) + '</span></a></div></li>'; }).join('') + '</ul>' : '<p class="muted">' + Y.gu(Y.t('info.noContacts')) + '</p>') + '</section>';
    if (emerg.length && Y.flag('enableEmergency')) h += '<section class="card emerg"><h3>' + Y.icon('shield-alert') + Y.gu(Y.t('info.emergencyList')) + '</h3><ul class="ct">' + emerg.map(function (c) { return '<li><div><b>' + Y.gu(c.name) + '</b><span class="ph">' + Y.esc(c.phone) + '</span></div><a class="btn small" href="' + phoneHref(c.phone) + '">' + Y.icon('phone') + '<span>' + Y.gu(Y.t('info.call')) + '</span></a></li>'; }).join('') + '</ul></section>';
    var shareBtns = '';
    if (Y.flag('enableShare')) shareBtns += '<a class="btn gold" id="shWa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(shareText()) + '">' + Y.icon('message-circle') + '<span>' + Y.gu(Y.t('info.whatsapp')) + '</span></a>' +
      (navigator.share ? '<button type="button" class="btn" id="shNative">' + Y.icon('share-2') + '<span>' + Y.gu(Y.t('info.native')) + '</span></button>' : '') + '<button type="button" class="btn" id="shCopy">' + Y.icon('copy') + '<span>' + Y.gu(Y.t('info.copy')) + '</span></button>';
    if (Y.flag('enableCalendar')) shareBtns += '<button type="button" class="btn" id="shIcs">' + Y.icon('calendar-plus') + '<span>' + Y.gu(Y.t('it.addAll')) + '</span></button>';
    if (Y.flag('enableInstall')) shareBtns += '<button type="button" class="btn" id="btnInstall"' + (deferredInstall ? '' : ' hidden') + '>' + Y.icon('download') + '<span>' + Y.gu(Y.t('common.install')) + '</span></button>';
    var qrCard = Y.flag('enableQr') ? '<div class="qr-card"><div class="qrb" id="qrBox"></div><div class="qr-l">' + Y.icon('qr-code') + '<span>' + Y.gu(Y.t('info.qr')) + '</span><small>' + Y.esc(shareUrl().replace(/^https?:\/\//, '')) + '</small></div></div>' : '';
    if (shareBtns || qrCard) h += '<section class="card share"><h3>' + Y.icon('share-2') + Y.gu(Y.t('info.share')) + '</h3>' + (shareBtns ? '<div class="share-row">' + shareBtns + '</div>' : '') + qrCard + '</section>';
    h += Y.footerHtml();
    root.innerHTML = h;
    if (Y.$('#qrBox', root)) try { var q = w.qrcode(0, 'M'); q.addData(shareUrl()); q.make(); Y.$('#qrBox', root).innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) {}
    Y.$$('[data-ess]', root).forEach(function (c) { c.addEventListener('change', function () { var d = Y.store.get('ess', {}); d[c.getAttribute('data-ess')] = c.checked; Y.store.set('ess', d); }); });
    var cp = Y.$('#shCopy', root); if (cp) cp.addEventListener('click', function () { Y.track('act', { act: 'copy' }); var u = shareUrl(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { Y.toast(Y.t('common.copied')); }).catch(function () { var t = Y.el('textarea', { style: { position: 'fixed', opacity: 0 } }); t.value = u; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); Y.toast(Y.t('common.copied')); } catch (e) {} t.remove(); }); });
    var wa = Y.$('#shWa', root); if (wa) wa.addEventListener('click', function () { Y.track('act', { act: 'whatsapp' }); });
    var nat = Y.$('#shNative', root); if (nat) nat.addEventListener('click', function () { navigator.share({ title: Y.cfg.app.siteNameGu || Y.cfg.app.siteName, text: (Y.cfg.app.share || {}).whatsappText || '', url: shareUrl() }).catch(function () {}); });
    var ics = Y.$('#shIcs', root); if (ics) ics.addEventListener('click', function () { Y.track('act', { act: 'calendar' }); Y.downloadText('tirth-sparshna.ics', Y.buildIcs(), 'text/calendar'); });
    var ins = Y.$('#btnInstall', root); if (ins) ins.addEventListener('click', function () { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; ins.hidden = true; } });
  };
})(window);
