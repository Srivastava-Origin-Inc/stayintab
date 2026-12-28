// Page experience checks that search engines measure: no layout jumps while a page loads.
// Chromium only: it is the browser that reports layout shifts (and Google measures with it).
//
// 1. Every tool page's frame starts at the height its tool settles at (catalog frameHeight). A frame
//    that grows or shrinks after load moves everything under it: the guide, the footer, the ads.
// 2. The home page, the group pages and the most used tools stay under a layout-shift budget.
//
// Fonts differ between machines (CI runs Linux), so the frame check allows a margin.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 4339; // its own: a preview server can outlive the test that started it
const BASE = `http://localhost:${PORT}`;
const dist = new URL('../dist/', import.meta.url);
const slugs = readdirSync(dist).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
// A frame may settle this far from its starting height: the larger of 60 px and 8%.
const allowed = (start) => Math.max(60, Math.round(start * 0.08));
// Google's "good" is under 0.1; this keeps a margin below it.
const CLS_BUDGET = 0.05;
const KEY_PAGES = ['', 'pdf-tools', 'image-tools', 'everyday-tools', 'developer-tools', 'calculators', 'payments-tools',
  'compress-pdf', 'merge-pdf', 'pdf-workspace', 'compress-image', 'passport-photo', 'qr-code-generator', 'word-counter', 'invoice-generator'];

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} [chromium] ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};

const server = spawn('npx', ['astro', 'preview', '--ignore-lock', '--port', String(PORT)], { stdio: 'ignore' });
try {
  let up = false;
  for (let i = 0; i < 150 && !up; i++) { try { await fetch(BASE); up = true; } catch { await sleep(200); } }
  if (!up) throw new Error(`the preview server did not start on port ${PORT}`);
  const browser = await chromium.launch();
  // A fixed time zone and language: the time zone converter, for one, shows different cities per zone.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Toronto', locale: 'en-US' });

  // Load a page and wait until its tool frame has kept the same height for a while.
  const settle = async (page, slug) => {
    // The starting height as served (the catalog's frameHeight): by the time the page has loaded,
    // the frame may already have reported its own height and replaced it.
    const html = await (await fetch(`${BASE}/${slug}/`)).text();
    const start = +((html.match(/<iframe[^>]*data-tool-frame[^>]*>/) || [''])[0].match(/height:(\d+)px/) || [])[1];
    if (!start) throw new Error('no starting height on the frame');
    await page.goto(`${BASE}/${slug}/`, { waitUntil: 'load' });
    const frame = page.locator('iframe[data-tool-frame]');
    let last = -1, same = 0, h = start;
    // Settled: the same height for 1.2 s while the tool says nothing is in progress (a status line
    // with "…", such as "Making the sample…" or "Compressing… large files take a few seconds", means
    // it is still working; slow machines take longer, so up to a minute).
    const tool = () => page.frames().find((f) => f.url().includes('/sandbox/'));
    for (let t = 0; t < 400 && same < 8; t++) {
      await sleep(150);
      h = await frame.evaluate((f) => f.offsetHeight);
      const busy = await tool()?.evaluate(() => [...document.querySelectorAll('.msg')].some((m) => m.textContent.includes('…'))).catch(() => false);
      same = h === last && !busy ? same + 1 : 0;
      last = h;
    }
    return { start, settled: h };
  };

  // 1. Frame heights, four pages at a time.
  const drift = [];
  const queue = [...slugs];
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await context.newPage();
    for (let slug; (slug = queue.shift()); ) {
      try {
        const { start, settled } = await settle(page, slug);
        if (Math.abs(settled - start) > allowed(start)) drift.push(`${slug}: starts at ${start}px, settles at ${settled}px (set frameHeight: ${settled})`);
      } catch (e) { drift.push(`${slug}: ${e.message.split('\n')[0]}`); }
    }
    await page.close();
  }));
  check(`tool frames start at the height they settle at (${slugs.length} pages)`, drift.length === 0, drift.join('\n   '));

  // 2. Layout shifts while each key page loads, with no input from the person.
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__cls = 0; window.__shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__cls += e.value;
        window.__shifts.push(`${e.value.toFixed(3)} ${(e.sources || []).map((s) => s.node?.nodeName + (s.node?.className ? '.' + String(s.node.className).split(' ')[0] : '')).join(',')}`);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const over = [];
  for (const slug of KEY_PAGES) {
    await page.goto(`${BASE}/${slug ? slug + '/' : ''}`, { waitUntil: 'load' });
    await sleep(3000); // the frame reports its height and fonts finish loading in this time
    const { cls, shifts } = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));
    if (cls > CLS_BUDGET) over.push(`/${slug}: ${cls.toFixed(3)} (${shifts.join('; ')})`);
  }
  check(`key pages shift less than ${CLS_BUDGET} while loading (${KEY_PAGES.length} pages)`, over.length === 0, over.join('\n   '));

  await browser.close();
} finally {
  server.kill();
}
console.log(failed ? `[chromium] ${failed} failed` : '[chromium] all passed');
process.exit(failed ? 1 : 0);
