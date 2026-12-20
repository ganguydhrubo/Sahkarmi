// Exercise both build commands against a disposable copy. No network or packages.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { freemem } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const root = resolve("website");
const parent = resolve(process.argv[2]);
mkdirSync(parent, { recursive: true });
const temp = mkdtempSync(join(parent, "generation-"));
const paths = readdirSync(root, { recursive: true }).filter(
  (name) => /\.html$|^sitemap\.xml$|^llms\.txt$/.test(name) && !name.includes("-preview"),
);
for (const name of paths) {
  mkdirSync(dirname(join(temp, name)), { recursive: true });
  cpSync(join(root, name), join(temp, name));
}
const load = (folder, name) => readFileSync(join(folder, name), "utf8").replaceAll("\r\n", "\n");
for (let round = 1; round <= 2; round++) {
  for (const generator of ["coworker-pages", "video-library"]) {
    while (freemem() < 3 * 2 ** 30) await pause(10000);
    console.log("Free GB", (freemem() / 2 ** 30).toFixed(2));
    execFileSync("bun", ["scripts/build-" + generator + ".ts"], {
      stdio: "inherit",
      env: { ...process.env, SITE_TEST_ROOT: temp },
    });
  }
  const changed = paths.filter((name) => load(root, name) !== load(temp, name));
  const added = readdirSync(temp, { recursive: true }).filter(
    (n) => n.endsWith(".html") && !paths.includes(n),
  );
  console.log(
    "Pass",
    round,
    paths.length,
    "files compared",
    changed.length,
    "changed",
    added.length,
    "added",
    changed.slice(0, 6),
  );
  if (changed.length || added.length) process.exitCode = 1;
}
console.log(temp);
