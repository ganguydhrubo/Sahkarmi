import { existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { databaseError } from "./database-error";

/** SQLite's "disk I/O error" family, in the low byte of its number. */
const IO_ERROR = 10;
const MAX_WAIT_MS = 10_000;

const DATABASES = [
  "run-events.sqlite",
  "proofs.sqlite",
  join("memory", "memory.sqlite"),
  join("intelligence", "intelligence.sqlite"),
  join("business", "my-business.sqlite"),
];

/** Opens and reads the file once; the fault, or null when it opened. */
function fault(path: string): unknown {
  let db: DatabaseSync | null = null;
  try {
    db = new DatabaseSync(path);
    db.prepare("SELECT count(*) FROM sqlite_schema").get();
    return null;
  } catch (error) {
    return error;
  } finally {
    try {
      db?.close();
    } catch {
      // Never opened.
    }
  }
}

/**
 * After a crash, a Sahkarmi opened again at once can meet the old one still ending: Windows holds
 * the databases' side files a few seconds more, SQLite answers "disk I/O error" (1546), and the
 * proofs and the performance record were off until the next start. So the start waits for them.
 * Only a side file left by a crash is looked at: after a proper Quit there is none, and no wait.
 */
export async function databasesReady(
  userData: string,
  log: (message: string) => void,
  maxWaitMs = MAX_WAIT_MS,
): Promise<void> {
  const from = Date.now();
  for (const name of DATABASES) {
    const path = join(userData, name);
    if (!existsSync(path) || !existsSync(`${path}-shm`)) continue;
    for (;;) {
      const error = fault(path);
      const code = (error as { errcode?: unknown } | null)?.errcode;
      // Anything else is for the store itself to say.
      if (typeof code !== "number" || (code & 0xff) !== IO_ERROR) break;
      if (Date.now() - from >= maxWaitMs) {
        log(`${name} is still held: ${databaseError(error)}`);
        break;
      }
      await new Promise((done) => setTimeout(done, 200));
    }
  }
  const waited = Date.now() - from;
  if (waited >= 200) log(`waited ${waited} ms for the databases of the run before`);
}

/** Waits before each new try to open a store that the run before still held. */
const OPEN_AGAIN_MS = [5_000, 15_000, 60_000, 300_000];

/**
 * Opens a store at once, or a little later in the same run when it is still held: without it the
 * guard against doing a step twice would be off until the next start. True when it came late.
 */
export async function openLater<T>(
  open: () => T,
  use: (store: T) => void,
  failed: (error: unknown, again: boolean) => void,
  waits: readonly number[] = OPEN_AGAIN_MS,
): Promise<boolean> {
  for (let tries = 0; ; tries += 1) {
    let store: T;
    try {
      store = open();
    } catch (error) {
      const wait = waits[tries];
      failed(error, wait !== undefined);
      if (wait === undefined) return false;
      await new Promise((done) => setTimeout(done, wait).unref?.());
      continue;
    }
    use(store);
    return tries > 0;
  }
}
