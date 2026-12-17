/**
 * The owner's private Windows build: the normal app plus the Sahkarmi Hands-on helper and its
 * licence texts. The public build config is not changed and carries no helper.
 *
 *   bun scripts/package-private.ts [version]     (default 0.41.9; the version is never committed)
 *
 * Builds with --publish never into dist-private/, then checks the helper inside the package
 * against its pinned size and SHA-256. Nothing is uploaded anywhere.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { parse, stringify } from "yaml";
import { HELPER_PINS } from "../src/main/handson-helper";

const root = resolve(__dirname, "..");
const version = process.argv[2] ?? "0.41.9";
const helperDir = join(root, "build", "handson", "win32-x64");
const helper = join(helperDir, "sahkarmi-handson.exe");
const pin = HELPER_PINS["win32-x64"];

function fail(message: string): never {
  console.error(`Private build: ${message}`);
  process.exit(1);
}
const sha = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

if (process.platform !== "win32") fail("Windows only.");
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`"${version}" is not a version like 0.41.9.`);
if (!pin) fail("no pinned helper for Windows x64.");
if (!existsSync(helper)) fail(`the helper is missing (${helper}).`);
if (sha(helper) !== pin.sha256 || readFileSync(helper).length !== pin.size) {
  fail("the helper does not match its pinned size and SHA-256.");
}

// Licence texts ship (they are required); third-party files get neutral names.
const licences = join(root, "out", "private-handson-licences");
rmSync(licences, { recursive: true, force: true });
mkdirSync(licences, { recursive: true });
for (const name of ["LICENSE-APACHE", "LICENSE-MIT", "NOTICE"]) {
  cpSync(join(helperDir, name), join(licences, name));
}
const third = join(helperDir, "THIRD_PARTY_LICENSES");
readdirSync(third)
  .sort()
  .forEach((name, index) => {
    const kind = name
      .replace(/\.txt$/, "")
      .split("-")
      .slice(-2)
      .join("-");
    cpSync(join(third, name), join(licences, `third-party-${index + 1}-${kind}.txt`));
  });

const base = parse(readFileSync(join(root, "electron-builder.yml"), "utf8")) as Record<
  string,
  unknown
>;
const config = {
  ...base,
  directories: { ...(base.directories as object), output: "dist-private" },
  extraMetadata: { version },
  extraResources: [
    ...((base.extraResources as unknown[]) ?? []),
    { from: "build/handson/win32-x64/sahkarmi-handson.exe", to: "bin/sahkarmi-handson.exe" },
    { from: "out/private-handson-licences", to: "licenses/handson" },
  ],
};
const configFile = join(root, "out", "electron-builder.private.yml");
writeFileSync(configFile, stringify(config));

const run = (command: string, args: string[]) => {
  console.log(`Private build: ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) fail(`${command} ${args[0] ?? ""} failed.`);
};
run("bun", ["run", "build"]);
run("bun", ["run", "fetch:opencode"]);
run("bunx", ["electron-builder", "--win", "--x64", "--publish", "never", "--config", configFile]);

const packaged = join(
  root,
  "dist-private",
  "win-unpacked",
  "resources",
  "bin",
  "sahkarmi-handson.exe",
);
if (!existsSync(packaged) || sha(packaged) !== pin.sha256) {
  fail("the helper inside the package does not match its pin.");
}
if (
  !existsSync(
    join(root, "dist-private", "win-unpacked", "resources", "licenses", "handson", "LICENSE-MIT"),
  )
) {
  fail("the helper's licence texts are missing from the package.");
}
const installer = readdirSync(join(root, "dist-private")).find((name) => name.endsWith(".exe"));
console.log(
  `Private build: done, version ${version}. Installer: dist-private/${installer ?? "(none)"}.`,
);
console.log("Private build: nothing was uploaded. Install only with the owner's word.");
