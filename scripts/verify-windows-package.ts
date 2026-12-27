import { type ChildProcess, execFile, spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { FuseV1Options, getCurrentFuseWire } from "@electron/fuses";
import { checkAsarContents } from "./package-contents";

const run = promisify(execFile);

const FUSE_OFF = 48; // ASCII "0"
const FUSE_ON = 49; // ASCII "1"
const EXPECTED_FUSES: ReadonlyArray<readonly [FuseV1Options, boolean]> = [
  [FuseV1Options.RunAsNode, false],
  [FuseV1Options.EnableCookieEncryption, true],
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable, false],
  [FuseV1Options.EnableNodeCliInspectArguments, false],
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation, true],
  [FuseV1Options.OnlyLoadAppFromAsar, true],
  [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot, false],
  [FuseV1Options.GrantFileProtocolExtraPrivileges, false],
];
const SHIM_MARKER = "// -- CommonJS Shims --";
const CODE_LINE = /^(const|let|var|function|class|async|export|if|for)\b/;
const MAIN_BUNDLES = ["out/main/index.js", "out/main/knowledge-worker.js"];
const STDERR_LIMIT = 4000;

const args = process.argv.slice(2);
const appFolder = resolve(args.find((arg) => !arg.startsWith("--")) ?? "dist/win-unpacked");
const requireUpdateMetadata = args.includes("--require-update-metadata");
const executable = join(appFolder, "Sahkarmi.exe");
const resources = join(appFolder, "resources");

interface ExitInfo {
  code: number | null;
  signal: NodeJS.Signals | null;
}

function describeExit(exit: ExitInfo): string {
  return exit.signal ?? `code ${exit.code}`;
}

async function readVersion(): Promise<string> {
  // A private build (scripts/package-private.ts) carries its own version, not package.json's.
  const given = args.find((arg) => arg.startsWith("--version="))?.slice("--version=".length);
  if (given) return given;
  const manifest = JSON.parse(await readFile("package.json", "utf8")) as { version?: unknown };
  if (typeof manifest.version !== "string") throw new Error("package.json version is missing.");
  return manifest.version;
}

async function checkExecutableHeader(): Promise<void> {
  const bytes = await readFile(executable);
  if (bytes.length < 0x40 || bytes.toString("latin1", 0, 2) !== "MZ") {
    throw new Error("The executable has no MZ header.");
  }
  const peOffset = bytes.readUInt32LE(0x3c);
  const hasPe =
    peOffset + 6 <= bytes.length &&
    bytes[peOffset] === 0x50 &&
    bytes[peOffset + 1] === 0x45 &&
    bytes[peOffset + 2] === 0 &&
    bytes[peOffset + 3] === 0;
  if (!hasPe) throw new Error("The executable has no PE header.");
  const machine = bytes.readUInt16LE(peOffset + 4);
  if (machine !== 0x8664) {
    throw new Error(
      `Expected a Windows x64 executable, but its machine type is 0x${machine.toString(16)}.`,
    );
  }
}

async function checkVersionInfo(version: string): Promise<void> {
  const command =
    "(Get-Item -LiteralPath $env:SAHKARMI_VERIFY_EXE).VersionInfo | " +
    "Select-Object ProductName, FileDescription, ProductVersion, FileVersion | ConvertTo-Json -Compress";
  const { stdout } = await run(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", command],
    { env: { ...process.env, SAHKARMI_VERIFY_EXE: executable }, windowsHide: true },
  );
  const info = JSON.parse(stdout) as Record<string, unknown>;
  const shown = (value: unknown): string => (value == null ? "null" : String(value));
  if (info.ProductName !== "Sahkarmi") {
    throw new Error(`Unexpected product name: ${shown(info.ProductName)} (expected Sahkarmi)`);
  }
  if (info.FileDescription !== "Sahkarmi") {
    throw new Error(
      `Unexpected file description: ${shown(info.FileDescription)} (expected Sahkarmi)`,
    );
  }
  // Windows keeps only numbers in ProductVersion (0.42.0-rc.1 shows as 0.42.0.0); a pre-release
  // must then carry its whole version in FileVersion.
  const [core = version, preRelease] = version.split("-", 2);
  if (typeof info.ProductVersion !== "string" || !info.ProductVersion.startsWith(core)) {
    throw new Error(
      `Unexpected product version: ${shown(info.ProductVersion)} (expected ${version})`,
    );
  }
  if (preRelease && info.FileVersion !== version) {
    throw new Error(`Unexpected file version: ${shown(info.FileVersion)} (expected ${version})`);
  }
}

async function checkUpdateMetadata(): Promise<void> {
  let text: string;
  try {
    text = await readFile(join(resources, "app-update.yml"), "utf8");
  } catch (error) {
    if (!requireUpdateMetadata && (error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  if (!text.includes("provider: github")) {
    throw new Error("The packaged update provider is not GitHub.");
  }
}

async function checkIcon(): Promise<void> {
  const icon = await readFile(join(resources, "icons", "icon.ico"));
  if (icon.length < 6 || icon.readUInt16LE(2) !== 1 || icon.readUInt16LE(4) < 1) {
    throw new Error("The packaged taskbar icon is not a valid .ico file.");
  }
}

async function checkFuses(): Promise<void> {
  const wire = (await getCurrentFuseWire(executable)) as unknown as Record<number, unknown>;
  for (const [fuse, enabled] of EXPECTED_FUSES) {
    const value = wire[fuse];
    if (value !== (enabled ? FUSE_ON : FUSE_OFF)) {
      throw new Error(`Unexpected Electron fuse ${FuseV1Options[fuse]}: ${String(value)}`);
    }
  }
}

async function checkShimPlacement(): Promise<void> {
  for (const bundle of MAIN_BUNDLES) {
    const lines = (await readFile(bundle, "utf8")).split(/\r?\n/);
    const markerIndex = lines.findIndex((line) => line.includes(SHIM_MARKER));
    if (markerIndex < 0) continue;
    if (lines.slice(0, markerIndex).some((line) => CODE_LINE.test(line))) {
      throw new Error(
        `${bundle}: the CommonJS shim landed inside code at line ${markerIndex + 1}.`,
      );
    }
  }
}

function waitForExit(child: ChildProcess, timeoutMs: number): Promise<ExitInfo | null> {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve({ code: child.exitCode, signal: child.signalCode });
  }
  return new Promise((done) => {
    const onExit = (code: number | null, signal: NodeJS.Signals | null): void => {
      clearTimeout(timer);
      done({ code, signal });
    };
    const timer = setTimeout(() => {
      child.off("exit", onExit);
      done(null);
    }, timeoutMs);
    child.once("exit", onExit);
  });
}

async function checkLaunch(): Promise<void> {
  const profile = await mkdtemp(join(tmpdir(), "sahkarmi-package-smoke-"));
  const env = {
    ...process.env,
    SAHKARMI_CODEX_PATH: join(profile, "missing-codex.exe"),
    SAHKARMI_CLAUDE_PATH: join(profile, "missing-claude.exe"),
  };
  const launchArgs = [`--user-data-dir=${profile}`];
  let stderr = "";
  const first = spawn(executable, launchArgs, {
    env,
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"],
  });
  first.stderr?.setEncoding("utf8");
  first.stderr?.on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-STDERR_LIMIT);
  });

  try {
    const early = await waitForExit(first, 3_000);
    if (early) {
      throw new Error(`Packaged Sahkarmi exited during launch (${describeExit(early)}): ${stderr}`);
    }
    if (stderr.includes("Sahkarmi failed to start")) {
      throw new Error(`Packaged Sahkarmi failed to start: ${stderr}`);
    }

    const second = spawn(executable, launchArgs, { env, windowsHide: true, stdio: "ignore" });
    const secondExit = await waitForExit(second, 10_000);
    if (!secondExit) {
      second.kill();
      throw new Error("A second Sahkarmi instance did not exit.");
    }
    if (secondExit.code !== 0 || secondExit.signal !== null) {
      throw new Error(
        `A second Sahkarmi instance exited unexpectedly (${describeExit(secondExit)}).`,
      );
    }
  } finally {
    if (first.pid !== undefined) {
      await run("taskkill.exe", ["/pid", String(first.pid), "/t", "/f"], {
        windowsHide: true,
      }).catch(() => undefined);
    }
    await waitForExit(first, 5_000);
    try {
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      console.warn(`Could not remove the temporary Windows profile: ${String(error)}`);
    }
  }
}

if (process.platform !== "win32") {
  throw new Error("The Windows package verifier must run on Windows.");
}

await Promise.all(
  [
    executable,
    join(resources, "app.asar"),
    join(resources, "licenses", "Electron-LICENSE"),
    join(resources, "licenses", "LICENSES.chromium.html"),
  ].map((file) => access(file)),
);
const version = await readVersion();
await checkExecutableHeader();
await checkVersionInfo(version);
await checkUpdateMetadata();
await checkIcon();
await checkFuses();
checkAsarContents(join(resources, "app.asar"));
await checkShimPlacement();
await checkLaunch();

console.log(`Verified ${appFolder}`);
console.log(
  `Sahkarmi ${version} · Windows x64 · metadata · licenses · ASAR integrity · hardened fuses · launch`,
);
