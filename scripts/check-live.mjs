#!/usr/bin/env node
// Checks the deployed site for what the build tests cannot see: anything Cloudflare adds at the
// edge after the build. Run after a deploy (CI does), or by hand:
//
//   node scripts/check-live.mjs                      # https://stayintab.com
//   node scripts/check-live.mjs https://stayintab.pages.dev
//
// Fails when
//   - AI assistants' crawlers or search engines get a challenge or a block instead of the page
//     (the site wants to be found by them: robots.txt, /llms.txt, the .md copies);
//   - a site page loads a script from a host the privacy policy does not name. Cloudflare's own
//     additions are disclosed there and allowed on site pages: Web Analytics
//     (static.cloudflareinsights.com) and its bot check (inline, loading /cdn-cgi/...);
//   - a tool frame (/sandbox/...) carries anything but its own /sandbox/ scripts (no analytics,
//     no bot check), or lacks its network-blocking Content-Security-Policy header.
// The bot check (Security > Settings: Precursor; Security > Bots) may watch, but must not
// challenge crawlers: in Cloudflare that means Monitor, not Armed, and Block AI bots off.

const BASE = (process.argv[2] || 'https://stayintab.com').replace(/\/+$/, '');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SITE_PAGES = ['/', '/json-formatter/', '/merge-pdf/', '/remove-background/', '/privacy/'];
const FRAMES = ['/sandbox/json-formatter/', '/sandbox/merge-pdf/', '/sandbox/remove-background/'];
const ALLOWED_HOSTS = new Set(['static.cloudflareinsights.com']);

const problems = [];
const get = async (path) => {
  const res = await fetch(BASE + path, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow' });
  return { res, html: await res.text() };
};
const scriptsOf = (html) => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({
  src: (m[1].match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '',
  type: (m[1].match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '',
  body: m[2],
}));
const BOT_CHECK = /__CF\$cv\$params|\/cdn-cgi\/challenge-platform\//;
// Crawlers that put the site in AI answers and search results. Requests here only claim these
// names (Cloudflare verifies real crawlers by network), so a challenge seen here is a strong hint,
// and one seen from CI should be confirmed in Cloudflare's Security > Events.
const CRAWLERS = {
  GPTBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
  'OAI-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot',
  ClaudeBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  PerplexityBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  Googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  Bingbot: 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
};
const CRAWLED = ['/', '/json-formatter/', '/llms.txt', '/json-formatter.md', '/robots.txt'];
const challenged = (res, body) => res.headers.get('cf-mitigated') === 'challenge' || /<title>Just a moment|challenge-form|cf-chl-|cf_chl_/i.test(body);

for (const [bot, ua] of Object.entries(CRAWLERS)) {
  for (const path of CRAWLED) {
    const res = await fetch(BASE + path, { headers: { 'User-Agent': ua }, redirect: 'follow' });
    const body = await res.text();
    if (!res.ok) problems.push(`${bot} ${path}: HTTP ${res.status}, so it cannot read the page`);
    else if (challenged(res, body)) problems.push(`${bot} ${path}: got Cloudflare's challenge instead of the page (bot check set to challenge, or Block AI bots on?)`);
  }
}

for (const path of SITE_PAGES) {
  const { res, html } = await get(path);
  if (!res.ok) { problems.push(`${path}: HTTP ${res.status}`); continue; }
  if (challenged(res, html)) problems.push(`${path}: visitors get Cloudflare's challenge instead of the page`);
  for (const s of scriptsOf(html)) {
    if (!s.src) continue;
    const u = new URL(s.src, BASE + path);
    if (u.origin !== new URL(BASE).origin && !ALLOWED_HOSTS.has(u.hostname)) problems.push(`${path}: script from another host: ${u.href}`);
  }
}

for (const path of FRAMES) {
  const { res, html } = await get(path);
  if (!res.ok) { problems.push(`${path}: HTTP ${res.status}`); continue; }
  const csp = res.headers.get('content-security-policy') || '';
  if (!/connect-src 'none'/.test(csp)) problems.push(`${path}: Content-Security-Policy header missing or without connect-src 'none'`);
  if (BOT_CHECK.test(html)) problems.push(`${path}: Cloudflare's bot check is inside the tool frame (the frame's Cache-Control: no-transform should keep it out)`);
  for (const s of scriptsOf(html)) {
    const inline = !s.src && s.type !== 'application/ld+json';
    if (inline && s.body.trim()) problems.push(`${path}: inline script added to the tool frame: ${s.body.trim().slice(0, 80)}`);
    if (s.src && !new URL(s.src, BASE + path).pathname.startsWith('/sandbox/')) problems.push(`${path}: script from outside /sandbox/: ${s.src}`);
  }
}

if (problems.length) {
  console.error(`${BASE}: ${problems.length} problem${problems.length === 1 ? '' : 's'}`);
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log(`${BASE}: crawlers get the pages; no undisclosed scripts; tool frames are locked down`);
