// One ID per build, added as ?v= to every tool-frame file, so browsers can cache them for a year
// and still get the new copy right after a deploy. pdf.js lives in a folder named after its version.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Read from the site folder the build runs in: during the build Astro runs this code from a copy
// elsewhere (dist/.prerender), so a path relative to this file would not find node_modules.
const pkgVersion = (name: string): string => JSON.parse(readFileSync(join(process.cwd(), 'node_modules', name, 'package.json'), 'utf8')).version;

export const BUILD = (process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || Date.now().toString(36)).slice(0, 10);
export const PDFJS_VERSION: string = pkgVersion('pdfjs-dist');
export const PDFJS_BASE = `/sandbox/vendor/pdfjs-${PDFJS_VERSION}/`;

export const MERMAID_VERSION: string = pkgVersion('mermaid');
export const MERMAID_BASE = `/sandbox/vendor/mermaid-${MERMAID_VERSION}/`;
