import { execFile, spawn } from "node:child_process";

/** Only what a program needs to start; never keys the app was started with. */
const PASSED = [
  "PATH",
  "Path",
  "PATHEXT",
  "SystemRoot",
  "SystemDrive",
  "windir",
  "ComSpec",
  "TEMP",
  "TMP",
  "TMPDIR",
  "HOME",
  "USERPROFILE",
  "LANG",
];

export interface CheckResult {
  ok: boolean;
  /** The end of what it printed. */
  output: string;
}

/**
 * Runs the check command of an automatic rule in the coworker's work folder. The file it is about
 * is passed as SAHKARMI_FILE and never written into the command, so a file name cannot run.
 */
export function runRuleCheck(
  command: string,
  cwd: string,
  file: string | null,
  timeoutMs = 60_000,
): Promise<CheckResult> {
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = {};
    for (const key of PASSED) if (process.env[key] !== undefined) env[key] = process.env[key];
    if (file) env.SAHKARMI_FILE = file;
    const windows = process.platform === "win32";
    const child = spawn(command, {
      cwd,
      env,
      shell: true,
      windowsHide: true,
      detached: !windows,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    let done = false;
    const add = (chunk: Buffer) => {
      output = (output + chunk.toString("utf8")).slice(-2_000);
    };
    child.stdout.on("data", add);
    child.stderr.on("data", add);
    const finish = (ok: boolean, note = "") => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ ok, output: `${output.trim()}${note}`.trim() });
    };
    const timer = setTimeout(() => {
      if (child.pid && windows) {
        execFile(
          "taskkill",
          ["/pid", String(child.pid), "/t", "/f"],
          { windowsHide: true },
          () => undefined,
        );
      } else if (child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill("SIGKILL");
        }
      }
      finish(false, `\nStopped after ${Math.round(timeoutMs / 1000)} seconds.`);
    }, timeoutMs);
    child.on("error", (error) => finish(false, error.message));
    child.on("close", (code) => finish(code === 0));
  });
}
