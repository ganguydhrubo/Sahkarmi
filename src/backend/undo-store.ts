import { copyFile, mkdir, readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

/**
 * A11 G2 layer 2, undo: before a coworker's file change or delete is allowed, the earlier copy of
 * each file inside its folders is kept, so "Undo this coworker's changes" puts the turn's files
 * back. A file the turn creates is noted, so undo removes it again. Limits: files over 500 MB
 * are not kept, 1 GB in all (the turn at work may pass it), 7 days. Spreadsheets and papers the owner's message names are kept as the
 * turn starts, also from other folders (F11). Honest limit: any other file a shell command changes
 * without asking is not covered.
 */
/** A file about to be changed is kept up to this size... */
export const UNDO_MAX_FILE_BYTES = 500 * 1024 * 1024;
/** ...one that was only named in the message (and is mostly just read) up to this one. */
const UNDO_MAX_NAMED_BYTES = 50 * 1024 * 1024;
export const UNDO_MAX_TOTAL_BYTES = 1024 * 1024 * 1024;
export const UNDO_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface Entry {
  /** The file as the coworker touched it. */
  path: string;
  /** The kept copy's name inside the turn folder; null: the file did not exist (created). */
  copy: string | null;
  bytes: number;
  /** Kept only in case: when it was written before the turn. Unchanged at its end, it is let go. */
  before?: number;
  /** When the kept file was written: put back with it (a Mac's copy would get the time of now). */
  was?: number;
  /** When the file was last written as the turn ended (null: gone). Absent: the turn never ended. */
  after?: number | null;
}

/** Files put back, and files somebody changed after the turn, which are left alone. */
export interface UndoResult {
  restored: number;
  kept: number;
}

const writtenAt = async (path: string) => (await stat(path).catch(() => null))?.mtimeMs ?? null;

/** The same moment; setting a file's time may lose the parts below a millisecond. */
const sameTime = (one: number | null, other: number | null) =>
  one === other || (one !== null && other !== null && Math.abs(one - other) < 1);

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

const PAPER = "xlsx|xlsm|xls|csv|ods|docx|doc|odt|pptx|ppt|pdf";
const QUOTED = new RegExp(`["'“‘«\`]([^"'”’»\`\\n]+\\.(?:${PAPER}))["'”’»\`]`, "giu");
const FULL = new RegExp(`(?:[A-Za-z]:[\\\\/]|(?<![\\w.])/)[^"'<>|*?\\n]*?\\.(?:${PAPER})\\b`, "gu");
const PLAIN = new RegExp(`[^\\s"'“”‘’«»\`<>|*?:\\\\/]+\\.(?:${PAPER})\\b`, "giu");
const MOST_NAMED = 10;

/** Full paths a message names; a bare file name is looked for in the coworker's own folders. */
export function namedPapers(text: string, roots: readonly string[]): string[] {
  const words = text.slice(0, 20_000);
  const found = [
    ...[...words.matchAll(FULL)].map((match) => match[0]),
    ...[...words.matchAll(QUOTED)].map((match) => match[1] ?? ""),
    ...[...words.matchAll(PLAIN)].map((match) => match[0]),
  ];
  const paths = found.flatMap((name) =>
    isAbsolute(name) ? [resolve(name)] : roots.map((root) => resolve(root, name)),
  );
  return [...new Set(paths)].slice(0, MOST_NAMED * Math.max(1, roots.length));
}

export class UndoStore {
  readonly #root: string;
  readonly #now: () => number;
  readonly #maxTotal: number;
  /** The last time given out. */
  #last = 0;
  /** Kept since the total was last looked at. */
  #sinceLook = 0;

  constructor(
    userDataPath: string,
    now: () => number = Date.now,
    maxTotal: number = UNDO_MAX_TOTAL_BYTES,
  ) {
    this.#root = join(userDataPath, "undo");
    this.#now = now;
    this.#maxTotal = maxTotal;
  }

  /** Two turns in one millisecond still have an order: the newer one is put back first (78). */
  #stamp(): number {
    this.#last = Math.max(this.#now(), this.#last + 1);
    return this.#last;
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
      return { botId, turnId, at: this.#stamp(), entries: [] };
    }
  }

  /** One change of a turn's list at a time: two at once would lose one of them. */
  #line: Promise<unknown> = Promise.resolve();
  #inLine<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#line.then(work, work);
    this.#line = next.catch(() => undefined);
    return next;
  }

  /** Keeps the earlier copy of each file before the turn changes or deletes it (once per file). */
  backup(
    botId: string,
    turnId: string,
    paths: readonly string[],
    roots: readonly string[],
  ): Promise<number> {
    return this.#inLine(() => this.#backup(botId, turnId, paths, roots, false));
  }

  /** Copies of the spreadsheets and papers a message names, whichever way they get changed. */
  keepNamed(
    botId: string,
    turnId: string,
    text: string,
    roots: readonly string[],
  ): Promise<number> {
    const paths = namedPapers(text, roots);
    if (paths.length === 0) return Promise.resolve(0);
    return this.#inLine(() =>
      this.#backup(
        botId,
        turnId,
        paths,
        paths.map((p) => dirname(p)),
        true,
      ),
    );
  }

  async #backup(
    botId: string,
    turnId: string,
    paths: readonly string[],
    roots: readonly string[],
    inCase: boolean,
  ): Promise<number> {
    const manifest = await this.#manifest(botId, turnId);
    const dir = this.#turnDir(botId, turnId);
    let kept = 0;
    for (const raw of paths) {
      const path = resolve(raw);
      if (!inside(path, roots)) continue;
      const known = manifest.entries.find((entry) => resolve(entry.path) === path);
      if (known) continue;
      const info = await stat(path).catch(() => null);
      if (!info && inCase) continue;
      if (!info) {
        manifest.entries.push({ path, copy: null, bytes: 0 });
        kept += 1;
        continue;
      }
      if (!info.isFile()) continue;
      if (info.size > (inCase ? UNDO_MAX_NAMED_BYTES : UNDO_MAX_FILE_BYTES)) continue;
      const copy = `${manifest.entries.length}.keep`;
      await mkdir(dir, { recursive: true });
      await copyFile(path, join(dir, copy));
      const before = inCase ? { before: info.mtimeMs } : {};
      manifest.entries.push({ path, copy, bytes: info.size, was: info.mtimeMs, ...before });
      this.#sinceLook += info.size;
      kept += 1;
    }
    if (kept > 0) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, "manifest.json"), JSON.stringify(manifest));
    }
    // Not at each small file: the list of all copies is read for it.
    if (this.#sinceLook > this.#maxTotal / 20) await this.#prune(dir).catch(() => undefined);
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
  seal(botId: string, turnId: string): Promise<void> {
    return this.#inLine(() => this.#seal(botId, turnId));
  }

  async #seal(botId: string, turnId: string): Promise<void> {
    const manifest = await this.#manifest(botId, turnId);
    if (manifest.entries.length === 0) return;
    const dir = this.#turnDir(botId, turnId);
    const entries: Entry[] = [];
    for (const entry of manifest.entries) {
      const after = await writtenAt(entry.path);
      if (entry.before !== undefined && after === entry.before) {
        if (entry.copy) await rm(join(dir, entry.copy), { force: true });
      } else entries.push({ ...entry, after });
    }
    if (entries.length === 0) {
      await rm(dir, { recursive: true, force: true });
      return;
    }
    await writeFile(join(dir, "manifest.json"), JSON.stringify({ ...manifest, entries }));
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
      if (entry.after !== undefined && !sameTime(await writtenAt(entry.path), entry.after)) {
        kept += 1;
        continue;
      }
      if (entry.copy === null) {
        await rm(entry.path, { force: true });
      } else {
        await mkdir(dirname(entry.path), { recursive: true });
        await copyFile(join(dir, entry.copy), entry.path);
        // Else the undo of the turn before would take this for somebody's newer work.
        const was = entry.was === undefined ? null : new Date(entry.was);
        if (was) await utimes(entry.path, was, was).catch(() => undefined);
      }
      restored += 1;
    }
    await rm(dir, { recursive: true, force: true });
    return { restored, kept };
  }

  /** Drops kept copies older than 7 days, then the oldest until 1 GB is left. */
  prune(): Promise<void> {
    return this.#inLine(() => this.#prune());
  }

  async #prune(atWork?: string): Promise<void> {
    this.#sinceLook = 0;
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
      if (item.dir === atWork || (!old && total <= this.#maxTotal)) continue;
      await rm(item.dir, { recursive: true, force: true });
      total -= item.bytes;
    }
  }
}
