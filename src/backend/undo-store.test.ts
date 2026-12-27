// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, truncate, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { UNDO_MAX_AGE_MS, UndoStore } from "./undo-store";

let root = "";
let work = "";
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-undo-"));
  work = join(root, "coworkers", "asha");
  await mkdir(work, { recursive: true });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("undo a coworker's changes (A11 G2 layer 2)", () => {
  it("puts changed and deleted files back and removes files the turn created", async () => {
    const store = new UndoStore(join(root, "user-data"));
    const report = join(work, "report.txt");
    const old = join(work, "old.txt");
    const made = join(work, "new.txt");
    await writeFile(report, "first version");
    await writeFile(old, "keep me");

    await store.backup("asha", "turn-1", [report, old, made], [work]);
    // The coworker changes one file, deletes one and makes one.
    await writeFile(report, "changed by the coworker");
    await rm(old);
    await writeFile(made, "made by the coworker");
    // A second change to the same file in the same turn keeps the first copy.
    await store.backup("asha", "turn-1", [report], [work]);
    await writeFile(report, "changed twice");

    expect(await store.turns("asha")).toEqual(["turn-1"]);
    expect(await store.files("asha", "turn-1")).toEqual([report, old, made]);
    expect(await store.undo("asha", "turn-1")).toEqual({ restored: 3, kept: 0 });
    expect(await readFile(report, "utf8")).toBe("first version");
    expect(await readFile(old, "utf8")).toBe("keep me");
    expect(existsSync(made)).toBe(false);
    expect(await store.turns("asha")).toEqual([]);
  });

  it("undoes two turns on one file where a copied file gets the time of now, as on a Mac (78)", async () => {
    const store = new UndoStore(join(root, "user-data"));
    const list = join(work, "list.txt");
    await writeFile(list, "one");
    await utimes(list, new Date(), new Date(Date.now() - 60_000));
    for (const [turn, words] of [
      ["t1", "two"],
      ["t2", "three"],
    ] as const) {
      await store.backup("asha", turn, [list], [work]);
      await writeFile(list, words);
      await store.seal("asha", turn);
      const kept = join(root, "user-data", "undo", "asha", turn, "0.keep");
      await utimes(kept, new Date(), new Date(Date.now() + 5_000));
    }
    expect(await store.turns("asha")).toEqual(["t2", "t1"]);
    expect(await store.undo("asha", "t2")).toEqual({ restored: 1, kept: 0 });
    expect(await store.undo("asha", "t1")).toEqual({ restored: 1, kept: 0 });
    expect(await readFile(list, "utf8")).toBe("one");
  });

  it("leaves a file alone that somebody changed after the turn", async () => {
    const store = new UndoStore(join(root, "user-data"));
    const mine = join(work, "mine.txt");
    const theirs = join(work, "theirs.txt");
    await writeFile(mine, "one");
    await writeFile(theirs, "one");
    await store.backup("asha", "turn-1", [mine, theirs], [work]);
    await writeFile(mine, "two");
    await writeFile(theirs, "two");
    await store.seal("asha", "turn-1");
    await writeFile(mine, "the person's own edit");
    await utimes(mine, new Date(), new Date(Date.now() + 5_000));

    expect(await store.undo("asha", "turn-1")).toEqual({ restored: 1, kept: 1 });
    expect(await readFile(mine, "utf8")).toBe("the person's own edit");
    expect(await readFile(theirs, "utf8")).toBe("one");
  });

  it("never keeps or touches files outside the coworker's folders", async () => {
    const store = new UndoStore(join(root, "user-data"));
    const outside = join(root, "elsewhere.txt");
    await writeFile(outside, "not mine");
    expect(await store.backup("asha", "turn-1", [outside], [work])).toBe(0);
    expect(await store.turns("asha")).toEqual([]);
  });

  it("keeps the papers a message names, wherever they are, and lets go of the unchanged (F11)", async () => {
    const store = new UndoStore(join(root, "user-data"));
    const desk = join(root, "My Desk");
    await mkdir(desk);
    const sales = join(desk, "Sales 2026.xlsx");
    const terms = join(work, "terms.docx");
    await writeFile(sales, "owner's own");
    await writeFile(terms, "terms");
    const text = `Update ${sales} from terms.docx and "missing one.csv", see notes.txt`;
    // Both at once: the approval's copy and the message's copy do not lose each other.
    const [named] = await Promise.all([
      store.keepNamed("asha", "t", text, [work]),
      store.backup("asha", "t", [join(work, "new.txt")], [work]),
    ]);
    expect(named).toBe(2);
    await writeFile(sales, "changed by a script");
    await utimes(sales, new Date(), new Date(Date.now() + 5_000));
    await store.seal("asha", "t");
    expect(await store.files("asha", "t")).toEqual([sales, join(work, "new.txt")]);
    await store.undo("asha", "t");
    expect(await readFile(sales, "utf8")).toBe("owner's own");
    // Only read: nothing to undo.
    await store.keepNamed("asha", "t2", text, [work]);
    await store.seal("asha", "t2");
    expect(await store.turns("asha")).toEqual([]);
  });

  it("keeps a large file before it is changed, but not only because it was named", async () => {
    const store = new UndoStore(join(root, "user-data"));
    // A kind that is kept when named: only its size keeps this one out.
    const list = join(work, "list.xlsx");
    await writeFile(list, "");
    expect(await store.keepNamed("asha", "t-small", `Look at ${list}`, [work])).toBe(1);
    await truncate(list, 60 * 1024 * 1024);
    expect(await store.keepNamed("asha", "t-named", `Look at ${list}`, [work])).toBe(0);
    expect(await store.backup("asha", "t-big", [list], [work])).toBe(1);
  });

  it("keeps to its total while the app runs, not only at the next start", async () => {
    let now = Date.now();
    const mb = 1024 * 1024;
    const store = new UndoStore(join(root, "user-data"), () => now, 100 * mb);
    const file = join(work, "big.bin");
    await writeFile(file, "");
    await truncate(file, 60 * mb);
    for (const turn of ["t1", "t2", "t3"]) {
      now += 1_000;
      expect(await store.backup("asha", turn, [file], [work])).toBe(1);
    }
    expect(await store.turns("asha")).toEqual(["t3"]);
  });

  it("drops copies older than 7 days", async () => {
    let now = Date.now();
    const store = new UndoStore(join(root, "user-data"), () => now);
    const file = join(work, "a.txt");
    await writeFile(file, "x");
    await store.backup("asha", "turn-old", [file], [work]);
    now += UNDO_MAX_AGE_MS + 1;
    await store.prune();
    expect(await store.turns("asha")).toEqual([]);
  });
});
