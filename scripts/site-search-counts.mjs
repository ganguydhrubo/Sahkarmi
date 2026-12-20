// Read-only counts the search work must never lose (reviewer, 20 Dec 2026): sitemap addresses,
// indexable pages, pages with structured data, FAQ data, author links, the llms files, the robots
// rules for the named crawlers, and the KEYWORD_MAP rows. Run before and after a change:
//   node scripts/site-search-counts.mjs
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const site = new URL("../website/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (path) => readFileSync(join(site, path), "utf8");
const sitemap = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const pages = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (!/^(assets|app|app-preview|aira-preview|releases|node_modules)$/.test(name)) walk(full);
    } else if (name.endsWith(".html")) pages.push(full);
  }
};
walk(site);

let indexable = 0;
let schema = 0;
let faq = 0;
let author = 0;
const noSchema = [];
for (const file of pages) {
  const html = readFileSync(file, "utf8");
  if (/<meta name="robots" content="[^"]*noindex/i.test(html)) continue;
  indexable += 1;
  const blocks = [
    ...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
  ].map((m) => m[1]);
  if (blocks.length) schema += 1;
  else noSchema.push(relative(site, file));
  if (blocks.some((block) => block.includes('"FAQPage"'))) faq += 1;
  // A visible author link: the founder's profile linked in the page's byline.
  if (/href="https:\/\/www\.linkedin\.com\/in\/dhrubojyoti-gangopadhyay\/?"/.test(html))
    author += 1;
}

const robots = read("robots.txt");
const agents = ["Googlebot", "bingbot", "GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot"];
const keywordMap = readFileSync(
  new URL("../docs/website/Sahkarmi_Website_Review/KEYWORD_MAP.md", import.meta.url),
  "utf8",
);
const result = {
  sitemapAddresses: sitemap.length,
  indexablePages: indexable,
  withStructuredData: schema,
  withoutStructuredData: noSchema,
  withFaqData: faq,
  withAuthorLink: author,
  llmsTxt: existsSync(join(site, "llms.txt")),
  llmsFullTxt: existsSync(join(site, "llms-full.txt")),
  robotsNamesAgents: agents.filter((agent) => robots.toLowerCase().includes(agent.toLowerCase())),
  // Table rows whose target cell links a page on the site (one row per mapped search).
  keywordMapRows: keywordMap
    .split("\n")
    .filter((line) => line.startsWith("|") && line.includes("](http://127.0.0.1:4267/")).length,
};
console.log(JSON.stringify(result, null, 2));
