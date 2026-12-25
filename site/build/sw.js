// StayInTab's service worker: lets pages you have opened work without a connection.
//
// It handles the site's own pages and their styles, fonts and icons, nothing else. Tool frames
// are sandboxed without same-origin access, so browsers never let a service worker see their
// requests; they come from the browser's ordinary cache instead (every file a frame loads has a
// versioned URL and is cached for a year). Nothing here can see what you put into a tool.
//
// build/pwa.mjs writes this file to dist/sw.js, filling in the build id and the files to keep
// from the start.
// Each build changes this line, so browsers see a new worker and install it.
const BUILD = '__BUILD__'; // eslint-disable-line no-unused-vars
const PRECACHE = __PRECACHE__;
const CACHE = 'stayintab';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

// Keep the files a saved page still uses, so an older saved page stays styled; drop the rest.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
    const cache = await caches.open(CACHE);
    const keys = await cache.keys();
    const used = new Set(PRECACHE);
    for (const req of keys) {
      if (!isPage(new URL(req.url))) continue;
      const res = await cache.match(req);
      const html = res ? await res.text() : '';
      for (const m of html.matchAll(/\/_astro\/[^"')\s]+/g)) used.add(m[0]);
    }
    for (const req of keys) {
      const path = new URL(req.url).pathname;
      if (path.startsWith('/_astro/') && !used.has(path)) await cache.delete(req);
    }
    // The page that installed this worker loaded before it existed, so it was never kept: keep
    // it, and any other open page of the site, now. Otherwise the first tool someone opens would
    // not work offline.
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      const url = new URL(client.url);
      if (url.origin === location.origin && isPage(url)) await cache.add(url.pathname).catch(() => {});
    }
    await self.clients.claim();
  })());
});

const isPage = (url) => url.pathname.endsWith('/') && !url.pathname.startsWith('/sandbox/');
// Files whose URL changes whenever their content does: safe to answer from the cache.
const isFixed = (url) => url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/icons/');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Only this site's own files. Not tool frames (never seen here anyway), and not Cloudflare's
  // analytics and bot check, which must reach the network or fail.
  if (url.origin !== location.origin || url.pathname.startsWith('/sandbox/') || url.pathname.startsWith('/cdn-cgi/')) return;

  if (req.mode === 'navigate' && isPage(url)) {
    // Pages: the network first, so a page is always current when online; its copy when offline.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic') await cache.put(url.pathname, res.clone());
        return res;
      } catch {
        return (await cache.match(url.pathname)) || (await cache.match('/offline/')) || Response.error();
      }
    })());
    return;
  }

  if (isFixed(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === 'basic') await cache.put(url.pathname, res.clone());
      return res;
    })());
  }
  // Everything else (favicon, preview images, llms.txt) goes to the network as usual.
});
