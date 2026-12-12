# FixPoint website (fixpoint.li)

## Editing the site
Open **https://fixpoint.li/admin**, enter the admin password, edit prices, areas, phone, devices/models or any text, and press Save.
Saving commits `content.json` to GitHub; Vercel rebuilds and the live site updates in about a minute.

Texts worth knowing in the admin's "All texts" tab:
- `h1a` / `h1b`: the big headline. The **last word of `h1a`** is the one shown in rose with the underline (keep it a verb, e.g. "reparieren").
- `tHome`, `dHome`, `tSvc`, `dSvc`, `tPrice`, `dPrice`, `tArea`, `dArea`, `tFaq`, `dFaq`: the Google title and description of each page. `dPrice` names prices, so update it when you change prices.
- The first two price rows also show in the hero (currently "Diagnose" and "Hausbesuch").

## Pages
German at `/`, `/leistungen`, `/preise`, `/einsatzgebiet`, `/fragen`; English at `/en`, `/en/services`, `/en/prices`, `/en/service-area`, `/en/faq`.
Every page has its own title, description, canonical link and hreflang links; `sitemap.xml` and `robots.txt` are generated on every build.

## Photos
`public/img/` holds stand-in photos from Wikimedia Commons (credited in the footer). To use your own, replace a file with one of the same name (landscape, about 1920 px wide), or change the paths in `build.js` under `PHOTOS` and remove the credit.

## One-time setup in Vercel (Project -> Settings -> Environment Variables)
- `ADMIN_PASSWORD` - a long, unique password (the admin page asks for it when saving)
- `GITHUB_TOKEN` - a fine-grained GitHub token for THIS repository only, permission "Contents: Read and write"
- `GITHUB_REPO` - your repository as `username/repository`
- `GITHUB_BRANCH` - optional, defaults to `main`
Then redeploy once so the variables apply.

## Files
- `content.json` - all data and texts (the admin edits this file; you can also edit it on GitHub)
- `build.js` - builds every page into `dist/` (run `npm run build` to check locally)
- `src/styles/` - the design (`tokens.css` colours and type, `base.css`, `site.css`). `src/scripts/site.js` - the device picker and menu
- `public/` - legal pages, admin page, favicon, photos
- `api/save.js` - the save function (checks the password, validates, commits to GitHub)

Keep the folder structure when uploading (drag the folders `api`, `src` and `public` into GitHub's upload page, plus the files in the root).
