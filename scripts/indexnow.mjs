#!/usr/bin/env node
// After a deploy: tell search engines that use IndexNow (Bing, which ChatGPT search, Copilot and
// DuckDuckGo draw on, plus Yandex, Seznam and Naver) which pages changed, so they recrawl them in
// minutes rather than weeks. Only the changed pages, as IndexNow asks.
//
//   node scripts/indexnow.mjs changed.txt https://stayintab.com
//
// The key is the file site/public/<32 hex characters>.txt, whose content is the key itself; the
// site serves it at /<key>.txt, which proves the submission comes from the site's owner.
import { readFileSync, readdirSync } from 'node:fs';

const [list, base = 'https://stayintab.com'] = process.argv.slice(2);
const SITE = base.replace(/\/+$/, '');
const urls = (list ? readFileSync(list, 'utf8') : '').split('\n').map((s) => s.trim()).filter((u) => u.startsWith(SITE + '/'));
if (!urls.length) { console.log('IndexNow: no changed pages to submit'); process.exit(0); }

const pub = new URL('../site/public/', import.meta.url);
const keyFile = readdirSync(pub).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) { console.error('IndexNow: no key file in site/public'); process.exit(1); }
const key = readFileSync(new URL(keyFile, pub), 'utf8').trim();

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation: `${SITE}/${keyFile}`, urlList: urls.slice(0, 10000) }),
});
// 200 and 202 mean accepted. Anything else is reported, but a deploy does not fail over it.
console.log(`IndexNow: ${urls.length} page${urls.length === 1 ? '' : 's'} submitted, HTTP ${res.status}`);
if (!res.ok) console.log(await res.text().catch(() => ''));
