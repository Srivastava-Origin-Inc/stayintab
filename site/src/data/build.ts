// One ID per build, added as ?v= to every tool-frame file, so browsers can cache them for a year
// and still get the new copy right after a deploy. pdf.js lives in a folder named after its version.
import { readFileSync } from 'node:fs';

export const BUILD = (process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || Date.now().toString(36)).slice(0, 10);
export const PDFJS_VERSION: string = JSON.parse(readFileSync(new URL('../../node_modules/pdfjs-dist/package.json', import.meta.url), 'utf8')).version;
export const PDFJS_BASE = `/sandbox/vendor/pdfjs-${PDFJS_VERSION}/`;

export const MERMAID_VERSION: string = JSON.parse(readFileSync(new URL('../../node_modules/mermaid/package.json', import.meta.url), 'utf8')).version;
export const MERMAID_BASE = `/sandbox/vendor/mermaid-${MERMAID_VERSION}/`;
