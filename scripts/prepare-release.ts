import { readFileSync, writeFileSync } from "node:fs";

type Increment = "major" | "minor" | "patch";

const INCREMENTS: readonly Increment[] = ["major", "minor", "patch"];
const UNRELEASED = "## [Unreleased]";

function parseIncrement(value: string | undefined): Increment {
  const match = INCREMENTS.find((item) => item === value);
  if (!match) {
    throw new Error("Usage: bun scripts/prepare-release.ts <major|minor|patch>");
  }
  return match;
}

function bump(version: string, increment: Increment): string {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!parts) {
    throw new Error(`Package version is not semver: ${version}`);
  }
  const [major, minor, patch] = parts.slice(1).map(Number) as [number, number, number];
  if (increment === "major") return `${major + 1}.0.0`;
  if (increment === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

const increment = parseIncrement(process.argv[2]);
const manifest = JSON.parse(readFileSync("package.json", "utf8")) as Record<string, unknown>;
const changelog = readFileSync("CHANGELOG.md", "utf8");

const next = bump(String(manifest.version), increment);
const releaseDate = new Date().toISOString().slice(0, 10);
const heading = `## [${next}] - ${releaseDate}`;

if (!changelog.includes(UNRELEASED)) {
  throw new Error("CHANGELOG.md has no Unreleased heading");
}
if (changelog.includes(`## [${next}]`)) {
  throw new Error(`CHANGELOG.md already contains ${next}`);
}

manifest.version = next;
const updatedChangelog = changelog.replace(UNRELEASED, () => `${UNRELEASED}\n\n${heading}`);

writeFileSync("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync("CHANGELOG.md", updatedChangelog);

console.log(`Prepared Sahkarmi v${next}. Review, commit, push, run preflight, then tag it.`);
