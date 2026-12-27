/**
 * Checks an unpacked macOS build of Sahkarmi before it is shipped.
 *
 * Usage: bun scripts/verify-macos-package.ts [path/to/Sahkarmi.app] [arm64|x64]
 *
 * Run from the repository root (the expected version comes from ./package.json).
 * Stops at the first problem and exits non-zero; prints a short summary on success.
 */
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { FuseV1Options, getCurrentFuseWire } from "@electron/fuses";
import { checkAsarContents } from "./package-contents";

const execFileAsync = promisify(execFile);

const [bundleArg, chipArg] = process.argv.slice(2);
const intel = (chipArg ?? process.arch) === "x64";
const chipWord = intel ? "x86_64" : "arm64";
const bundle = resolve(
  bundleArg ?? (intel ? "dist/mac/Sahkarmi.app" : "dist/mac-arm64/Sahkarmi.app"),
);

const contents = join(bundle, "Contents");
const resourcesDir = join(contents, "Resources");
const appBinary = join(contents, "MacOS", "Sahkarmi");
const openCodeBinary = join(resourcesDir, "bin", "opencode");

const FIRST_COPY_GRACE_MS = 8_000;
const SECOND_COPY_LIMIT_MS = 45_000;
const SHUTDOWN_GRACE_MS = 2_000;
const STDERR_TAIL = 4_000;

/** Fuse states the shipped binary must carry; the wire stores "1" (49) for on and "0" (48) for off. */
const wantedFuses: Array<[FuseV1Options, boolean]> = [
  [FuseV1Options.RunAsNode, false],
  [FuseV1Options.EnableCookieEncryption, true],
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable, false],
  [FuseV1Options.EnableNodeCliInspectArguments, false],
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation, true],
  [FuseV1Options.OnlyLoadAppFromAsar, true],
  [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot, false],
  [FuseV1Options.GrantFileProtocolExtraPrivileges, false],
];

type Exit = { code: number | null; signal: NodeJS.Signals | null };

function exitText(exit: Exit): string {
  return exit.signal ?? `code ${exit.code}`;
}

function expectEqual(label: string, actual: unknown, expected: string): void {
  if (actual !== expected) {
    throw new Error(`Unexpected ${label}: ${String(actual)} (expected ${expected})`);
  }
}

async function describeFile(path: string): Promise<string> {
  const { stdout } = await execFileAsync("file", [path]);
  return stdout.trim();
}

/** Resolves with the exit details, or with null if the process is still running after `ms`. */
function waitForExit(child: ChildProcess, ms: number): Promise<Exit | null> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve({ code: child.exitCode, signal: child.signalCode });
  }
  return new Promise((done) => {
    const timer = setTimeout(() => {
      child.off("exit", onExit);
      done(null);
    }, ms);
    function onExit(code: number | null, signal: NodeJS.Signals | null): void {
      clearTimeout(timer);
      done({ code, signal });
    }
    child.once("exit", onExit);
  });
}

async function checkBundleFiles(): Promise<void> {
  await Promise.all(
    [
      appBinary,
      join(resourcesDir, "app.asar"),
      join(resourcesDir, "icon.icns"),
      join(resourcesDir, "licenses", "Electron-LICENSE"),
      join(resourcesDir, "licenses", "LICENSES.chromium.html"),
    ].map((path) => access(path)),
  );
}

async function checkInfoPlist(version: string): Promise<void> {
  const { stdout } = await execFileAsync("plutil", [
    "-convert",
    "json",
    "-o",
    "-",
    join(contents, "Info.plist"),
  ]);
  const info = JSON.parse(stdout) as Record<string, unknown>;

  expectEqual("display name", info.CFBundleDisplayName, "Sahkarmi");
  expectEqual("executable name", info.CFBundleExecutable, "Sahkarmi");
  expectEqual("bundle identifier", info.CFBundleIdentifier, "in.sahkarmi.desktop");
  expectEqual("application icon", info.CFBundleIconFile, "icon.icns");
  expectEqual("minimum macOS version", info.LSMinimumSystemVersion, "12.0");
  if (!info.ElectronAsarIntegrity) throw new Error("ASAR integrity metadata is missing.");
  expectEqual("application version", info.CFBundleShortVersionString, version);
}

async function checkAppChip(): Promise<void> {
  const description = await describeFile(appBinary);
  if (!description.includes(chipWord)) {
    throw new Error(`Expected a ${chipWord} executable: ${description}`);
  }
}

/** The free AI only works if the bundled OpenCode matches the chip and actually runs. */
async function checkOpenCode(): Promise<string> {
  await access(openCodeBinary);
  const description = await describeFile(openCodeBinary);
  if (!description.includes(chipWord)) {
    throw new Error(`Bundled OpenCode is not ${chipWord}: ${description}`);
  }
  let answer = "";
  try {
    const { stdout, stderr } = await execFileAsync(openCodeBinary, ["--version"]);
    answer = `${stdout}${stderr}`.trim();
  } catch (error) {
    answer = error instanceof Error ? error.message : String(error);
  }
  if (!/\d+\.\d+\.\d+/.test(answer)) {
    throw new Error(`Bundled OpenCode did not answer --version: ${answer}`);
  }
  return answer;
}

async function checkFuses(): Promise<void> {
  const wire = await getCurrentFuseWire(appBinary);
  for (const [fuse, on] of wantedFuses) {
    const value = wire[fuse];
    if (value !== (on ? 49 : 48)) {
      throw new Error(`Unexpected Electron fuse ${FuseV1Options[fuse]}: ${value}`);
    }
  }
}

async function checkLaunch(): Promise<void> {
  const profile = await mkdtemp(join(tmpdir(), "sahkarmi-package-smoke-"));
  const env = { ...process.env, SAHKARMI_CODEX_PATH: join(profile, "missing-codex") };
  const launchArgs = [`--user-data-dir=${profile}`];

  let stderrTail = "";
  const first = spawn(appBinary, launchArgs, { env, stdio: ["ignore", "ignore", "pipe"] });
  first.stderr?.on("data", (chunk: Buffer) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-STDERR_TAIL);
  });

  try {
    const early = await waitForExit(first, FIRST_COPY_GRACE_MS);
    if (early) {
      throw new Error(`Packaged Sahkarmi exited during launch (${exitText(early)}): ${stderrTail}`);
    }

    // The single-instance lock should make a second copy on the same profile quit on its own.
    const second = spawn(appBinary, launchArgs, { env, stdio: "ignore" });
    const secondExit = await waitForExit(second, SECOND_COPY_LIMIT_MS);
    if (!secondExit) {
      second.kill("SIGKILL");
      throw new Error("A second Sahkarmi instance did not exit.");
    }
    if (secondExit.code !== 0 || secondExit.signal) {
      throw new Error(`A second Sahkarmi instance exited unexpectedly (${exitText(secondExit)}).`);
    }
  } finally {
    first.kill("SIGTERM");
    if (!(await waitForExit(first, SHUTDOWN_GRACE_MS))) first.kill("SIGKILL");
    await rm(profile, { recursive: true, force: true });
  }
}

const manifest = JSON.parse(await readFile("package.json", "utf8")) as { version: string };

await checkBundleFiles();
await checkInfoPlist(manifest.version);
await checkAppChip();
const openCodeVersion = await checkOpenCode();
await checkFuses();
checkAsarContents(join(resourcesDir, "app.asar"));
await checkLaunch();

console.log(`Verified ${bundle}`);
console.log(
  `Sahkarmi ${manifest.version} · ${chipWord} · OpenCode ${openCodeVersion} · icon · licenses · ASAR integrity · hardened fuses · launch`,
);
