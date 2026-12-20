import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const site = new URL("../website/", import.meta.url);
const sitemap = readFileSync(new URL("sitemap.xml", site), "utf8");
const urls = [...sitemap.matchAll(/<loc>(https:\/\/sahkarmi\.site[^<]+)<\/loc>/g)].map((m) => m[1]);
const count = {
  pages: urls.length,
  h1: 0,
  title: 0,
  description: 0,
  canonical: 0,
  schema: 0,
  breadcrumb: 0,
  noindex: 0,
  images: 0,
  imageMeta: 0,
};
const titles = new Set();
const descriptions = new Set();
const anchors = new Map();
const local = [];
const problems = [];
for (const url of urls) {
  const path = new URL(url).pathname;
  const relative = path === "/" ? "index.html" : path.slice(1).replace(/\/$/, "/index.html");
  const file = existsSync(new URL(relative, site))
    ? new URL(relative, site)
    : new URL(relative + ".html", site);
  const html = readFileSync(file, "utf8");
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1];
  const description = html.match(/<meta name="description" content="([^"]+)"/i)?.[1];
  if (titles.has(title) || descriptions.has(description))
    problems.push("Duplicate metadata " + url);
  titles.add(title);
  descriptions.add(description);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  anchors.set(path, new Set(ids));
  if (new Set(ids).size !== ids.length) problems.push("Duplicate id " + url);
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+#[^"]+|#[^"]+)"/g)) {
    const link = new URL(href, url);
    if (link.origin === "https://sahkarmi.site") local.push([path, link]);
  }
  if (
    (html.match(/<header\b/g) || []).length !== 1 ||
    !html.includes('id="site-nav"') ||
    (html.match(/data-site-lang="/g) || []).length !== 17
  )
    problems.push("Navigation " + url);
  if (/^\/(guides|compare)\//.test(path)) {
    const founder = "https://www.linkedin.com/in/dhrubojyoti-gangopadhyay/";
    if (
      !html.includes('class="search-author">By <a href="' + founder + '"') ||
      ![...html.matchAll(/"author":\s*\{[^}]*\}/g)].some((m) => m[0].includes(founder))
    )
      problems.push("Author " + url);
  }
  count.h1 += (html.match(/<h1\b/gi) ?? []).length === 1 ? 1 : 0;
  count.title += /<title>[^<]+<\/title>/i.test(html) ? 1 : 0;
  count.description += /<meta name="description" content="[^"]+"/i.test(html) ? 1 : 0;
  count.canonical += html.includes(`<link rel="canonical" href="${url}"`) ? 1 : 0;
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  try {
    const data = blocks.map((m) => JSON.parse(m[1]));
    count.schema += data.length > 0 ? 1 : 0;
    count.breadcrumb += JSON.stringify(data).includes("BreadcrumbList") ? 1 : 0;
  } catch {
    console.error(`Invalid structured data: ${path}`);
  }
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) {
    count.noindex++;
    console.error(`Noindex in sitemap: ${path}`);
  }
  for (const img of html.match(/<img\b[^>]*>/gi) ?? []) {
    count.images++;
    count.imageMeta +=
      /\balt="[^"]*"/.test(img) && /\bwidth="\d+"/.test(img) && /\bheight="\d+"/.test(img) ? 1 : 0;
  }
}
for (const [source, link] of local) {
  const dest = anchors.get(link.pathname);
  if (dest && !dest.has(decodeURIComponent(link.hash.slice(1))))
    problems.push(source + " links to missing " + link.pathname + link.hash);
}
if (problems.length) {
  console.error(problems.slice(0, 10));
  process.exitCode = 1;
}
console.log(
  "Distinct titles",
  titles.size,
  "descriptions",
  descriptions.size,
  "internal fragment references",
  local.length,
  "problems",
  problems.length,
);
console.log(JSON.stringify(count, null, 2));
if (
  [count.h1, count.title, count.description, count.canonical, count.schema].some(
    (n) => n !== count.pages,
  ) ||
  count.noindex ||
  count.imageMeta !== count.images
)
  process.exitCode = 1;
