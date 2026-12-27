// @vitest-environment node

import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { databasesReady, openLater } from "./database-ready";

let dir: string;
let path: string;
const log: string[] = [];

/** A database as a crash leaves it: its side files are still there. */
function leftByACrash(): void {
  const from = join(dir, "live.sqlite");
  const db = new DatabaseSync(from);
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE t (a); INSERT INTO t VALUES (1)");
  for (const end of ["", "-wal", "-shm"]) copyFileSync(from + end, path + end);
  db.close();
}

/** Holds a file the way a program that is still ending does; returns what lets go of it. */
function hold(file: string): () => void {
  const koffi = createRequire(import.meta.url)("koffi") as typeof import("koffi");
  const kernel = koffi.load("kernel32.dll");
  const open = kernel.func(
    "intptr __stdcall CreateFileW(str16 name, uint32 access, uint32 share, void* s, uint32 how, uint32 flags, void* t)",
  );
  const map = kernel.func(
    "void* __stdcall CreateFileMappingW(intptr file, void* s, uint32 protect, uint32 high, uint32 low, void* name)",
  );
  const view = kernel.func(
    "void* __stdcall MapViewOfFile(void* map, uint32 access, uint32 high, uint32 low, size_t size)",
  );
  const unview = kernel.func("bool __stdcall UnmapViewOfFile(void* view)");
  const close = kernel.func("bool __stdcall CloseHandle(void* handle)");
  const closeFile = kernel.func("bool __stdcall CloseHandle(intptr handle)");
  const handle = open(file, 0xc0000000, 7, null, 3, 0, null);
  const mapping = map(handle, null, 4, 0, 0, null);
  const seen = view(mapping, 2, 0, 0, 0);
  return () => {
    unview(seen);
    close(mapping);
    closeFile(handle);
  };
}

/** Some Windows (GitHub's Server machines) opens a held file all the same: nothing to wait for. */
const NO_FAULT_HERE = "this Windows opens a database whose side file is held";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "db-ready-"));
  path = join(dir, "proofs.sqlite");
  log.length = 0;
});
afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

it("does nothing after a proper Quit, and makes no file", async () => {
  await databasesReady(dir, (line) => log.push(line));
  expect(existsSync(path)).toBe(false);
  expect(log).toEqual([]);
});

it.runIf(process.platform === "win32")(
  "waits while the run before still holds a side file, then the database opens",
  async ({ skip }) => {
    leftByACrash();
    const letGo = hold(`${path}-shm`);
    const read = () => {
      const db = new DatabaseSync(path);
      try {
        return db.prepare("SELECT count(*) AS n FROM t").get();
      } finally {
        db.close();
      }
    };
    // The fault itself, as seen on 24 December.
    let fault = "";
    try {
      read();
    } catch (error) {
      fault = String(error);
    }
    if (!fault) letGo();
    skip(!fault, NO_FAULT_HERE);
    expect(fault).toContain("disk I/O error");
    setTimeout(letGo, 700);
    await databasesReady(dir, (line) => log.push(line));
    expect(read()).toEqual({ n: 1 });
    expect(log.join()).toMatch(/^waited \d+ ms/);
  },
);

it.runIf(process.platform === "win32")("gives up after its time and says so", async ({ skip }) => {
  leftByACrash();
  const letGo = hold(`${path}-shm`);
  await databasesReady(dir, (line) => log.push(line), 300);
  // Asked while the file is still held: a slow machine may open it only after a try or two.
  let opens = true;
  try {
    const db = new DatabaseSync(path);
    try {
      db.prepare("SELECT count(*) AS n FROM t").get();
    } finally {
      db.close();
    }
  } catch {
    opens = false;
  }
  letGo();
  skip(opens, NO_FAULT_HERE);
  expect(log[0]).toMatch(/proofs\.sqlite is still held: .*SQLite 1546/);
});

describe("a store that was held at the start (C10)", () => {
  it("is opened a little later in the same run, and given up only after the last try", async () => {
    let tries = 0;
    const open = () => {
      tries += 1;
      if (tries < 3) throw new Error("disk I/O error");
      return "store";
    };
    const used: string[] = [];
    const told: boolean[] = [];
    const late = await openLater(
      open,
      (store) => used.push(store),
      (_error, again) => told.push(again),
      [1, 1, 1],
    );
    expect([late, used, told]).toEqual([true, ["store"], [true, true]]);
    tries = -9;
    told.length = 0;
    const never = await openLater(
      open,
      (store) => used.push(store),
      (_error, again) => told.push(again),
      [1],
    );
    expect([never, used, told]).toEqual([false, ["store"], [true, false]]);
  });
});
