// Builds dist/: static, pre-rendered pages in German (/) and English (/en/...) from content.json,
// plus assets, fonts, sitemap.xml, robots.txt, the legal pages and the admin.
const fs = require('fs'), path = require('path');
const p = (...a) => path.join(__dirname, ...a);
const need = ['content.json', 'src/styles/site.css', 'src/styles/tokens.css', 'src/styles/base.css', 'src/scripts/site.js', 'src/scripts/fx.js', 'src/scripts/motion.js', 'public/admin/index.html'];
const missing = need.filter((f) => !fs.existsSync(p(f)));
if (missing.length) { console.error('Missing files: ' + missing.join(', ') + '. Upload them to the repository, keeping the folder names.'); process.exit(1); }
const r = (f) => fs.readFileSync(p(f), 'utf8');
const DATA = JSON.parse(r('content.json'));
const SITE = 'https://fixpoint.li';
const YEAR = new Date().getFullYear();
const TODAY = new Date().toISOString().slice(0, 10);

// ---------- helpers ----------
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = String(DATA.phone).replace(/[^\d]/g, '');
const TEL = 'tel:+' + num;
const WA = 'https://wa.me/' + num;
const LANGS = ['de', 'en'];
const L = (lang) => (lang === 'en' ? 1 : 0);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// Places in content.json carry a country tag: "Sargans (CH)", "Feldkirch (AT)"; no tag means Liechtenstein.
const country = (place) => (/\(AT\)/.test(place) ? 'AT' : /\(CH\)/.test(place) ? 'CH' : 'LI');
const placeName = (place) => place.replace(/\s*\((CH|AT)\)\s*/, '').trim();
const COUNTRY = { LI: 'Liechtenstein', CH: 'Schweiz', AT: 'Österreich' };
const placesIn = (c) => DATA.places.filter((x) => country(x) === c);

// Pages: url per language. The file written is url + '.html' (Vercel cleanUrls), or index.html for a folder.
const PAGES = {
  home: { de: '/', en: '/en' },
  svc: { de: '/leistungen', en: '/en/services' },
  price: { de: '/preise', en: '/en/prices' },
  area: { de: '/einsatzgebiet', en: '/en/service-area' },
  faq: { de: '/fragen', en: '/en/faq' },
  fk: { de: '/reparatur-feldkirch', en: '/en/repair-feldkirch' },
  bs: { de: '/reparatur-buchs-sargans', en: '/en/repair-buchs-sargans' },
  ip: { de: '/iphone-reparatur', en: '/en/iphone-repair' },
  lt: { de: '/laptop-reparatur', en: '/en/laptop-repair' },
  pc: { de: '/pc-reparatur', en: '/en/pc-repair' },
};
// Services that have their own page (index in content.json svc); the others link to the services page.
const SVC_PAGE = { 0: 'ip', 5: 'lt', 6: 'pc' };
const svcHref = (lang, i) => (SVC_PAGE[i] ? PAGES[SVC_PAGE[i]][lang] : `${PAGES.svc[lang]}#svc-${i + 1}`);
const fileFor = (url) => (url === '/' ? 'index.html' : url === '/en' ? 'en/index.html' : url.slice(1) + '.html');
const abs = (url) => SITE + (url === '/' ? '/' : url);
const homeUrl = (lang) => PAGES.home[lang];
const pickUrl = (lang) => (lang === 'en' ? '/en#geraet' : '/#geraet');

// The fixpoint wordmark (public/brand), inline so it is crisp and follows the text colour; the second dot is the accent.
const WORDMARK = fs.readFileSync(p('public/brand/fixpoint-wordmark-light.svg'), 'utf8')
  .replace(' role="img" aria-label="fixpoint"', ' class="wordmark__svg" aria-hidden="true" focusable="false"')
  .replace(/#F6F4EF/g, 'currentColor').replace('#FF5A1F', 'var(--color-point)');
const ICONS = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

// Share image for Google, WhatsApp, Facebook (public/og.png, 1200 x 630).
const OG = { src: '/og.png', w: 1200, h: 630 };

// ---------- icons (Lucide, 24 grid, currentColor) ----------
const ICON = {
  phone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  tablet: '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
  pc: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
  call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
};
const icon = (k, size = 24) => `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

// ---------- the exploded diagrams (hairline geometry, one per page at most) ----------
const PHONE_LAYERS = [
  ['back', '<rect class="s f" x="2" y="2" width="196" height="396" rx="30"/><rect class="s" x="16" y="16" width="76" height="76" rx="18"/>'],
  ['battery', '<rect class="s f" x="34" y="150" width="132" height="214" rx="10"/><path class="s thin" d="M54 176h92M54 190h60"/><text class="lbl" x="54" y="344">li-ion</text>'],
  ['board', '<path class="s f" d="M18 18H182V132H118V206H18Z"/><rect class="s" x="36" y="36" width="44" height="44" rx="3"/><rect class="s" x="96" y="36" width="34" height="24" rx="2"/><rect class="s" x="138" y="40" width="28" height="56" rx="2"/><rect class="s" x="36" y="108" width="60" height="30" rx="2"/><path class="s thin" d="M80 58h16M110 60v28M96 123h22"/>'],
  ['camera', '<circle class="s f" cx="38" cy="38" r="13"/><circle class="s f" cx="70" cy="38" r="13"/><circle class="s f" cx="38" cy="70" r="13"/><circle class="s" cx="70" cy="70" r="5"/>'],
  ['frame', '<rect class="s" x="2" y="2" width="196" height="396" rx="30"/><rect class="s thin" x="10" y="10" width="180" height="380" rx="24"/><rect class="s" x="84" y="390" width="32" height="6" rx="3"/><path class="s" d="M0 96v34M200 84v52"/>'],
  ['display', '<rect class="s f2" x="8" y="8" width="184" height="384" rx="26"/><path class="crack" d="M136 70 L118 128 L146 160 L104 214 L122 262 L88 330M118 128 L82 150 L60 132M146 160 L176 190M104 214 L64 236"/><rect class="hi" x="8" y="8" width="184" height="384" rx="26"/>'],
  ['glass', '<rect class="glass" x="2" y="2" width="196" height="396" rx="30"/><rect class="s thin" x="80" y="18" width="40" height="10" rx="5"/>'],
];
const LAPTOP_LAYERS = [
  ['base', '<rect class="s f" x="2" y="2" width="356" height="236" rx="14"/><path class="s thin" d="M40 214h40M280 214h40"/>'],
  ['battery', '<rect class="s f" x="36" y="128" width="288" height="86" rx="8"/><path class="s thin" d="M180 128v86"/><text class="lbl" x="52" y="200">battery</text>'],
  ['board', '<path class="s f" d="M30 20H330V112H230V96H130V112H30Z"/><rect class="s hi2" x="150" y="32" width="70" height="22" rx="2"/><rect class="s hi2" x="150" y="62" width="70" height="22" rx="2"/><rect class="s" x="50" y="34" width="60" height="44" rx="3"/><text class="lbl" x="156" y="48">ram</text><rect class="s hi2" x="244" y="34" width="66" height="26" rx="2"/><text class="lbl" x="250" y="51">ssd</text>'],
  ['fan', '<circle class="s f" cx="80" cy="56" r="34"/><path class="s thin" d="M80 22v68M46 56h68M56 32l48 48M104 32l-48 48"/><path class="s" d="M114 56H240"/>'],
  ['deck', '<rect class="s f" x="2" y="2" width="356" height="236" rx="14"/><rect class="s thin" x="30" y="24" width="300" height="112" rx="6"/><path class="s thin" d="M30 52h300M30 80h300M30 108h300M80 24v112M130 24v112M180 24v112M230 24v112M280 24v112"/><rect class="s" x="120" y="156" width="120" height="66" rx="6"/>'],
  ['display', '<rect class="s f2" x="8" y="8" width="344" height="224" rx="10"/><rect class="hi" x="8" y="8" width="344" height="224" rx="10"/>'],
];
const deviceCore = (kind, extra = '') => {
  const layers = kind === 'phone' ? PHONE_LAYERS : LAPTOP_LAYERS;
  const vb = kind === 'phone' ? '0 0 200 400' : '0 0 360 240';
  return `<div class="device device--${kind}${extra ? ' ' + extra : ''}" aria-hidden="true">${layers.map(([n, svg], i) => `<div class="layer layer--${n}" style="--i:${i}"><svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${svg}</svg></div>`).join('')}</div>`;
};
const device = (kind, label) => `<figure class="td__stage blueprint" role="img" aria-label="${esc(label)}">
${deviceCore(kind)}
</figure>`;

// ---------- shared chrome ----------
function head({ lang, key, title, desc, ld = [] }) {
  const t = DATA.T[lang];
  const url = PAGES[key][lang];
  const other = lang === 'de' ? 'en' : 'de';
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${abs(url)}">
<link rel="alternate" hreflang="de" href="${abs(PAGES[key].de)}">
<link rel="alternate" hreflang="en" href="${abs(PAGES[key].en)}">
<link rel="alternate" hreflang="x-default" href="${abs(PAGES[key].de)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#16181d">
<meta property="og:type" content="website">
<meta property="og:site_name" content="FixPoint">
<meta property="og:locale" content="${lang === 'de' ? 'de_LI' : 'en_GB'}">
<meta property="og:locale:alternate" content="${other === 'de' ? 'de_LI' : 'en_GB'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${abs(url)}">
<meta property="og:image" content="${SITE}${OG.src}">
<meta property="og:image:width" content="${OG.w}">
<meta property="og:image:height" content="${OG.h}">
<meta name="twitter:card" content="summary_large_image">
${ICONS}
<link rel="preload" href="/fonts/space-grotesk-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/geist-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join('\n')}`;
}

function nav(lang, key) {
  const t = DATA.T[lang];
  const other = lang === 'de' ? 'en' : 'de';
  const links = [['svc', t.nav1], ['price', t.nav3], ['area', t.nav4], ['faq', t.nav5]];
  const cur = (k) => (k === key ? ' aria-current="page"' : '');
  const list = links.map(([k, label]) => `<li><a href="${PAGES[k][lang]}"${cur(k)}>${esc(label)}</a></li>`).join('');
  // desktop: hovering or tabbing onto "Services" opens a panel with the device pages and every service
  const dev = ['ip', 'lt', 'pc'].map((k) => `<li><a href="${PAGES[k][lang]}"${cur(k)}>${esc(t[k + 'Name'])}</a></li>`).join('');
  const svcs = t.svc.map((x, i) => `<li><a href="${svcHref(lang, i)}">${esc(x.a)}</a></li>`).join('');
  const drop = `<div class="drop"><div class="drop__panel">
<div class="drop__col"><p class="drop__h">${esc(t.devH)}</p><ul class="drop__dev">${dev}</ul></div>
<div class="drop__col"><p class="drop__h">${esc(t.nav1)}</p><ul class="drop__svc">${svcs}</ul></div>
</div></div>`;
  const deskList = links.map(([k, label]) => (k === 'svc'
    ? `<li class="nav__has-drop"><a href="${PAGES[k][lang]}"${cur(k)}>${esc(label)}<span class="nav__caret" aria-hidden="true">${icon('chevron', 14)}</span></a>${drop}</li>`
    : `<li><a href="${PAGES[k][lang]}"${cur(k)}>${esc(label)}</a></li>`)).join('');
  const langLink = `<a class="nav__lang" href="${PAGES[key][other]}" hreflang="${other}" lang="${other}" title="${other === 'en' ? 'English' : 'Deutsch'}">${other.toUpperCase()}</a>`;
  return `<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="nav">
<div class="container nav__bar">
<a class="wordmark" href="${homeUrl(lang)}" aria-label="fixpoint, ${esc(t.home)}">${WORDMARK}</a>
<nav class="nav__main" aria-label="${esc(t.fPages)}"><ul class="nav__links">${deskList}</ul></nav>
${langLink}
<a class="btn btn--secondary btn--nav" href="${pickUrl(lang)}">${esc(t.cta)}</a>
<details class="menu">
<summary class="menu__btn">${icon('menu', 20)}<span>${esc(t.menu)}</span></summary>
<nav class="menu__panel" aria-label="${esc(t.menu)}"><ul>${list}${dev}<li><a href="${pickUrl(lang)}">${esc(t.cta)}</a></li></ul></nav>
</details>
</div>
</header>`;
}

function footer(lang) {
  const t = DATA.T[lang];
  const pages = [['home', t.home], ['svc', t.nav1], ['price', t.nav3], ['area', t.nav4], ['faq', t.nav5]];
  return `<footer class="foot">
<div class="container foot__grid">
<div class="foot__brand">
<a class="wordmark wordmark--l" href="${homeUrl(lang)}" aria-label="fixpoint, ${esc(t.home)}">${WORDMARK}</a>
<p>${esc(t.hours)}</p>
</div>
<div><h2 class="foot__h">${esc(t.fPages)}</h2><ul>${pages.map(([k, l]) => `<li><a href="${PAGES[k][lang]}">${esc(l)}</a></li>`).join('')}<li><a href="${pickUrl(lang)}">${esc(t.nav2)}</a></li><li><a href="${PAGES.fk[lang]}">${esc(t.fkName)}</a></li><li><a href="${PAGES.bs[lang]}">${esc(t.bsName)}</a></li></ul></div>
<div><h2 class="foot__h">${esc(t.devH)}</h2><ul>${['ip', 'lt', 'pc'].map((k) => `<li><a href="${PAGES[k][lang]}">${esc(t[k + 'Name'])}</a></li>`).join('')}</ul></div>
<div><h2 class="foot__h">${esc(t.fContact)}</h2><ul><li><a href="${TEL}">${esc(DATA.phone)}</a></li><li><a href="${WA}">WhatsApp</a></li><li><a href="mailto:info@fixpoint.li">info@fixpoint.li</a></li><li>Eschen, Liechtenstein</li></ul></div>
<div><h2 class="foot__h">${esc(t.fLegal)}</h2><ul><li><a href="/impressum">${esc(t.imp)}</a></li><li><a href="/datenschutz">${esc(t.dp)}</a></li></ul></div>
</div>
<div class="run" aria-hidden="true" data-run><div class="run__track">${[0, 1, 2].map(() => `<span class="run__item"><b>fixpoint</b><i>${esc(t.run)}</i></span>`).join('')}</div></div>
<div class="container foot__base">
<p>© ${YEAR} FixPoint, Eschen, Liechtenstein</p>
</div>
</footer>
<div class="dock" aria-label="${esc(t.fContact)}">
<a class="btn btn--primary" href="${WA}">${icon('chat', 20)}<span>WhatsApp</span></a>
<a class="btn btn--secondary" href="${TEL}">${icon('call', 20)}<span>${esc(t.call)}</span></a>
</div>`;
}

function page({ lang, key, title, desc, ld, body, data }) {
  return `<!doctype html>
<html lang="${lang}">
<head>
${head({ lang, key, title, desc, ld })}
</head>
<body class="p-${key}">
<canvas class="fx" data-fx aria-hidden="true"></canvas>
${nav(lang, key)}
<main id="main">
${body}
</main>
${footer(lang)}
${data ? `<script type="application/json" id="fp-data">${json(data)}</script>` : ''}
<script src="/assets/site.js" defer></script>
</body>
</html>
`;
}

// ---------- sections ----------
const banner = (lang, key, h1, lead, crumb = h1) => {
  const t = DATA.T[lang];
  return `<section class="banner">
<div class="container">
<nav class="crumbs" aria-label="Breadcrumb"><a href="${homeUrl(lang)}">${esc(t.home)}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(crumb)}</span></nav>
<h1>${esc(h1)}</h1>
${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
</div>
</section>`;
};

const closeBand = (lang) => {
  const t = DATA.T[lang];
  return `<section class="close band" id="kontakt" aria-labelledby="close-h">
<div class="container close__grid">
<div><h2 id="close-h">${esc(t.contH)}</h2><p class="lead">${esc(t.contP)}</p></div>
<div class="close__act">
<div class="actions"><a class="btn btn--primary" href="${WA}">${icon('chat', 20)}<span>WhatsApp</span></a><a class="btn btn--secondary" href="${TEL}">${icon('call', 20)}<span>${esc(DATA.phone)}</span></a></div>
<p class="close__hours">${esc(t.hours)}</p>
</div>
</div>
</section>`;
};

// A row without a price gets a quote button that opens WhatsApp with the repair filled in.
const priceRows = (rows, lang) => rows.map((x) => {
  const t = DATA.T[lang];
  const cell = String(x.b || '').trim()
    ? `<td class="num">${esc(x.b)}</td>`
    : `<td class="rate__quote"><a class="quote" href="${WA}?text=${encodeURIComponent(t.quoteMsg + x.a)}" aria-label="${esc(t.quote + ': ' + x.a)}">${icon('chat', 16)}<span>${esc(t.quote)}</span></a></td>`;
  return `<tr><th scope="row">${esc(x.a)}</th>${cell}</tr>`;
}).join('');

const picker = (lang) => {
  const t = DATA.T[lang], l = L(lang);
  const tiles = Object.keys(DATA.devices).map((k) => `<button type="button" class="tile" data-dev="${k}" aria-pressed="false">${icon(ICON[k] ? k : 'phone', 32)}<span>${esc(DATA.devices[k].l[l])}</span></button>`).join('');
  return `<section class="picker band" id="geraet" aria-labelledby="pick-h">
<div class="container picker__grid">
<div class="picker__head">
<h2 id="pick-h">${esc(t.pickH)}</h2>
<p class="lead">${esc(t.pickP)}</p>
<p class="picker__note">${esc(t.sumNote)}</p>
</div>
<div class="picker__tool" data-picker>
<fieldset><legend><span class="n">1</span>${esc(t.s1)}</legend><div class="tiles">${tiles}</div></fieldset>
<fieldset data-step="brand" hidden><legend><span class="n">2</span>${esc(t.s2)}</legend><div class="chips" data-list="brand"></div></fieldset>
<fieldset data-step="model" hidden><legend><span class="n">3</span>${esc(t.sM)}</legend><div class="chips" data-list="model"></div></fieldset>
<fieldset data-step="fix" hidden><legend><span class="n" data-fixn>3</span>${esc(t.s3)}</legend><div class="chips" data-list="fix"></div></fieldset>
<div class="picker__sum" aria-live="polite">
<h3>${esc(t.sumH)}</h3>
<p data-summary>${esc(t.none)}</p>
<div class="actions"><a class="btn btn--primary" data-wa href="${WA}">${icon('chat', 20)}<span>${esc(t.sendWa)}</span></a><a class="btn btn--secondary" href="${TEL}">${icon('call', 20)}<span>${esc(t.call)}</span></a></div>
</div>
</div>
</div>
</section>`;
};

const pickerData = (lang) => {
  const t = DATA.T[lang];
  return { L: L(lang), phone: DATA.phone, fix: DATA.fix, devices: DATA.devices, t: { none: t.none, hi: t.hi, lD: t.lD, lB: t.lB, lM: t.lM, lF: t.lF } };
};

// ---------- JSON-LD ----------
const business = (lang) => {
  const t = DATA.T[lang];
  const offers = t.rows.map((x) => { const m = String(x.b).match(/CHF\s*(\d+(?:[.,]\d+)?)/i); return m ? { '@type': 'Offer', name: x.a, priceCurrency: 'CHF', price: m[1].replace(',', '.') } : null; }).filter(Boolean);
  return {
    '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': SITE + '/#business', name: 'FixPoint', url: SITE + '/',
    description: t.dHome, telephone: '+' + num, email: 'info@fixpoint.li', image: SITE + OG.src, logo: SITE + '/icon-512.png',
    address: { '@type': 'PostalAddress', addressLocality: 'Eschen', addressCountry: 'LI' },
    areaServed: DATA.places.map((n) => ({ '@type': 'Place', name: placeName(n) + ', ' + COUNTRY[country(n)] })),
    knowsLanguage: ['de', 'en'],
    hasOfferCatalog: { '@type': 'OfferCatalog', name: t.priceH, itemListElement: offers },
  };
};
const crumbsLd = (lang, key, name) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [{ '@type': 'ListItem', position: 1, name: DATA.T[lang].home, item: abs(homeUrl(lang)) }, { '@type': 'ListItem', position: 2, name, item: abs(PAGES[key][lang]) }],
});

// ---------- pages ----------
function home(lang) {
  const t = DATA.T[lang];
  const words = String(t.h1a).trim().split(/\s+/);
  const verb = words.pop();
  const lead = t.rows.slice(0, 2);
  // brands for the moving strip, from the picker's device list
  const brands = [];
  Object.entries(DATA.devices).forEach(([d, x]) => Object.keys(x.b).forEach((b) => { if (!/andere|other/i.test(b) && !brands.some((y) => y[0] === b)) brands.push([b, d]); }));
  // the services list opens row by row as it scrolls through the middle of the screen
  const SVC_ICON = ['phone', 'phone', 'phone', 'phone', 'phone', 'laptop', 'pc', 'pc', 'laptop', 'laptop', 'pc'];
  const svc = t.svc.map((x, i) => `<li class="acc"><a class="acc__head" href="${svcHref(lang, i)}"><span class="acc__n">${String(i + 1).padStart(2, '0')}</span><span class="acc__t">${esc(x.a)}</span><span class="acc__arrow" aria-hidden="true">↗</span></a><div class="acc__body"><div><span class="acc__ic" aria-hidden="true">${icon(SVC_ICON[i] || 'phone', 28)}</span><p>${esc(x.b)}</p></div></div></li>`).join('');
  const li = placesIn('LI'), ch = DATA.places.filter((x) => country(x) !== 'LI');
  const body = `<section class="hero" aria-labelledby="hero-h">
<div class="hero__bg blueprint" aria-hidden="true"></div>
<div class="container hero__grid">
<div class="hero__content">
<h1 id="hero-h"><span class="hero__kicker">${esc(t.h1k)}</span> ${esc(words.join(' '))} <span class="verb">${esc(verb)}</span><br>${esc(t.h1b)}</h1>
<p class="lead">${esc(t.heroLine)}</p>
<div class="actions"><a class="btn btn--primary" href="#geraet">${esc(t.heroA)}</a><a class="btn btn--secondary" href="${TEL}">${icon('call', 20)}<span>${esc(t.heroB)}</span></a></div>
${lead.length ? `<dl class="readouts">${lead.map((x) => `<div><dt>${esc(x.a)}</dt><dd>${esc(x.b)}</dd></div>`).join('')}</dl>` : ''}
</div>
<div class="hero__visual" aria-hidden="true"><div class="hero__float">${deviceCore('phone', 'device--hero')}</div><div class="glass"><span class="glass__dot"></span><span><b>${esc(t.glassK)}</b>${esc(t.glassV)}</span></div></div>
</div>
</section>

<section class="mq" aria-label="${esc(t.mqL)}">
<div class="mq__track">${[0, 1].map((k) => `<ul class="mq__list"${k ? ' aria-hidden="true"' : ''}>${brands.map(([b, d]) => `<li>${icon(d, 18)}<span>${esc(b)}</span></li>`).join('')}</ul>`).join('')}</div>
</section>

<section class="section section--s intro" aria-labelledby="intro-h">
<div class="container">
<h2 id="intro-h">${esc(t.introH)}</h2>
<ul class="intro__grid">${t.intro.map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ul>
</div>
</section>

<section class="td" id="ablauf" aria-labelledby="td-h">
<div class="container">
<div class="td__head"><h2 id="td-h">${esc(t.stepsH)}</h2><p class="lead">${esc(t.tdP)}</p></div>
<div class="td__grid">
<ol class="td__steps">${t.steps.map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ol>
${device('phone', lang === 'de' ? 'Explosionszeichnung eines Smartphones: Rückseite, Akku, Platine, Kamera, Rahmen, Display und Glas. Beim Scrollen öffnet es sich, das Display wird getauscht und es schliesst sich wieder.' : 'Exploded diagram of a smartphone: back, battery, board, camera, frame, screen and glass. As you scroll it opens, the screen is replaced and it closes again.')}
</div>
</div>
</section>

${picker(lang)}

<section class="section svc-idx" id="leistungen" aria-labelledby="svc-h">
<div class="container split-head">
<h2 id="svc-h">${esc(t.svcH)}</h2>
<a class="more" href="${PAGES.svc[lang]}">${esc(t.moreSvc)}</a>
</div>
<div class="container"><ol class="accs" data-accs>${svc}</ol></div>
</section>


<section class="section section--l rates" id="preise" aria-labelledby="price-h">
<div class="container rates__grid">
<div class="rates__head"><h2 id="price-h">${esc(t.priceH)}</h2><p class="lead">${esc(t.priceP)}</p><a class="more" href="${PAGES.price[lang]}">${esc(t.morePrice)}</a></div>
<table class="rate"><tbody>${priceRows(t.rows.slice(0, 6), lang)}</tbody></table>
</div>
</section>

<section class="section section--s region" aria-labelledby="area-h">
<div class="container region__grid">
<div><h2 id="area-h">${esc(t.areaH)}</h2><a class="more" href="${PAGES.area[lang]}">${esc(t.moreArea)}</a></div>
<p class="places">${li.map((x) => `<span>${esc(x)}</span>`).join('')}${ch.map((x) => `<span class="places__ch">${esc(x)}</span>`).join('')}</p>
</div>
</section>

${closeBand(lang)}`;
  return page({ lang, key: 'home', title: t.tHome, desc: t.dHome, ld: [business(lang), { '@context': 'https://schema.org', '@type': 'WebSite', name: 'FixPoint', url: SITE + '/', inLanguage: lang }], body, data: pickerData(lang) });
}

function services(lang) {
  const t = DATA.T[lang], l = L(lang);
  const devs = Object.values(DATA.devices).map((d) => `<div class="devs__col"><h3>${esc(d.l[l])}</h3><dl>${Object.entries(d.b).map(([b, ms]) => `<div><dt>${esc(b)}</dt>${ms.length ? `<dd>${ms.map((m) => esc(l ? m.replace('Serie', 'series') : m)).join(', ')}</dd>` : ''}</div>`).join('')}</dl></div>`).join('');
  const body = `${banner(lang, 'svc', t.h1Svc, t.sub, t.nav1)}

<section class="td td--laptop" aria-label="${esc(t.svcH)}">
<div class="container">
<div class="td__grid">
<ol class="td__steps td__steps--plain">${t.svc.map((x, i) => `<li id="svc-${i + 1}"><h2 class="h-item">${SVC_PAGE[i] ? `<a href="${svcHref(lang, i)}">${esc(x.a)}</a>` : esc(x.a)}</h2><p>${esc(x.b)}</p></li>`).join('')}</ol>
${device('laptop', lang === 'de' ? 'Explosionszeichnung eines Laptops: Gehäuse, Akku, Platine mit RAM und SSD, Lüfter, Tastatur und Display.' : 'Exploded diagram of a laptop: case, battery, board with RAM and SSD, fan, keyboard and screen.')}
</div>
</div>
</section>

<section class="section band bens" aria-labelledby="ben-h">
<div class="container">
<h2 id="ben-h">${esc(t.benH)}</h2>
<ul class="bens__grid">${t.bens.map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ul>
</div>
</section>

<section class="section devs" aria-labelledby="dev-h">
<div class="container">
<div class="split-head"><h2 id="dev-h">${esc(t.devH)}</h2><p class="lead">${esc(t.devP)}</p></div>
<div class="devs__grid">${devs}</div>
</div>
</section>

${closeBand(lang)}`;
  return page({ lang, key: 'svc', title: t.tSvc, desc: t.dSvc, ld: [crumbsLd(lang, 'svc', t.nav1)], body });
}

function prices(lang) {
  const t = DATA.T[lang];
  const body = `${banner(lang, 'price', t.h1Price, t.priceP, t.nav3)}

<section class="section section--s">
<div class="container">
<table class="rate rate--full">
<caption class="visually-hidden">${esc(t.priceH)}</caption>
<tbody>${priceRows(t.rows, lang)}</tbody>
</table>
<p class="rate__note">${esc(t.priceNote)}</p>
</div>
</section>

<section class="section band steps" aria-labelledby="steps-h">
<div class="container">
<h2 id="steps-h">${esc(t.stepsH)}</h2>
<ol class="steps__row">${t.steps.map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ol>
</div>
</section>

${closeBand(lang)}`;
  return page({ lang, key: 'price', title: t.tPrice, desc: t.dPrice, ld: [crumbsLd(lang, 'price', t.nav3), business(lang)], body });
}

function area(lang) {
  const t = DATA.T[lang];
  const li = placesIn('LI'), ch = placesIn('CH'), at = placesIn('AT');
  const travel = t.rows.filter((x) => /anfahrt|hausbesuch|travel|home visit|fernhilfe|remote/i.test(x.a));
  const body = `${banner(lang, 'area', t.h1Area, t.areaP, t.nav4)}

<section class="section section--s">
<div class="container where">
<div class="where__lists">
<div><h2 class="h-item">${esc(t.areaLI)}</h2><ul class="where__list">${li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
${ch.length ? `<div><h2 class="h-item">${esc(t.areaCH)}</h2><ul class="where__list">${ch.map((x) => `<li>${esc(placeName(x))}</li>`).join('')}</ul></div>` : ''}
${at.length ? `<div><h2 class="h-item">${esc(t.areaAT)}</h2><ul class="where__list">${at.map((x) => `<li>${esc(placeName(x))}</li>`).join('')}</ul></div>` : ''}
</div>
</div>
</section>

<section class="section section--s towns" aria-labelledby="towns-h">
<div class="container">
<h2 id="towns-h">${esc(t.townsH)}</h2>
<ul class="intro__grid towns__grid">${t.towns.map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ul>
</div>
</section>

${regions(lang)}

${travel.length ? `<section class="section band" aria-labelledby="travel-h">
<div class="container rates__grid">
<div class="rates__head"><h2 id="travel-h">${esc(t.nav3)}</h2><a class="more" href="${PAGES.price[lang]}">${esc(t.morePrice)}</a></div>
<table class="rate"><tbody>${priceRows(travel, lang)}</tbody></table>
</div>
</section>` : ''}

${closeBand(lang)}`;
  return page({ lang, key: 'area', title: t.tArea, desc: t.dArea, ld: [crumbsLd(lang, 'area', t.nav4), business(lang)], body });
}

// Local pages: one per region outside Liechtenstein, so a search for "Handy Reparatur Feldkirch"
// or "Laptop Reparatur Buchs" finds a page about exactly that. Texts are fk* / bs* in content.json.
const regions = (lang, withLI = false) => {
  const t = DATA.T[lang];
  const cards = (withLI ? [['area', 'LI', t.areaLI]] : []).concat([['fk', 'AT', t.fkName], ['bs', 'CH', t.bsName]]);
  return `<section class="section section--s" aria-labelledby="reg-h">
<div class="container">
<h2 id="reg-h">${esc(t.locH)}</h2>
<ul class="regs${withLI ? ' regs--3' : ''}">${cards.map(([k, c, name]) => `<li><a href="${PAGES[k][lang]}"><span class="regs__t">${esc(name)}</span><span class="regs__p">${esc(placesIn(c).map(placeName).join(' · '))}</span><span class="regs__a" aria-hidden="true">↗</span></a></li>`).join('')}</ul>
</div>
</section>`;
};
function local(key, cc) {
  return (lang) => {
    const t = DATA.T[lang], k = (n) => t[key + n];
    const towns = placesIn(cc);
    const travel = t.rows.filter((x) => (cc === 'AT' ? /feldkirch|vorarlberg/i : /sargans|buchs/i).test(x.a));
    const svc = t.svc.map((x, i) => `<li><a href="${svcHref(lang, i)}">${esc(x.a)}</a></li>`).join('');
    const body = `${banner(lang, key, k('H1'), k('P'), k('Name'))}

<section class="section section--s intro" aria-labelledby="why-h">
<div class="container">
<h2 id="why-h">${esc(k('WhyH'))}</h2>
<ul class="intro__grid">${k('Why').map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ul>
</div>
</section>

<section class="section section--s" aria-labelledby="towns-h">
<div class="container where">
<h2 id="towns-h" class="h-item">${esc(k('TownsH'))}</h2>
<ul class="where__list">${towns.map((x) => `<li>${esc(placeName(x))}</li>`).join('')}</ul>
</div>
</section>

<section class="section svc-idx" aria-labelledby="svc-h">
<div class="container split-head">
<h2 id="svc-h">${esc(t.svcH)}</h2>
<a class="more" href="${PAGES.svc[lang]}">${esc(t.moreSvc)}</a>
</div>
<div class="container"><ol class="idx">${svc}</ol></div>
</section>

${travel.length ? `<section class="section band" aria-labelledby="travel-h">
<div class="container rates__grid">
<div class="rates__head"><h2 id="travel-h">${esc(t.nav3)}</h2><a class="more" href="${PAGES.price[lang]}">${esc(t.morePrice)}</a></div>
<table class="rate"><tbody>${priceRows(t.rows.filter((x) => /diagnos/i.test(x.a)).concat(travel), lang)}</tbody></table>
</div>
</section>` : ''}

<section class="section section--s" aria-labelledby="lfaq-h">
<div class="container">
<h2 id="lfaq-h">${esc(t.nav5)}</h2>
<dl class="qa">${k('Faq').map((x) => `<div><dt>${esc(x.a)}</dt><dd>${esc(x.b)}</dd></div>`).join('')}</dl>
</div>
</section>

${closeBand(lang)}`;
    const svcLd = {
      '@context': 'https://schema.org', '@type': 'Service', name: k('H1'), serviceType: lang === 'de' ? 'Handy-, Laptop- und PC-Reparatur' : 'Phone, laptop and PC repair',
      provider: { '@id': SITE + '/#business' }, url: abs(PAGES[key][lang]),
      areaServed: towns.map((n) => ({ '@type': 'Place', name: placeName(n) + ', ' + COUNTRY[cc] })),
    };
    const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: k('Faq').map((x) => ({ '@type': 'Question', name: x.a, acceptedAnswer: { '@type': 'Answer', text: x.b } })) };
    return page({ lang, key, title: k('T'), desc: k('D'), ld: [crumbsLd(lang, key, k('Name')), business(lang), svcLd, faqLd], body });
  };
}

// Device pages: "iPhone Reparatur", "Laptop Reparatur", "PC Reparatur" are among the most searched terms,
// so each gets its own page. Texts are ip* / lt* / pc* in content.json; price rows are picked by name.
function device_page(key, rowRe) {
  return (lang) => {
    const t = DATA.T[lang], k = (n) => t[key + n];
    const rows = t.rows.filter((x) => /diagnos|hausbesuch|home visit/i.test(x.a) || rowRe.test(x.a));
    const body = `${banner(lang, key, k('H1'), k('P'), k('Name'))}

<section class="section section--s intro" aria-labelledby="why-h">
<div class="container">
<h2 id="why-h">${esc(k('WhyH'))}</h2>
<ul class="intro__grid">${k('Why').map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ul>
</div>
</section>

<section class="section section--s towns" aria-labelledby="list-h">
<div class="container">
<h2 id="list-h">${esc(k('ListH'))}</h2>
<ul class="intro__grid towns__grid">${k('List').map((x) => `<li><h3>${esc(x.a)}</h3><p>${esc(x.b)}</p></li>`).join('')}</ul>
</div>
</section>

<section class="section band" aria-labelledby="dprice-h">
<div class="container rates__grid">
<div class="rates__head"><h2 id="dprice-h">${esc(t.nav3)}</h2><a class="more" href="${PAGES.price[lang]}">${esc(t.morePrice)}</a></div>
<table class="rate"><tbody>${priceRows(rows, lang)}</tbody></table>
</div>
</section>

${regions(lang, true)}

<section class="section section--s" aria-labelledby="dfaq-h">
<div class="container">
<h2 id="dfaq-h">${esc(t.nav5)}</h2>
<dl class="qa">${k('Faq').map((x) => `<div><dt>${esc(x.a)}</dt><dd>${esc(x.b)}</dd></div>`).join('')}</dl>
</div>
</section>

${closeBand(lang)}`;
    const svcLd = {
      '@context': 'https://schema.org', '@type': 'Service', name: k('Name'), serviceType: k('Name'), description: k('D'),
      provider: { '@id': SITE + '/#business' }, url: abs(PAGES[key][lang]),
      areaServed: DATA.places.map((n) => ({ '@type': 'Place', name: placeName(n) + ', ' + COUNTRY[country(n)] })),
    };
    const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: k('Faq').map((x) => ({ '@type': 'Question', name: x.a, acceptedAnswer: { '@type': 'Answer', text: x.b } })) };
    return page({ lang, key, title: k('T'), desc: k('D'), ld: [crumbsLd(lang, key, k('Name')), business(lang), svcLd, faqLd], body });
  };
}

function faq(lang) {
  const t = DATA.T[lang];
  const body = `${banner(lang, 'faq', t.h1Faq, '', t.nav5)}

<section class="section section--s">
<div class="container">
<dl class="qa">${t.faq.map((x) => `<div><dt>${esc(x.a)}</dt><dd>${esc(x.b)}</dd></div>`).join('')}</dl>
</div>
</section>

${closeBand(lang)}`;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map((x) => ({ '@type': 'Question', name: x.a, acceptedAnswer: { '@type': 'Answer', text: x.b } })) };
  return page({ lang, key: 'faq', title: t.tFaq, desc: t.dFaq, ld: [crumbsLd(lang, 'faq', t.nav5), faqLd], body });
}

// ---------- assets ----------
function css() {
  // Inline the @imports so the browser loads one stylesheet.
  return r('src/styles/site.css').replace(/@import url\("\.\/([\w.-]+)"\);\n?/g, (m, f) => r('src/styles/' + f) + '\n');
}
function sitemap() {
  const urls = Object.keys(PAGES).flatMap((k) => LANGS.map((lang) => `  <url>
    <loc>${abs(PAGES[k][lang])}</loc>
    <lastmod>${TODAY}</lastmod>
    <xhtml:link rel="alternate" hreflang="de" href="${abs(PAGES[k].de)}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${abs(PAGES[k].en)}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(PAGES[k].de)}"/>
  </url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
}
const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${SITE}/sitemap.xml
`;
// The legal pages keep their words; only their look follows the site.
const legal = (html) => html.replace(/<style>[\s\S]*?<\/style>/, ICONS + '<link rel="stylesheet" href="/assets/site.css">').replace('<body>', '<body class="p-legal">');

// ---------- write ----------
const FONTS = [
  ['space-grotesk', 'space-grotesk-latin-700-normal.woff2'],
  ['space-grotesk', 'space-grotesk-latin-500-normal.woff2'],
  ['geist', 'geist-latin-400-normal.woff2'],
  ['geist', 'geist-latin-500-normal.woff2'],
  ['jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff2'],
  ['jetbrains-mono', 'jetbrains-mono-latin-500-normal.woff2'],
];
const BUILDERS = { home, svc: services, price: prices, area, faq, fk: local('fk', 'AT'), bs: local('bs', 'CH'),
  ip: device_page('ip', /display|akku|screen|battery|daten|data/i),
  lt: device_page('lt', /viren|virus|windows|ssd|daten|data/i),
  pc: device_page('pc', /viren|virus|windows|ssd|daten|data/i) };
const out = (f, s) => { const full = p('dist', f); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, s); };

fs.rmSync(p('dist'), { recursive: true, force: true });
fs.mkdirSync(p('dist'));
if (fs.existsSync(p('public'))) fs.cpSync(p('public'), p('dist'), { recursive: true });
for (const [pkg, f] of FONTS) {
  const src = p('node_modules/@fontsource', pkg, 'files', f);
  if (!fs.existsSync(src)) { console.error('Missing font ' + f + ': run npm install'); process.exit(1); }
  out('fonts/' + f, fs.readFileSync(src));
}
out('assets/site.css', css());
out('assets/site.js', r('src/scripts/site.js') + '\n' + r('src/scripts/fx.js') + '\n' + r('src/scripts/motion.js'));
let count = 0;
for (const k of Object.keys(PAGES)) for (const lang of LANGS) {
  const html = BUILDERS[k](lang);
  if (html.includes('undefined') || html.includes('{{')) throw new Error('Pre-render failed on ' + PAGES[k][lang] + ': check content.json for a missing text');
  out(fileFor(PAGES[k][lang]), html); count++;
}
for (const f of ['impressum.html', 'datenschutz.html']) if (fs.existsSync(p('public', f))) out(f, legal(r('public/' + f)));
out('sitemap.xml', sitemap());
out('robots.txt', robots);
out('content.json', JSON.stringify(DATA));
console.log('Built dist/ (' + count + ' pages, DE and EN)');
