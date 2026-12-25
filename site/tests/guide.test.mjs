// The Guide menu at the top right of each tool's title, and the sections it opens below the tool
// (About this tool, How to use it, Questions, More tools):
//  - every tool page has the menu with four choices, all sections closed, their text in the HTML,
//  - a choice opens its section below the tool (and scrolls to it, clear of the sticky header),
//    closing any other; the section's × closes it,
//  - the menu works by keyboard, closes on Escape and on a click elsewhere,
//  - a link to #questions (or to anything inside a section) opens it,
//  - find-in-page reveals folded text (beforematch), where the browser supports it.
// Run after `npm run build`. Usage: node tests/guide.test.mjs   (SIT_BROWSER=firefox|webkit too)
import { chromium, firefox, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const ENGINE = process.env.SIT_BROWSER || 'chromium';
const PORT = 4331;
const BASE = `http://localhost:${PORT}`;
const PANELS = ['about', 'how-to-use', 'questions', 'more-tools'];
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} [${ENGINE}] ${name}${ok ? '' : `\n   ${detail}`}`);
  if (!ok) failed++;
};

// Static: every tool page, straight from the build.
const dist = new URL('../dist/', import.meta.url);
const slugs = readdirSync(dist).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
const bad = [];
for (const s of slugs) {
  const html = readFileSync(new URL(`${s}/index.html`, dist), 'utf8');
  const tabs = [...html.matchAll(/<a href="#([a-z-]+)" data-panel="\1">/g)].map((m) => m[1]);
  const folded = PANELS.every((id) => new RegExp(`<section id="${id}"[^>]*hidden="until-found"`).test(html));
  const text = (id) => (html.split(`<section id="${id}"`)[1] || '').split('</section>')[0].replace(/<[^>]+>/g, '').trim().length;
  if (tabs.join() !== PANELS.join() || !folded || PANELS.some((id) => text(id) < 40) || !/class="guide-btn"[^>]*aria-expanded="false"/.test(html)) bad.push(s);
}
check(`all ${slugs.length} tool pages: a Guide menu with four choices, sections closed, their text in the HTML`, bad.length === 0, bad.join(', '));

const server = spawn('npx', ['astro', 'preview', '--ignore-lock', '--port', String(PORT)], { stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); break; } catch { await sleep(200); } }
  const browser = await { chromium, firefox, webkit }[ENGINE].launch();
  const page = await browser.newPage();
  const errors = [];
  // WebKit reports "ResizeObserver loop completed with undelivered notifications" when the page
  // resizes the tool frame just before the frame's next redraw: the size is delivered a frame later.
  // It is a browser notice, not a failure, and depends on timing; every other error still counts.
  page.on('pageerror', (e) => { if (!/^ResizeObserver loop/.test(e.message)) errors.push(e.message); });
  const open = () => page.evaluate((ids) => ids.filter((id) => !document.getElementById(id).hasAttribute('hidden')), PANELS);
  const menuOpen = () => page.evaluate(() => !document.getElementById('guide-list').hidden);
  const choose = async (id) => { await page.click('.guide-btn'); await page.click(`.guide-list a[data-panel=${id}]`); };
  // The section's top is on screen, below the sticky header (and the phone's tool strip).
  const inView = (id) => page.evaluate((id) => {
    const covered = Math.max(0, ...[...document.querySelectorAll('header.top, .strip')]
      .map((b) => (getComputedStyle(b).position === 'sticky' && getComputedStyle(b).display !== 'none' ? b.getBoundingClientRect().bottom : 0)));
    const top = document.getElementById(id).getBoundingClientRect().top;
    return top >= covered && top < innerHeight / 2 ? true : JSON.stringify({ covered, top });
  }, id);

  await page.goto(`${BASE}/merge-pdf/`);
  check('nothing open at first, menu closed', (await open()).length === 0 && !(await menuOpen()), `${await open()}`);
  const closedHeight = await page.$eval('.guide', (g) => g.getBoundingClientRect().height);
  check('closed sections take no space', closedHeight < 2, `${closedHeight}px`);
  const pos = await page.evaluate(() => { const b = document.querySelector('.guide-btn').getBoundingClientRect(); const h = document.querySelector('h1').getBoundingClientRect(); return { b, h }; });
  check('the Guide button sits at the top right, level with the title', pos.b.right > pos.h.right - 1 && Math.abs(pos.b.top - pos.h.top) < 40, JSON.stringify(pos));

  await page.click('.guide-btn');
  check('the Guide button opens the menu', await menuOpen());
  await page.click('h1');
  check('a click elsewhere closes the menu', !(await menuOpen()));

  for (const [label, size] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 375, height: 740 }]]) {
    await page.setViewportSize(size);
    await page.goto(`${BASE}/merge-pdf/`);
    await choose('about');
    check(`${label}: About opens below the tool, menu closes`, (await open()).join() === 'about' && !(await menuOpen()), `${await open()}`);
    check(`${label}: and is scrolled into view, clear of the sticky bars`, (await inView('about')) === true, String(await inView('about')));
    check(`${label}: About text is visible`, await page.locator('#about p').first().isVisible());
    await page.click('#about .guide-close');
    const back = await page.evaluate(() => { const r = document.querySelector('.guide-btn').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
    check(`${label}: × brings the Guide button back into view`, back);
  }
  await page.setViewportSize({ width: 1280, height: 800 });

  await choose('questions');
  check('Questions replaces About', (await open()).join() === 'questions', `${await open()}`);
  check('the menu marks the open section', await page.getAttribute('.guide-list a[data-panel=questions]', 'aria-current') === 'true');
  await page.click('#questions .guide-close');
  check('× closes the section', (await open()).length === 0, `${await open()}`);
  const back = await page.evaluate(() => { const r = document.querySelector('.guide-btn').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight ? true : JSON.stringify(r); });
  check('and brings the Guide button back into view, focused', back === true && await page.evaluate(() => document.activeElement?.classList.contains('guide-btn')), String(back));

  await choose('more-tools');
  check('More tools shows related tool cards', await page.locator('#more-tools .card').first().isVisible());

  // Keyboard: Enter opens the menu, arrows move, Enter chooses; Escape closes and returns focus.
  await page.goto(`${BASE}/merge-pdf/`);
  await page.focus('.guide-btn');
  await page.keyboard.press('ArrowDown');
  const first = await page.evaluate(() => document.activeElement?.dataset?.panel);
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => document.activeElement?.dataset?.panel);
  check('arrow keys move through the menu', first === 'about' && second === 'how-to-use', `${first} ${second}`);
  await page.keyboard.press('Enter');
  check('Enter on a choice opens it', (await open()).join() === 'how-to-use', `${await open()}`);
  await page.focus('.guide-btn');
  await page.keyboard.press('Enter');
  check('Enter on the Guide button opens the menu', await menuOpen());
  await page.keyboard.press('Escape');
  check('Escape closes the menu and returns to the button', !(await menuOpen()) && await page.evaluate(() => document.activeElement?.classList.contains('guide-btn')));

  for (const [label, size] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 375, height: 740 }]]) {
    await page.setViewportSize(size);
    await page.goto(`${BASE}/merge-pdf/#questions`);
    await page.waitForFunction(() => !document.getElementById('questions').hasAttribute('hidden'), null, { timeout: 3000 }).catch(() => {});
    // Judge once the page has settled: the tool frame has stopped growing (the same height for
    // half a second) and the section is in view, up to 10 s. On a busy machine the frame can grow
    // just before a check, a moment before the page scrolls the section back into view.
    const frameH = () => page.evaluate(() => document.querySelector('iframe[data-tool-frame]')?.offsetHeight);
    for (let i = 0, last = -1, sameFor = 0; i < 100; i++) {
      const h = await frameH();
      sameFor = h === last ? sameFor + 1 : 0;
      last = h;
      if (sameFor >= 5 && (await inView('questions')) === true) break;
      await sleep(100);
    }
    const state = () => page.evaluate(() => JSON.stringify({ scrollY: Math.round(scrollY), pageH: document.documentElement.scrollHeight, viewH: innerHeight, frameH: document.querySelector('iframe[data-tool-frame]')?.offsetHeight, hash: location.hash }));
    check(`${label}: a link to #questions opens it, in view`, (await open()).join() === 'questions' && (await inView('questions')) === true, `${await open()} ${await inView('questions')} ${await state()}`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => { location.hash = 'how-to-use'; });
  await page.waitForFunction(() => !document.getElementById('how-to-use').hasAttribute('hidden'), null, { timeout: 3000 }).catch(() => {});
  check('changing the link target opens that section', (await open()).join() === 'how-to-use', `${await open()}`);

  // Find-in-page fires beforematch on the folded section before revealing it (Chromium, Firefox).
  await page.goto(`${BASE}/merge-pdf/`);
  await page.evaluate(() => document.getElementById('how-to-use').dispatchEvent(new Event('beforematch')));
  check('find-in-page opens the section holding the match', (await open()).join() === 'how-to-use', `${await open()}`);

  // The site menu in the header (About, Privacy, Install as an app, Contact), on every kind of page.
  for (const path of ['/', '/pdf-tools/', '/merge-pdf/', '/about/']) {
    await page.goto(BASE + path);
    const smOpen = () => page.evaluate(() => !document.getElementById('site-menu-list').hidden);
    await page.click('.site-menu-btn');
    const links = await page.$$eval('#site-menu-list a', (as) => as.filter((a) => a.offsetParent).map((a) => a.getAttribute('href')));
    check(`site menu on ${path}: opens with About, Privacy, Install as an app, Contact`, (await smOpen()) && links.join() === '/about/,/privacy/,/about/#install,mailto:hello@stayintab.com?subject=StayInTab', links.join());
    await page.keyboard.press('Escape');
    check(`site menu on ${path}: Escape closes it`, !(await smOpen()));
  }
  await page.click('.site-menu-btn');
  check('site menu marks the page you are on', await page.getAttribute('#site-menu-list a[href="/about/"]', 'aria-current') === 'page');
  await page.click('h1');
  check('site menu closes on a click elsewhere', await page.evaluate(() => document.getElementById('site-menu-list').hidden));
  await page.goto(`${BASE}/merge-pdf/`);
  await page.click('.guide-btn');
  await page.click('.site-menu-btn');
  const both = await page.evaluate(() => [document.getElementById('site-menu-list').hidden, document.getElementById('guide-list').hidden]);
  check('opening the site menu closes the Guide menu', both[0] === false && both[1] === true, JSON.stringify(both));
  await page.keyboard.press('Escape');
  await page.click('.site-menu-btn');
  await Promise.all([page.waitForURL(`${BASE}/privacy/`), page.click('#site-menu-list a[href="/privacy/"]')]);
  check('Privacy in the site menu goes to the Privacy page', page.url() === `${BASE}/privacy/`);

  check('no script errors', errors.length === 0, errors.join('\n   '));
  await browser.close();
} finally {
  server.kill();
}
console.log(failed ? `[${ENGINE}] ${failed} failed` : `[${ENGINE}] all passed`);
process.exit(failed ? 1 : 0);
