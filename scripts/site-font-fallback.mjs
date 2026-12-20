// Stops the page moving when the web font arrives late: a fallback face with Inter's measurements
// (Arial, resized) stands in until then. It patches studio.css and every page that carries the
// font rule inline. Run from the project folder: node scripts/site-font-fallback.mjs  (safe to run again).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const face =
  '@font-face{font-family:"Studio Fallback";src:local("Arial"),local("Liberation Sans"),local("Arimo");size-adjust:107.12%;ascent-override:90.44%;descent-override:22.52%;line-gap-override:0%}';
const files = ["website/assets/studio.css"];
const walk = (dir) => {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (["app-preview", "aira-preview", "assets"].includes(item.name)) continue;
    const path = join(dir, item.name);
    if (item.isDirectory()) walk(path);
    else if (item.name.endsWith(".html")) files.push(path);
  }
};
walk("website");

let changed = 0;
for (const file of files) {
  const old = readFileSync(file, "utf8");
  if (!old.includes("font-family:Studio;src:") || old.includes("Studio Fallback")) continue;
  // The fallback face goes in front of the first Studio face; every font list that starts with the
  // web font names the fallback next.
  const next = old
    .replace("@font-face{font-family:Studio;src:", face + "\n@font-face{font-family:Studio;src:")
    .replace(/(--studio:(?:Reading,)?Studio),/g, '$1,"Studio Fallback",');
  if (next !== old) {
    writeFileSync(file, next);
    changed++;
  }
}
console.log(`font fallback added to ${changed} files`);
