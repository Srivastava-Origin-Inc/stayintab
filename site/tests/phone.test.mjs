// Every tool page at phone width (390 × 844, an iPhone 14):
//  - nothing makes the page or the tool frame scroll sideways,
//  - the tool strip's first link starts clear of the sticky All tools button, and the current
//    tool's link is in view beside it,
//  - the home page shows at most four tools per group (the rest are behind See all).
// Run after `npm run build`. Usage: node tests/phone.test.mjs   (SIT_BROWSER=firefox|webkit too)
import { chromium, firefox, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const ENGINE = process.env.SIT_BROWSER || 'chromium';
const engines = { chromium, firefox, webkit };
if (!engines[ENGINE]) { console.error(`SIT_BROWSER must be one of: ${Object.keys(engines).join(', ')}`); process.exit(2); }
const PORT = 4335;
const BASE = `http://localhost:${PORT}`;
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${ENGINE}] ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};

const dist = new URL('../dist/', import.meta.url);
const slugs = readdirSync(dist).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
const overflow = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;

const server = spawn('npx', ['astro', 'preview', '--ignore-lock', '--port', String(PORT)], { stdio: 'ignore' });
try {
  let up = false;
  for (let i = 0; i < 150 && !up; i++) { try { await fetch(BASE); up = true; } catch { await sleep(200); } }
  if (!up) throw new Error(`the preview server did not start on port ${PORT} (is another one running?)`);
  const browser = await engines[ENGINE].launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });

  const wide = [], strip = [];
  for (const slug of slugs) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/${slug}/`);
    const frame = page.frame({ url: (u) => u.pathname === `/sandbox/${slug}/` });
    await frame.waitForSelector('#app > *', { timeout: 20000 }).catch(() => {});
    await waitForFonts(page);
    const outer = await page.evaluate(overflow);
    const inner = await frame.evaluate(overflow);
    if (outer > 1 || inner > 1) wide.push(`${slug} (page +${outer}px, tool +${inner}px)`);
    const s = await page.evaluate(() => {
      const nav = document.querySelector('nav.strip');
      const btn = nav.querySelector('a.alltools').getBoundingClientRect();
      const cur = nav.querySelector('a.chip[aria-current]');
      const first = nav.querySelector('a.chip');
      const r = (cur || first).getBoundingClientRect();
      return { clear: r.left >= btn.right + 10, inView: r.right <= innerWidth + 1 };
    });
    if (!s.clear || !s.inView) strip.push(`${slug} ${JSON.stringify(s)}`);
    await page.close();
  }
  check(`all ${slugs.length} tool pages: no sideways scrolling on the page or in the tool`, wide.length === 0, wide.join('\n   '));
  check(`all ${slugs.length} tool pages: the current tool's link is in view, clear of All tools`, strip.length === 0, strip.join('\n   '));

  const home = await ctx.newPage();
  await home.goto(`${BASE}/`);
  const counts = await home.evaluate(() => [...document.querySelectorAll('.cards.group')].map((g) => [...g.children].filter((c) => c.offsetParent).length));
  check('home page: at most four tools a group, none empty', counts.length === 6 && counts.every((n) => n >= 1 && n <= 4), JSON.stringify(counts));
  check('home page: no sideways scrolling', (await home.evaluate(overflow)) <= 1);
  const others = ['/about/', '/privacy/', '/alternatives/', ...readdirSync(new URL('../dist/alternatives/', import.meta.url)).filter((d) => !d.includes('.')).map((d) => `/alternatives/${d}/`)];
  const wideOther = [];
  for (const path of others) {
    await home.goto(`${BASE}${path}`);
    await waitForFonts(home);
    const o = await home.evaluate(overflow);
    if (o > 1) wideOther.push(`${path} +${o}px`);
  }
  check(`about, privacy and ${others.length - 3} comparison pages: no sideways scrolling`, wideOther.length === 0, wideOther.join('\n   '));
  await browser.close();
} finally {
  server.kill();
}
console.log(failed ? `[${ENGINE}] ${failed} failed` : `[${ENGINE}] all passed`);
process.exit(failed ? 1 : 0);

// The strip is placed once the web fonts are in; wait for that too.
async function waitForFonts(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(50);
}
