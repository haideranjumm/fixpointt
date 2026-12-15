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

## Photos

`public/img/` holds photos in the public domain (CC0 or Public Domain Mark), found through Openverse, so no credit line is needed on the site. They are cropped to 4:3, toned slightly to the brand and saved as WebP at 640 and 960 px. Captions and alt texts are in `PHOTOS` in `build.js`. To replace one with your own photo, save it under the same names (`name-640.webp`, `name-960.webp`).

| File | Source | Licence |
|---|---|---|
| vaduz-castle | flickr.com/photos (Schloss Vaduz, by pom'.) id 31160728860 | Public Domain Mark |
| balzers | flickr.com/photos (Balzers, by crash71100) id 52115767411 | CC0 |
| laptop-repair | flickr.com/photos (Reading Repair Cafe, by karenblakeman) id 52174466611 | CC0 |
| phone-board-repair | flickr.com/photos (line_focus_itek3, by vijayingarsal) id 24729452326 | Public Domain Mark |
