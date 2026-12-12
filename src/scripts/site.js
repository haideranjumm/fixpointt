// FixPoint: the device picker (builds the WhatsApp message) and the small menu behaviour.
// All texts, devices, models and problems come from content.json (edit them in /admin).
(function () {
  // Close the mobile menu on Escape or after following a link.
  document.querySelectorAll('details.menu').forEach(function (m) {
    m.addEventListener('keydown', function (e) { if (e.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary').focus(); } });
    m.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { m.open = false; }); });
  });

  var root = document.querySelector('[data-picker]');
  var src = document.getElementById('fp-data');
  if (!root || !src) return;
  var D = JSON.parse(src.textContent);
  var L = D.L, t = D.t, DEV = D.devices, FIX = D.fix;
  var num = String(D.phone).replace(/[^\d]/g, '');
  var s = { dev: null, brand: null, model: null, sel: {} };
  var tr = function (m) { return m && L ? m.replace('Serie', 'series') : m; };

  function chip(label, on, pick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = label;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.addEventListener('click', pick);
    return b;
  }
  function fill(name, items) {
    var box = root.querySelector('[data-list="' + name + '"]');
    box.textContent = '';
    items.forEach(function (n) { box.appendChild(n); });
  }
  function show(name, on) { root.querySelector('[data-step="' + name + '"]').hidden = !on; }

  function render() {
    // Keep keyboard focus on the same control after the lists are rebuilt.
    var a = document.activeElement, list = a && a.parentNode && a.parentNode.getAttribute && a.parentNode.getAttribute('data-list'), label = a && a.textContent;

    root.querySelectorAll('[data-dev]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-dev') === s.dev ? 'true' : 'false'); });
    var d = s.dev ? DEV[s.dev] : null;
    var ml = d && s.brand ? d.b[s.brand] || [] : [];

    show('brand', !!d);
    fill('brand', d ? Object.keys(d.b).map(function (b) { return chip(b, s.brand === b, function () { s.brand = b; s.model = null; render(); }); }) : []);
    show('model', ml.length > 0);
    fill('model', ml.map(function (m) { return chip(tr(m), s.model === m, function () { s.model = s.model === m ? null : m; render(); }); }));
    show('fix', !!d);
    root.querySelector('[data-fixn]').textContent = ml.length ? '4' : '3';
    fill('fix', d ? d.f.map(function (k) { return chip(FIX[k][L], !!s.sel[k], function () { s.sel[k] = !s.sel[k]; render(); }); }) : []);

    var fx = d ? d.f.filter(function (k) { return s.sel[k]; }).map(function (k) { return FIX[k][L]; }).join(', ') : '';
    var ready = s.dev && s.brand && fx;
    var parts = ready ? [d.l[L], s.brand, tr(s.model), fx].filter(Boolean) : [];
    var msg = ready ? t.hi + '\n' + t.lD + ': ' + d.l[L] + '\n' + t.lB + ': ' + s.brand + '\n' + (s.model ? t.lM + ': ' + tr(s.model) + '\n' : '') + t.lF + ': ' + fx : t.hi;
    root.querySelector('[data-summary]').textContent = ready ? parts.join(', ') : t.none;
    root.querySelector('[data-wa]').href = 'https://wa.me/' + num + '?text=' + encodeURIComponent(msg);

    // Tell the 3D model what is chosen.
    var st = { dev: s.dev, brand: s.brand, model: s.model, sel: d ? d.f.filter(function (k) { return s.sel[k]; }) : [] };
    window.__fpState = st;
    root.dispatchEvent(new CustomEvent('fp:state', { detail: st }));

    if (list) {
      var again = Array.prototype.find.call(root.querySelectorAll('[data-list="' + list + '"] button'), function (b) { return b.textContent === label; });
      if (again) again.focus();
    }
  }

  root.querySelectorAll('[data-dev]').forEach(function (b) {
    b.addEventListener('click', function () { s = { dev: b.getAttribute('data-dev'), brand: null, model: null, sel: {} }; render(); });
  });
  // A part tapped on the 3D model picks the device (if needed) and toggles that repair.
  root.addEventListener('fp:part', function (e) {
    var x = e.detail || {};
    if (x.dev && DEV[x.dev] && s.dev !== x.dev) s = { dev: x.dev, brand: null, model: null, sel: {} };
    if (x.fix && s.dev && DEV[s.dev].f.indexOf(x.fix) > -1) s.sel[x.fix] = !s.sel[x.fix];
    render();
  });
  render();

  // Load the 3D model only when the picker comes near the screen, and only where WebGL works.
  var stage = document.querySelector('[data-v3]');
  if (stage) {
    var gl = false;
    try { var c = document.createElement('canvas'); gl = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (err) { gl = false; }
    if (!gl || !('IntersectionObserver' in window)) { stage.hidden = true; return; }
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      var sc = document.createElement('script');
      sc.type = 'module';
      sc.src = '/assets/viewer.js';
      sc.onerror = function () { stage.hidden = true; };
      document.head.appendChild(sc);
    }, { rootMargin: '400px 0px' });
    io.observe(stage);
  }
})();
