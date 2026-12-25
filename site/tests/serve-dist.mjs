// Serves dist/ with the response headers from public/_headers, as Cloudflare Pages does (the
// path patterns the file uses: exact paths, * and :name). `astro preview` sends none of them,
// and offline behaviour depends on them: the tool frames work offline only from the browser's
// cache, which their Cache-Control headers allow.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
  '.md': 'text/markdown; charset=utf-8', '.webmanifest': 'application/manifest+json', '.onnx': 'application/octet-stream',
};

export function serveDist(port) {
  const root = fileURLToPath(new URL('../dist/', import.meta.url));
  const rules = readFileSync(join(root, '_headers'), 'utf8').split(/\n(?=\/)/).filter((b) => b.startsWith('/')).map((block) => {
    const [path, ...lines] = block.split('\n');
    const headers = {};
    for (const l of lines) { const m = l.match(/^\s+([A-Za-z-]+):\s*(.*)$/); if (m) headers[m[1]] = m[2]; }
    const re = new RegExp('^' + path.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/:[a-z]+/g, '[^/]+') + '$');
    return { re, headers };
  });
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let file = join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root)) { res.writeHead(400); return res.end(); }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); return res.end(readFileSync(join(root, '404.html'))); }
    const headers = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' };
    for (const r of rules) if (r.re.test(url.pathname)) Object.assign(headers, r.headers);
    res.writeHead(200, headers);
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}
