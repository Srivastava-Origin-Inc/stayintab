// Builds the Chrome extension in extension/dist and packs it as extension/stayintab-extension-<version>.zip
// for the Chrome Web Store. Run from site/: node ../scripts/build-extension.mjs
// The tool list comes from the site's catalog, so the extension always matches the site's tools.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tools, popular } from '../site/src/data/tools.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'extension');
// Playwright is the site's own test dependency.
const { chromium } = createRequire(join(root, '..', 'site', 'package.json'))('playwright');
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
cpSync(join(root, 'src'), dist, { recursive: true });

// Main tools first (catalog order), then the pages for one specific job, such as Compress PDF to 100 KB.
const order = [...tools.filter((t) => !t.variantOf), ...tools.filter((t) => t.variantOf)];
const list = order.map((t) => ({ s: t.slug, n: t.name, g: t.glyph, b: t.blurb,
  k: `${t.name} ${t.glyph} ${t.h1} ${t.blurb} ${t.description} ${t.hub}`.toLowerCase() }));
writeFileSync(join(dist, 'tools.json'), JSON.stringify({ tools: list, popular }));

// The icon is the site's favicon, drawn at each size the store and Chrome ask for.
const svg = readFileSync(join(root, '..', 'site', 'public', 'favicon.svg'), 'utf8');
mkdirSync(join(dist, 'icons'), { recursive: true });
const browser = await chromium.launch();
for (const size of [16, 32, 48, 128]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: join(dist, 'icons', `${size}.png`), omitBackground: true });
  await page.close();
}
await browser.close();

const { version } = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
const zip = join(root, `stayintab-extension-${version}.zip`);
rmSync(zip, { force: true });
execFileSync('zip', ['-qr', zip, '.'], { cwd: dist });
console.log(`${list.length} tools; packed ${zip}`);
