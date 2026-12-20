#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
// Writes website/coworkers/*.html and the coworker block of website/sitemap.xml from the
// Marketplace catalogue. Run after changing src/shared/agent-catalog: bun scripts/build-coworker-pages.ts
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderCoworkerPages, withCoworkerSitemap } from "./coworker-pages-lib";

const site =
  process.env.SITE_TEST_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "website");
const pages = renderCoworkerPages();
const folder = join(site, "coworkers");
mkdirSync(folder, { recursive: true });
// Remove pages of coworkers that left the catalogue.
if (!process.env.SITE_TEST_ROOT)
  for (const name of readdirSync(folder))
    if (!pages.has(`coworkers/${name}`)) rmSync(join(folder, name));
for (const [path, html] of pages) writeFileSync(join(site, path), html);

const sitemapFile = join(site, "sitemap.xml");
writeFileSync(sitemapFile, withCoworkerSitemap(readFileSync(sitemapFile, "utf8")));
console.log(`Wrote ${pages.size} coworker pages and updated sitemap.xml.`);
execFileSync(
  process.execPath,
  [join(dirname(fileURLToPath(import.meta.url)), "site-search-pass.mjs")],
  { stdio: "inherit" },
);
// The same finishing every page of the site gets: the small first-view style, then the shared footer.
for (const step of ["site-first-view-apply.mjs", "site-footer-all.mjs"])
  execFileSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), step)], {
    stdio: "inherit",
  });
