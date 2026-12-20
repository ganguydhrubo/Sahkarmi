import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../website/index.html", import.meta.url);
let html = readFileSync(file, "utf8");
const start = html.indexOf('  <script>\n    document.documentElement.classList.add("js")');
const end = html.indexOf("  </script>", start);
if (start < 0 || end < 0) throw new Error("Home runtime script not found");
const runtime = html.slice(start + "  <script>\n".length, end);
writeFileSync(new URL("../website/assets/home-runtime.js", import.meta.url), runtime);
html =
  html.slice(0, start) +
  '  <script src="/assets/home-runtime.js"></script>' +
  html.slice(end + "  </script>".length);
writeFileSync(file, html);
console.log(`Moved ${runtime.length} characters after the main content into an external script.`);
