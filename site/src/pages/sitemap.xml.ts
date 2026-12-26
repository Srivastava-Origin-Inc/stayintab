// /sitemap.xml for crawlers and tools that look for it by that name. The sitemap integration
// writes /sitemap-index.xml and /sitemap-0.xml; this lists the same pages (a test checks they match).
import { tools, hubs } from '../data/tools';
import { alternatives } from '../data/alternatives';

const SITE = 'https://stayintab.com';

export function GET() {
  const paths = ['/', '/about/', '/privacy/', ...Object.values(hubs).map((h) => h.path), ...tools.map((t) => `/${t.slug}/`), '/alternatives/', ...alternatives.map((a) => `/alternatives/${a.slug}/`)];
  const urls = [...new Set(paths)].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
