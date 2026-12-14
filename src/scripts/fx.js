// fixpoint: the background. A ribbon of fine flowing lines in chalk, with one orange thread,
// that drifts slowly and flows forward as the page scrolls (scrolling faster makes it flow faster).
// One fixed canvas behind the page, at most 30 frames a second, paused when the tab is hidden;
// with reduced motion it is drawn once and stays still.
(function () {
  var cv = document.querySelector('[data-fx]');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, N = 0, phase = 0, vel = 0, lastY = scrollY, raf = 0, last = 0;

  function size() {
    W = innerWidth; H = innerHeight;
    var dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    N = W < 700 ? 16 : 26;
  }

  // the y of line i at x: a few slow waves, the lines fanning apart towards the right
  function y(i, x, ph) {
    var u = x / W, k = i / (N - 1);
    var mid = H * (0.62 - 0.22 * u);
    var spread = H * (0.05 + 0.32 * u * u);
    return mid + (k - 0.5) * spread
      + Math.sin(u * 5.2 + ph + k * 1.4) * H * 0.06
      + Math.sin(u * 2.1 - ph * 0.6 + k * 2.6) * H * 0.045
      + Math.sin(u * 9.0 + ph * 1.7 - k * 0.8) * H * 0.012;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var sy = scrollY, step = W < 700 ? 12 : 16;
    // the whole ribbon rises a little as you scroll down the page, like a slow parallax
    var lift = Math.min(sy * 0.08, H * 0.25);
    ctx.lineWidth = 1;
    for (var i = 0; i < N; i++) {
      var hot = i === Math.round(N * 0.62);
      var k = i / (N - 1);
      ctx.strokeStyle = hot ? 'rgba(255,90,31,0.4)' : 'rgba(246,244,239,' + (0.035 + 0.05 * Math.sin(k * Math.PI)).toFixed(3) + ')';
      ctx.lineWidth = hot ? 1.4 : 1;
      ctx.beginPath();
      for (var x = -step; x <= W + step; x += step) {
        var yy = y(i, x, phase) - lift;
        x < 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
      if (hot) {
        // a soft glow under the orange thread
        ctx.save(); ctx.strokeStyle = 'rgba(255,90,31,0.08)'; ctx.lineWidth = 6; ctx.stroke(); ctx.restore();
      }
    }
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < 33) return;
    var dt = Math.min(0.1, (t - last) / 1000); last = t;
    var sy = scrollY, d = sy - lastY; lastY = sy;
    // scrolling pushes the flow; the push eases off on its own
    vel += d * 0.0022;
    vel *= 0.9;
    phase += dt * 0.12 + vel * dt * 6;
    draw();
  }
  function start() { if (!still && !raf && !document.hidden) { last = performance.now(); lastY = scrollY; raf = requestAnimationFrame(loop); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  var rt;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (innerWidth !== W || Math.abs(innerHeight - H) > 120) { size(); draw(); } }, 200); });
  if (still) addEventListener('scroll', function () { draw(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  // start after the page has settled, so it never competes with the first paint
  var go = function () { size(); draw(); cv.classList.add('is-on'); start(); };
  if (document.readyState === 'complete') setTimeout(go, 300); else addEventListener('load', function () { setTimeout(go, 300); });
})();
