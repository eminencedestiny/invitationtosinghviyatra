/*! app.js - boot, routing, welcome flow, live polling, offline handling, PWA registration. */
(function (w) {
  'use strict';
  var Y = w.Yatra, started = false, failCount = 0, pollTimer = null, ctxCache = {};
  var VIEWS = [
    { id: 'book', key: 'nav.invitation', icon: 'book-open', flag: 'enableFlipbook' },
    { id: 'itinerary', key: 'nav.itinerary', icon: 'route', flag: 'enableItinerary' },
    { id: 'tirths', key: 'nav.tirths', icon: 'landmark', flag: 'enableGallery' },
    { id: 'info', key: 'nav.info', icon: 'info', flag: 'enableInfo' }
  ];

  function parseBoot() {
    if (w.INVITATION_CONFIG) return w.INVITATION_CONFIG;
    try { return JSON.parse(document.getElementById('boot').textContent); } catch (e) { return null; }
  }
  function loadJson(url) { return fetch(url, { cache: 'force-cache' }).then(function (r) { return r.json(); }); }

  function init() {
    var cfg = parseBoot();
    if (!cfg) { fail(); return; }
    Y.cfg = cfg; Y.setUi(cfg.ui); Y.setServerNow(cfg.now); Y.applyDebugNow();
    FontEngine.init(null);
    Y.converter = null;
    personalise();
    Promise.race([fontReady(), new Promise(function (res) { setTimeout(res, 1000); })])
      .then(boot)
      .catch(function (e) { console.error(e); fail(); });
  }
  function fontReady() { try { return Promise.all([document.fonts.load('26px GHANSHYAM', 'k'), document.fonts.ready]); } catch (e) { return Promise.resolve(); } }
  function fail() { var p = document.getElementById('preloader'); if (p) p.classList.add('error'); }

  /* ---------- personalisation ---------- */
  function personalise() {
    var app = Y.cfg.app, rcp = app.recipient || {};
    Y.recipient = { display: '', source: 'none' };
    if (!Y.recipient.display && rcp.fallbackGu) { Y.recipient.fallback = rcp.fallbackGu; }
    Y.pilgrim = null; Y.family = null;
    if (Y.recipient.code) {
      return Promise.race([fetch('/api/pilgrim.php?r=' + encodeURIComponent(Y.recipient.code), { cache: 'no-store' }).then(function (r) { return r.json(); }), new Promise(function (res) { setTimeout(function () { res(null); }, 2500); })])
        .then(function (j) { if (j && j.ok && j.pilgrim) { Y.family = { family: j.family || {}, members: j.members || [] }; Y.pilgrim = j.pilgrim; if (!Y.recipient.display && (j.pilgrim.name || j.pilgrim.nameEn)) { Y.recipient.display = j.pilgrim.name || (j.pilgrim.nameEn ? Translit.name(j.pilgrim.nameEn) : ''); Y.recipient.source = 'pilgrim'; } } }).catch(function () {});
    }
    return Promise.resolve();
  }

  /* ---------- boot ---------- */
  function boot() {
    var app = Y.cfg.app, theme = Y.cfg.theme || {};
    document.title = (app.seo && app.seo.title) || document.title;
    buildChrome(); fillWelcome();
    Y.Anim.init(theme); Y.Audio.init(Y.cfg.audio, Y.$('#btnMusic'));
    Y.$('#btnMusic').addEventListener('click', function () { Y.Audio.toggle(); }); if (Y.cfg.app.enableMusicButton === false) { Y.$('#btnMusic').setAttribute('data-off', '1'); } Y.$('#btnMute').addEventListener('click', function () { Y.Audio.toggleMute(); });
    Y.Itin.mount(Y.$('#itinRoot')); Y.Gallery.mount(Y.$('#tirthRoot')); Y.Info.mount(Y.$('#infoRoot'));
    Y.Gallery.set(Y.cfg.destinations); Y.Info.setPilgrim(Y.pilgrim); Y.Itin.render(false);
    var dl = Y.$('#btnText'); if (dl) dl.addEventListener('click', function () { route('text'); });
    Y.Book.bindControls();
    if (app.enableFlipbook !== false && !Y.$('#view-book') === false) Y.Book.layout({ pilgrim: Y.pilgrim, recipient: Y.recipient, family: Y.family });
    textView();
    // phones can finish loading the Gujarati font AFTER the first measuring: measure again so nothing is clipped or overlaps
    fontReady().then(function () { setTimeout(relayoutBook, 60); });
    var pl = Y.$('#preloader'); pl.classList.add('fade'); setTimeout(function () { pl.hidden = true; }, 600);
    var wl = Y.$('#welcome'); wl.hidden = false; wl.classList.add('show');
    if (Y.reduced()) wl.classList.add('rm');
    fitWelcome(); setTimeout(fitWelcome, 120); w.addEventListener('resize', Y.debounce(fitWelcome, 120)); w.addEventListener('orientationchange', function () { setTimeout(fitWelcome, 250); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitWelcome);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', Y.debounce(function () { if (Y.Book && Y.Book.fitLive) Y.Book.fitLive(); }, 200));
    Y.$('#wOpen').focus({ preventScroll: true });
    Y.$('#wOpen').addEventListener('click', openInvitation);
    document.addEventListener('keydown', function (e) { if (!started && (e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.id !== 'wOpen') { /* let button handle */ } });
    w.addEventListener('hashchange', function () { if (started) route(location.hash.replace(/^#\/?/, '') || 'book'); });
    /* Local customized invitations use the boot JSON in index.html.
       Do not replace edited page data with the original API snapshots. */
    registerSW();
    var q = new URLSearchParams(location.search), rh = '';
    try { rh = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; if (rh === location.hostname.replace(/^www\./, '')) rh = ''; } catch (e) {}
    Y.trackOnce('visit', 'visit', { ref: q.get('utm_source') || q.get('src') || rh, named: !!(Y.recipient && Y.recipient.display), fam: q.get('r') || '' });
  }

  function coverTitle() {
    var cv = ((Y.cfg.pages || {}).pages || []).filter(function (p) { return p.type === 'cover'; })[0] || {}, t = null, sub = null;
    (cv.blocks || []).forEach(function (b) { if (!t && b.t === 'title' && b.text) t = b.text; else if (t && !sub && b.t === 'line' && b.text) sub = b.text; });
    return { title: t || cv.title || '', sub: sub || cv.subtitle || '' };
  }
  function fillWelcome() {
    var app = Y.cfg.app, wc = app.welcome || {}, ct = coverTitle();
    Y.setGu(Y.$('#wGreet'), wc.greeting || ''); Y.setGu(Y.$('#wTitle'), ct.title || app.siteNameGu || '');
    Y.setGu(Y.$('#wSub'), (Y.cfg.itinerary.trip || {}).title || ct.sub || '');
    var t = Y.cfg.itinerary.trip || {}; Y.$('#wDate').textContent = t.startDate ? Y.guDigits(t.startDate.slice(8, 10) + ' जनवरी ' + t.startDate.slice(0, 4)) + ' – ' + Y.guDigits(t.endDate.slice(8, 10) + ' जनवरी ' + t.endDate.slice(0, 4)) : '';
    var n = Y.recipient.display || ''; var nm = Y.$('#wName'), pre = Y.preLabel();
    if (n) { nm.hidden = false; nm.innerHTML = (pre ? '<span class="pre">' + Y.gu(pre) + '</span>' : '') + '<span class="nm">' + Y.gu(n) + '</span>'; }
    var iv = Y.$('#wInviter'); if (iv) { var ih = wc.showInviter === false ? '' : Y.inviterHtml('w-inv b-inviter'); iv.innerHTML = ih; iv.hidden = !ih; }
    Y.setGu(Y.$('#wBtnGu'), wc.buttonGu || Y.t('welcome.open')); Y.$('#wBtnEn').textContent = wc.buttonEn || Y.te('welcome.open'); Y.setGu(Y.$('#wLine'), wc.line || '');
    var wc2 = Y.$('#wCopy'); if (wc2) { wc2.textContent = Y.flag('enableCopyright') ? Y.copyrightText() : ''; }
    Y.setGu(Y.$('#brandName'), app.siteNameGu || app.siteName); Y.setGu(Y.$('#plText'), '');
    Y.$('#plText').textContent = app.siteName || '';
  }
  /** Scale the welcome stack down (never up) so title, name, inviter, button and temple are ALL visible on any phone. */
  function fitWelcome() {
    var fit = Y.$('#wFit'), main = fit && fit.parentNode; if (!fit || !main || Y.$('#welcome').hidden) return;
    fit.style.transform = 'none';
    var avail = main.clientHeight - 14, need = fit.scrollHeight, k = need > avail ? Math.max(.45, avail / need) : 1;
    fit.style.transform = k < 1 ? 'scale(' + k.toFixed(3) + ')' : 'none';
  }
  Y.fitWelcome = fitWelcome;
  function placeNav() {
    var nav = Y.$('#tabbar'), top = Y.$('#topbar'), act = Y.$('.top-actions'), app = Y.$('#app');
    if (w.innerWidth >= 900) { if (nav.parentNode !== top) top.insertBefore(nav, act); } else if (nav.parentNode !== app) app.appendChild(nav);
  }
  function buildChrome() {
    var app = Y.cfg.app, nav = Y.$('#tabbar'); nav.innerHTML = '';
    VIEWS.forEach(function (v) {
      if (v.flag && app[v.flag] === false) { var sec = Y.$('#view-' + v.id); if (sec) sec.remove(); return; }
      var b = Y.el('button.tab', { type: 'button', 'data-view': v.id, on: { click: function () { route(v.id); } } });
      b.innerHTML = Y.icon(v.icon) + '<span class="tl">' + Y.gu(Y.t(v.key)) + '</span>' + (v.dot ? '<span class="dot-n" data-ann-dot hidden></span>' : '');
      b.setAttribute('aria-label', Y.t(v.key) + ' / ' + Y.te(v.key)); nav.appendChild(b);
    });
    var lab = { btnFirst: 'book.first', btnPrev: 'book.prev', btnNext: 'book.next', btnLast: 'book.last', btnThumbs: 'book.thumbs', btnZoom: 'book.zoom', btnFs: 'book.fullscreen', btnText: 'book.textview', zoomIn: 'zoom.in', zoomOut: 'zoom.out', zoomReset: 'zoom.reset', zoomClose: 'common.close' };
    Object.keys(lab).forEach(function (id) { var b = Y.$('#' + id); if (b) { b.setAttribute('aria-label', Y.t(lab[id])); b.title = Y.t(lab[id]); } });
    Y.$('#thumbPanel').setAttribute('aria-label', Y.t('book.thumbs'));
    Y.setGu(Y.$('#bookHint'), Y.t('book.openHint'));
    [['btnThumbs', 'enableThumbnails'], ['btnZoom', 'enableZoom'], ['btnFs', 'enableFullscreen'], ['btnText', 'enableTextView']].forEach(function (p) { var b = Y.$('#' + p[0]); if (b && app[p[1]] === false) b.hidden = true; });
    placeNav(); w.addEventListener('resize', Y.debounce(function () { placeNav(); }, 150));
  }

  /* ---------- routing ---------- */
  function route(id) {
    if (!Y.$('#view-' + id)) { var ft = Y.$('#tabbar .tab'); id = ft ? ft.getAttribute('data-view') : 'book'; if (!Y.$('#view-' + id)) return; }
    Y.$$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + id); });
    Y.$$('#tabbar .tab').forEach(function (t) { var on = t.getAttribute('data-view') === id; t.classList.toggle('on', on); t.setAttribute('aria-current', on ? 'page' : 'false'); });
    if (location.hash.replace(/^#\/?/, '') !== id) { try { history.replaceState(null, '', location.pathname + location.search + '#/' + id); } catch (e) {} }
    if (started) Y.track('tab', { tab: id });
    if (id === 'book') { setTimeout(function () { Y.Book.mount(); }, 30); }
    if (id === 'itinerary') { Y.Itin.render(true); }
    var v = Y.$('#view-' + id); if (v) { var s = Y.$('.sheet', v); if (s) s.scrollTop = 0; Y.Anim.reveal(Y.$$('.sheet > div > *', v).slice(0, 12)); }
  }
  Y.route = route;

  function openInvitation() {
    if (started) return; started = true;
    Y.Audio.start(true);
    Y.trackOnce('open', 'open');
    Y.$('#app').hidden = false;
    var hash = location.hash.replace(/^#\/?/, '') || 'book';
    route(Y.$('#view-' + hash) ? hash : '');
    var last = Y.store.get('lastPage', null);
    Y.Anim.openDoors(function () {});
    setTimeout(function () { if (Y.$('#view-book.active')) { Y.Book.mount(); } }, 60);
  }

  function textView() {
    var box = Y.$('#textRoot'), src = Y.$('#a11yText'); if (!box || !src) return;
    box.innerHTML = '<div class="sheet-title"><h2>' + Y.bi('book.textview') + '</h2></div><div class="plain">' + src.innerHTML + '</div><button type="button" class="btn gold" id="backToBook">' + Y.icon('book-open') + '<span>' + Y.gu(Y.t('book.bookview')) + '</span></button>';
    Y.$$('.plain h1', box).forEach(function (h) { h.remove(); });
    Y.$$('.plain li, .plain h2, .plain p, .plain strong, .plain em', box).forEach(function (n) { if (n.children.length === 0 || n.tagName === 'LI' || n.tagName === 'P') { n.innerHTML = Y.gu(n.textContent); } else { n.innerHTML = Y.gu(n.textContent); } });
    Y.$('#backToBook', box).addEventListener('click', function () { route('book'); });
  }

  /* ---------- live polling / offline ---------- */
  function startPolling() {
    clearInterval(pollTimer);
    var sec = Math.max(20, Math.min(900, +Y.cfg.app.liveRefreshSeconds || 60));
    pollTimer = setInterval(poll, sec * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
    w.addEventListener('online', poll); w.addEventListener('offline', function () { setOffline(true); });
  }
  function poll() {
    if (!started) return;
    Y.api('/api/live.php').then(function (j) {
      failCount = 0; setOffline(false);
      if (j.notModified) { Y.state.lastOk = Date.now(); return; }
      Y.state.lastOk = Date.now(); Y.setServerNow(j.now);
      var changed = JSON.stringify(Y.cfg.itinerary) !== JSON.stringify(j.itinerary);
      Y.cfg.itinerary = j.itinerary; Y.cfg.announcements = j.announcements;
      Y.Itin.render(false);
      if (j.contentVersion !== Y.cfg.contentVersion || changed) refreshContent(j.contentVersion);
    }).catch(function () { if (++failCount >= 2) setOffline(true); });
  }
  /** Re-measure and rebuild the book (after fonts finish loading, after content changes). Keeps the family table. */
  function relayoutBook() {
    if (Y.cfg.app.enableFlipbook === false) return;
    Y.Book.layout({ pilgrim: Y.pilgrim, recipient: Y.recipient, family: Y.family }); Y.Book.invalidate();
    if (Y.$('#view-book.active')) Y.Book.mount(Y.store.get('lastPage', null));
  }
  function refreshContent(ver) {
    Y.api('/api/configuration.php').then(function (c) {
      if (c.notModified) return;
      ['app', 'theme', 'audio', 'pages', 'destinations', 'essentials', 'ui'].forEach(function (k) { if (c[k]) Y.cfg[k] = c[k]; }); Y.cfg.contentVersion = c.contentVersion || ver; Y.setUi(c.ui);
      Y.Gallery.set(Y.cfg.destinations); Y.Info.render();
      relayoutBook();
    }).catch(function () {});
  }
  function setOffline(off) {
    if (Y.state.offline === off) return; Y.state.offline = off;
    var bar = Y.$('#offlineBar'); if (bar) { bar.hidden = !off; if (off) bar.innerHTML = Y.icon('triangle-alert') + '<span>' + Y.gu(Y.t('it.offline')) + ' ' + Y.esc(Y.state.lastOk ? new Date(Y.state.lastOk).toLocaleTimeString('en-IN', { timeZone: Y.tz(), hour: '2-digit', minute: '2-digit' }) : '—') + '</span>'; }
    Y.Itin.render(false);
  }
  function registerSW() { if ('serviceWorker' in navigator && location.protocol !== 'file:') { w.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); }); } }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
