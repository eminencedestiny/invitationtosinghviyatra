/*! flipbook.js - config-driven 3D flipbook (StPageFlip) with auto-pagination, thumbnails, zoom, fullscreen, keyboard.
 *  Pages come from /api (config/pages.json). To add a page: Admin -> Flipbook Pages -> Add page. No code changes.   */
(function (w) {
  'use strict';
  var Y = w.Yatra, B = Y.Book = {};
  var DW = 600, DH = 857, RATIO = DW / DH;
  var pages = [];            // laid-out pages [{id, html, density, theme, label}]
  var flip = null, wrap, stage, curIdx = 0, portrait = false, lastKey = '', pilgrim = null, recipient = null, family = null, built = false;
  var GUD = '०१२३४५६७८९';
  Y.guDigits = function (s) { return String(s).replace(/[0-9]/g, function (d) { return GUD[+d]; }); };

  /* ================= block renderers: each returns an array of units {h, keep} ================= */
  var R = {};
  function U(h, keep) { return { h: h, keep: !!keep }; }
  function nameDisplay(fallback) { return (recipient && recipient.display) || fallback || ''; }
  function dateGu(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? Y.guDigits(m[3] + '.' + m[2] + '.' + m[1]) : ''; }

  R.invocation = function (b) { return [U('<div class="b-invoc">' + (b.lines || []).map(function (l) { return '<div>' + Y.gu(l) + '</div>'; }).join('') + '</div>')]; };
  R.title = function (b) { return [U('<div class="b-title">' + (b.swastika ? Y.orn('swastika', 'b-sw') : '') + '<h2 class="gold-text">' + Y.gu(b.text) + '</h2></div>', true)]; };
  R.heading = function (b) { return [U('<div class="b-heading' + (b.small ? ' small' : '') + '">' + (b.swastika ? Y.orn('swastika', 'b-sw') : '') + '<h3>' + Y.gu(b.text) + '</h3></div>', true)]; };
  R.verse = function (b) { return [U('<div class="b-verse">' + (b.lines || []).map(function (l) { return '<div>' + Y.gu(l) + '</div>'; }).join('') + '</div>')]; };
  R.para = function (b) { return [U('<p class="b-para a-' + (b.align || 'justify') + (b.strong ? ' strong' : '') + '">' + Y.gu(b.text) + '</p>')]; };
  R.regards = function (b) { return [U('<div class="b-regards">' + Y.gu(b.text) + '</div>', true)]; };
  R.recipient = function (b) {
    var n = nameDisplay(b.fallback);
    if (!n && b.hideIfEmpty) return [];
    var pre = Y.preLabel();
    return [U('<div class="b-recipient"' + (pre ? '' : ' data-nopre="1"') + '>' + (pre ? '<div class="rc-pre">' + Y.gu(pre) + '</div>' : '') + '<div class="rc-name">' + Y.gu(n) + '</div>' + Y.orn('divider', 'rc-div') + '</div>')];
  };
  R.inviter = function () { var h = Y.inviterHtml('b-inviter'); return h ? [U(h, true)] : []; };
  R.line = function (b) {
    var c = 'l-' + (b.size || 'md') + ' t-' + (b.tone || 'ivory'), h = '';
    if (b.text) h += '<div class="b-line ' + c + (b.tone === 'gold' ? ' gold-text' : '') + '">' + Y.gu(b.text) + '</div>';
    if (b.en) h += '<div class="b-line en ' + c + ' st-' + (b.style || 'normal') + '">' + Y.esc(b.en) + '</div>';
    return h ? [U('<div class="b-linegrp">' + h + '</div>', true)] : [];
  };
  R.divider = function () { return [U('<div class="b-divider">' + Y.orn('divider') + '</div>', true)]; };
  R.familyphoto = function (b) {
    if (!b.src) return [];
    return [U('<figure class="b-fphoto s-' + Y.esc(b.shape || 'arch') + '"><div class="fp-frame"><img src="' + Y.esc(b.src) + '" alt="' + Y.esc(b.captionEn || '') + '" decoding="async"></div>' +
      (b.caption ? '<figcaption>' + Y.gu(b.caption) + '</figcaption>' : '') + (b.captionEn ? '<figcaption class="en">' + Y.esc(b.captionEn) + '</figcaption>' : '') + '</figure>', true)];
  };
  R.familytable = function (b) {
    if (!family || !(family.members || []).length) return [];
    var u = [U('<div class="fam-title">' + Y.orn('lotus', 'ft-ic') + '<span>' + Y.gu(b.title || Y.t('fam.title')) + '</span></div>', true), U('<div class="fam-tbl">' + Y.Family.headRow() + '</div>', true)];
    var nm = family.members.length;   // (the GF/FF legend is shown on the Info tab only, so the table always fits one page)
    family.members.forEach(function (m, i) { u.push(U('<div class="fam-tbl">' + Y.Family.row(m) + '</div>', i < nm - 1)); });   // glued: the table moves to the next page as one piece
    return u;
  };
  function fieldVal(v) {
    var p = pilgrim || {};
    var map = { '@recipient': nameDisplay(''), '@bus': p.bus, '@seat': p.seat, '@group': p.group, '@emergency': p.emergency, '@room1': p.room1, '@room2': p.room2, '@room3': p.room3 };
    if (v && v.charAt(0) === '@') return map[v] || '';
    return v || '';
  }
  R.form = function (b) {
    return [U('<div class="b-form">' + (b.fields || []).map(function (f) {
      var v = fieldVal(f.value);
      return '<div class="fm-row"><span class="fm-l">' + Y.gu(f.label) + '</span><span class="fm-v' + (v ? '' : ' empty') + '">' + (v ? Y.gu(v) : '') + '</span></div>';
    }).join('') + '</div>')];
  };
  R.accommodation = function (b) {
    return (b.entries || []).map(function (e) {
      var room = pilgrim && e.roomKey && pilgrim[e.roomKey];
      return U('<div class="b-stay"><div class="st-t">' + Y.orn('lotus', 'st-ic') + '<span>' + Y.gu(e.tirth) + '</span></div>' +
        (e.when ? '<div class="st-w">' + Y.gu(e.when) + '</div>' : '') +
        (e.dharmshala ? '<div class="st-d"><b>' + Y.gu(Y.t('info.dharmshala')) + ':</b> ' + Y.gu(e.dharmshala) + '</div>' : '') +
        '<div class="st-r"><b>' + Y.gu(Y.t('info.room')) + ':</b> <span class="fm-v' + (room ? '' : ' empty') + '">' + (room ? Y.gu(room) : '') + '</span></div></div>');
    });
  };
  R.day = function (b) {
    var m = Y.model(), d = null; m.days.forEach(function (x) { if (x.id === b.day) d = x; });
    if (!d) return [];
    var units = [U('<div class="b-dayhead"><div class="dh-no">' + Y.gu(d.heading) + '</div><div class="dh-date">' + Y.gu(Y.t('common.dateAbbr') + ' ' + dateGu(d.date) + ' ' + (d.weekday || '')) + '</div>' +
      (d.subtitle ? '<div class="dh-sub">' + Y.gu(d.subtitle) + '</div>' : '') + '</div>', true)];
    d.events.forEach(function (e) {
      if (e.status === 'cancelled') return;
      var det = (e.details || []).map(function (x) { return '<div class="ev-det"><b>' + Y.gu(x.label) + ':</b> ' + Y.gu(x.value) + '</div>'; }).join('');
      units.push(U('<div class="ev ev-' + e.category + (e.status === 'rescheduled' ? ' resched' : '') + '" data-ev="' + Y.esc(e.id) + '"><div class="ev-ic">' + Y.icon(Y.catIcon(e.category)) + '</div><div class="ev-b">' +
        (e.timeLabel ? '<div class="ev-time">' + Y.gu(e.timeLabel) + '</div>' : '') +
        '<div class="ev-text">' + Y.gu(e.text || e.title) + '</div>' + (e.note ? '<div class="ev-note">' + Y.gu(e.note) + '</div>' : '') + det + '</div></div>'));
    });
    return units;
  };
  R.numbered = function (b) {
    var items = (b.items || []).map(function (t, i) {
      return '<div class="b-num"><span class="n">' + Y.gu(Y.guDigits(i + 1)) + '</span><span class="t">' + Y.gu(t) + '</span></div>';
    }).join('');
    return items ? [U('<div class="b-num-list">' + items + '</div>')] : [];
  };
  R.signatories = function (b) {
    return [U('<div class="b-sign"><div class="sg-names">' + (b.names || []).map(function (n) { return '<span>' + Y.gu(n) + '</span>'; }).join('<i></i>') + '</div>' + (b.children ? '<div class="sg-ch">' + Y.gu(b.children) + '</div>' : '') + '</div>')];
  };
  R.qr = function (b) {
    var svg = '';
    try { var q = w.qrcode(0, 'M'); q.addData(Y.siteUrl()); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { svg = ''; }
    return [U('<div class="b-qr"><div class="qr-box">' + svg + '</div><div class="qr-cap">' + Y.gu(b.caption || '') + '</div>' + (b.captionEn ? '<div class="qr-en">' + Y.esc(b.captionEn) + '</div>' : '') + '</div>')];
  };
  R.ornament = function (b) { var n = { 'folded-hands': 'lotus', swastika: 'swastika', lotus: 'lotus', mandala: 'mandala', kalash: 'kalash', dome: 'dome' }[b.name] || 'lotus'; return [U('<div class="b-orn">' + Y.orn(n) + '</div>')]; };
  R.image = function (b) { return b.src ? [U('<figure class="b-img"><img src="' + Y.esc(b.src) + '" alt="' + Y.esc(b.caption || '') + '" loading="lazy">' + (b.caption ? '<figcaption>' + Y.gu(b.caption) + '</figcaption>' : '') + '</figure>')] : []; };
  R.spacer = function () { return [U('<div class="b-space"></div>')]; };

  /* ================= page furniture ================= */
  function motif(name) {
    var a = './assets/images/ornaments/';
    switch (name) {
      case 'toran': return '<div class="mt mt-toran">' + Y.orn('toran') + '</div>';
      case 'elephant': return '<div class="mt mt-pair"><img class="an l" src="' + a + 'elephant.svg" alt=""><div class="mid">' + Y.orn('am-kalasha') + '</div><img class="an r" src="' + a + 'elephant.svg" alt=""></div>';
      case 'horse': return '<div class="mt mt-pair"><img class="an l" src="' + a + 'horse.svg" alt=""><div class="mid">' + Y.orn('am-swastika') + '</div><img class="an r" src="' + a + 'horse.svg" alt=""></div>';
      case 'mandala': return '<div class="mt mt-icon">' + Y.orn('flourish', 'fl l') + Y.orn('mandala', 'big') + Y.orn('flourish', 'fl r') + '</div>';
      case 'lotus': return '<div class="mt mt-icon">' + Y.orn('flourish', 'fl l') + Y.orn('lotus', 'big') + Y.orn('flourish', 'fl r') + '</div>';
      case 'kalash': return '<div class="mt mt-icon">' + Y.orn('flourish', 'fl l') + Y.orn('kalash', 'big') + Y.orn('flourish', 'fl r') + '</div>';
      case 'dome': return '<div class="mt mt-icon">' + Y.orn('flourish', 'fl l') + Y.orn('dome', 'big') + Y.orn('flourish', 'fl r') + '</div>';
      case 'scroll': return '<div class="mt mt-icon">' + Y.orn('flourish', 'fl l') + Y.orn('scroll', 'big') + Y.orn('flourish', 'fl r') + '</div>';
      case 'temple': return '<div class="mt mt-temple"><img src="' + Y.templeSvg() + '" alt=""></div>';
      default: return '<div class="mt mt-none"></div>';
    }
  }
  function corners() { return '<svg class="co tl"><use href="#o-corner"/></svg><svg class="co tr"><use href="#o-corner"/></svg><svg class="co bl"><use href="#o-corner"/></svg><svg class="co br"><use href="#o-corner"/></svg>'; }
  function art(theme) { return '<div class="pg-art"><div class="pg-frame"></div>' + corners() + '</div>'; }

  function contentPageHtml(cfg, units, fs, no, cont, fill) {
    var scheduleClass = /^page-[2-5]$/.test(cfg.id) ? ' schedule-page' : '';
    return '<div class="pg-scale' + scheduleClass + '"><div class="pg-bg"></div>' + art(cfg.theme) + (cfg.background ? '<div class="pg-photo" style="background-image:url(' + Y.esc(cfg.background) + ')"></div>' : '') +
      '<div class="pg-motif">' + motif(cfg.motif) + '</div>' + (cont ? '<div class="pg-cont">' + Y.gu(Y.t('book.continued')) + '</div>' : '') +
      '<div class="pg-body' + (fill < .74 ? ' airy' : '') + '" style="--fs:' + fs + '">' + units.map(function (u) { return u.h; }).join('') + '</div>' +
      '<div class="pg-foot">' + Y.orn('divider') + '<span class="pn">' + Y.gu(Y.guDigits(no)) + '</span></div></div>';
  }
  /* cover and back are BLOCK-BASED too: whatever blocks the organiser adds, deletes or reorders is what shows. */
  function furniture(cfg) {
    var f = cfg.showFrame !== false ? '<div class="cv-frame"></div>' + corners() : '';
    return f + (cfg.showMandala !== false ? '<div class="cv-mandala">' + Y.orn('mandala') + '</div>' : '') + (cfg.showToran !== false ? '<div class="cv-top">' + Y.orn('toran') + '</div>' : '');
  }
  function coverBody(cfg) { var units = []; (cfg.blocks || []).forEach(function (bl) { if (R[bl.t]) units = units.concat(R[bl.t](bl)); }); return units.map(function (u) { return u.h; }).join(''); }
  function specialHtml(cfg, isBack, fs, body) {
    var cls = 'pg-scale cv' + (isBack ? ' back' : '') + (cfg.showTemple === false ? ' no-temple' : '') + (cfg.showToran === false ? ' no-toran' : '') + (cfg.showCopyright !== false && Y.flag('enableCopyright') ? ' has-copy' : '');
    return '<div class="' + cls + '"><div class="pg-bg"></div>' + furniture(cfg) +
      '<div class="cv-body" style="--fs:' + fs + '">' + body + '</div>' +
      (cfg.showTemple !== false ? '<div class="cv-temple"><img src="' + Y.templeSvg() + '" alt=""></div>' : '') +
      (cfg.showCopyright !== false && Y.flag('enableCopyright') ? '<div class="cv-copy">' + Y.esc(Y.copyrightText()) + '</div>' : '') + '</div>';
  }
  function fitSpecial(cfg, isBack) {
    var body = coverBody(cfg), host = measureHost(), list = [1, .93, .86, .79, .72, .65, .58, .5], pick = list[list.length - 1];
    var pg = Y.el('div.pg.pg-measure.theme-' + (cfg.theme || 'navy')); host.appendChild(pg);
    for (var i = 0; i < list.length; i++) {
      pg.innerHTML = specialHtml(cfg, isBack, list[i], body);
      var bd = Y.$('.cv-body', pg); bd.style.justifyContent = 'flex-start';
      if (!bd.clientHeight || bd.scrollHeight <= bd.clientHeight + 1) { pick = list[i]; break; }   // 6px safety so a late font load never clips the last line
    }
    host.removeChild(pg);
    return specialHtml(cfg, isBack, pick, body);
  }
  function coverHtml(cfg) { return fitSpecial(cfg, false); }
  function backHtml(cfg) { return fitSpecial(cfg, true); }
  function fillerHtml() {
    return '<div class="pg-scale"><div class="pg-bg"></div>' + art('ivory') + '<div class="filler">' + Y.orn('mandala') + Y.orn('divider') + '</div></div>';
  }

  /* ================= layout (pagination) ================= */
  function measureHost() {
    var h = Y.$('#bookMeasure');
    if (!h) { h = Y.el('div#bookMeasure', { 'aria-hidden': 'true' }); document.body.appendChild(h); }
    return h;
  }
  function fontsReady() {
    var p = [];
    try { p.push(document.fonts.load('26px GHANSHYAM', Y.gu('ક') && 'k')); p.push(document.fonts.load('600 26px "Cormorant Garamond"')); } catch (e) {}
    return Promise.race([Promise.all(p).then(function () { return document.fonts.ready; }), new Promise(function (r) { setTimeout(r, 2500); })]);
  }
  function paginate(cfg, units) {
    if (!units.length) return [{ units: [], fs: 1, cont: false }];
    var host = measureHost(), pg = Y.el('div.pg.pg-measure.theme-' + (cfg.theme || 'ivory'));
    var scheduleClass = /^page-[2-5]$/.test(cfg.id) ? ' schedule-page' : '';
    pg.innerHTML = '<div class="pg-scale' + scheduleClass + '"><div class="pg-motif">' + motif(cfg.motif) + '</div><div class="pg-body"></div><div class="pg-foot"></div></div>';
    host.appendChild(pg);
    var body = Y.$('.pg-body', pg), cap = body.clientHeight, gap = parseFloat(getComputedStyle(body).rowGap) || 0;
    function measure(fs) {
      body.style.setProperty('--fs', fs); body.innerHTML = units.map(function (u) { return '<div class="mu">' + u.h + '</div>'; }).join('');
      return Y.$$('.mu', body).map(function (n) { return n.getBoundingClientRect().height; });
    }
    function sum(hs) { return hs.reduce(function (a, b) { return a + b; }, 0) + gap * Math.max(0, hs.length - 1); }
    var out = null, fsList = /^page-[2-5]$/.test(cfg.id) ? [1.08, 1.02, .96, .90] : [1, .94, .88];
    for (var i = 0; i < fsList.length && !out; i++) { var tot = sum(measure(fsList[i])); if (tot <= cap) out = [{ units: units, fs: fsList[i], cont: false, fill: tot / cap }]; }
    if (!out) {
      var fs = .94, hs = measure(fs), bins = [], cur = [], used = 0;
      units.forEach(function (u, i) {
        var need = hs[i] + (cur.length ? gap : 0);
        if (used + need > cap && cur.length) {
          var moved = [];
          while (cur.length > 1 && cur[cur.length - 1].u.keep) moved.unshift(cur.pop());
          bins.push({ items: cur, used: used }); cur = moved; used = cur.reduce(function (a, c, k) { return a + c.h + (k ? gap : 0); }, 0); need = hs[i] + (cur.length ? gap : 0);
        }
        cur.push({ u: u, h: hs[i] }); used += need;
      });
      if (cur.length) bins.push({ items: cur, used: used });
      out = bins.map(function (bn, k) { return { units: bn.items.map(function (c) { return c.u; }), fs: fs, cont: k > 0, fill: bn.used / cap }; });
    }
    host.removeChild(pg);
    return out;
  }

  B._R = R;
  var basePages = [];
  /** Two-page spread (desktop) needs an even count so the back cover sits alone; a phone shows one page at a time and needs no blank page. */
  function withParity(port) {
    var res = basePages.slice();
    if (!port && res.length % 2 === 1) {
      var backI = -1; res.forEach(function (p, i) { if (p.isBack) backI = i; });
      var f = { id: '_filler', density: 'soft', theme: 'ivory', html: fillerHtml(), label: '', decorative: true };
      if (backI >= 0) res.splice(backI, 0, f); else res.push(f);
    }
    return res;
  }
  B.layout = function (ctx) {
    pilgrim = ctx && ctx.pilgrim || null; recipient = ctx && ctx.recipient || null; family = ctx && ctx.family || null;
    var cfgPages = (Y.cfg.pages && Y.cfg.pages.pages) || [], res = [], no = 0;
    cfgPages.forEach(function (c) {
      if (c.enabled === false) return;
      if (c.type === 'cover') { res.push({ id: c.id, density: 'hard', theme: c.theme || 'navy', html: coverHtml(c), label: 'cover' }); return; }
      if (c.type === 'backcover') { res.push({ id: c.id, density: 'hard', theme: c.theme || 'navy', html: backHtml(c), label: 'back', isBack: true }); return; }
      var units = []; (c.blocks || []).forEach(function (b) { if (R[b.t]) units = units.concat(R[b.t](b)); });
      paginate(c, units).forEach(function (pp) { no++; res.push({ id: c.id + (pp.cont ? '~' + no : ''), pageId: c.id, density: 'soft', theme: c.theme || 'ivory', html: contentPageHtml(c, pp.units, pp.fs, no, pp.cont, pp.fill || 1), label: String(no) }); });
    });
    // the blank 'filler' (needed only for the two-page spread on big screens) is added at mount time, never on phones
    basePages = res; pages = res.slice(); return pages;
  };

  /* ================= book mount ================= */
  function stageSize() {
    var r = stage.getBoundingClientRect(); return { w: Math.max(260, r.width), h: Math.max(300, r.height) };
  }
  function pickLayout() {
    var s = stageSize(), pad = s.w < 600 ? 6 : 24, availW = s.w - pad * 2, availH = s.h - pad * 2;
    var port = availW < 880 || availW / availH < 1.12;
    var pw, ph;
    if (port) { pw = Math.min(availW, availH * RATIO); ph = pw / RATIO; }
    else { ph = Math.min(availH, (availW / 2) / RATIO); pw = ph * RATIO; }
    return { portrait: port, pw: Math.floor(pw), ph: Math.floor(ph) };
  }
  function pageEl(p, i) {
    var d = Y.el('div.pg.theme-' + p.theme, { 'data-density': p.density, 'data-i': i, role: 'group', 'aria-label': (p.decorative ? '' : (Y.t('book.pageN') + ' ' + (p.label || ''))) });
    d.innerHTML = p.html; if (p.decorative) d.setAttribute('aria-hidden', 'true'); return d;
  }
  B.mount = function (startId) {
    stage = Y.$('#bookStage'); wrap = Y.$('#bookWrap');
    if (!pages.length) return;
    var L = pickLayout(), curId = (pages[curIdx] || {}).id;
    pages = withParity(L.portrait); curIdx = Math.max(0, pages.map(function (p) { return p.id; }).indexOf(curId));
    var key = [L.portrait, L.pw, L.ph, pages.length].join('|');
    if (built && key === lastKey) return;
    var startIdx = curIdx;
    if (startId != null) { pages.forEach(function (p, i) { if (p.id === startId || p.pageId === startId) startIdx = i; }); }
    if (flip) { try { flip.destroy(); } catch (e) {} flip = null; }
    wrap.innerHTML = ''; var book = Y.el('div#book'); wrap.appendChild(book);
    portrait = L.portrait; lastKey = key; built = true;
    wrap.style.width = (L.portrait ? L.pw : L.pw * 2) + 'px'; wrap.style.height = L.ph + 'px';
    wrap.style.setProperty('--k', (L.pw / DW).toFixed(5)); wrap.classList.toggle('single', L.portrait);
    pages.forEach(function (p, i) { book.appendChild(pageEl(p, i)); });
    var theme = (Y.cfg.theme && Y.cfg.theme.book) || {};
    flip = new w.St.PageFlip(book, {
      width: L.pw, height: L.ph, size: 'fixed', showCover: true, usePortrait: true, startPage: Math.min(startIdx, pages.length - 1), drawShadow: (Y.cfg.theme || {}).enablePageShadows !== false,
      maxShadowOpacity: theme.maxShadowOpacity != null ? theme.maxShadowOpacity : .55, flippingTime: Y.reduced() ? 250 : (theme.flipTimeMs || 1100), mobileScrollSupport: false, swipeDistance: 24, clickEventForward: true, useMouseEvents: true, autoSize: false
    });
    flip.loadFromHTML(Y.$$('.pg', book));
    flip.on('flip', function (e) { curIdx = e.data; update(); setTimeout(B.fitLive, 60); });
    flip.on('changeOrientation', function () { update(); });
    curIdx = flip.getCurrentPageIndex(); update(); buildThumbs();
    wrap.classList.add('ready'); fitSoon();
    var hh = Y.$('#bookHint'); if (hh && !hh.dataset.t) { hh.dataset.t = '1'; setTimeout(function () { hh.classList.add('hide'); }, 8000); }
  };
  /** Safety net measured on the REAL visible pages (not an off-screen copy): if a page's content is taller than its box on this phone
   *  (late font, different font rendering, big text setting), shrink that page's text step by step until it fits. */
  B.fitLive = function () {
    var root = Y.$('#bookWrap'); if (!root) return;
    Y.$$('.cv-body, .pg-body', root).forEach(function (bd) {
      if (!bd.clientHeight) return;
      var jc = bd.style.justifyContent; bd.style.justifyContent = 'flex-start';
      var fs = parseFloat(bd.style.getPropertyValue('--fs')) || 1, n = 0;
      while (bd.scrollHeight > bd.clientHeight + 1 && fs > .5 && n++ < 14) { fs = Math.round((fs - .04) * 100) / 100; bd.style.setProperty('--fs', fs); }
      bd.style.justifyContent = jc;
    });
  };
  function fitSoon() { [80, 500, 1500].forEach(function (t) { setTimeout(B.fitLive, t); }); }
  B.invalidate = function () { lastKey = ''; built = false; };
  B.resize = Y.debounce(function () { if (stage && stage.offsetParent !== null && pages.length) B.mount(); }, 220);

  /* ================= controls ================= */
  function update() {
    var total = pages.length, ind = Y.$('#pgInd'), p = pages[curIdx] || {};
    var shown = [curIdx]; if (!portrait && curIdx > 0 && curIdx < total - 1) shown = [curIdx % 2 === 1 ? curIdx : curIdx - 1, curIdx % 2 === 1 ? curIdx + 1 : curIdx];
    var labels = shown.map(function (i) { return pages[i] && pages[i].label; }).filter(function (l) { return l && /^\d+$/.test(l); });
    var txt = labels.length ? Y.guDigits(labels.length > 1 ? labels[0] + '–' + labels[1] : labels[0]) : '';
    if (ind) { ind.innerHTML = '<span class="cur">' + (txt ? Y.gu(txt) : Y.orn('swastika', 'ind-sw')) + '</span><span class="sep">/</span><span class="tot">' + Y.gu(Y.guDigits(pages.filter(function (q) { return /^\d+$/.test(q.label); }).length)) + '</span>'; ind.setAttribute('aria-label', Y.t('book.pageN') + ' ' + (labels.join('–') || (p.label || ''))); }
    var atFirst = curIdx <= 0, atLast = curIdx >= total - 1 || (!portrait && curIdx >= total - 2 && pages[total - 1] && pages[total - 1].isBack && curIdx === total - 1);
    ['btnPrev', 'btnFirst'].forEach(function (id) { var b = Y.$('#' + id); if (b) b.disabled = atFirst; });
    ['btnNext', 'btnLast'].forEach(function (id) { var b = Y.$('#' + id); if (b) b.disabled = curIdx >= total - 1; });
    Y.$$('#thumbs .th').forEach(function (t, i) { var on = i === curIdx || (!portrait && i === (curIdx % 2 === 1 ? curIdx + 1 : curIdx - 1) && curIdx > 0 && curIdx < total - 1); t.classList.toggle('on', on); t.setAttribute('aria-current', i === curIdx ? 'true' : 'false'); if (i === curIdx) { var pn = Y.$('#thumbPanel') || t.parentNode; if (pn && pn.offsetParent) { try { pn.scrollTop = Math.max(0, t.offsetTop - pn.clientHeight / 2); } catch (e) {} } } });
    var hint = Y.$('#bookHint'); if (hint && curIdx > 0) hint.classList.add('hide');
    Y.store.set('lastPage', (pages[curIdx] || {}).pageId || (pages[curIdx] || {}).id);
  }
  B.next = function () { if (flip) flip.flipNext(); };
  B.prev = function () { if (flip) flip.flipPrev(); };
  B.first = function () { if (flip) flip.turnToPage(0); curIdx = 0; update(); };
  B.last = function () { if (flip) flip.turnToPage(pages.length - 1); curIdx = pages.length - 1; update(); };
  B.goTo = function (i) { if (flip) { flip.turnToPage(i); curIdx = i; update(); } };
  B.goToId = function (id) { for (var i = 0; i < pages.length; i++) { if (pages[i].id === id || pages[i].pageId === id) { B.goTo(i); return true; } } return false; };
  B.current = function () { return curIdx; };
  B.pageCount = function () { return pages.length; };
  B.pages = function () { return pages; };

  function buildThumbs() {
    var box = Y.$('#thumbs'); if (!box) return; box.innerHTML = '';
    pages.forEach(function (p, i) {
      if (p.decorative) return;
      var b = Y.el('button.th', { type: 'button', 'aria-label': (Y.t('book.pageN') + ' ' + (p.label || (i === 0 ? '1' : ''))) , on: { click: function () { B.goTo(i); Y.$('#thumbPanel').classList.remove('open'); Y.$('#btnThumbs').setAttribute('aria-expanded', 'false'); } } });
      var inner = Y.el('div.pg.theme-' + p.theme + '.thumb-pg'); inner.innerHTML = p.html; b.appendChild(inner);
      b.appendChild(Y.el('span.thn', { html: p.label && /^\d+$/.test(p.label) ? Y.gu(Y.guDigits(p.label)) : Y.orn('swastika') }));
      b.style.setProperty('--tk', '0.2'); box.appendChild(b);
    });
    update();
  }

  /* ---- zoom lightbox (native scroll + pinch inside) ---- */
  var zoomLevel = 1;
  B.openZoom = function () {
    var box = Y.$('#zoomView'), inner = Y.$('#zoomInner'); if (!box) return;
    inner.innerHTML = ''; var idxs = (!portrait && curIdx > 0 && curIdx < pages.length - 1) ? [curIdx % 2 === 1 ? curIdx : curIdx - 1, curIdx % 2 === 1 ? curIdx + 1 : curIdx] : [curIdx];
    idxs.forEach(function (i) { var el = pageEl(pages[i], i); el.classList.add('zoom-pg'); inner.appendChild(el); });
    zoomLevel = 1; applyZoom(); box.hidden = false; box.classList.add('open'); Y.$('#zoomClose').focus();
  };
  function applyZoom() {
    var inner = Y.$('#zoomInner'), vw = Y.$('#zoomScroll').clientWidth, n = inner.children.length || 1;
    var base = Math.min((vw - 24) / (DW * n), (Y.$('#zoomScroll').clientHeight - 24) / DH);
    inner.style.setProperty('--k', (base * zoomLevel).toFixed(4));
    Y.$$('.zoom-pg', inner).forEach(function (p) { p.style.width = (DW * base * zoomLevel) + 'px'; p.style.height = (DH * base * zoomLevel) + 'px'; });
  }
  B.zoomBy = function (f) { zoomLevel = Math.max(1, Math.min(4, f === 0 ? 1 : zoomLevel * f)); applyZoom(); };
  B.closeZoom = function () { var box = Y.$('#zoomView'); if (box) { box.classList.remove('open'); box.hidden = true; } };

  /* ---- fullscreen ---- */
  B.toggleFullscreen = function () {
    var el = Y.$('#app'), isFs = document.fullscreenElement || document.webkitFullscreenElement || el.classList.contains('pseudo-fs');
    if (!isFs) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { try { var r = req.call(el); if (r && r.catch) r.catch(function () { el.classList.add('pseudo-fs'); }); } catch (e) { el.classList.add('pseudo-fs'); } } else el.classList.add('pseudo-fs');
    } else { el.classList.remove('pseudo-fs'); var ex = document.exitFullscreen || document.webkitExitFullscreen; if (ex && (document.fullscreenElement || document.webkitFullscreenElement)) ex.call(document); }
    setTimeout(function () { var on = !!(document.fullscreenElement || document.webkitFullscreenElement || el.classList.contains('pseudo-fs')); var b = Y.$('#btnFs'); if (b) { b.innerHTML = Y.icon(on ? 'minimize' : 'maximize'); b.setAttribute('aria-label', on ? Y.t('book.exitFullscreen') : Y.t('book.fullscreen')); } B.resize(); }, 250);
  };

  B.bindControls = function () {
    function on(id, fn) { var b = Y.$('#' + id); if (b) b.addEventListener('click', fn); }
    on('btnPrev', B.prev); on('btnNext', B.next); on('btnFirst', B.first); on('btnLast', B.last); on('btnFs', B.toggleFullscreen); on('btnZoom', B.openZoom);
    on('zoomClose', B.closeZoom); on('zoomIn', function () { B.zoomBy(1.35); }); on('zoomOut', function () { B.zoomBy(1 / 1.35); }); on('zoomReset', function () { B.zoomBy(0); });
    on('btnThumbs', function () { var p = Y.$('#thumbPanel'), o = p.classList.toggle('open'); this.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    document.addEventListener('fullscreenchange', function () { B.resize(); });
    w.addEventListener('resize', B.resize); w.addEventListener('orientationchange', B.resize);
    document.addEventListener('keydown', function (e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      var z = Y.$('#zoomView'); if (z && !z.hidden) { if (e.key === 'Escape') B.closeZoom(); if (e.key === '+' || e.key === '=') B.zoomBy(1.35); if (e.key === '-') B.zoomBy(1 / 1.35); return; }
      if (Y.$('#view-book') && !Y.$('#view-book').classList.contains('active')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { B.next(); e.preventDefault(); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { B.prev(); e.preventDefault(); }
      else if (e.key === 'Home') B.first(); else if (e.key === 'End') B.last(); else if (e.key === 'f' || e.key === 'F') B.toggleFullscreen(); else if (e.key === 'z' || e.key === 'Z') B.openZoom();
      else if (e.key === 'm' || e.key === 'M') { Y.Audio && Y.Audio.toggleMute(); }
    });
  };
})(window);
