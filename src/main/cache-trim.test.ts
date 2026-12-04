// @vitest-environment node
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { measureAndNoteCaches, renameNotedCaches } from "./cache-trim";

let root = "";
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = "";
});

async function file(path: string, bytes = 10): Promise<void> {
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, "x".repeat(bytes));
}

async function browser(folder: string, cacheBytes: number): Promise<void> {
  await file(join(folder, "Cookies"), 50);
  await file(join(folder, "Local Storage", "leveldb", "000001.log"), 50);
  await file(join(folder, "Service Worker", "CacheStorage", "a"), 50);
  await file(join(folder, "Cache", "Cache_Data", "data_1"), cacheBytes);
  await file(join(folder, "Code Cache", "js", "index"), cacheBytes);
}

describe("automatic cache trim", () => {
  it("notes only browsers over the limit, then trims just their caches at the next start", async () => {
    root = await mkdtemp(join(tmpdir(), "sahkarmi-trim-"));
    const big = join(root, "Partitions", "sahkarmi-browser-bot-big");
    const small = join(root, "Partitions", "sahkarmi-browser-bot-small");
    const chrome = join(root, "coworker-browser-profile", "Default");
    await browser(big, 600);
    await browser(small, 100);
    await browser(chrome, 700);
    await file(join(root, "Partitions", "other-app", "Cache", "x"), 5_000);

    // Nothing is noted yet, so the first start renames nothing.
    expect((await renameNotedCaches(root)).renamed).toEqual([]);

    const measured = await measureAndNoteCaches(root, 1_000);
    expect(measured.noted.sort()).toEqual([
      "Partitions/sahkarmi-browser-bot-big/Cache",
      "Partitions/sahkarmi-browser-bot-big/Code Cache",
      "coworker-browser-profile/Default/Cache",
      "coworker-browser-profile/Default/Code Cache",
    ]);
    // Measuring deletes nothing.
    expect(existsSync(join(big, "Cache"))).toBe(true);

    const trimmed = await renameNotedCaches(root);
    expect(trimmed.renamed).toHaveLength(4);
    expect(existsSync(join(big, "Cache"))).toBe(false);
    expect(existsSync(join(chrome, "Code Cache"))).toBe(false);
    // Logins and site data stay; the small browser and other apps' folders are untouched.
    for (const folder of [big, chrome]) {
      expect(existsSync(join(folder, "Cookies"))).toBe(true);
      expect(existsSync(join(folder, "Local Storage", "leveldb", "000001.log"))).toBe(true);
      expect(existsSync(join(folder, "Service Worker", "CacheStorage", "a"))).toBe(true);
    }
    expect(existsSync(join(small, "Cache", "Cache_Data", "data_1"))).toBe(true);
    expect(existsSync(join(root, "Partitions", "other-app", "Cache", "x"))).toBe(true);

    // The renamed folders go in the background step, which reports what it freed.
    const after = await measureAndNoteCaches(root, 1_000);
    expect(after.freedBytes).toBe(2 * 600 + 2 * 700);
    expect(after.noted).toEqual([]);
    expect((await readdir(big)).some((name) => name.endsWith(".sahkarmi-old"))).toBe(false);
    const state = JSON.parse(await readFile(join(root, "cache-trim.json"), "utf8"));
    expect(state).toMatchObject({ v: 1, pending: [], lastFreedBytes: 2600 });
  });

  it("ignores an edited note that points anywhere but a cache folder", async () => {
    root = await mkdtemp(join(tmpdir(), "sahkarmi-trim-"));
    await file(join(root, "Partitions", "sahkarmi-browser", "Cookies"));
    await file(join(root, "knowledge", "Cache", "x"));
    await writeFile(
      join(root, "cache-trim.json"),
      JSON.stringify({
        v: 1,
        pending: [
          "Partitions/sahkarmi-browser/Cookies",
          "knowledge/Cache",
          "Partitions/../knowledge/Cache",
        ],
        lastTrimAt: null,
        lastFreedBytes: 0,
      }),
    );
    expect((await renameNotedCaches(root)).renamed).toEqual([]);
    expect(existsSync(join(root, "Partitions", "sahkarmi-browser", "Cookies"))).toBe(true);
    expect(existsSync(join(root, "knowledge", "Cache", "x"))).toBe(true);
  });

  it("survives a missing or broken note file", async () => {
    root = await mkdtemp(join(tmpdir(), "sahkarmi-trim-"));
    await writeFile(join(root, "cache-trim.json"), "{not json");
    await expect(renameNotedCaches(root)).resolves.toEqual({ renamed: [], skipped: [] });
    await expect(measureAndNoteCaches(root)).resolves.toEqual({ noted: [], freedBytes: 0 });
  });
});
