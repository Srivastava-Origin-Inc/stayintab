// Checks the light/dark switch in a real browser:
//  - with no saved choice the page follows the OS colour scheme,
//  - a click flips the theme, saves it, and the sandboxed tool frame follows,
//  - the saved choice survives a reload and wins over the OS setting.
// Run after `npm run build`. Usage: node tests/theme.test.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 4329;
const BASE = `http://localhost:${PORT}`;
const LIGHT = 'rgb(255, 255, 255)';
const DARK = 'rgb(13, 17, 23)';
const FRAME_LIGHT = 'rgb(246, 247, 249)';
const FRAME_DARK = 'rgb(21, 26, 35)';

const server = spawn('npx', ['astro', 'preview', '--ignore-lock', '--port', String(PORT)], { stdio: 'ignore' });
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await sleep(200); } }
  const browser = await chromium.launch();
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // The page posts the theme to the frame, so give the message a moment to arrive.
  const frameBg = async (want) => {
    let got;
    for (let i = 0; i < 20; i++) {
      const frame = page.frames().find((f) => f.url().includes('/sandbox/'));
      got = await frame.evaluate(() => getComputedStyle(document.body).backgroundColor);
      if (got === want) break;
      await sleep(100);
    }
    return got;
  };

  await page.goto(`${BASE}/json-formatter/`);
  check('follows the OS (dark) with no saved choice', (await bg()) === DARK, `background ${await bg()}`);
  const label = await page.getAttribute('button.theme', 'aria-label');
  check('button offers the other theme', label === 'Switch to light theme', `label "${label}"`);

  await page.click('button.theme');
  check('click switches to light', (await bg()) === LIGHT, `background ${await bg()}`);
  check('choice is saved', (await page.evaluate(() => localStorage.getItem('theme'))) === 'light');
  const framed = await frameBg(FRAME_LIGHT);
  check('tool frame follows the page', framed === FRAME_LIGHT, `frame background ${framed}`);
  const color = await page.evaluate(() => [...document.querySelectorAll('meta[name=theme-color]')].map((m) => m.content));
  check('theme-color matches the choice', color.every((c) => c === '#ffffff'), color.join(', '));

  await page.reload();
  const early = await page.evaluate(() => document.documentElement.dataset.theme);
  check('saved choice applies on reload', early === 'light' && (await bg()) === LIGHT, `data-theme ${early}, background ${await bg()}`);
  const reframed = await frameBg(FRAME_LIGHT);
  check('tool frame gets the saved choice on reload', reframed === FRAME_LIGHT, `frame background ${reframed}`);

  await page.click('button.theme');
  check('click switches back to dark', (await bg()) === DARK, `background ${await bg()}`);
  const darkFrame = await frameBg(FRAME_DARK);
  check('tool frame follows back to dark', darkFrame === FRAME_DARK, `frame background ${darkFrame}`);
  await browser.close();
} finally {
  server.kill();
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
