// FixPoint: the background. Faint circuit traces on the blueprint grid, with neon pulses
// running along them. Drawn on one fixed canvas behind the page, at most 30 frames a second,
// paused when the tab is hidden; with reduced motion only the still traces are drawn.
(function () {
  var cv = document.querySelector('[data-fx]');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CELL = 48, W = 0, H = 0, paths = [], pulses = [], layer = null, seed = 7;
  var rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

  function build() {
    W = innerWidth; H = innerHeight;
    var dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed = 7; paths = [];
    var cols = Math.ceil(W / CELL) + 1, rows = Math.ceil(H / CELL) + 1;
    var n = Math.round((cols * rows) / (W < 700 ? 16 : 11));
    for (var i = 0; i < n; i++) {
      var x = Math.floor(rnd() * cols), y = Math.floor(rnd() * rows);
      var d = Math.floor(rnd() * 4), pts = [[x * CELL, y * CELL]], len = 0;
      var steps = 3 + Math.floor(rnd() * 7);
      for (var s = 0; s < steps; s++) {
        // mostly straight, sometimes a 45 degree bend, like traces on a board
        var r = rnd();
        if (r < 0.28) d = d < 4 ? 4 + Math.floor(rnd() * 4) : Math.floor(rnd() * 4);
        var seg = 1 + Math.floor(rnd() * 3);
        x += DIRS[d][0] * seg; y += DIRS[d][1] * seg;
        pts.push([x * CELL, y * CELL]);
        len += seg * CELL * (d < 4 ? 1 : Math.SQRT2);
      }
      paths.push({ pts: pts, len: len });
    }
    // the still layer: drawn once
    layer = document.createElement('canvas');
    layer.width = cv.width; layer.height = cv.height;
    var g = layer.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineWidth = 1.25; g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(214,200,255,0.075)';
    g.fillStyle = 'rgba(214,200,255,0.12)';
    paths.forEach(function (p) {
      g.beginPath(); g.moveTo(p.pts[0][0], p.pts[0][1]);
      for (var k = 1; k < p.pts.length; k++) g.lineTo(p.pts[k][0], p.pts[k][1]);
      g.stroke();
      var e = p.pts[p.pts.length - 1];
      g.beginPath(); g.arc(e[0], e[1], 2.6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(p.pts[0][0], p.pts[0][1], 1.8, 0, Math.PI * 2); g.fill();
    });
    pulses = [];
    var m = Math.min(22, Math.round(paths.length / 5));
    for (var j = 0; j < m; j++) pulses.push(spawn(true));
    draw(0);
  }

  function spawn(anywhere) {
    var p = paths[Math.floor(Math.random() * paths.length)];
    return { p: p, at: anywhere ? Math.random() * p.len : 0, v: 70 + Math.random() * 90, hue: Math.random() < 0.7 ? 'pink' : 'amber', wait: anywhere ? 0 : Math.random() * 2.5 };
  }
  // the point a given distance along a path
  function point(p, dist) {
    var a = p.pts;
    for (var k = 1; k < a.length; k++) {
      var dx = a[k][0] - a[k - 1][0], dy = a[k][1] - a[k - 1][1], l = Math.sqrt(dx * dx + dy * dy);
      if (dist <= l) return [a[k - 1][0] + (dx * dist) / l, a[k - 1][1] + (dy * dist) / l];
      dist -= l;
    }
    return a[a.length - 1];
  }
  var COL = { pink: ['255,61,154', '255,190,225'], amber: ['255,174,66', '255,230,190'] };

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(layer, 0, 0, W, H);
    if (still) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < pulses.length; i++) {
      var q = pulses[i];
      if (q.wait > 0) { q.wait -= dt; continue; }
      q.at += q.v * dt;
      if (q.at > q.p.len + 60) { pulses[i] = spawn(false); continue; }
      var c = COL[q.hue], head = point(q.p, Math.min(q.at, q.p.len));
      // trail
      for (var t = 0; t < 6; t++) {
        var a0 = point(q.p, Math.max(0, Math.min(q.at, q.p.len) - t * 10)), a1 = point(q.p, Math.max(0, Math.min(q.at, q.p.len) - (t + 1) * 10));
        ctx.strokeStyle = 'rgba(' + c[0] + ',' + (0.5 - t * 0.08) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
      }
      var fade = q.at > q.p.len ? 1 - (q.at - q.p.len) / 60 : 1;
      var gr = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 16);
      gr.addColorStop(0, 'rgba(' + c[1] + ',' + 0.9 * fade + ')');
      gr.addColorStop(0.25, 'rgba(' + c[0] + ',' + 0.45 * fade + ')');
      gr.addColorStop(1, 'rgba(' + c[0] + ',0)');
      ctx.fillStyle = gr;
      ctx.fillRect(head[0] - 16, head[1] - 16, 32, 32);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  var last = 0, raf = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < 33) return;
    var dt = Math.min(0.1, (t - last) / 1000); last = t;
    draw(dt);
  }
  function start() { if (!still && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  var rt;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (innerWidth !== W || Math.abs(innerHeight - H) > 120) build(); }, 200); });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  // start after the page has settled, so it never competes with the first paint
  var go = function () { build(); cv.classList.add('is-on'); start(); };
  if (document.readyState === 'complete') setTimeout(go, 300); else addEventListener('load', function () { setTimeout(go, 300); });
})();
