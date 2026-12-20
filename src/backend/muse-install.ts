import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * "Install and connect" for Meta Muse (owner, 19-20 Dec: Muse connects like the other AIs). On
 * the person's click only, Sahkarmi fetches Meta's own installer from Meta's own address, saves
 * it to a file in its own folder, notes the file's SHA-256 in the log and runs that file, per
 * user, without changing the PATH. It never pipes a remote script into a shell. Meta publishes
 * no checksum for the installer, so the card says where it came from instead.
 *
 * Meta's installer (dev.meta.ai/install.ps1, read 20 Dec 2026) fetches its launcher from
 * api.meta.ai over https and installs into %LOCALAPPDATA%\Programs\muse; MUSE_NO_MODIFY_PATH
 * leaves the PATH alone.
 */
export const MUSE_INSTALLER_URLS = {
  win32: "https://dev.meta.ai/install.ps1",
  other: "https://dev.meta.ai/install.sh",
} as const;
/** Only Meta's own hosts, over https, also after redirects. */
export const MUSE_INSTALL_HOSTS: readonly string[] = ["dev.meta.ai", "api.meta.ai"];
export const MUSE_INSTALL_TIMEOUT_MS = 5 * 60_000;
const MAX_INSTALLER_BYTES = 1_000_000;

export interface MuseInstallOptions {
  /** The app's own folder for the downloaded installer. */
  directory: string;
  platform?: NodeJS.Platform;
  fetchImpl?: typeof fetch;
  spawnImpl?: typeof spawn;
  timeoutMs?: number;
  log?: (line: string) => void;
  onProgress?: (step: "download" | "run") => void;
}

export function isMetaInstallUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && MUSE_INSTALL_HOSTS.includes(parsed.hostname);
  } catch {
    return false;
  }
}

/** Fetches Meta's installer, saves it, logs its hash and runs the file. Throws on any failure. */
export async function installMuseCode(options: MuseInstallOptions): Promise<void> {
  const platform = options.platform ?? process.platform;
  const windows = platform === "win32";
  const url = windows ? MUSE_INSTALLER_URLS.win32 : MUSE_INSTALLER_URLS.other;
  const fetchImpl = options.fetchImpl ?? fetch;
  options.onProgress?.("download");
  // Redirects are followed one at a time, so every hop is checked against Meta's hosts.
  let current: string = url;
  let response: Response | null = null;
  for (let hop = 0; hop <= 3; hop += 1) {
    if (!isMetaInstallUrl(current))
      throw new Error(`Refused an installer address outside Meta: ${current}`);
    response = await fetchImpl(current, { redirect: "manual" }).catch(() => {
      throw new Error(
        "Meta's installer could not be downloaded: this computer seems to be offline.",
      );
    });
    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      current = new URL(next, current).toString();
      continue;
    }
    break;
  }
  if (!response?.ok)
    throw new Error(
      `Meta's installer could not be downloaded (${response?.status ?? "no answer"}).`,
    );
  const body = Buffer.from(await response.arrayBuffer());
  if (!body.length || body.length > MAX_INSTALLER_BYTES) {
    throw new Error("Meta's installer did not look right (empty or too large).");
  }
  await mkdir(options.directory, { recursive: true });
  const file = join(options.directory, windows ? "muse-install.ps1" : "muse-install.sh");
  await writeFile(file, body);
  const sha256 = createHash("sha256").update(body).digest("hex");
  options.log?.(`muse install: downloaded ${current} (${body.length} bytes, sha256 ${sha256})`);

  options.onProgress?.("run");
  const command = windows ? "powershell.exe" : "bash";
  const args = windows
    ? ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file]
    : [file];
  const spawnImpl = options.spawnImpl ?? spawn;
  await new Promise<void>((resolve, reject) => {
    const child = spawnImpl(command, args, {
      cwd: options.directory,
      env: { ...process.env, MUSE_NO_MODIFY_PATH: "1" },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let tail = "";
    const keep = (chunk: Buffer) => {
      tail = `${tail}${chunk.toString("utf8")}`.slice(-600);
    };
    child.stdout?.on("data", keep);
    child.stderr?.on("data", keep);
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Meta's installer did not finish in five minutes."));
    }, options.timeoutMs ?? MUSE_INSTALL_TIMEOUT_MS);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      options.log?.(`muse install: installer exited ${code}`);
      if (code === 0) resolve();
      else
        reject(
          new Error(
            `Meta's installer stopped (exit ${code}). ${tail.trim().split(/\r?\n/).pop() ?? ""}`.trim(),
          ),
        );
    });
  });
}
