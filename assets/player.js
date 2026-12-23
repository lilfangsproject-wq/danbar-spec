/* Compact chaptered player for a portrait ad.
   Segments on the scrubber come from the chapter list, so you can see the shape of the cut.
   Keyboard: space play/pause, arrows seek 2s, m mute, f fullscreen. */
(function () {
  /* All innerHTML assignments below are static SVG/icon literals defined in this file.
     No user, URL or fetched data ever reaches them, so there is no injection surface. */
  var RM = matchMedia('(prefers-reduced-motion: reduce)');

  function fmt(t) {
    t = Math.max(0, Math.floor(t || 0));
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  }

  function mount(root) {
    if (root.__p) return root.__p;
    var video = root.querySelector('video');
    var chapters = (root.dataset.chapters || '').split(';').map(function (s) {
      var m = s.trim().match(/^([\d.:]+)\s+(.*)$/);
      if (!m) return null;
      var t = m[1].split(':').reduce(function (a, v) { return a * 60 + parseFloat(v); }, 0);
      return { start: t, title: m[2] };
    }).filter(Boolean);

    root.classList.add('p-ready');
    video.removeAttribute('controls');
    root.tabIndex = 0;
    root.setAttribute('role', 'region');

    var ui = document.createElement('div');
    ui.className = 'p-ui';
    var track = document.createElement('div');
    track.className = 'p-track';
    track.tabIndex = 0;
    track.setAttribute('role', 'slider');
    track.setAttribute('aria-label', 'Seek');
    var rail = document.createElement('div');
    rail.className = 'p-rail';
    var knob = document.createElement('b');
    knob.className = 'p-knob';
    track.appendChild(rail);
    track.appendChild(knob);

    var row = document.createElement('div');
    row.className = 'p-row';
    var bPlay = document.createElement('button');
    bPlay.type = 'button';
    bPlay.className = 'p-btn';
    bPlay.setAttribute('aria-label', 'Play');
    bPlay.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5.2c0-.9 1-1.4 1.7-.9l8.4 6.3c.6.4.6 1.3 0 1.7L9.7 18.6c-.7.5-1.7 0-1.7-.9z" fill="currentColor"/><g class="i-pause" fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/></g></svg>';
    var time = document.createElement('span');
    time.className = 'p-time';
    time.textContent = '0:00 / 0:00';
    var chap = document.createElement('span');
    chap.className = 'p-chap';
    var bMute = document.createElement('button');
    bMute.type = 'button';
    bMute.className = 'p-btn';
    bMute.setAttribute('aria-label', 'Sound on');
    bMute.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3L11.5 5v14L7 14.5H4z" fill="currentColor"/><g class="i-waves" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M15 9.4a3.8 3.8 0 0 1 0 5.2"/><path d="M17.6 6.9a7.2 7.2 0 0 1 0 10.2"/></g><g class="i-x" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m15.6 9.6 4.8 4.8m0-4.8-4.8 4.8"/></g></svg>';
    var bFs = document.createElement('button');
    bFs.type = 'button';
    bFs.className = 'p-btn';
    bFs.setAttribute('aria-label', 'Full screen');
    bFs.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 9V5.6A1.6 1.6 0 0 1 5.6 4H9M15 4h3.4A1.6 1.6 0 0 1 20 5.6V9M20 15v3.4A1.6 1.6 0 0 1 18.4 20H15M9 20H5.6A1.6 1.6 0 0 1 4 18.4V15"/></svg>';
    row.appendChild(bPlay);
    row.appendChild(time);
    row.appendChild(chap);
    row.appendChild(bMute);
    row.appendChild(bFs);
    ui.appendChild(track);
    ui.appendChild(row);
    root.appendChild(ui);

    var segs = [], dur = 0;

    function build() {
      rail.textContent = '';
      var cs = chapters.length ? chapters : [{ start: 0, title: '' }];
      segs = cs.map(function (c, i) {
        var end = cs[i + 1] ? cs[i + 1].start : dur;
        var el = document.createElement('i');
        el.innerHTML = '<u></u>';
        el.style.flex = Math.max(0.001, end - c.start) + ' 1 0';
        rail.appendChild(el);
        return { start: c.start, end: end, el: el, fill: el.firstChild };
      });
    }

    function xFor(t) {
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        if (t <= s.end || i === segs.length - 1) {
          var k = (t - s.start) / (s.end - s.start || 1);
          return s.el.offsetLeft + Math.min(1, Math.max(0, k)) * s.el.offsetWidth;
        }
      }
      return 0;
    }

    function tFor(x) {
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i], L = s.el.offsetLeft, W = s.el.offsetWidth;
        var next = segs[i + 1] ? segs[i + 1].el.offsetLeft : Infinity;
        if (x < next) return s.start + Math.min(1, Math.max(0, (x - L) / (W || 1))) * (s.end - s.start);
      }
      return dur;
    }

    function chapAt(t) {
      var c = null;
      chapters.forEach(function (s) { if (t >= s.start - 0.01) c = s; });
      return c;
    }

    function render() {
      var t = video.currentTime;
      segs.forEach(function (s) {
        var k = (t - s.start) / (s.end - s.start || 1);
        s.fill.style.transform = 'scaleX(' + Math.min(1, Math.max(0, k)) + ')';
      });
      knob.style.transform = 'translateX(' + xFor(t) + 'px)';
      time.textContent = fmt(t) + ' / ' + fmt(dur);
      var c = chapAt(t);
      chap.textContent = c ? c.title : '';
      track.setAttribute('aria-valuemax', String(Math.round(dur)));
      track.setAttribute('aria-valuenow', String(Math.round(t)));
    }

    var raf = 0;
    function loop() {
      raf = 0;
      render();
      if (!video.paused) raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }

    function paintSound() {
      var on = !video.muted && video.volume > 0;
      bMute.classList.toggle('is-muted', !on);
      bMute.setAttribute('aria-label', on ? 'Mute' : 'Sound on');
    }

    bPlay.addEventListener('click', function () {
      if (video.paused) { video.play().catch(function () {}); } else { video.pause(); }
    });
    bMute.addEventListener('click', function () {
      video.muted = !video.muted;
      if (!video.muted) { video.volume = 1; video.play().catch(function () {}); }
      paintSound();
    });
    bFs.addEventListener('click', function () {
      var d = document;
      if (d.fullscreenElement) { d.exitFullscreen(); }
      else if (root.requestFullscreen) { root.requestFullscreen().catch(function () {}); }
      else if (video.webkitEnterFullscreen) { video.webkitEnterFullscreen(); }
    });

    var scrub = false, wasPlaying = false;
    function pos(e) {
      var r = rail.getBoundingClientRect();
      return Math.min(Math.max(e.clientX - r.left, 0), rail.offsetWidth);
    }
    track.addEventListener('pointerdown', function (e) {
      if (!dur || e.button > 0) return;
      e.preventDefault();
      track.setPointerCapture(e.pointerId);
      scrub = true;
      wasPlaying = !video.paused;
      video.pause();
      video.currentTime = tFor(pos(e));
      render();
    });
    track.addEventListener('pointermove', function (e) {
      if (!scrub) return;
      video.currentTime = tFor(pos(e));
      render();
    });
    function endScrub() {
      if (!scrub) return;
      scrub = false;
      if (wasPlaying) video.play().catch(function () {});
    }
    track.addEventListener('pointerup', endScrub);
    track.addEventListener('pointercancel', endScrub);

    root.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === ' ' || k === 'k') { e.preventDefault(); bPlay.click(); }
      else if (k === 'ArrowRight') { e.preventDefault(); video.currentTime = Math.min(dur, video.currentTime + 2); }
      else if (k === 'ArrowLeft') { e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 2); }
      else if (k === 'm') { bMute.click(); }
      else if (k === 'f') { bFs.click(); }
      kick();
    });

    video.addEventListener('loadedmetadata', function () {
      if (!video.duration || !isFinite(video.duration)) return;
      dur = video.duration;
      build();
      render();
    });
    video.addEventListener('play', function () {
      root.classList.add('is-playing');
      bPlay.setAttribute('aria-label', 'Pause');
      kick();
    });
    video.addEventListener('pause', function () {
      root.classList.remove('is-playing');
      bPlay.setAttribute('aria-label', 'Play');
      render();
    });
    video.addEventListener('volumechange', paintSound);
    new ResizeObserver(function () { if (dur) render(); }).observe(root);

    if (video.readyState >= 1) {
      video.dispatchEvent(new Event('loadedmetadata'));
    }
    paintSound();
    render();
    root.__p = { video: video, play: function () { video.play(); } };
    return root.__p;
  }

  document.querySelectorAll('.chaptered').forEach(mount);
  window.chaptered = { mount: mount };
})();
