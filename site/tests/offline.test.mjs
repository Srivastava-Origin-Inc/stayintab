// Installable and offline:
//  - the web app manifest is valid, and its icons exist at the sizes it names,
//  - the service worker takes over the site's pages, but never a tool frame,
//  - with the network off, a tool opened before still loads and works (frame included), the home
//    page loads, and a page never opened shows the offline page listing the tools kept here.
// Served by tests/serve-dist.mjs, with the production headers (the frames' offline copies depend
// on them). Run after `npm run build`. Usage: node tests/offline.test.mjs   (SIT_BROWSER=firefox too;
// Playwright's WebKit cannot take a page offline, so it skips there: check Safari by hand.)
import { chromium, firefox } from 'playwright';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { serveDist } from './serve-dist.mjs';

const ENGINE = process.env.SIT_BROWSER || 'chromium';
const engines = { chromium, firefox };
if (ENGINE === 'webkit') { console.log('SKIP [webkit] Playwright’s WebKit cannot take a page offline; check Safari by hand'); process.exit(0); }
if (!engines[ENGINE]) { console.error('SIT_BROWSER must be one of: chromium, firefox, webkit'); process.exit(2); }
const PORT = 4337;
const BASE = `http://localhost:${PORT}`;
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${ENGINE}] ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};

const dist = new URL('../dist/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', dist), 'utf8'));
check('manifest: name, start URL, standalone display', manifest.name && manifest.short_name && manifest.start_url === '/' && manifest.display === 'standalone');
const sizes = [];
for (const icon of manifest.icons) {
  const meta = await sharp(new URL('.' + icon.src, dist).pathname).metadata();
  sizes.push(`${meta.width}x${meta.height}` === icon.sizes ? null : `${icon.src} is ${meta.width}x${meta.height}, not ${icon.sizes}`);
}
check('manifest: every icon exists at the size it names, with a maskable one', sizes.every((s) => !s) && manifest.icons.some((i) => i.purpose === 'maskable') && manifest.icons.some((i) => i.sizes === '512x512'), sizes.filter(Boolean).join(', '));

const server = await serveDist(PORT);
try {
  const browser = await engines[ENGINE].launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Online: open each tool once, as a visitor arriving from a search result would. The first page
  // loads before the worker exists; the worker must keep it anyway.
  await page.goto(`${BASE}/json-formatter/`);
  await page.frame({ url: (u) => u.pathname.startsWith('/sandbox/') }).waitForSelector('#app > *', { timeout: 20000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  const kept = (path) => page.evaluate(async (p) => !!(await (await caches.open('stayintab')).match(p)), path);
  for (let i = 0; i < 50 && !(await kept('/json-formatter/')); i++) await page.waitForTimeout(100);
  check('the first page opened is kept for offline use, though it loaded before the worker', await kept('/json-formatter/'));
  const swSeen = [];
  page.on('requestfinished', async (r) => { if ((await r.response())?.fromServiceWorker()) swSeen.push(new URL(r.url()).pathname); });
  await page.goto(`${BASE}/merge-pdf/`);
  await page.frame({ url: (u) => u.pathname.startsWith('/sandbox/') }).waitForSelector('#app > *', { timeout: 20000 });
  check('the service worker controls the site’s pages', await page.evaluate(() => !!navigator.serviceWorker.controller));
  check('the service worker never answers for a tool frame', !swSeen.some((p) => p.startsWith('/sandbox/')), swSeen.filter((p) => p.startsWith('/sandbox/')).join(', '));
  check('the tool frame loads with the build id (?v=), as cached for a year', await page.evaluate(() => /\/sandbox\/merge-pdf\/\?v=\w+$/.test(document.querySelector('iframe[data-tool-frame]').src)));

  // Offline: the server stops, as when the connection drops. (Playwright's offline switch alone
  // does not cover the service worker's own requests in Firefox.)
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await ctx.setOffline(true);
  const off = await ctx.newPage();
  off.on('pageerror', (e) => errors.push(e.message));
  const failedLoads = [];
  off.on('requestfailed', (r) => { const u = new URL(r.url()); if (u.origin === BASE) failedLoads.push(u.pathname); });
  await off.goto(`${BASE}/json-formatter/`);
  const frame = off.frame({ url: (u) => u.pathname === '/sandbox/json-formatter/' });
  const works = frame && await frame.waitForFunction(() => document.body.innerText.includes('trailing comma'), null, { timeout: 15000 }).then(() => true, () => false);
  check('offline: a tool opened before loads and works, frame included', works, `failed loads: ${failedLoads.join(', ')}`);

  await off.goto(`${BASE}/`);
  check('offline: the home page loads', (await off.locator('h1').textContent())?.includes('StayInTab'));

  await off.goto(`${BASE}/hash-generator/`);
  await off.waitForSelector('#saved:not([hidden]), #none:not([hidden])');
  const listed = await off.$$eval('#saved-list a', (as) => as.map((a) => a.getAttribute('href')));
  check('offline: a page never opened shows the offline page', (await off.locator('h1').textContent()) === 'You are offline');
  check('offline: it lists the tools kept here', listed.join() === '/json-formatter/,/merge-pdf/', listed.join());

  check('no script errors', errors.length === 0, errors.join('\n   '));
  await browser.close();
} finally {
  if (server.listening) server.close();
}
console.log(failed ? `[${ENGINE}] ${failed} failed` : `[${ENGINE}] all passed`);
process.exit(failed ? 1 : 0);
