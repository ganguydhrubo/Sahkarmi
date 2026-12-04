// Opens the built website preview in a headless browser, clicks through the main screens and
// prints every page error. Usage: node scripts/app-preview-probe.mjs <playwright-dir> [out-dir]

import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, resolve } from "node:path";

const [playwrightDir, outDir = "probe-out"] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const { chromium } = require(resolve(playwrightDir));
const root = resolve("website");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
};
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});
await new Promise((done) => server.listen(0, done));
const base = `http://localhost:${server.address().port}`;
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (error) => errors.push(`PAGEERROR ${error.message.slice(0, 300)}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`CONSOLE ${message.text().slice(0, 300)}`);
});
page.on("requestfailed", (request) => errors.push(`FAILED ${request.url()}`));
page.on("response", (response) => {
  if (response.status() >= 400) errors.push(`HTTP ${response.status()} ${response.url()}`);
});

const flush = (label) => {
  const unique = [...new Set(errors.splice(0))];
  console.log(`== ${label}: ${unique.length ? "" : "ok"}`);
  for (const line of unique) console.log(`   ${line}`);
};

await page.goto(`${base}/app-preview/${process.env.PREVIEW_QUERY ?? ""}`);
await page.waitForTimeout(2500);
await page.screenshot({ path: join(outDir, "00-start.png") });
flush("start");

const names = await page.evaluate(() =>
  [...document.querySelectorAll("nav button, aside button, [role=tab]")]
    .map((el) => (el.getAttribute("aria-label") || el.textContent || "").trim())
    .filter(Boolean),
);
console.log("BUTTONS", JSON.stringify([...new Set(names)].slice(0, 60)));

const targets = (process.env.PREVIEW_CLICKS ?? "").split("|").filter(Boolean);
let index = 1;
for (const name of targets) {
  try {
    await page.getByRole("button", { name, exact: true }).first().click({ timeout: 3000 });
    await page.waitForTimeout(1200);
    await page.screenshot({
      path: join(outDir, `${String(index).padStart(2, "0")}-${name.replace(/\W+/g, "_")}.png`),
    });
    const text = await page.evaluate(() => document.body.innerText.length);
    flush(`${name} (text ${text})`);
  } catch (error) {
    flush(`${name} CLICK FAILED ${String(error.message).slice(0, 120)}`);
  }
  index += 1;
}
await browser.close();
server.close();
