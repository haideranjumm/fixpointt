# FixPoint website (fixpoint.li)





## Pages
German at `/`, `/leistungen`, `/preise`, `/einsatzgebiet`, `/fragen`; English at `/en`, `/en/services`, `/en/prices`, `/en/service-area`, `/en/faq`.
Every page has its own title, description, canonical link and hreflang links; `sitemap.xml` and `robots.txt` are generated on every build.

## Photos
The site uses no photos: the hero and the teardown are drawn in code (`PHONE_LAYERS` and `LAPTOP_LAYERS` in `build.js`). `public/og.png` is the share image Google, WhatsApp and Facebook show for links.

## One-time setup in Vercel (Project -> Settings -> Environment Variables)
- `ADMIN_PASSWORD` - a long, unique password (the admin page asks for it when saving)
- `GITHUB_TOKEN` - a fine-grained GitHub token for THIS repository only, permission "Contents: Read and write"
- `GITHUB_REPO` - your repository as `username/repository`
- `GITHUB_BRANCH` - optional, defaults to `main`
Then redeploy once so the variables apply.

## Files
- `content.json` - all data and texts (the admin edits this file; you can also edit it on GitHub)
- `build.js` - builds every page into `dist/` (run `npm run build` to check locally)
- `src/scripts/fx.js` - the background animation (flowing lines that move with scrolling)
- `src/styles/` - the design (`tokens.css` colours and type, `base.css`, `site.css`). `src/scripts/site.js` - the device picker and menu
- `public/` - legal pages, admin page, favicons and app icons, share image (og.png)
- `public/brand/` - the logo: wordmark for dark (`-light.svg`) and light (`-dark.svg`) backgrounds, and the square icon. Brand colours: graphite #16181D, chalk #F6F4EF, orange #FF5A1F. Fonts: Space Grotesk (headings), Geist (text), JetBrains Mono (numbers)
- `api/save.js` - the save function (checks the password, validates, commits to GitHub)

Keep the folder structure when uploading (drag the folders `api`, `src` and `public` into GitHub's upload page, plus the files in the root).

## Places and local pages

Places in `content.json` (and /admin, Areas) carry a country tag: no tag means Liechtenstein, `(CH)` Switzerland, `(AT)` Austria, for example `Sargans (CH)` or `Feldkirch (AT)`. The service area page lists them by country, and Google's business data names the country.

There are two local pages for searches outside Liechtenstein: `/reparatur-feldkirch` (Feldkirch and Vorarlberg) and `/reparatur-buchs-sargans` (Buchs SG and Sargans), each with an English version. Their texts are the `fk*` and `bs*` fields in /admin, All texts. Their town lists come from the places with `(AT)` or `(CH)`, and their travel price from the price row that names Feldkirch/Vorarlberg or Sargans/Buchs.

There are also three device pages for searches like "iPhone Reparatur Liechtenstein": `/iphone-reparatur`, `/laptop-reparatur` and `/pc-reparatur`, each with an English version. Their texts are the `ip*`, `lt*` and `pc*` fields in /admin, All texts. The first, sixth and seventh services on the home and services pages link to them.

## Other search engines (IndexNow)

After each production deploy on Vercel, the GitHub workflow `.github/workflows/indexnow.yml` runs `scripts/indexnow.mjs`. It sends every URL in the live sitemap to IndexNow, which passes them on to Bing (and so DuckDuckGo, Ecosia, Yahoo, ChatGPT search), Yandex, Seznam and Naver. Google does not use IndexNow; it reads the sitemap itself.

The key is the file `public/<32 hex characters>.txt`, served at `https://fixpoint.li/<key>.txt`. Keep it there: if it is removed, the search engines reject the pings. To check a run, open the repository on GitHub, Actions, IndexNow; it can also be started by hand there (Run workflow). To test without sending anything: `SITE=https://fixpoint.li node scripts/indexnow.mjs --dry-run`.
