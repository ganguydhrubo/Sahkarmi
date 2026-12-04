import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const scriptsFolder = import.meta.dirname;
const projectRoot = dirname(scriptsFolder);
const electronBinary =
  process.platform === "win32"
    ? join(projectRoot, "node_modules", "electron", "dist", "electron.exe")
    : join(projectRoot, "node_modules", ".bin", "electron");

/** Runs a child with this console and resolves with its exit code (a signal counts as 1). */
function runChild(command: string, args: string[]): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: process.env, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve(signal ? 1 : (code ?? 1)));
  });
}

const buildFolder = await mkdtemp(join(tmpdir(), "sahkarmi-browser-build-"));
try {
  const bundle = join(buildFolder, "browser-smoke.mjs");
  // Bun itself is the bundler: process.execPath is the running bun executable.
  const buildCode = await runChild(process.execPath, [
    "build",
    join(scriptsFolder, "browser-smoke-electron.ts"),
    "--target=node",
    "--format=esm",
    "--external=electron",
    `--outfile=${bundle}`,
  ]);
  if (buildCode !== 0) throw new Error("Unable to build browser smoke test.");

  const smokeCode = await runChild(electronBinary, [bundle]);
  if (smokeCode !== 0) process.exitCode = smokeCode;
} finally {
  // Windows may still hold a handle on the bundle for a moment; that is not a failure.
  await rm(buildFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
    () => undefined,
  );
}
