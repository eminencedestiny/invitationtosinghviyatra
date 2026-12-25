/*! animation-manager.js - golden particles, parallax, page-entry reveals. Honors prefers-reduced-motion + theme.json switches. */
(function (w) {
  'use strict';
  var Y = w.Yatra, M = Y.Anim = {};
  var raf = null, parts = [], ctx, cv, W = 0, H = 0, running = false, theme = {}, mx = 0, my = 0;

  M.init = function (t) {
    theme = t || {}; cv = Y.$('#particles');
    if (!cv || Y.reduced() || theme.enableParticles === false || !(theme.particleDensity > 0)) { if (cv) cv.hidden = true; }
    else { ctx = cv.getContext('2d'); resize(); w.addEventListener('resize', Y.debounce(resize, 200)); seed(); start(); document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); }); }
    if (theme.enableParallax !== false && !Y.reduced()) {
      document.addEventListener('pointermove', function (e) { mx = (e.clientX / w.innerWidth - .5); my = (e.clientY / w.innerHeight - .5); applyParallax(); }, { passive: true });
    }
    document.documentElement.style.setProperty('--speed', String(1 / (theme.animationSpeed || 1)));
  };
  function resize() { var d = Math.min(w.devicePixelRatio || 1, 2); W = w.innerWidth; H = w.innerHeight; cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function seed() {
    var n = Math.round((theme.particleDensity || 30) * Math.min(1, W / 1200 + .35)); parts = [];
    for (var i = 0; i < n; i++) parts.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.8 + .5, vy: -(Math.random() * .22 + .05), vx: (Math.random() - .5) * .12, a: Math.random() * .5 + .15, ph: Math.random() * 6.28 });
  }
  function frame(t) {
    if (!running) return; ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i]; p.x += p.vx + Math.sin(t / 2400 + p.ph) * .08; p.y += p.vy;
      if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
      if (p.x < -8) p.x = W + 8; if (p.x > W + 8) p.x = -8;
      var tw = .55 + .45 * Math.sin(t / 900 + p.ph);
      ctx.beginPath(); ctx.fillStyle = 'rgba(232,209,154,' + (p.a * tw).toFixed(3) + ')'; ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running || !ctx) return; running = true; raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); }
  M.stop = stop; M.start = start;

  function applyParallax() {
    Y.$$('[data-depth]').forEach(function (el) { var d = parseFloat(el.getAttribute('data-depth')) || 0; el.style.transform = 'translate3d(' + (mx * d * -30).toFixed(1) + 'px,' + (my * d * -14).toFixed(1) + 'px,0)'; });
  }

  /** soft temple-bell (Web Audio, no file). Only when Website Settings -> Welcome -> bell sound is on. */
  function bell() {
    try {
      var AC = w.AudioContext || w.webkitAudioContext; if (!AC) return; var c = new AC(), t = c.currentTime;
      [[523.25, 1], [784, .55], [1318.5, .3]].forEach(function (p) {
        var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = p[0];
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09 * p[1], t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 2.5);
      });
      setTimeout(function () { try { c.close(); } catch (e) {} }, 2800);
    } catch (e) {}
  }

  /** Welcome: the ancient temple door swings open, light floods through, a soft flash, then the book. */
  M.openDoors = function (done) {   // door animation switched off: a quick, calm fade into the app
    var wlc = Y.$('#welcome'); if (!wlc) { done && done(); return; }
    if (Y.reduced() || !w.gsap) { wlc.classList.add('gone'); wlc.hidden = true; done && done(); return; }
    w.gsap.to(wlc, { opacity: 0, duration: .45, ease: 'power1.out', onComplete: function () { wlc.hidden = true; wlc.style.opacity = ''; done && done(); } });
  };
  M.reveal = function (nodes) {
    if (Y.reduced() || !w.gsap) return;
    w.gsap.fromTo(nodes, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .55 * (1 / (theme.animationSpeed || 1)), stagger: .045, ease: 'power2.out', clearProps: 'transform,opacity' });
  };
  /* press ripple (event delegation, passive) */
  document.addEventListener('pointerdown', function (e) {
    if (Y.reduced && Y.reduced()) return;
    var t = e.target.closest && e.target.closest('.btn,.tab,.icon-btn,.w-btn,.dtab,.chip'); if (!t) return;
    var r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span');
    s.className = 'fx-ripple'; s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
    t.appendChild(s); setTimeout(function () { s.remove(); }, 750);
  }, { passive: true });
  /* scroll reveal for anything marked .reveal-up */
  if ('IntersectionObserver' in w) { var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { threshold: .12 }); new MutationObserver(function () { document.querySelectorAll('.reveal-up:not(.in)').forEach(function (n) { io.observe(n); }); }).observe(document.body, { childList: true, subtree: true }); }
})(window);
