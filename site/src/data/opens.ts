// Which tools can take a file dropped on the home page. Read at build time from each tool's own
// file buttons (SIT.fileButton / SIT.filesButton in public/sandbox/tools/<screen>.js), so the
// list cannot drift from what the tool really opens: the file is handed over the same way as
// "Open in" (WorkStore's sitHandoff), and the tool's matching button takes it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mainTools, popular, hubOrder, type Tool } from './tools';

// Catch-alls a tool's button takes as a convenience (any text file, any file at all) are left out
// here: a .txt is not a reason to suggest the SQL formatter. Hash and Base64 are offered for every
// file instead (ANY).
const LOOSE = new Set(['text/plain', '*/*', 'text/*']);
// Tools on one screen with a preset that decides the language: offer each for its own files only.
const NARROW: Record<string, string> = {
  'css-minifier': '.css,text/css',
  'html-formatter': '.html,.htm,text/html',
  'javascript-formatter': '.js,.mjs,.cjs,text/javascript,application/javascript',
};
export const ANY = ['hash-generator', 'base64'];

const accepts = (screen: string): string[] => {
  const src = readFileSync(join(process.cwd(), 'public/sandbox/tools', `${screen}.js`), 'utf8');
  const found = [...src.matchAll(/files?Button\(\s*'[^']*'\s*,\s*'([^']+)'/g)].map((m) => m[1]);
  // A button whose label or types are not written out as plain strings would be missed here.
  if (found.length !== (src.match(/files?Button\(/g) || []).length) throw new Error(`opens.ts: cannot read every file button's types in ${screen}.js`);
  return found;
};

export interface Opener { s: string; a: string; h: string; p: number }
// a: the accept list (comma separated); p: rank (most used first, then by group).
export const openers = (): Opener[] => {
  const rank = (t: Tool) => {
    const i = popular.indexOf(t.slug);
    return i >= 0 ? i : 100 + hubOrder.indexOf(t.hub) * 100 + mainTools().indexOf(t);
  };
  return mainTools().flatMap((t) => {
    if (ANY.includes(t.slug)) return [];
    const list = NARROW[t.slug] ? [NARROW[t.slug]] : accepts(t.ui || t.slug);
    const a = [...new Set(list.flatMap((x) => x.split(',')).map((x) => x.trim().toLowerCase()).filter((x) => x && !LOOSE.has(x)))];
    return a.length ? [{ s: t.slug, a: a.join(','), h: t.hub, p: rank(t) }] : [];
  }).sort((x, y) => x.p - y.p);
};
