// Builds the website's live app preview (website/app-preview/) from the real app screen.
// Run after any change to the app screen that the website should show: node scripts/build-app-preview.mjs
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { build } from "vite";

await build({ configFile: "vite.preview.config.ts", logLevel: "warn" });
renameSync("website/app-preview/preview.html", "website/app-preview/index.html");
const output = "website/app-preview/index.html";
// The seasonal Home banner grows without end when the visitor asks for reduced motion (the app sets
// a runaway min-height on it); this keeps the preview's Home readable until the app itself is fixed.
const guard =
  "    <style>@media (prefers-reduced-motion:reduce){.home-view .home-header:has(>.sb-scene){min-height:clamp(134px,18cqi,218px)!important}}</style>\n";
writeFileSync(
  output,
  readFileSync(output, "utf8")
    .replace('    <script type="module"', guard + '    <script type="module"')
    .replace("  </body>", '    <script src="/assets/preview-size.js"></script>\n  </body>'),
);
await import("./site-preview-labels.mjs");
console.log("website/app-preview is ready.");
