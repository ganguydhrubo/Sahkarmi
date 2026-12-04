import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const REQUIRED_SECRETS = [
  "CSC_LINK",
  "CSC_KEY_PASSWORD",
  "APPLE_ID",
  "APPLE_APP_SPECIFIC_PASSWORD",
  "APPLE_TEAM_ID",
] as const;

function run(command: string, args: string[]): string {
  return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

const manifest = JSON.parse(readFileSync("package.json", "utf8")) as { version?: unknown };
const changelog = readFileSync("CHANGELOG.md", "utf8");
const version = String(manifest.version);
const problems: string[] = [];

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  problems.push("package version is not semver");
}
if (!changelog.includes(`## [${version}]`)) {
  problems.push(`CHANGELOG.md has no ${version} release heading`);
}
if (run("git", ["status", "--porcelain"]).trim() !== "") {
  problems.push("working tree is not clean");
}
if (run("git", ["rev-list", "--left-right", "--count", "origin/main...HEAD"]).trim() !== "0\t0") {
  problems.push("main is not synchronized with origin/main");
}
if (run("git", ["tag", "--list", `v${version}`]).trim() !== "") {
  problems.push(`tag v${version} already exists`);
}
if (
  !run("security", ["find-identity", "-v", "-p", "codesigning"]).includes(
    "Developer ID Application:",
  )
) {
  problems.push("Developer ID Application certificate is not installed locally");
}

let secretListing = "";
try {
  secretListing = run("gh", ["secret", "list", "--env", "release"]);
} catch {
  problems.push("GitHub release secrets could not be inspected");
}
const secretLines = secretListing.split(/\r?\n/);
for (const name of REQUIRED_SECRETS) {
  if (!secretLines.some((line) => line.startsWith(`${name}\t`))) {
    problems.push(`GitHub release secret ${name} is missing`);
  }
}

if (problems.length > 0) {
  const lines = problems.map((problem) => `- ${problem}`).join("\n");
  console.error(`Sahkarmi release preflight failed:\n\n${lines}\n\nNo release tag was created.`);
  process.exit(1);
}

console.log(`Sahkarmi v${version} release preflight passed.`);
