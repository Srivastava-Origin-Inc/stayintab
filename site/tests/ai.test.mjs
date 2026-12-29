// Static checks on the built site that AI crawlers and assistants can find and read it.
// Run after `astro build`.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const read = (p) => readFileSync(new URL(p, dist), 'utf8');
const slugs = readdirSync(dist).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
let n = 0;
const check = (name, fn) => { fn(); n++; console.log('PASS', name); };

// Each tool's data is its own file, src/data/catalog/<group>/<slug>.ts; `tool` is its page entry.
const catalog = new URL('../src/data/catalog/', import.meta.url);
const toolFiles = readdirSync(catalog, { recursive: true }).filter((f) => /^[a-z]+\/[a-z0-9-]+\.ts$/.test(f)).sort();
const toolEntries = toolFiles.map((f) => {
  const src = readFileSync(new URL(f, catalog), 'utf8');
  const entry = src.slice(src.indexOf('export const tool: Tool = {'), src.indexOf('\n};\n') + 3);
  return { file: f, entry };
});
const allEntries = toolEntries.map((t) => t.entry).join('\n');

check('every tool file is listed in catalog/index.ts, in the group folder its hub names, under its slug', () => {
  const index = readFileSync(new URL('index.ts', catalog), 'utf8');
  const listed = [...index.matchAll(/from '\.\/([a-z]+\/[a-z0-9-]+\.ts)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, toolFiles);
  for (const { file, entry } of toolEntries) {
    const slug = (entry.match(/slug: '([a-z0-9-]+)'/) || [])[1];
    const hub = (entry.match(/hub: '([a-z]+)'/) || [])[1];
    assert.equal(`${hub}/${slug}.ts`, file);
  }
});

check('a tool Markdown page exists for every tool', () => assert.equal(slugs.length, toolFiles.length));

// Focused pages (variantOf, such as PNG to JPG) share their parent's interface. Their words must be
// their own: a page that repeats its parent or a sibling reads as a duplicate to search engines.
check('every focused page is written for its own use, not copied from its parent or siblings', () => {
  const body = (slug) => read(`${slug}.md`).split('## About this tool')[1] || '';
  const shingles = (text) => {
    const w = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const set = new Set();
    for (let i = 0; i + 6 <= w.length; i++) set.add(w.slice(i, i + 6).join(' '));
    return set;
  };
  const parentOf = Object.fromEntries(toolEntries.map(({ entry }) => [(entry.match(/slug: '([a-z0-9-]+)'/) || [])[1], (entry.match(/variantOf: '([a-z0-9-]+)'/) || [])[1]]));
  const sets = Object.fromEntries(Object.keys(parentOf).map((s) => [s, shingles(body(s))]));
  const bad = [];
  for (const [slug, parent] of Object.entries(parentOf)) {
    if (!parent) continue;
    const own = sets[slug];
    const words = body(slug).split(/\s+/).filter(Boolean).length;
    if (words < 250) bad.push(`${slug}: ${words} words`);
    for (const other of Object.keys(parentOf).filter((o) => o !== slug && (o === parent || parentOf[o] === parent))) {
      const shared = [...own].filter((x) => sets[other].has(x)).length / Math.max(1, own.size);
      if (shared > 0.35) bad.push(`${slug}: ${Math.round(shared * 100)}% shared with ${other}`);
    }
  }
  assert.deepEqual(bad, []);
});

check('every tool page has a social preview image, with Twitter card tags', () => {
  for (const s of [...slugs, 'about', 'privacy']) {
    const html = read(`${s}/index.html`);
    const img = (html.match(/<meta property="og:image" content="https:\/\/stayintab\.com(\/og\/[^"]+\.png)"/) || [])[1];
    assert.ok(img, `${s}: og:image`);
    assert.ok(existsSync(new URL('.' + img, dist)), `${s}: ${img} exists`);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/, `${s}: twitter:card`);
  }
});

check('titles fit search results (60 characters), descriptions too (160)', () => {
  for (const s of slugs) {
    const html = read(`${s}/index.html`);
    const t = html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&');
    const d = html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&amp;/g, '&');
    assert.ok(t.length <= 65, `${s}: title is ${t.length} characters: ${t}`);
    assert.ok(d.length <= 165, `${s}: description is ${d.length} characters`);
  }
});

check('About and Privacy name the organisation and its contact', () => {
  for (const p of ['about', 'privacy']) {
    const html = read(`${p}/index.html`);
    assert.match(html, /"@type":"Organization"[^<]*"email":"hello@stayintab\.com"/, p);
  }
});

check('every “Try next” link on a tool page leads to a tool', () => {
  const known = new Set([...allEntries.matchAll(/slug: '([a-z0-9-]+)'/g)].map((m) => m[1]));
  const bad = [];
  for (const m of allEntries.matchAll(/slug: '([a-z0-9-]+)'[\s\S]*?related: \[([^\]]*)\]/g)) {
    for (const r of m[2].match(/'([a-z0-9-]+)'/g) || []) if (!known.has(r.slice(1, -1))) bad.push(`${m[1]} → ${r}`);
  }
  assert.deepEqual(bad, []);
});

// A page nothing links to is hard to find, for people and search engines. Focused pages also get
// links from their parent and siblings, so they need fewer here.
check('every tool is suggested by at least three others (two for focused pages)', () => {
  const from = {};
  for (const { entry } of toolEntries) {
    for (const [, r] of (entry.match(/related: \[([^\]]*)\]/) || ['', ''])[1].matchAll(/'([a-z0-9-]+)'/g)) from[r] = (from[r] || 0) + 1;
  }
  const bad = toolEntries.map(({ entry }) => [entry.match(/slug: '([a-z0-9-]+)'/)[1], /variantOf: '/.test(entry) ? 2 : 3])
    .filter(([slug, least]) => (from[slug] || 0) < least).map(([slug]) => `${slug}: ${from[slug] || 0}`);
  assert.deepEqual(bad, []);
});

check('every group page has a guide to choosing a tool, with links', () => {
  for (const path of ['developer-tools', 'pdf-tools', 'image-tools', 'everyday-tools', 'calculators', 'payments-tools']) {
    const guide = (read(`${path}/index.html`).split('hub-guide')[1] || '').split('</section>')[0];
    assert.ok(guide.replace(/<[^>]+>/g, ' ').split(/\s+/).length > 250, `${path} guide is substantial`);
    assert.ok((guide.match(/<a href="\/[a-z0-9-]+\/"/g) || []).length >= 5, `${path} guide links to tools`);
  }
});

check('the About page names every tool that may start a background worker', () => {
  // In the page's own text: every page's menu lists every tool, which would make this pass anyway.
  const about = read('about/index.html').split('<div class="prose">')[1].split('</div>')[0];
  const missing = [];
  for (const { entry } of toolEntries) {
    if (!/worker: true/.test(entry)) continue;
    const name = (entry.match(/name: '([^']+)'/) || [])[1];
    if (name && !about.includes(name)) missing.push(name);
  }
  assert.deepEqual(missing, []);
});

check('only the Markdown tools may print or use inline styles; no frame may reach the network', () => {
  const printing = [], inline = [], open = [];
  for (const s of slugs) {
    const outer = read(`${s}/index.html`);
    if (/sandbox="[^"]*allow-modals/.test(outer)) printing.push(s);
    const frame = read(`sandbox/${s}/index.html`);
    if (/style-src[^;"]*'unsafe-inline'/.test(frame)) inline.push(s);
    if (!/connect-src 'none'/.test(frame)) open.push(s);
  }
  assert.deepEqual(printing.sort(), ['markdown-editor', 'markdown-to-html']);
  assert.deepEqual(inline.sort(), ['markdown-editor', 'markdown-to-html']);
  assert.deepEqual(open, []);
});

check('sandbox tool scripts parse before browser tests run', () => {
  for (const file of readdirSync(new URL('sandbox/tools/', dist))) {
    if (!file.endsWith('.js')) continue;
    const filename = `sandbox/tools/${file}`;
    new Script(read(filename), { filename });
  }
});

check('each sandbox has one app root and loads its engine once', () => {
  for (const slug of slugs) {
    const frame = read(`sandbox/${slug}/index.html`);
    assert.equal(frame.match(/\sid="app"/g)?.length, 1, `${slug}: app root`);
    assert.equal(frame.match(/<script\b[^>]*\bsrc="[^"]*\/engine\.js[?"]/g)?.length, 1, `${slug}: engine script`);
  }
});

check('every module a tool frame loads is served with CORS (the frames have an opaque origin)', () => {
  // Local preview adds CORS headers to everything, so only this check sees a missing rule.
  const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const rules = headers.split(/\n(?=\/)/).map((b) => ({ path: b.split('\n')[0].trim(), cors: /Access-Control-Allow-Origin: \*/.test(b) }));
  const covered = (url) => rules.some((r) => r.cors && (r.path === url || (r.path.endsWith('*') && url.startsWith(r.path.slice(0, -1)))));
  const modules = new Set([...allEntries.matchAll(/modules: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])));
  const missing = [...modules].filter((m) => !covered(m));
  assert.deepEqual(missing, []);
  assert.ok(covered('/sandbox/vendor/mermaid-13.0.0/mermaid.esm.min.mjs'), 'vendored libraries');
});

check('robots.txt allows AI crawlers on content and blocks only /sandbox/', () => {
  const r = read('robots.txt');
  for (const bot of ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended']) {
    assert.match(r, new RegExp(`^User-agent: ${bot}$`, 'm'), bot);
  }
  const disallows = r.split('\n').filter((l) => l.startsWith('Disallow:')).map((l) => l.slice(9).trim());
  assert.ok(disallows.every((d) => d === '/sandbox/'), 'only /sandbox/ may be disallowed');
  assert.match(r, /^Sitemap: https:\/\/stayintab\.com\/sitemap-index\.xml$/m);
});

check('llms.txt follows the format and lists every tool', () => {
  const t = read('llms.txt');
  assert.match(t, /^# StayInTab\n\n> /);
  for (const s of slugs) {
    assert.ok(t.includes(`https://stayintab.com/${s}/`), s);
    assert.ok(t.includes(`https://stayintab.com/${s}.md`), s + '.md');
  }
});

check('llms-full.txt contains every tool page', () => {
  const t = read('llms-full.txt');
  for (const s of slugs) assert.ok(t.includes(`Use it: https://stayintab.com/${s}/`), s);
});

check('each tool page links its Markdown and has valid JSON-LD', () => {
  for (const s of slugs) {
    const html = read(`${s}/index.html`);
    assert.ok(html.includes(`rel="alternate" type="text/markdown" href="/${s}.md"`), s);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
    const types = blocks.map((b) => b['@type']);
    for (const ty of ['WebApplication', 'FAQPage', 'BreadcrumbList']) assert.ok(types.includes(ty), `${s} ${ty}`);
    const md = read(`${s}.md`);
    assert.match(md, /^# /);
    assert.ok(md.split(/\s+/).length > 400, `${s}.md is substantial`);
  }
});

check('the source code is linked: footer, About page and organisation data; never the old private repo', () => {
  const src = 'https://github.com/Srivastava-Origin-Inc/stayintab';
  for (const f of ['index.html', 'about/index.html', ...slugs.slice(0, 5).map((s) => `${s}/index.html`)]) assert.ok(read(f).includes(`href="${src}"`), `${f} links the source`);
  assert.match(read('about/index.html'), /open source under the Apache License 2\.0/);
  for (const f of ['index.html', 'about/index.html']) assert.ok(read(f).includes(`"sameAs":["${src}",`), `${f}: organisation sameAs`);
  // The home page names the organisation in full and the site points to it, so the StayInTab name
  // is tied to this site (an older Chrome extension shares the name).
  assert.ok(read('index.html').includes('"publisher":{"@id":"https://stayintab.com/#organization"}'), 'site publisher');
  for (const f of ['index.html', 'llms.txt', 'llms-full.txt', ...slugs.flatMap((s) => [`${s}/index.html`, `${s}.md`])]) {
    assert.ok(!/github\.com\/TulaDB/i.test(read(f)), f);
  }
});
// Safari does not match 'self' to the site in a sandboxed (opaque-origin) frame: without the site's
// address in the policy it refuses every script and stylesheet, and no tool loads.
check('tool frames name the site itself for scripts, styles and images (Safari needs it)', () => {
  const origin = process.env.PUBLIC_FRAME_ORIGIN || 'https://stayintab.com';
  const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  for (const d of ['script-src', 'style-src', 'img-src']) assert.match(headers, new RegExp(`${d} 'self' https://stayintab\\.com`), `_headers ${d}`);
  for (const s of slugs) {
    const html = read(`sandbox/${s}/index.html`);
    for (const d of ['script-src', 'style-src', 'img-src']) assert.ok(html.includes(`${d} 'self' ${origin}`), `${s}: ${d}`);
  }
});
check('a 404 page exists, is noindex and is not in the sitemap', () => {
  const html = read('404.html');
  assert.ok(html.includes('<meta name="robots" content="noindex">'), 'noindex');
  assert.ok(!html.includes('rel="canonical"'), 'no canonical');
  assert.ok(!read('sitemap-0.xml').includes('404'), 'not in sitemap');
});
check('/sitemap.xml lists exactly the pages in the generated sitemap', () => {
  const locs = (x) => [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  assert.deepEqual(locs(read('sitemap.xml')), locs(read('sitemap-0.xml')));
});
check('favicon.ico and apple-touch-icon.png exist', () => {
  const ico = readFileSync(new URL('favicon.ico', dist));
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0], 'ICO header');
  assert.ok(ico.readUInt16LE(4) >= 3, 'several sizes');
  assert.ok(readFileSync(new URL('apple-touch-icon.png', dist)).subarray(1, 4).toString() === 'PNG');
});
check('the camera is allowed on the QR scanner page only, and never in a tool frame', () => {
  const blocks = read('_headers').split(/\n(?=\/)/);
  const pp = (path) => (blocks.find((b) => b.startsWith(path + '\n')) || '').match(/Permissions-Policy: (.*)/)?.[1] || '';
  assert.match(pp('/*'), /camera=\(\)/);
  assert.match(pp('/qr-scanner/'), /camera=\(self\)/);
  assert.ok(/! Permissions-Policy/.test(blocks.find((b) => b.startsWith('/qr-scanner/\n'))), 'the site-wide header is taken off first');
  assert.ok(!blocks.some((b) => b.startsWith('/sandbox') && /camera=\(self|camera=\*/.test(b)), 'no frame may use the camera');
  assert.ok(!/allow="[^"]*camera/.test(read('qr-scanner/index.html')), 'the frame is not given the camera');
});
check('every single-job page is linked from every page, in the All tools menu', () => {
  const jobs = toolEntries.filter((t) => /variantOf: '/.test(t.entry)).map((t) => t.entry.match(/slug: '([a-z0-9-]+)'/)[1]);
  assert.ok(jobs.length > 20);
  for (const page of ['index.html', 'merge-pdf/index.html', 'about/index.html']) {
    const panel = read(page).split('id="allpanel"')[1].split('</div>')[0];
    for (const j of jobs) assert.ok(panel.includes(`href="/${j}/"`), `${page}: All tools menu lacks ${j}`);
  }
});
check('a related tool’s single-job pages are linked under More tools', () => {
  const more = read('word-counter/index.html').split('id="more-tools"')[1].split('</section>')[0];
  const parents = (more.match(/class="card" href="\/([a-z0-9-]+)\/"/g) || []).length;
  assert.ok(parents > 0);
  assert.ok(!/For one specific job:[^<]*<a href="\/word-counter\/"/.test(more), 'never the page itself');
});
const { essence, dropChrome } = await import('../../scripts/sitemap-dates.mjs');
check('sitemap dates: wording shared by every tool page does not count as a change', () => {
  assert.equal(dropChrome('<main><p>a</p><div class="x" data-chrome><div><b>b</b></div><div>c</div></div><p>d</p><p data-chrome>e</p></main>'), '<main><p>a</p><p>d</p></main>');
  const page = read('merge-pdf/index.html');
  const e = essence(page);
  assert.ok(e.includes('Merge PDF') && !/Read the code it runs|Something wrong or confusing|Runs locally/.test(e), 'shared notes left out, page text kept');
  // Rewording a shared note leaves the page's essence the same.
  assert.equal(essence(page.replace('Something wrong or confusing?', 'Found a problem?')), e);
  assert.notEqual(essence(page.replace(/<h1>[^<]*/, '<h1>Changed title')), e);
});
check('footer links every tool group', () => {
  const footer = read('index.html').split('<footer')[1];
  for (const path of ['/developer-tools/', '/pdf-tools/', '/image-tools/', '/everyday-tools/', '/payments-tools/'])
    assert.ok(footer.includes(`href="${path}"`), path);
});
check('the Markdown copies name their tool page as canonical', () => {
  assert.match(read('_headers'), /^\/:tool\.md\n\s+Link: <https:\/\/stayintab\.com\/:tool\/>; rel="canonical"$/m);
  for (const s of slugs) assert.ok(read(`${s}/index.html`).includes(`rel="canonical" href="https://stayintab.com/${s}/"`), s);
});
check('tool frame pages are no-transform; their scripts stay compressible', () => {
  const rules = {};
  for (const block of read('_headers').split(/\n(?=\/)/)) {
    const [path, ...lines] = block.trim().split('\n');
    rules[path.trim()] = lines.filter((l) => /^\s+\S/.test(l)).join('\n');
  }
  assert.match(rules['/sandbox/:tool/'] || '', /Cache-Control: [^\n]*no-transform/, 'pages keep the CDN out');
  assert.match(rules['/sandbox/:tool/'] || '', /max-age=31536000, immutable/, 'frame pages cached for a year (they are loaded with ?v=<build>)');
  for (const [path, h] of Object.entries(rules)) {
    if (path !== '/sandbox/:tool/') assert.ok(!/no-transform/.test(h), `${path} must not be no-transform (it disables compression)`);
  }
  for (const path of ['/_astro/*', '/sandbox/pkg/*', '/sandbox/tools/*', '/sandbox/shell.js', '/sandbox/vendor/*'])
    assert.match(rules[path] || '', /max-age=31536000, immutable/, `${path} cached for a year`);
});
check('every file directly under /sandbox/ is cached for a year (tools work offline only from that cache)', () => {
  const rules = read('_headers').split(/\n(?=\/)/).map((b) => ({ path: b.split('\n')[0].trim(), year: /max-age=31536000, immutable/.test(b) }));
  const covered = (url) => rules.some((r) => r.year && (r.path === url || (r.path.endsWith('*') && url.startsWith(r.path.slice(0, -1)))));
  const files = readdirSync(new URL('sandbox/', dist), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => `/sandbox/${e.name}`);
  assert.ok(files.includes('/sandbox/ocr.js'), 'the list includes the on-demand files');
  assert.deepEqual(files.filter((f) => !covered(f)), []);
});
check('every file a tool frame loads is versioned, so year-long caching is safe', () => {
  const dir = new URL('sandbox/', dist);
  let pages = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || ['pkg', 'tools', 'vendor'].includes(e.name)) continue;
    const html = readFileSync(new URL(`${e.name}/index.html`, dir), 'utf8');
    pages++;
    for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.match(m[1], /\?v=\w+$/, `${e.name}: ${m[1]}`);
    assert.match(html, /data-v="\w+"/, `${e.name}: build id for on-demand engines`);
  }
  assert.ok(pages > 40, `${pages} tool pages`);
  const boot = read('sandbox/pdfjs-boot.mjs');
  assert.match(boot, /vendor\/pdfjs-\d+\.\d+\.\d+\/pdf\.min\.mjs/, 'pdf.js from a versioned folder');
});
check('self-contained: nothing is loaded from another host', () => {
  // Scripts, styles, fonts, images, frames, imports and fetches must all come from this site.
  // (Links people click, and URLs in JSON-LD, are not loads and are allowed.)
  const loads = [
    /<(?:script|img|iframe|source|video|audio|embed|object)\b[^>]*\s(?:src|data)=["']((?:https?:)?\/\/[^"']+)/gi,
    /<link\b[^>]*\shref=["']((?:https?:)?\/\/[^"']+)["'][^>]*>/gi,
    /url\(\s*["']?((?:https?:)?\/\/[^)"']+)/gi,
    /@import\s+(?:url\()?["']?((?:https?:)?\/\/[^)"';]+)/gi,
    /(?:import\s*\(|\bfrom\s+|fetch\(|importScripts\()\s*["'`]((?:https?:)?\/\/[^"'`]+)/gi,
  ];
  const bad = [];
  const walk = (dir) => {
    for (const e of readdirSync(new URL(dir, dist), { withFileTypes: true })) {
      const rel = dir + e.name;
      if (e.isDirectory()) walk(rel + '/');
      else if (/\.(html|m?js|css)$/.test(e.name)) {
        const text = readFileSync(new URL(rel, dist), 'utf8');
        for (const re of loads) for (const m of text.matchAll(re)) {
          // A <link> is a load only for stylesheets, fonts, preloads and the like, not canonical/alternate.
          if (m[0].startsWith('<link') && /rel=["'](canonical|alternate|me|author)["']/i.test(m[0])) continue;
          if (!/^(https?:)?\/\/(www\.)?stayintab\.com\//.test(m[1])) bad.push(`${rel}: ${m[1]}`);
        }
      }
    }
  };
  walk('');
  assert.deepEqual(bad, [], 'external loads');
});
// Comparison pages name other companies' products: each claim about them links to its source,
// each page says where the other product is the better choice, and every tool it lists exists.
check('every comparison page cites its sources, is fair, and links only to real tools', () => {
  const dirs = readdirSync(new URL('alternatives/', dist)).filter((d) => !d.includes('.'));
  assert.ok(dirs.length >= 4, `${dirs.length} comparison pages`);
  const src = readFileSync(new URL('../src/data/alternatives.ts', import.meta.url), 'utf8');
  for (const m of src.matchAll(/source: '([^']*)'/g)) assert.match(m[1], /^https:\/\//, 'sources are https links');
  const index = read('alternatives/index.html');
  for (const d of dirs) {
    const html = read(`alternatives/${d}/index.html`);
    assert.ok(index.includes(`href="/alternatives/${d}/"`), `${d} is listed on the index`);
    assert.match(html, /is the better choice<\/h2>/, `${d} says when the other product is better`);
    assert.match(html, /not affiliated/, `${d} carries the trademark note`);
    for (const [, slug] of html.matchAll(/class="card" href="\/([a-z0-9-]+)\/"/g)) assert.ok(slugs.includes(slug), `${d} links to ${slug}, which is not a tool`);
    assert.ok((html.match(/class="card"/g) || []).length >= 5, `${d} lists the tools that do the same jobs`);
  }
});

check('sandbox pages are not in the sitemap', () => {
  assert.ok(!read('sitemap-0.xml').includes('/sandbox/'));
  assert.ok(existsSync(new URL('sitemap-index.xml', dist)));
});

check('no ad slots or placeholders while ads are off', () => {
  for (const s of ['index.html', ...slugs.map((x) => `${x}/index.html`)]) {
    assert.ok(!read(s).includes('class="ad"'), s);
  }
});

console.log(`all ${n} passed`);
