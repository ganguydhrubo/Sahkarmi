// One left edge and one right edge for the whole site: the header, the page content and the footer
// all sit in the same column (1180 px at most; 90% of the window, 92% on phones). Reading pages keep
// their line length; their text now starts at that shared edge instead of floating in the middle.
// Run from the project folder: node scripts/site-one-edge.mjs   (safe to run again).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = "min(1180px,max(90%,min(92%,497px)))";
const edit = (file, pairs) => {
  let text = readFileSync(file, "utf8");
  const before = text;
  for (const [from, to] of pairs) {
    if (text.includes(to)) continue; // already done
    if (!text.includes(from)) throw new Error(`${file}: not found: ${from.slice(0, 70)}`);
    text = text.split(from).join(to);
  }
  if (text !== before) writeFileSync(file, text);
};

// Reading pages: same column as the header; the text keeps its old width (870 or 1080 px).
edit("website/assets/workbench.css", [
  [
    "body:not(.launch) main.wrap{width:min(870px,91%);padding-block:clamp(24px,4vw,58px) 72px}",
    `body:not(.launch) main.wrap{--w:${W};width:var(--w);padding-block:clamp(24px,4vw,58px) 72px;padding-inline-end:max(0px,calc(var(--w) - 870px))}`,
  ],
  [
    "body:not(.launch) main.wrap:is(.wide,:has(.cards)){width:min(1080px,91%)}",
    "body:not(.launch) main.wrap:is(.wide,:has(.cards)){padding-inline-end:max(0px,calc(var(--w) - 1080px))}",
  ],
  // The page map used to sit in the left margin; the free space is now on the right.
  [
    "main.wrap .read-map{position:fixed;inset-inline-start:14px;top:100px;max-height:calc(100vh - 135px);width:calc((100vw - 1080px)/2 - 32px);max-width:240px;",
    "main.wrap:not(.wide):not(:has(.cards)) .read-map{position:fixed;inset-inline-end:calc((100vw - 1180px)/2);top:100px;max-height:calc(100vh - 135px);width:270px;",
  ],
]);
edit("website/assets/studio.css", [
  [
    "body[data-read]:not(.launch)>header:not(.top) .wrap{width:min(1180px,92%);",
    `body[data-read]:not(.launch)>header:not(.top) .wrap{width:${W};`,
  ],
]);
edit("website/assets/site-footer.css", [
  [".site-footer.solo .wrap{width:min(1180px,90%);", `.site-footer.solo .wrap{width:${W};`],
]);
edit("scripts/site-footer-all.mjs", [
  [
    "body[data-read] footer.site-footer .wrap{width:min(1180px,90%);margin-inline:auto}",
    `body[data-read] footer.site-footer .wrap{width:${W};margin-inline:auto}`,
  ],
]);

// The shared header (its style is inline on every page that has it) and the home page's own column.
let pages = 0;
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
    let next = old
      .replace("#site-nav .wrap{width:min(92%,1240px);", `#site-nav .wrap{width:${W};`)
      .replace("#site-nav .wrap{min-height:62px;width:94%}", "#site-nav .wrap{min-height:62px}");
    if (path.replace(/\\/g, "/") === "website/index.html") {
      next = next
        .replace(
          ".chapter,footer>.wrap{width:min(90%,1180px);",
          `.chapter,footer>.wrap{width:${W};`,
        )
        .replace(" .chapter{width:92%}.hero{padding-top:21px}", " .hero{padding-top:21px}");
    }
    if (next !== old) {
      writeFileSync(path, next);
      pages++;
    }
  }
};
walk("website");
console.log(`header column set on ${pages} pages`);
