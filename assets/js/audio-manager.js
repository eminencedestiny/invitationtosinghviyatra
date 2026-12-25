/*! audio-manager.js - one persistent <audio>. Built for iOS Safari / iOS Chrome / Android Chrome:
 *  - play() is called synchronously inside the user's tap (the only thing iOS accepts)
 *  - if that fails, the next tap/key anywhere retries until it is playing
 *  - iOS ignores element.volume, so fades are used only where volume is really settable
 *  - resumes after interruptions (calls, tab switch); lock-screen controls via Media Session; failures never break the site */
(function (w) {
  'use strict';
  var Y = w.Yatra, A = Y.Audio = {};
  var audio = null, cfg = null, fadeTimer = null, target = 0.35, failed = false, btn = null, volOK = true, retryBound = false, userPaused = false;
  var st = { muted: !!Y.store.get('muted', false), wantPlay: Y.store.get('music', true) !== false };

  function canSetVolume() { try { var a = new Audio(); a.volume = 0.5; return Math.abs(a.volume - 0.5) < 0.01; } catch (e) { return false; } }

  A.init = function (c, button) {
    cfg = c || {}; btn = button; target = typeof cfg.volume === 'number' ? cfg.volume : 0.35;
    if (!cfg.enabled || !cfg.src) { if (btn) btn.hidden = true; return; }
    volOK = canSetVolume();
    audio = new Audio(); audio.preload = 'auto'; audio.loop = cfg.loop !== false; audio.muted = st.muted;
    audio.setAttribute('playsinline', ''); audio.setAttribute('webkit-playsinline', ''); audio.setAttribute('x-webkit-airplay', 'allow');
    audio.crossOrigin = null;
    if (volOK) audio.volume = 0;
    audio.addEventListener('error', function () { failed = true; render(); });
    audio.addEventListener('play', render); audio.addEventListener('playing', render); audio.addEventListener('pause', function () { render(); });
    audio.addEventListener('ended', function () { if (!audio.loop) render(); });
    audio.src = cfg.src;
    try { audio.load(); } catch (e) {}
    if (btn) btn.hidden = Y.cfg.app.enableMusicButton === false;
    if (cfg.autoplayAfterInteraction !== false) bindRetry(); else userPaused = true; mediaSession(); render();
  };

  function render() {
    var playing = !!(audio && !audio.paused && !failed);
    if (btn && Y.cfg.app.enableMusicButton !== false) {
      btn.classList.toggle('on', playing); btn.classList.toggle('failed', failed);
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      var label = failed ? '' : (playing ? Y.t('audio.pause') : Y.t('audio.play'));
      btn.setAttribute('aria-label', label || 'Music unavailable'); btn.title = label;
      btn.innerHTML = Y.icon(playing ? (st.muted ? 'volume-x' : 'volume-2') : 'music');
    }
    var mb = Y.$('#btnMute'); if (mb) { mb.hidden = !playing || Y.cfg.app.enableMusicButton === false; mb.innerHTML = Y.icon(st.muted ? 'volume-x' : 'volume-2'); mb.setAttribute('aria-label', st.muted ? Y.t('audio.unmute') : Y.t('audio.mute')); mb.setAttribute('aria-pressed', st.muted ? 'true' : 'false'); }
    document.documentElement.classList.toggle('music-on', playing);
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'; } catch (e) {} }
  }
  function fadeTo(v, ms, done) {
    clearInterval(fadeTimer); if (!audio) return;
    if (!volOK || Y.reduced() || ms <= 0) { if (volOK) audio.volume = v; if (done) done(); return; }
    var from = audio.volume, t0 = performance.now();
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (performance.now() - t0) / ms); audio.volume = Math.max(0, Math.min(1, from + (v - from) * k));
      if (k >= 1) { clearInterval(fadeTimer); if (done) done(); }
    }, 60);
  }
  function tryPlay(fade) {
    if (!audio || failed) return;
    var p;
    try { p = audio.play(); } catch (e) { p = null; }
    if (p && p.then) p.then(function () { Y.trackOnce('music', 'act', { act: 'music' }); if (fade) fadeTo(target, cfg.fadeInMs || 3000); unbindRetry(); render(); }).catch(function () { render(); });
    else if (!audio.paused) { if (fade) fadeTo(target, cfg.fadeInMs || 3000); unbindRetry(); }
  }
  /** Call this synchronously from a click/touch handler. */
  A.start = function () {
    if (!audio || failed || !st.wantPlay || userPaused) return;
    if (!audio.paused) return;
    if (volOK) audio.volume = 0;
    tryPlay(true);
  };
  /* any later tap retries (covers browsers that refused the first attempt) */
  function onGesture() { if (audio && audio.paused && st.wantPlay && !userPaused && !failed) { if (volOK) audio.volume = 0; tryPlay(true); } }
  function bindRetry() { if (retryBound) return; retryBound = true; ['touchend', 'click', 'keydown', 'pointerup'].forEach(function (ev) { document.addEventListener(ev, onGesture, true); }); }
  function unbindRetry() { if (!retryBound) return; retryBound = false; ['touchend', 'click', 'keydown', 'pointerup'].forEach(function (ev) { document.removeEventListener(ev, onGesture, true); }); }

  A.toggle = function () {
    if (!audio || failed) return;
    if (audio.paused) { userPaused = false; st.wantPlay = true; Y.store.set('music', true); if (volOK) audio.volume = 0; tryPlay(true); }
    else { userPaused = true; st.wantPlay = false; Y.store.set('music', false); fadeTo(0, 400, function () { audio.pause(); }); if (!volOK) audio.pause(); }
    render();
  };
  A.toggleMute = function () { st.muted = !st.muted; Y.store.set('muted', st.muted); if (audio) audio.muted = st.muted; render(); };
  A.isPlaying = function () { return !!(audio && !audio.paused); };

  /* pause when hidden, resume when visible again (also after phone calls / app switches on iOS) */
  function resume() { if (!audio || failed || !st.wantPlay || userPaused || !audio.paused) return; var p; try { p = audio.play(); } catch (e) {} if (p && p.catch) p.catch(function () { bindRetry(); }); }
  document.addEventListener('visibilitychange', function () { if (!audio) return; if (document.hidden) { if (!audio.paused) { audio.pause(); audio._wasPlaying = true; } } else if (audio._wasPlaying) { audio._wasPlaying = false; resume(); } });
  w.addEventListener('pageshow', function () { if (audio && audio._wasPlaying) { audio._wasPlaying = false; resume(); } });
  function mediaSession() {
    if (!('mediaSession' in navigator) || !w.MediaMetadata) return;
    try {
      var t = (cfg.tracks && cfg.tracks[0]) || {};
      navigator.mediaSession.metadata = new MediaMetadata({ title: cfg.title || (Y.cfg.app && Y.cfg.app.siteName) || 'Tirth Sparshna', artist: (Y.cfg.app && Y.cfg.app.siteName) || '', artwork: [{ src: './assets/images/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: './assets/images/icon-512.png', sizes: '512x512', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('play', function () { userPaused = false; st.wantPlay = true; tryPlay(false); });
      navigator.mediaSession.setActionHandler('pause', function () { userPaused = true; audio.pause(); });
    } catch (e) {}
  }
})(window);
