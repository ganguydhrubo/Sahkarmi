import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { compareVersions, INSTALLER_NAME, type InstallAttemptStore } from "./update-service";

/** From this many failed tries on, one more goes by itself at the next start (A15 point 6). */
const LAST_RESORT_AFTER = 2;

function sha512(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha512");
    createReadStream(file, { highWaterMark: 1024 * 1024 })
      .on("error", reject)
      .on("data", (part) => hash.update(part))
      .on("end", () => resolve(hash.digest("base64")));
  });
}

/** The version of the finished installer waiting in the folder; reads two names, no big file. */
async function waitingInstaller(dir: string, currentVersion: string) {
  try {
    const info = JSON.parse(await readFile(join(dir, "update-info.json"), "utf8")) as Record<
      string,
      unknown
    >;
    const { fileName, sha512: expected } = info;
    if (typeof fileName !== "string" || typeof expected !== "string") return null;
    if (basename(fileName) !== fileName) return null;
    const version = fileName.match(INSTALLER_NAME)?.[1];
    if (!version || compareVersions(version, currentVersion) <= 0) return null;
    return { version, expected, file: join(dir, fileName) };
  } catch {
    return null;
  }
}

/**
 * An update that was downloaded but never installed, because the PC was shut down with Sahkarmi
 * open (Electron sends no quit event then), goes in at the next start, before any window or AI
 * program (A15 point 3). At most one such try for each version, so a bad installer never loops.
 * True when the installer runs and the app must exit.
 */
export async function updateAtStart(options: {
  dir: string | null;
  currentVersion: string;
  attempts: InstallAttemptStore;
  /** An installer that already works, or its helper. */
  installing: () => Promise<boolean>;
  launch: (installer: string, version: string) => Promise<void>;
  /** What the helper of the last try left behind; read before a new try takes its place. */
  result?: () => { version: string; code: number } | null;
  /** Puts a result back that this start does not use, for the words in the window. */
  keepResult?: (result: { version: string; code: number }) => void;
  showLine: () => void;
}): Promise<boolean> {
  const { dir, currentVersion, attempts } = options;
  if (!dir) return false;
  const waiting = await waitingInstaller(dir, currentVersion);
  if (!waiting) return false;
  const last = attempts.read();
  const same = last?.version === waiting.version ? last : null;
  if (same?.atStart) return false;
  if (await options.installing()) return false;
  const result = last && !last.told ? (options.result?.() ?? null) : null;
  // An install at closing that left no result was cut off (Windows restarted right after): it
  // never had its chance, and nothing else would try again.
  const cutOff = same?.way === "on-quit" && !same.told && result === null;
  if (same && same.count < LAST_RESORT_AFTER && !cutOff) {
    if (result) options.keepResult?.(result);
    return false;
  }
  let found: string | null = null;
  try {
    found = await sha512(waiting.file);
  } catch (error) {
    // Locked for a moment (a virus scan): it is kept, and the next start tries again (F18).
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") return false;
  }
  if (found !== waiting.expected) {
    // Damaged or gone: never run it; the next check downloads it again.
    await rm(waiting.file, { force: true }).catch(() => undefined);
    await rm(join(dir, "update-info.json"), { force: true }).catch(() => undefined);
    return false;
  }
  // That try failed without anyone hearing of it yet: it is counted at the next normal start.
  const earlier =
    last && !last.told && compareVersions(last.version, currentVersion) > 0
      ? [
          ...(last.earlier ?? []),
          {
            version: last.version,
            at: last.at,
            ...(last.way ? { way: last.way } : {}),
            code: result?.version === last.version ? result.code : null,
          },
        ].slice(-5)
      : [];
  try {
    // Written first: if this cannot be kept, a bad installer could be tried at every start.
    attempts.write({
      version: waiting.version,
      count: (same?.count ?? 0) + 1,
      at: new Date().toISOString(),
      way: "on-start",
      atStart: true,
      ...(earlier.length > 0 ? { earlier } : {}),
    });
  } catch {
    return false;
  }
  options.showLine();
  try {
    await options.launch(waiting.file, waiting.version);
    return true;
  } catch {
    return false;
  }
}
