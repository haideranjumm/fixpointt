// Tells Bing and other IndexNow search engines (Yandex, Seznam, Naver...) that the site's pages changed.
// Run by .github/workflows/indexnow.yml after each production deploy on Vercel; Google does not use IndexNow.
// It sends every URL in the live sitemap. The key is the public/<key>.txt file (32 hex characters).
import fs from 'node:fs';
import path from 'node:path';

const SITE = (process.env.SITE || 'https://fixpoint.li').replace(/\/$/, '');
const DRY = process.argv.includes('--dry-run');
const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'public');
const keyFile = fs.readdirSync(dir).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('No IndexNow key file (32 hex characters .txt) in public/');
const key = keyFile.slice(0, -4);

const get = async (url) => {
  const res = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
};

// The key file must be live first, or the search engines reject the submission.
const live = (await get(`${SITE}/${keyFile}`)).trim();
if (live !== key) throw new Error(`${SITE}/${keyFile} does not contain the key`);

const urlList = [...(await get(`${SITE}/sitemap.xml`)).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
if (!urlList.length) throw new Error('The sitemap lists no URLs');
const host = new URL(urlList[0]).host;
const body = { host, key, keyLocation: `https://${host}/${keyFile}`, urlList };
console.log(`${urlList.length} URLs for ${host}`);
if (DRY) { console.log(JSON.stringify(body, null, 2)); process.exit(0); }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
});
console.log(`IndexNow answered ${res.status} ${await res.text()}`.trim());
// 200 and 202 mean accepted; anything else fails the workflow so it shows up in GitHub.
if (res.status !== 200 && res.status !== 202) process.exit(1);
