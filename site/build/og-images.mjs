// Social preview images (og:image, Twitter cards), one per page, drawn at build time from the
// built page itself: its <h1> and description. No outside service: SVG drawn here, turned into
// PNG by sharp. Base.astro points each page at /og/<name>.png using the same name (ogName).
import { readdirSync, readFileSync, mkdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import sharp from 'sharp';

/** '/' -> 'home', '/merge-pdf/' -> 'merge-pdf', '/a/b/' -> 'a-b'. Shared with Base.astro. */
export const ogName = (pathname) => pathname.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '-') || 'home';

const W = 1200, H = 630;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'");
// Lines of at most `max` characters (a fair guess for sans-serif at these sizes), at most `rows`.
const wrap = (text, max, rows) => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= max) line += ' ' + w;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > rows) { lines.length = rows; lines[rows - 1] = lines[rows - 1].replace(/[\s,.;:]*\S*$/, '') + '…'; }
  return lines;
};

const svg = (title, summary) => {
  const head = wrap(title, 26, 3);
  const size = head.length > 2 ? 64 : 76;
  const sub = wrap(summary, 54, 2);
  const top = 250 - (head.length - 1) * (size * 0.55);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#fbfaf8"/>
  <rect width="16" height="${H}" fill="#c2185b"/>
  <rect x="80" y="64" width="44" height="44" rx="10" fill="#16181d"/>
  <rect x="88" y="72" width="18" height="10" rx="3" fill="#ff5c8a"/>
  <text x="140" y="99" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="34" font-weight="700" fill="#16181d">StayInTab</text>
  ${head.map((l, i) => `<text x="80" y="${top + i * size * 1.12}" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="${size}" font-weight="700" fill="#16181d">${esc(l)}</text>`).join('\n  ')}
  ${sub.map((l, i) => `<text x="80" y="${top + head.length * size * 1.12 + 30 + i * 44}" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="32" fill="#5a5f6b">${esc(l)}</text>`).join('\n  ')}
  <rect x="80" y="530" width="438" height="52" rx="26" fill="#e3f4e8"/>
  <circle cx="108" cy="556" r="7" fill="#1e7a3c"/>
  <text x="126" y="566" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="27" font-weight="700" fill="#1e7a3c">Runs in your browser</text>
  <text x="1120" y="566" text-anchor="end" font-family="Helvetica, Arial, 'Liberation Sans', sans-serif" font-size="27" fill="#5a5f6b">stayintab.com</text>
</svg>`;
};

const pages = (dir) => {
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) { if (n !== 'sandbox' && n !== '_astro' && n !== 'og') walk(p); }
      else if (n.endsWith('.html')) out.push(p);
    }
  };
  walk(dir);
  return out;
};

export const ogImages = {
  name: 'sit-og-images',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const root = dir.pathname ? decodeURIComponent(dir.pathname) : String(dir);
      mkdirSync(join(root, 'og'), { recursive: true });
      let n = 0;
      for (const file of pages(root)) {
        const html = readFileSync(file, 'utf8');
        if (!html.includes('property="og:image"')) continue; // pages that do not ask for one
        const rel = '/' + relative(root, file).split(sep).join('/').replace(/index\.html$/, '').replace(/\.html$/, '/');
        const h1 = decode(((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '').replace(/<[^>]+>/g, '').trim());
        const desc = decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
        const title = h1 || decode((html.match(/<title>([^<]*)<\/title>/) || [])[1] || 'StayInTab');
        await sharp(Buffer.from(svg(title, desc))).png({ compressionLevel: 9, palette: true }).toFile(join(root, 'og', `${ogName(rel)}.png`));
        n++;
      }
      logger.info(`${n} social preview images`);
    },
  },
};
