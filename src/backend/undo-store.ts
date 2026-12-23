import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

/**
 * A11 G2 layer 2, undo: before a coworker's file change or delete is allowed, the earlier copy of
 * each file inside its folders is kept, so "Undo this coworker's changes" puts the turn's files
 * back. A file the turn creates is noted, so undo removes it again. Limits: files over 50 MB are
 * not kept, 1 GB in all, 7 days. Honest limit: what a shell command changes without asking, and
 * anything outside the coworker's folders, is not covered.
 */
export const UNDO_MAX_FILE_BYTES = 50 * 1024 * 1024;
export const UNDO_MAX_TOTAL_BYTES = 1024 * 1024 * 1024;
export const UNDO_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface Entry {
  /** The file as the coworker touched it. */
  path: string;
  /** The kept copy's name inside the turn folder; null: the file did not exist (created). */
  copy: string | null;
  bytes: number;
  /** When the file was last written as the turn ended (null: gone). Absent: the turn never ended. */
  after?: number | null;
}

/** Files put back, and files somebody changed after the turn, which are left alone. */
export interface UndoResult {
  restored: number;
  kept: number;
}

const writtenAt = async (path: string) => (await stat(path).catch(() => null))?.mtimeMs ?? null;

interface Manifest {
  botId: string;
  turnId: string;
  at: number;
  entries: Entry[];
}

function inside(path: string, roots: readonly string[]): boolean {
  return roots.some((root) => {
    const rel = relative(resolve(root), resolve(path));
    return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
  });
}

export class UndoStore {
  readonly #root: string;
  readonly #now: () => number;

  constructor(userDataPath: string, now: () => number = Date.now) {
    this.#root = join(userDataPath, "undo");
    this.#now = now;
  }

  #turnDir(botId: string, turnId: string): string {
    return join(this.#root, encodeURIComponent(botId), encodeURIComponent(turnId));
  }

  async #manifest(botId: string, turnId: string): Promise<Manifest> {
    try {
      return JSON.parse(
        await readFile(join(this.#turnDir(botId, turnId), "manifest.json"), "utf8"),
      ) as Manifest;
    } catch {
      return { botId, turnId, at: this.#now(), entries: [] };
    }
  }

  /** Keeps the earlier copy of each file before the turn changes or deletes it (once per file). */
  async backup(
    botId: string,
    turnId: string,
    paths: readonly string[],
    roots: readonly string[],
  ): Promise<number> {
    const manifest = await this.#manifest(botId, turnId);
    const dir = this.#turnDir(botId, turnId);
    let kept = 0;
    for (const raw of paths) {
      const path = resolve(raw);
      if (!inside(path, roots)) continue;
      if (manifest.entries.some((entry) => resolve(entry.path) === path)) continue;
      const info = await stat(path).catch(() => null);
      if (!info) {
        manifest.entries.push({ path, copy: null, bytes: 0 });
        kept += 1;
        continue;
      }
      if (!info.isFile() || info.size > UNDO_MAX_FILE_BYTES) continue;
      const copy = `${manifest.entries.length}.keep`;
      await mkdir(dir, { recursive: true });
      await copyFile(path, join(dir, copy));
      manifest.entries.push({ path, copy, bytes: info.size });
      kept += 1;
    }
    if (kept > 0) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, "manifest.json"), JSON.stringify(manifest));
    }
    return kept;
  }

  /** The turns of this coworker that can be undone, newest first. */
  async turns(botId: string): Promise<string[]> {
    const base = join(this.#root, encodeURIComponent(botId));
    const names = await readdir(base).catch(() => [] as string[]);
    const found: Array<{ turnId: string; at: number }> = [];
    for (const name of names) {
      const turnId = decodeURIComponent(name);
      const manifest = await this.#manifest(botId, turnId);
      if (manifest.entries.length > 0) found.push({ turnId, at: manifest.at });
    }
    return found.sort((left, right) => right.at - left.at).map((item) => item.turnId);
  }

  /** The turn ended: from now on a newer change to one of its files is somebody else's work. */
  async seal(botId: string, turnId: string): Promise<void> {
    const manifest = await this.#manifest(botId, turnId);
    if (manifest.entries.length === 0) return;
    for (const entry of manifest.entries) entry.after = await writtenAt(entry.path);
    await writeFile(join(this.#turnDir(botId, turnId), "manifest.json"), JSON.stringify(manifest));
  }

  /** The files of the turn that can be put back. */
  async files(botId: string, turnId: string): Promise<string[]> {
    return (await this.#manifest(botId, turnId)).entries.map((entry) => entry.path);
  }

  /** Puts the turn's files back as they were (created files removed), but never over newer work. */
  async undo(botId: string, turnId: string): Promise<UndoResult> {
    const manifest = await this.#manifest(botId, turnId);
    const dir = this.#turnDir(botId, turnId);
    let restored = 0;
    let kept = 0;
    for (const entry of [...manifest.entries].reverse()) {
      if (entry.after !== undefined && (await writtenAt(entry.path)) !== entry.after) {
        kept += 1;
        continue;
      }
      if (entry.copy === null) {
        await rm(entry.path, { force: true });
      } else {
        await mkdir(dirname(entry.path), { recursive: true });
        await copyFile(join(dir, entry.copy), entry.path);
      }
      restored += 1;
    }
    await rm(dir, { recursive: true, force: true });
    return { restored, kept };
  }

  /** Drops kept copies older than 7 days, then the oldest until 1 GB is left. */
  async prune(): Promise<void> {
    const all: Array<{ dir: string; at: number; bytes: number }> = [];
    for (const bot of await readdir(this.#root).catch(() => [] as string[])) {
      for (const turn of await readdir(join(this.#root, bot)).catch(() => [] as string[])) {
        const manifest = await this.#manifest(decodeURIComponent(bot), decodeURIComponent(turn));
        all.push({
          dir: join(this.#root, bot, turn),
          at: manifest.at,
          bytes: manifest.entries.reduce((sum, entry) => sum + entry.bytes, 0),
        });
      }
    }
    all.sort((left, right) => left.at - right.at);
    let total = all.reduce((sum, item) => sum + item.bytes, 0);
    for (const item of all) {
      const old = this.#now() - item.at > UNDO_MAX_AGE_MS;
      if (!old && total <= UNDO_MAX_TOTAL_BYTES) continue;
      await rm(item.dir, { recursive: true, force: true });
      total -= item.bytes;
    }
  }
}
