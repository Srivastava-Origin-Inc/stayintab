import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ogImages } from './build/og-images.mjs';
import { pwa } from './build/pwa.mjs';

// Copy the pinned pdf.js build (Apache-2.0) and its licences next to the tool frames, so the
// PDF-to-image pages load it from our own origin. Nothing is fetched from elsewhere.
const pdfjs = {
  name: 'sit-vendor-pdfjs',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const from = fileURLToPath(new URL('./node_modules/pdfjs-dist/', import.meta.url));
      const version = JSON.parse(readFileSync(from + 'package.json', 'utf8')).version;
      // A folder per version: its files can be cached for a year without ever going stale.
      const base = `sandbox/vendor/pdfjs-${version}/`;
      const to = fileURLToPath(new URL(base, dir));
      mkdirSync(to, { recursive: true });
      for (const f of ['build/pdf.min.mjs', 'build/pdf.worker.min.mjs', 'LICENSE']) cpSync(from + f, to + f.split('/').pop());
      for (const f of readdirSync(from + 'wasm')) if (f.endsWith('_nowasm_fallback.js') || f.startsWith('LICENSE')) cpSync(from + 'wasm/' + f, to + f);
      // The loader the PDF pages include: pdf.js in the frame's main thread (frames may not start
      // workers), announced to the tool when ready. Written here so it names the versioned folder.
      writeFileSync(fileURLToPath(new URL('sandbox/pdfjs-boot.mjs', dir)), [
        `import * as pdfjsLib from './vendor/pdfjs-${version}/pdf.min.mjs';`,
        `import * as pdfjsWorker from './vendor/pdfjs-${version}/pdf.worker.min.mjs';`,
        'globalThis.pdfjsWorker = pdfjsWorker;',
        `self.__SIT_PDFJS_BASE = '/${base}';`,
        'self.pdfjsLib = pdfjsLib;',
        "self.dispatchEvent(new Event('sit-pdfjs'));",
        '',
      ].join('\n'));
    },
  },
};

// OCR: the Tesseract engine (Apache-2.0) and its trained language data (Apache-2.0, packaged
// under MIT), copied next to the tool frames. Frames may not fetch, so the engine and each
// language are wrapped as scripts that hand over base64 bytes; a language loads only when chosen.
export const OCR_LANGS = ['eng', 'fra', 'spa', 'deu', 'hin'];
// Mermaid (MIT) for diagrams in the Markdown tools: the minified ES module build and its chunks,
// copied next to the tool frames. The tool imports it only when a document has a mermaid block,
// and Mermaid then loads only the chunks for the diagram types used.
const mermaid = {
  name: 'sit-vendor-mermaid',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const from = fileURLToPath(new URL('./node_modules/mermaid/', import.meta.url));
      const version = JSON.parse(readFileSync(from + 'package.json', 'utf8')).version;
      const base = `sandbox/vendor/mermaid-${version}/`;
      const to = fileURLToPath(new URL(base, dir));
      mkdirSync(to + 'chunks', { recursive: true });
      cpSync(from + 'dist/mermaid.esm.min.mjs', to + 'mermaid.esm.min.mjs');
      for (const f of readdirSync(from + 'dist/chunks')) if (f.endsWith('.mjs')) cpSync(from + 'dist/chunks/' + f, to + 'chunks/' + f);
      cpSync(from + 'LICENSE', to + 'LICENSE');
      writeFileSync(fileURLToPath(new URL('sandbox/mermaid-boot.js', dir)), `self.__SIT_MERMAID='/${base}mermaid.esm.min.mjs';\n`);
    },
  },
};

const tesseract = {
  name: 'sit-vendor-tesseract',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const core = fileURLToPath(new URL('./node_modules/tesseract.js-core/', import.meta.url));
      const version = JSON.parse(readFileSync(core + 'package.json', 'utf8')).version;
      const base = `sandbox/vendor/tesseract-${version}/`;
      const to = fileURLToPath(new URL(base, dir));
      mkdirSync(to, { recursive: true });
      cpSync(core + 'tesseract-core-simd-lstm.js', to + 'core.js');
      cpSync(core + 'LICENSE', to + 'LICENSE');
      writeFileSync(to + 'core-wasm.js', `self.__SIT_TESS_WASM=${JSON.stringify(readFileSync(core + 'tesseract-core-simd-lstm.wasm').toString('base64'))};\n`);
      // The same engine code as text: the tool builds its background worker from it (a worker
      // started by the sandboxed frame may not load scripts itself in every browser).
      writeFileSync(to + 'core-glue.js', `self.__SIT_TESS_GLUE=${JSON.stringify(readFileSync(core + 'tesseract-core-simd-lstm.js', 'utf8'))};\n`);
      const dataDir = 'sandbox/vendor/tessdata-4.0.0_best_int/';
      mkdirSync(fileURLToPath(new URL(dataDir, dir)), { recursive: true });
      for (const l of OCR_LANGS) {
        const gz = readFileSync(fileURLToPath(new URL(`./node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, import.meta.url)));
        writeFileSync(fileURLToPath(new URL(`${dataDir}${l}.js`, dir)), `(self.__SIT_TESS_LANG=self.__SIT_TESS_LANG||{}).${l}=${JSON.stringify(gz.toString('base64'))};\n`);
      }
      writeFileSync(fileURLToPath(new URL('sandbox/tesseract-boot.js', dir)), `self.__SIT_TESS={core:'/${base}core.js',glue:'/${base}core-glue.js',wasm:'/${base}core-wasm.js',data:'/${dataDir}'};\n`);
    },
  },
};

export default defineConfig({
  site: 'https://stayintab.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  // Local preview only (Cloudflare uses public/_headers): lets the opaque-origin tool frames load pdf.js modules.
  server: { headers: { 'Access-Control-Allow-Origin': '*' } },
  integrations: [sitemap({ filter: (page) => !page.includes('/sandbox/') && !page.endsWith('/offline/') }), pdfjs, tesseract, mermaid, ogImages, pwa],
});
