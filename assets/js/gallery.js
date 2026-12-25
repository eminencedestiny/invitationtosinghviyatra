/*! gallery.js - temple destinations. Photos shown ONLY if the organiser uploaded real ones; otherwise a royal ornament card (no stock photos). */
(function (w) {
  'use strict';
  var Y = w.Yatra, G = Y.Gallery = {};
  var root, data = { destinations: [] }, lb = null;
  G.mount = function (el) { root = el; };
  G.set = function (d) { data = d || data; if (root) G.render(); };
  G.render = function () {
    if (!root) return;
    var list = data.destinations || [];
    root.innerHTML = '<div class="sheet-title">' + Y.orn('swastika', 'st-sw') + '<h2>' + Y.bi('tr.title') + '</h2></div><div class="tr-grid">' + list.map(function (d, i) {
      var imgs = d.images || [];
      return '<article class="tr-card"><div class="tr-media' + (imgs.length ? ' has-img' : '') + '">' + (imgs.length ? '<button type="button" class="tr-img" data-i="' + i + '" aria-label="' + Y.esc(Y.t('tr.photos')) + '"><img loading="lazy" src="' + Y.esc(imgs[0]) + '" alt="' + Y.esc(d.nameEn || '') + '">' + (imgs.length > 1 ? '<span class="cnt">' + Y.icon('image') + imgs.length + '</span>' : '') + '</button>' : Y.orn('dome', 'tr-dome') + '<span class="tr-no">' + Y.gu(Y.guDigits(i + 1)) + '</span>') + '</div>' +
        '<div class="tr-b"><h3>' + Y.gu(d.name) + '</h3>' + (d.nameEn ? '<div class="tr-en">' + Y.esc(d.nameEn) + '</div>' : '') +
        ((d.days || []).length ? '<div class="tr-days">' + d.days.map(function (n) { return '<span>' + Y.gu(Y.t('common.day') + ' ' + Y.guDigits(n)) + '</span>'; }).join('') + '</div>' : '') +
        (d.description ? '<p>' + Y.gu(d.description) + '</p>' : '') + (d.descriptionEn ? '<p class="en">' + Y.esc(d.descriptionEn) + '</p>' : '') + '</div></article>';
    }).join('') + '</div>';
    Y.$$('.tr-img', root).forEach(function (b) { b.addEventListener('click', function () { openLb(list[+b.getAttribute('data-i')].images, 0, list[+b.getAttribute('data-i')].nameEn); }); });
  };
  function openLb(imgs, i, alt) {
    if (!lb) { lb = Y.el('div#lightbox.lightbox', { role: 'dialog', 'aria-modal': 'true', hidden: true }); document.body.appendChild(lb); }
    function show() { lb.innerHTML = '<button type="button" class="lb-x" aria-label="' + Y.esc(Y.t('common.close')) + '">' + Y.icon('x') + '</button>' + (imgs.length > 1 ? '<button type="button" class="lb-p" aria-label="' + Y.esc(Y.t('book.prev')) + '">' + Y.icon('chevron-left') + '</button><button type="button" class="lb-n" aria-label="' + Y.esc(Y.t('book.next')) + '">' + Y.icon('chevron-right') + '</button>' : '') + '<img src="' + Y.esc(imgs[i]) + '" alt="' + Y.esc(alt || '') + '">';
      Y.$('.lb-x', lb).onclick = close; var p = Y.$('.lb-p', lb), n = Y.$('.lb-n', lb); if (p) p.onclick = function () { i = (i + imgs.length - 1) % imgs.length; show(); }; if (n) n.onclick = function () { i = (i + 1) % imgs.length; show(); }; }
    function close() { lb.hidden = true; document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && imgs.length > 1) { i = (i + 1) % imgs.length; show(); } else if (e.key === 'ArrowLeft' && imgs.length > 1) { i = (i + imgs.length - 1) % imgs.length; show(); } }
    show(); lb.hidden = false; document.addEventListener('keydown', key); Y.$('.lb-x', lb).focus();
  }
})(window);
