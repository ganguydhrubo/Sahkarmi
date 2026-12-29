#!/usr/bin/env node

// Bakes direct installer links into the website pages at deploy time, so every download
// button starts the download immediately instead of opening the GitHub Releases page.
//
// For each platform it uses the newest release that actually has that installer attached,
// so links stay valid while a new release is still building. Runs in GitHub Actions with
// GITHUB_TOKEN (no visitor-side API calls or rate limits). If GitHub cannot be reached the
// page keeps its Releases-page fallback and the deploy continues.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { releaseCopy } from "./site-release.mjs";

const REPO = process.env.GITHUB_REPOSITORY || "ganguydhrubo/sahakarmi";
const file = join(dirname(fileURLToPath(import.meta.url)), "..", "website", "index.html");
// Windows is required. The two Mac files (Apple Silicon and Intel DMG) are attached to a release by
// mac-build.yml some time after the Windows installer, so a Mac file that is not there yet never
// stops the deploy: the pages keep the Mac links they already carry. The Linux build is still
// paused; when it returns, add  linux: /\.AppImage$/i  and its site card.
const PATTERNS = {
  win: /-x64\.exe$/i,
  "mac-arm64": /-arm64\.dmg$/i,
  "mac-x64": /-x64\.dmg$/i,
};

async function releases() {
  const headers = { accept: "application/vnd.github+json", "user-agent": "sahkarmi-site" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=15`, {
    headers,
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}`);
  return (await response.json()).filter((release) => !release.draft && !release.prerelease);
}

function pick(list) {
  const found = {};
  for (const [platform, pattern] of Object.entries(PATTERNS)) {
    for (const release of list) {
      const asset = release.assets.find((candidate) => pattern.test(candidate.name));
      if (asset) {
        found[platform] = {
          url: asset.browser_download_url,
          tag: release.tag_name,
          size: asset.size,
          date: (release.published_at ?? "").slice(0, 10),
          sha256: /^sha256:([0-9a-f]{64})$/i.exec(asset.digest ?? "")?.[1]?.toLowerCase() ?? null,
        };
        break;
      }
    }
  }
  return found;
}

/** Makes an attribute such as data-platform="mac-arm64" safe to place inside a RegExp. */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Replaces the href of every <a> carrying one of the given attributes. */
function setHref(html, attribute, url) {
  const escaped = escapeRegExp(attribute);
  const pattern = new RegExp(`(<a\\b[^>]*\\s${escaped}(?=[\\s>])[^>]*\\shref=")[^"]*(")`, "g");
  const found = pattern.test(html);
  pattern.lastIndex = 0;
  return { html: html.replace(pattern, `$1${url}$2`), changed: found };
}

// release.yml dispatches this deploy right after publishing; the GitHub API can still list the
// previous release for a minute or two, which left the site one version behind. When the tag is
// known, wait (up to 4 minutes) until that release and its Windows installer are visible.
const expectedTag = process.env.EXPECTED_RELEASE_TAG?.trim();
async function releasesWithExpected() {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const current = await releases();
    if (!expectedTag) return current;
    const expected = current.find((release) => release.tag_name === expectedTag);
    if (expected?.assets.some((asset) => PATTERNS.win.test(asset.name))) return current;
    console.log(
      `${expectedTag} not listed with its installer yet (try ${attempt + 1}/24); waiting…`,
    );
    await new Promise((done) => setTimeout(done, 10_000));
  }
  console.warn(
    `::warning::${expectedTag} never appeared with a Windows installer; using the newest listed.`,
  );
  return releases();
}

let list;
try {
  list = await releasesWithExpected();
} catch (error) {
  console.warn(
    `::warning::Download links not updated (${error.message}); keeping the Releases-page fallback.`,
  );
  process.exit(0);
}
const files = pick(list);
if (!files.win) {
  console.warn("::warning::No Windows installer found in recent releases; keeping the fallback.");
  process.exit(0);
}
for (const platform of Object.keys(PATTERNS)) {
  if (!files[platform]) {
    console.warn(
      `::warning::No ${platform} file in recent releases yet; its links stay as they are.`,
    );
  }
}

/** Replaces the text of every element carrying the attribute (used for version and sizes). */
function setText(html, attribute, text) {
  const escaped = escapeRegExp(attribute);
  const pattern = new RegExp(`(<[a-z]+\\b[^>]*\\s${escaped}(?=[\\s>=])[^>]*>)[^<]*(</)`, "g");
  return html.replace(pattern, `$1${text}$2`);
}
const megabytes = (size) => `${Math.round(size / 1_000_000)} MB`;
const version = files.win.tag.replace(/^v/, "");

// winget: once microsoft/winget-pkgs has accepted Sahkarmi.Sahkarmi the pages say so by themselves.
// Elements marked data-winget="pending" are removed and the data-winget="live" ones are shown.
async function wingetAccepted() {
  const headers = { accept: "application/vnd.github+json", "user-agent": "sahkarmi-site" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const response = await fetch(
      "https://api.github.com/repos/microsoft/winget-pkgs/contents/manifests/s/Sahkarmi/Sahkarmi",
      { headers },
    );
    return response.ok;
  } catch {
    return false;
  }
}
const winget = await wingetAccepted();
console.log(`winget   ${winget ? "accepted in winget-pkgs" : "not accepted yet"}`);
function applyWinget(html) {
  if (!winget) return html;
  return html
    .replace(/<(div|span)\b[^>]*\sdata-winget="pending"[^>]*>[\s\S]*?<\/\1>\n?/g, "")
    .replace(/(\sdata-winget="live")\s+hidden/g, "$1");
}

// Every page: the home and install pages must carry the links (Windows always, Mac once its file is
// in a release), other pages may. Every folder that shares the footer is walked: compare/, guides/
// and desko/ were once left out, and their "Download for Windows" stayed on an old version.
const { render } = releaseCopy(version);
const pages = [
  ...readdirSync(dirname(file)),
  ...["coworkers", "videos", "compare", "guides", "desko"].flatMap((folder) => {
    const path = join(dirname(file), folder);
    if (!existsSync(path)) return [];
    return readdirSync(path, { recursive: true }).map(
      (name) => `${folder}/${String(name).replaceAll("\\", "/")}`,
    );
  }),
].filter((name) => name.endsWith(".html") && name !== "404.html");
for (const name of pages) {
  const target = join(dirname(file), name);
  let html = readFileSync(target, "utf8");
  const apply = (attribute, url, required) => {
    const result = setHref(html, attribute, url);
    html = result.html;
    if (required && !result.changed) throw new Error(`No link with ${attribute} found in ${name}`);
  };
  apply("data-download", files.win.url, name === "index.html");
  for (const [platform, asset] of Object.entries(files)) {
    apply(`data-platform="${platform}"`, asset.url, name === "index.html");
    apply(
      `data-platform-tile="${platform}"`,
      asset.url,
      name === "index.html" || name === "install.html",
    );
    html = setText(html, `data-release-size="${platform}"`, megabytes(asset.size));
    if (asset.sha256) html = setText(html, `data-release-sha256="${platform}"`, asset.sha256);
  }
  html = setText(html, "data-release-version", version);
  if (files.win.date) {
    html = setText(html, "data-release-date", files.win.date);
    html = html.replace(
      /(<time\b[^>]*\sdata-release-date)(?:\sdatetime="[^"]*")?/g,
      `$1 datetime="${files.win.date}"`,
    );
  }
  html = html.replace(/"softwareVersion": "[^"]*"/, `"softwareVersion": "${version}"`);
  html = render(name, applyWinget(html));
  writeFileSync(target, html);
}
const textFile = join(dirname(file), "llms.txt");
const plain = readFileSync(textFile, "utf8");
writeFileSync(textFile, render("llms.txt", plain));
if ((await import("node:fs")).existsSync(join(dirname(file), "sitemap.xml")))
  (await import("./site-full-text.mjs")).fullText(dirname(file));
for (const [platform, asset] of Object.entries(files)) {
  console.log(`${platform.padEnd(9)} ${asset.tag}  ${megabytes(asset.size)}  ${asset.url}`);
}
