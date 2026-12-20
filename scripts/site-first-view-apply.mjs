// Gives every reading page the small inline first-view style and loads its full stylesheets without
// blocking the first paint (some pages were added after the first pass and never got it).
// Run from the project folder: node scripts/site-first-view-apply.mjs [--dry]   (safe to run again).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { firstView } from "./site-first-view.mjs";

const dry = process.argv.includes("--dry");
let changed = 0;
const walk = (dir) => {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (["app-preview", "aira-preview", "assets"].includes(item.name)) continue;
    const path = join(dir, item.name);
    if (item.isDirectory()) {
      walk(path);
      continue;
    }
    if (!item.name.endsWith(".html")) continue;
    const old = readFileSync(path, "utf8");
    if (old.includes('id="reader-view"')) continue; // already has it: leave the page as it is
    // Only the page types the first-view style was written and checked for.
    if (!/data-edition="(guide|role|compare)"/.test(old)) continue;
    const next = firstView(old);
    if (next === old) continue;
    changed++;
    console.log("  " + path.replace(/\\/g, "/"));
    if (!dry) writeFileSync(path, next);
  }
};
// A test run points this at a disposable copy of the pages.
walk(process.env.SITE_TEST_ROOT || "website");
console.log(`${changed} pages ${dry ? "would get" : "got"} the first-view style`);
