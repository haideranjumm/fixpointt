// fixpoint: small motion details. The services list opens row by row as it passes the middle of
// the screen, prices count up when they come into view, and the big footer line runs sideways,
// faster while you scroll. With reduced motion none of this runs: rows stay open, numbers stay put.
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

  // 1. services accordion
  document.querySelectorAll('[data-accs]').forEach(function (list) {
    var rows = [].slice.call(list.children);
    list.classList.add('accs--live');
    var open = function (row) { rows.forEach(function (r) { r.classList.toggle('is-open', r === row); }); };
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) open(e.target); });
    }, { rootMargin: '-42% 0px -42% 0px' });
    rows.forEach(function (r) {
      io.observe(r);
      r.addEventListener('mouseenter', function () { open(r); });
      r.addEventListener('focusin', function () { open(r); });
    });
  });

  // 2. numbers count up (CHF 29, CHF 25 ...); words like "kostenlos" are left alone
  var ease = function (x) { return 1 - Math.pow(1 - x, 3); };
  var cio = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      var el = e.target, m = el.dataset.count.match(/^(\D*)(\d+)(.*)$/), n = +m[2], t0 = performance.now();
      (function step(t) {
        var k = Math.min(1, (t - t0) / 900);
        el.textContent = m[1] + Math.round(n * ease(k)) + m[3];
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('.readouts dd, .rate td.num').forEach(function (el) {
    var v = el.textContent.trim();
    if (!/^\D*\d+\D*$/.test(v)) return;
    el.dataset.count = v;
    el.textContent = v.replace(/\d+/, '0');
    cio.observe(el);
  });

  // 3. the big footer line: drifts left, speeds up with scrolling, wraps seamlessly
  document.querySelectorAll('[data-run]').forEach(function (run) {
    var track = run.firstElementChild, item = track.firstElementChild;
    var x = 0, v = 0, lastY = scrollY, last = 0, raf = 0;
    function loop(t) {
      raf = requestAnimationFrame(loop);
      var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      var d = scrollY - lastY; lastY = scrollY;
      // scroll speed in px per frame, smoothed and capped so it never races
      v = Math.min(40, v * 0.9 + Math.min(Math.abs(d), 120) * 0.1);
      x -= (60 + v * 14) * dt;
      var w = item.offsetWidth;
      if (w && x <= -w) x += w;
      track.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0) skewX(' + (-v * 0.2).toFixed(2) + 'deg)';
    }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !raf) { last = 0; lastY = scrollY; raf = requestAnimationFrame(loop); }
        else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
      });
    }).observe(run);
  });
})();
