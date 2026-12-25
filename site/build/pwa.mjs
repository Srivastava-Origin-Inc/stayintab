// Installable and offline (after the build): app icons drawn from public/favicon.svg, the web app
// manifest, and the service worker from build/sw.js with this build's id and the files every
// page needs (its styles, fonts and the offline page). See build/sw.js for what it caches.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

// Kept short: the shortcuts people see when they right-click (or long-press) the app's icon.
const SHORTCUTS = [
  ['PDF workspace', '/pdf-workspace/'],
  ['Merge PDF', '/merge-pdf/'],
  ['Compress image', '/compress-image/'],
  ['JSON formatter', '/json-formatter/'],
];

export const manifest = {
  id: '/',
  name: 'StayInTab: private browser tools',
  short_name: 'StayInTab',
  description: 'Free PDF, image, developer and everyday tools that run in your browser. Nothing you open is uploaded.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#ffffff',
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
  shortcuts: SHORTCUTS.map(([name, url]) => ({ name, url })),
};

export const pwa = {
  name: 'sit-pwa',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const root = dir.pathname ? decodeURIComponent(dir.pathname) : String(dir);

      // Icons. Maskable: the mark on a full-bleed background, inside the middle 70% that every
      // platform's mask keeps.
      const logo = readFileSync(join(root, 'favicon.svg'), 'utf8');
      const marks = logo.replace(/^[\s\S]*?<rect[^>]*\/>/, '').replace(/<\/svg>\s*$/, '');
      const bg = (logo.match(/<rect[^>]*fill="([^"]+)"/) || [])[1] || '#0b1f4b';
      const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${bg}"/><g transform="translate(16 16) scale(0.7) translate(-16 -16)">${marks}</g></svg>`;
      mkdirSync(join(root, 'icons'), { recursive: true });
      for (const size of [192, 512]) await sharp(Buffer.from(logo), { density: 72 * size / 32 }).resize(size, size).png().toFile(join(root, 'icons', `icon-${size}.png`));
      await sharp(Buffer.from(maskable), { density: 72 * 512 / 32 }).resize(512, 512).png().toFile(join(root, 'icons', 'maskable-512.png'));

      writeFileSync(join(root, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');

      // The build id the tool frames use (?v=), read from a built frame page.
      const frame = readdirSync(join(root, 'sandbox'), { withFileTypes: true }).find((e) => e.isDirectory() && !['pkg', 'tools', 'vendor'].includes(e.name));
      const build = (readFileSync(join(root, 'sandbox', frame.name, 'index.html'), 'utf8').match(/data-v="(\w+)"/) || [])[1];
      if (!build) throw new Error('sit-pwa: no build id (data-v) in the tool frame pages');
      // Kept from the start: the home and offline pages, and the styles and fonts they load (every
      // page shares them).
      const precache = new Set(['/', '/offline/', '/icons/icon-192.png']);
      for (const page of ['index.html', 'offline/index.html']) {
        for (const m of readFileSync(join(root, page), 'utf8').matchAll(/\/_astro\/[^"')\s]+/g)) precache.add(m[0]);
      }
      // Fonts: the Latin .woff2 files only. Browsers with service workers all read woff2, and the
      // other character sets load (and are kept) only when a page needs them.
      for (const css of [...precache].filter((p) => p.endsWith('.css'))) {
        for (const m of readFileSync(join(root, css), 'utf8').matchAll(/\/_astro\/[^"')\s]+/g)) {
          if (/-latin-\d+-[a-z]+\.[\w-]+\.woff2$/.test(m[0])) precache.add(m[0]);
        }
      }
      const sw = readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
        .replace("'__BUILD__'", JSON.stringify(build))
        .replace('__PRECACHE__', JSON.stringify([...precache].sort()));
      writeFileSync(join(root, 'sw.js'), sw);
      logger.info(`app icons, manifest and service worker (build ${build}, ${precache.size} files kept from the start)`);
    },
  },
};
