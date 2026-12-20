// Makes the home page's first response smaller without touching a word a visitor or a search
// engine reads: it drops line indentation and class names that no stylesheet, script or check
// refers to. Run from the project folder: node scripts/site-slim-home.mjs  (safe to run again).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const file = "website/index.html";
let html = readFileSync(file, "utf8");
const before = Buffer.byteLength(html);

// Everything that could name a class on the home page: the one stylesheet and the scripts it loads,
// every check in scripts/, and the page's own inline styles and scripts. A class is kept if its
// name appears anywhere in these. (The other stylesheets in assets/ belong to other pages.)
const loaded = [
  "story.css",
  "start-home.js",
  "structure.js",
  "horizon.js",
  "home-runtime.js",
  "site-lang.js",
  "navigation.js",
  "download-notify.js",
  "world-map.js",
];
let users = loaded.map((name) => readFileSync(join("website/assets", name), "utf8")).join("\n");
for (const name of readdirSync("scripts")) {
  if (/\.mjs$/.test(name) && name !== "site-slim-home.mjs")
    users += readFileSync(join("scripts", name), "utf8") + "\n";
}
for (const block of html.matchAll(/<(style|script)\b[^>]*>([\s\S]*?)<\/\1>/g))
  users += block[2] + "\n";

let dropped = 0;
html = html.replace(/ class="([^"]*)"/g, (whole, list) => {
  const kept = list.split(/\s+/).filter((name) => name && users.includes(name));
  dropped += list.split(/\s+/).filter(Boolean).length - kept.length;
  return kept.length ? ` class="${kept.join(" ")}"` : "";
});

// Indentation only: each line break stays, so the spacing between words is unchanged.
// The video teaser between its two markers is written by scripts/build-video-library.ts and is
// compared with that script's output byte for byte, so it is left exactly as it is.
const parts = html.split(
  /(<pre[\s\S]*?<\/pre>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|[ \t]*<!-- videos-teaser:start[\s\S]*?<!-- videos-teaser:end -->)/,
);
html = parts
  .map((part, i) =>
    i % 2 ? part : part.replace(/\n[ \t]+(?!<!-- videos-teaser:)/g, "\n").replace(/\n{2,}/g, "\n"),
  )
  .join("");

writeFileSync(file, html);
console.log(
  `home: ${before} -> ${Buffer.byteLength(html)} bytes, ${dropped} unused class names dropped`,
);
