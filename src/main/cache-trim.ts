import { type Dirent, existsSync } from "node:fs";
import { readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { folderSize } from "./storage-cleanup";

/**
 * Automatic cache trim for the coworkers' browsers.
 *
 * Chromium keeps its cache files open while a browser runs, so nothing is deleted from a browser
 * that may be open. Instead it works across two starts:
 *  1. After the window is on screen, in the background, each browser's cache is measured; a
 *     browser whose cache is over the limit is noted in cache-trim.json.
 *  2. At the next start, before any browser opens, the noted cache folders are renamed (a few
 *     milliseconds) and then deleted in the background.
 * Only rebuildable caches are touched: never cookies, logins, site storage or anything else.
 */

/** Chromium's own caches: always safe to remove, Chromium rebuilds them as needed. */
export const CACHE_FOLDERS = [
  "Cache",
  "Code Cache",
  "GPUCache",
  "DawnGraphiteCache",
  "DawnWebGPUCache",
  "GrShaderCache",
  "ShaderCache",
] as const;

/** A browser whose caches together pass this is trimmed at the next start. */
export const CACHE_LIMIT_BYTES = 100 * 1024 * 1024;
/** Renamed cache folders end with this until they are deleted. */
const OLD_SUFFIX = ".sahkarmi-old";
const STATE_FILE = "cache-trim.json";

interface CacheTrimState {
  v: 1;
  /** Cache folders, relative to userData, to rename at the next start. */
  pending: string[];
  lastTrimAt: string | null;
  lastFreedBytes: number;
}

export interface CacheTrimResult {
  renamed: string[];
  skipped: string[];
}

export interface CacheMeasureResult {
  /** Cache folders noted for the next start. */
  noted: string[];
  /** Bytes freed by deleting folders renamed at this start (or left over earlier). */
  freedBytes: number;
}

/** Browser data folders: each coworker's Electron partition and the Chrome profile Sahkarmi drives. */
async function browserFolders(userData: string): Promise<string[]> {
  const folders: string[] = [];
  const partitions = join(userData, "Partitions");
  for (const entry of await readdir(partitions, { withFileTypes: true }).catch(
    () => [] as Dirent[],
  )) {
    if (entry.isDirectory() && /^sahkarmi-browser/i.test(entry.name)) {
      folders.push(join(partitions, entry.name));
    }
  }
  const chromeProfile = join(userData, "coworker-browser-profile");
  if (existsSync(chromeProfile)) {
    folders.push(chromeProfile);
    for (const entry of await readdir(chromeProfile, { withFileTypes: true }).catch(
      () => [] as Dirent[],
    )) {
      if (entry.isDirectory() && /^(Default|Profile \d+)$/.test(entry.name)) {
        folders.push(join(chromeProfile, entry.name));
      }
    }
  }
  return folders;
}

async function readState(userData: string): Promise<CacheTrimState> {
  const empty: CacheTrimState = { v: 1, pending: [], lastTrimAt: null, lastFreedBytes: 0 };
  try {
    const parsed = JSON.parse(await readFile(join(userData, STATE_FILE), "utf8")) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed as { v?: unknown }).v === 1 &&
      Array.isArray((parsed as { pending?: unknown }).pending)
    ) {
      const state = parsed as CacheTrimState;
      return {
        v: 1,
        pending: state.pending.filter((item): item is string => typeof item === "string"),
        lastTrimAt: typeof state.lastTrimAt === "string" ? state.lastTrimAt : null,
        lastFreedBytes: Number.isFinite(state.lastFreedBytes) ? state.lastFreedBytes : 0,
      };
    }
  } catch {
    // No file yet, or unreadable: start fresh.
  }
  return empty;
}

async function writeState(userData: string, state: CacheTrimState): Promise<void> {
  const target = join(userData, STATE_FILE);
  const temporary = `${target}.tmp`;
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(temporary, target);
}

/** A noted path must still be one of our cache folders inside userData (the file could be edited). */
function isSafeCachePath(relativePath: string): boolean {
  if (relativePath.includes("..")) return false;
  const parts = relativePath.split(/[\\/]+/);
  const name = parts.at(-1) ?? "";
  if (!(CACHE_FOLDERS as readonly string[]).includes(name)) return false;
  return parts[0] === "Partitions" || parts[0] === "coworker-browser-profile";
}

/**
 * Step 2, at start before any coworker browser opens: renames the noted cache folders out of the
 * way. A folder that is still in use cannot be renamed on Windows and is simply skipped.
 */
export async function renameNotedCaches(userData: string): Promise<CacheTrimResult> {
  const result: CacheTrimResult = { renamed: [], skipped: [] };
  const state = await readState(userData);
  if (state.pending.length === 0) return result;
  const stamp = Date.now().toString(36);
  for (const item of state.pending) {
    if (!isSafeCachePath(item)) continue;
    const folder = join(userData, item);
    if (!existsSync(folder)) continue;
    try {
      await rename(folder, `${folder}.${stamp}${OLD_SUFFIX}`);
      result.renamed.push(item);
    } catch {
      result.skipped.push(item);
    }
  }
  await writeState(userData, { ...state, pending: [] }).catch(() => undefined);
  return result;
}

/**
 * Step 1, in the background after start: deletes renamed folders, then measures each browser's
 * caches and notes the ones over the limit for the next start.
 */
export async function measureAndNoteCaches(
  userData: string,
  limitBytes = CACHE_LIMIT_BYTES,
): Promise<CacheMeasureResult> {
  let freedBytes = 0;
  const noted: string[] = [];
  for (const folder of await browserFolders(userData)) {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => [] as Dirent[]);
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.endsWith(OLD_SUFFIX)) continue;
      const path = join(folder, entry.name);
      const size = await folderSize(path);
      try {
        await rm(path, { recursive: true, force: true, maxRetries: 2, retryDelay: 200 });
        freedBytes += size.bytes;
      } catch {
        // Tried again at the next start.
      }
    }
    const caches = entries.filter(
      (entry) => entry.isDirectory() && (CACHE_FOLDERS as readonly string[]).includes(entry.name),
    );
    let total = 0;
    for (const cache of caches) total += (await folderSize(join(folder, cache.name))).bytes;
    if (total <= limitBytes) continue;
    for (const cache of caches) {
      noted.push(relative(userData, join(folder, cache.name)).split(sep).join("/"));
    }
  }
  const state = await readState(userData);
  await writeState(userData, {
    v: 1,
    pending: noted,
    lastTrimAt: freedBytes > 0 ? new Date().toISOString() : state.lastTrimAt,
    lastFreedBytes: freedBytes > 0 ? freedBytes : state.lastFreedBytes,
  });
  return { noted, freedBytes };
}
