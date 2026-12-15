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

    if (list) {
      var again = Array.prototype.find.call(root.querySelectorAll('[data-list="' + list + '"] button'), function (b) { return b.textContent === label; });
      if (again) again.focus();
    }
  }

  root.querySelectorAll('[data-dev]').forEach(function (b) {
    b.addEventListener('click', function () { s = { dev: b.getAttribute('data-dev'), brand: null, model: null, sel: {} }; render(); });
  });
  render();

})();

/* services dropdown in the nav: Escape closes it while the pointer or focus is still on it */
(function () {
  var d = document.querySelector('.nav__has-drop');
  if (!d) return;
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !(d.matches(':hover') || d.contains(document.activeElement))) return;
    d.classList.add('is-shut');
    if (d.contains(document.activeElement)) d.querySelector('a').focus();
  });
  function open() { d.classList.remove('is-shut'); }
  d.addEventListener('mouseleave', open);
  d.addEventListener('focusout', function (e) { if (!d.contains(e.relatedTarget)) open(); });
})();
