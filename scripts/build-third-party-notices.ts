// Writes THIRD_PARTY_NOTICES.txt: the name, version, licence and licence text of every library
// that ships inside the app. Run after any dependency change: bun scripts/build-third-party-notices.ts
// `--check` only reports (exit 1 on a licence that is not on the allowed list, or a stale file).
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const OUTPUT = "THIRD_PARTY_NOTICES.txt";
// Build-time packages whose files end up inside the app screen or next to it.
// Window-only libraries are devDependencies since A7b (the window bundle carries them, so the
// package does not copy them twice), but they still ship and keep their licences here.
const BUNDLED_DEV = [
  "@fontsource/hind-siliguri",
  "@fontsource/mukta",
  "electron",
  "mermaid",
  "katex",
  "@dschz/solid-flow",
  "@fontsource-variable/inter",
  "fuzzysort",
  "solid-js",
];
// Code copied into the repo once, not installed: each folder holds a package.json and a licence.
const VENDORED = ["vendor/tailwindcss"];
// Licences that allow shipping inside an app sold under its own licence (no copyleft on the app).
const ALLOWED =
  /^(MIT|MIT-0|ISC|Apache-2\.0|BSD-2-Clause|BSD-3-Clause|0BSD|OFL-1\.1|BlueOak-1\.0\.0|Unlicense|CC0-1\.0|CC-BY-4\.0|Python-2\.0|Zlib|MPL-2\.0|EPL-2\.0)$/;
// Vendor terms, not open-source licences: allowed by name, listed with their own text.
const VENDOR_TERMS = /^@anthropic-ai\/claude-agent-sdk(-|$)/;

interface Manifest {
  name: string;
  version: string;
  license?: string | { type?: string };
  licenses?: Array<{ type?: string }>;
  repository?: string | { url?: string };
  homepage?: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

function findPackage(name: string, from: string): string | null {
  let dir = from;
  for (;;) {
    const candidate = join(dir, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function licenceOf(manifest: Manifest): string {
  const raw =
    typeof manifest.license === "string"
      ? manifest.license
      : (manifest.license?.type ?? manifest.licenses?.map((entry) => entry.type).join(" OR "));
  return (raw ?? "UNKNOWN").replace(/^\((.*)\)$/, "$1");
}

// Packages whose package.json names no licence but whose licence file does.
const LICENCE_FROM_FILE: Record<string, string> = { khroma: "MIT" };

function licenceText(dir: string): string {
  const file = readdirSync(dir)
    .filter((name) => /^(licen[sc]e|copying|notice)/i.test(name))
    .sort()
    .map((name) => join(dir, name))
    .find((path) => existsSync(path));
  return file ? readFileSync(file, "utf8").replace(/\r\n/g, "\n").trim() : "";
}

const root = process.cwd();
const own = JSON.parse(readFileSync("package.json", "utf8")) as Manifest;
const found = new Map<string, { manifest: Manifest; dir: string }>();
const queue: Array<{ name: string; from: string; optional: boolean }> = [
  ...Object.keys(own.dependencies ?? {}),
  ...BUNDLED_DEV,
].map((name) => ({ name, from: root, optional: false }));

while (queue.length > 0) {
  const next = queue.pop();
  if (!next) break;
  const dir = findPackage(next.name, next.from);
  if (!dir) {
    // Optional packages for other operating systems are not installed here.
    if (next.optional) continue;
    throw new Error(`${next.name} is not installed (needed from ${next.from})`);
  }
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Manifest;
  const key = `${manifest.name}@${manifest.version}`;
  if (found.has(key)) continue;
  found.set(key, { manifest, dir });
  // Electron's own build tools do not ship; only its runtime (licence in resources/licenses).
  if (manifest.name === "electron") continue;
  for (const name of Object.keys(manifest.dependencies ?? {}))
    queue.push({ name, from: dir, optional: false });
  for (const name of Object.keys(manifest.optionalDependencies ?? {}))
    queue.push({ name, from: dir, optional: true });
}

for (const dir of VENDORED) {
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as Manifest;
  found.set(`${manifest.name}@${manifest.version}`, { manifest, dir });
}

const problems: string[] = [];
const sections: string[] = [];
const summary: string[] = [];
for (const key of [...found.keys()].sort((a, b) => a.localeCompare(b, "en"))) {
  const entry = found.get(key);
  if (!entry) continue;
  const { manifest, dir } = entry;
  const licence = LICENCE_FROM_FILE[manifest.name] ?? licenceOf(manifest);
  const vendor = VENDOR_TERMS.test(manifest.name);
  const accepted = licence.split(/\s+(?:OR|AND)\s+/).some((part) => ALLOWED.test(part.trim()));
  if (!vendor && !accepted) problems.push(`${key}: ${licence}`);
  const repository =
    typeof manifest.repository === "string" ? manifest.repository : manifest.repository?.url;
  const text = licenceText(dir);
  summary.push(`${key}  (${licence})`);
  sections.push(
    [
      "-".repeat(80),
      key,
      `Licence: ${licence}`,
      ...(repository || manifest.homepage ? [`Source: ${repository ?? manifest.homepage}`] : []),
      "",
      text || "(The package carries no licence file; the licence named above applies.)",
    ].join("\n"),
  );
}

const output = `${[
  "THIRD-PARTY NOTICES",
  "",
  "Sahkarmi is licensed under the Big Time Public License 2.0.0 (see LICENSE and NOTICE).",
  "It includes the open-source libraries listed below. Each one stays under its own licence,",
  "printed here as its authors require. Electron, Chromium, OpenCode, KaTeX and Mermaid licence",
  "files are also in the app's resources/licenses folder; fonts are covered in NOTICE.",
  "",
  `Libraries: ${summary.length}`,
  "",
  ...summary,
  "",
  ...sections,
].join("\n")}\n`;

if (problems.length > 0) {
  console.error(`Licences that need a decision:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
if (process.argv.includes("--check")) {
  const current = existsSync(OUTPUT) ? readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== output) {
    console.error(`${OUTPUT} is out of date. Run: bun scripts/build-third-party-notices.ts`);
    process.exit(1);
  }
  console.log(`${OUTPUT} is up to date (${summary.length} libraries).`);
} else {
  writeFileSync(OUTPUT, output);
  console.log(`${OUTPUT}: ${summary.length} libraries.`);
}
