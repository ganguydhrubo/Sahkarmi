// Builds the website's live app preview (website/app-preview/) from the real app screen.
// Run after any change to the app screen that the website should show: node scripts/build-app-preview.mjs
import { renameSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";

await build({ configFile: "vite.preview.config.ts", logLevel: "warn" });
renameSync("website/app-preview/preview.html", "website/app-preview/index.html");
const output = "website/app-preview/index.html";
writeFileSync(output, readFileSync(output, "utf8").replace("  </body>", "    <script src=\"/assets/preview-size.js\"></script>\n  </body>"));
await import("./site-preview-labels.mjs");
console.log("website/app-preview is ready.");
