#!/usr/bin/env node
// Before a deploy: which pages changed, compared with the live site? Writes <lastmod> dates into
// the built sitemap (today for changed or new pages, the live sitemap's date for the rest) and
// prints the changed URLs, one per line, for IndexNow (scripts/indexnow.mjs).
//
//   node scripts/sitemap-dates.mjs site/dist https://stayintab.com > changed.txt
//
// A page counts as changed when its title, description or main text differs. Markup, build ids,
// and what Cloudflare rewrites at the edge (scripts, hidden email addresses) are ignored, so a
// redeploy of the same content changes nothing, and dates stay meaningful to search engines.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Drops each element marked data-chrome, with what it holds: wording shared by every page (the
 *  Guide menu, the frame's notes), so rewording it does not date every page as changed. */
export const dropChrome = (html) => {
  let out = html;
  for (let at; (at = out.search(/<[a-z][a-z0-9]*\b[^>]*\sdata-chrome\b/i)) >= 0; ) {
    const tag = out.slice(at + 1).match(/^[a-z][a-z0-9]*/i)[0];
    const re = new RegExp(`<${tag}\\b|</${tag}\\s*>`, 'gi');
    re.lastIndex = at + 1;
    let depth = 1, end = -1;
    for (let m; depth > 0 && (m = re.exec(out)); ) {
      if (m[0][1] === '/') depth--; else depth++;
      if (depth === 0) end = m.index + m[0].length;
    }
    if (end < 0) break; // malformed: leave the rest as it is
    out = out.slice(0, at) + out.slice(end);
  }
  return out;
};

/** What a reader and a search engine see, without markup, shared wording or edge rewrites. */
export const essence = (html) => {
  const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const main = dropChrome((html.match(/<main[\s\S]*?<\/main>/) || [html])[0]);
  const text = main
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+|\[email(&#160;|&nbsp;| )protected\]/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${title}\n${desc}\n${text}`;
};

// Run as a script (not when a test imports essence and dropChrome).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
const [dist, base = 'https://stayintab.com'] = process.argv.slice(2);
if (!dist) { console.error('usage: sitemap-dates.mjs <dist> [site]'); process.exit(2); }
const SITE = base.replace(/\/+$/, '');
const today = new Date().toISOString().slice(0, 10);

const sitemapFile = ['sitemap-0.xml', 'sitemap.xml'].map((f) => join(dist, f)).find(existsSync);
if (!sitemapFile) { console.error('no sitemap in', dist); process.exit(1); }
const xml = readFileSync(sitemapFile, 'utf8');
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

// Dates the live sitemap already gives.
const known = new Map();
try {
  const live = await (await fetch(`${SITE}/${sitemapFile.endsWith('sitemap-0.xml') ? 'sitemap-0.xml' : 'sitemap.xml'}`)).text();
  for (const m of live.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?/g)) if (m[2]) known.set(m[1], m[2]);
} catch { /* first deploy, or the site is down: every page counts as changed */ }

const local = (loc) => {
  const path = new URL(loc).pathname;
  const f = join(dist, path, path.endsWith('/') ? 'index.html' : '');
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
};

const changed = [];
const dates = new Map();
const queue = [...locs];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let loc; (loc = queue.shift()); ) {
    const built = local(loc);
    let live = null;
    try {
      const r = await fetch(loc, { headers: { 'User-Agent': 'StayInTab deploy check' } });
      if (r.ok) live = await r.text();
    } catch { /* treat as changed */ }
    const same = built && live && essence(built) === essence(live);
    if (same && known.has(loc)) dates.set(loc, known.get(loc));
    else {
      dates.set(loc, today);
      if (!same) changed.push(loc);
    }
  }
}));

writeFileSync(sitemapFile, xml.replace(/<loc>([^<]+)<\/loc>/g, (m, loc) => `${m}<lastmod>${dates.get(loc) || today}</lastmod>`));
console.error(`${locs.length} pages in the sitemap; ${changed.length} changed since the live site`);
process.stdout.write(changed.sort().map((u) => u + '\n').join(''));
}
