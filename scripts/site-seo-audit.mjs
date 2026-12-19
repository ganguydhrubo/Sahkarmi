import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const site = new URL('../website/', import.meta.url);
const sitemap = readFileSync(new URL('sitemap.xml', site), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(https:\/\/sahkarmi\.site[^<]+)<\/loc>/g)].map((m) => m[1]);
const count = { pages: urls.length, h1: 0, title: 0, description: 0, canonical: 0, schema: 0, breadcrumb: 0, noindex: 0, images: 0, imageMeta: 0 };
for (const url of urls) {
  const path = new URL(url).pathname;
  const relative = path === '/' ? 'index.html' : path.slice(1).replace(/\/$/, '/index.html');
  const file = existsSync(new URL(relative, site)) ? new URL(relative, site) : new URL(relative + '.html', site);
  const html = readFileSync(file, 'utf8');
  count.h1 += (html.match(/<h1\b/gi) ?? []).length === 1 ? 1 : 0;
  count.title += /<title>[^<]+<\/title>/i.test(html) ? 1 : 0;
  count.description += /<meta name="description" content="[^"]+"/i.test(html) ? 1 : 0;
  count.canonical += html.includes(`<link rel="canonical" href="${url}"`) ? 1 : 0;
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  try {
    const data = blocks.map((m) => JSON.parse(m[1]));
    count.schema += data.length > 0 ? 1 : 0;
    count.breadcrumb += JSON.stringify(data).includes('BreadcrumbList') ? 1 : 0;
  } catch { console.error(`Invalid structured data: ${path}`); }
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) { count.noindex++; console.error(`Noindex in sitemap: ${path}`); }
  for (const img of html.match(/<img\b[^>]*>/gi) ?? []) {
    count.images++;
    count.imageMeta += /\balt="[^"]*"/.test(img) && /\bwidth="\d+"/.test(img) && /\bheight="\d+"/.test(img) ? 1 : 0;
  }
}
console.log(JSON.stringify(count, null, 2));
if ([count.h1, count.title, count.description, count.canonical, count.schema].some((n) => n !== count.pages) || count.noindex || count.imageMeta !== count.images) process.exitCode = 1;
