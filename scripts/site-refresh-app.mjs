import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { freemem } from "node:os";
import { join, resolve } from "node:path";

const project = resolve(import.meta.dirname, "..");
const site = join(project, "website");
const source = resolve(process.argv[2] ?? "");
if (!process.argv[2]) throw new Error("Usage: node scripts/site-refresh-app.mjs <screens-folder>");
const images = [
  {
    name: "first-run.png",
    source: "02-first-run-choose-ai.png",
    alt: "Sahkarmi first run screen for choosing an AI model",
  },
  {
    name: "conversation.png",
    source: "08-chat-working.png",
    alt: "Sahkarmi coworker working on a task in a chat",
  },
  {
    name: "approvals.png",
    source: "23-approvals-waiting.png",
    alt: "Sahkarmi approvals inbox with a task waiting for review",
  },
  {
    name: "browser.png",
    source: "37-browser-pane.png",
    alt: "Sahkarmi browser pane used by an AI coworker",
  },
  {
    name: "models.png",
    source: "45-settings-ai-models.png",
    alt: "Sahkarmi settings for choosing AI models",
  },
];
const replacements = new Map([
  ["setup", "first-run.png"],
  ["conversation", "conversation.png"],
  ["approvals", "approvals.png"],
  ["browser", "browser.png"],
  ["providers", "models.png"],
]);
const destination = join(site, "assets", "app-042");
mkdirSync(destination, { recursive: true });
const htmlFiles = [];
const walk = (dir) => {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (["app-preview", "aira-preview"].includes(item.name)) continue;
    const path = join(dir, item.name);
    if (item.isDirectory()) walk(path);
    else if (item.name.endsWith(".html")) htmlFiles.push(path);
  }
};
walk(site);
for (const image of images) {
  const input = [join(source, image.source), join(source, image.name)].find((path) => {
    try {
      return readFileSync(path).subarray(1, 4).toString() === "PNG";
    } catch {
      return false;
    }
  });
  if (!input) throw new Error(`Missing PNG: ${image.source} or ${image.name}`);
  copyFileSync(input, join(destination, image.name));
  const data = readFileSync(input);
  image.width = data.readUInt32BE(16);
  image.height = data.readUInt32BE(20);
  image.pages = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, "utf8");
    if (
      html.includes(`/assets/app-042/${image.name}`) ||
      (image.name === "first-run.png" && html.includes("/assets/shots/setup-"))
    )
      image.pages.push(
        "/" +
          file
            .slice(site.length + 1)
            .replaceAll("\\", "/")
            .replace(/index\.html$/, ""),
      );
  }
}
for (const file of htmlFiles) {
  let html = readFileSync(file, "utf8");
  html = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const match = tag.match(
      /\/assets\/shots\/(setup|conversation|approvals|browser|providers)-\d+\.webp/,
    );
    if (!match) return tag;
    const image = images.find((item) => item.name === replacements.get(match[1]));
    image.pages.push(
      "/" +
        file
          .slice(site.length + 1)
          .replaceAll("\\", "/")
          .replace(/index\.html$/, ""),
    );
    return tag
      .replace(/\s+srcset="[^"]*"/g, "")
      .replace(/\s+sizes="[^"]*"/g, "")
      .replace(/src="[^"]*"/, `src="/assets/app-042/${image.name}"`)
      .replace(/width="\d+"/, `width="${image.width}"`)
      .replace(/height="\d+"/, `height="${image.height}"`)
      .replace(/alt="[^"]*"/, `alt="${image.alt}"`);
  });
  html = html.replace(
    /https:\/\/sahkarmi\.site\/assets\/shots\/conversation-1440\.webp/g,
    "https://sahkarmi.site/assets/app-042/conversation.png",
  );
  writeFileSync(file, html);
}
for (const image of images) image.pages = [...new Set(image.pages)].sort();
writeFileSync(join(destination, "images.json"), JSON.stringify(images, null, 2) + "\n");
if (freemem() < 3 * 1024 ** 3)
  throw new Error(
    "Less than 3 GB free RAM; pictures copied, preview build deferred. Retry when memory is free.",
  );
execFileSync(process.execPath, [join(project, "scripts", "build-app-preview.mjs")], {
  cwd: project,
  stdio: "inherit",
});
for (const script of ["check-website.mjs", "test-savings.mjs"])
  execFileSync(process.execPath, [join(project, "scripts", script)], {
    cwd: project,
    stdio: "inherit",
  });
