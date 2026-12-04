// @vitest-environment node

import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readSetupState, writeSetupState } from "./setup-store";

const NOT_DONE = { completed: false, preferredProvider: null };
let folder: string;
let file: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "sahkarmi-setup-spec-"));
  file = join(folder, "sahkarmi-setup-v2.json");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe("readSetupState", () => {
  it("loads a file written in the existing on-disk format unchanged", async () => {
    // Fixture: exactly what installed copies of the app have in userData today.
    const fixture =
      '{"version":2,"preferredProvider":"antigravity","completedAt":"2026-09-30T18:04:11.512Z"}\n';
    await writeFile(file, fixture, "utf8");
    await expect(readSetupState(file)).resolves.toEqual({
      completed: true,
      preferredProvider: "antigravity",
    });
    expect(await readFile(file, "utf8")).toBe(fixture);
  });

  it("accepts pretty-printed files, extra fields and any completedAt string", async () => {
    await writeFile(
      file,
      JSON.stringify(
        { completedAt: "yesterday", preferredProvider: "kiro", version: 2, extra: [1] },
        null,
        2,
      ),
    );
    await expect(readSetupState(file)).resolves.toEqual({
      completed: true,
      preferredProvider: "kiro",
    });
  });

  it("reports not completed when the file is missing", async () => {
    await expect(readSetupState(join(folder, "absent.json"))).resolves.toEqual(NOT_DONE);
  });

  it.each(["", "{", "not json", '{"version":2,'])(
    "reports not completed for broken JSON %j",
    async (text) => {
      await writeFile(file, text);
      await expect(readSetupState(file)).resolves.toEqual(NOT_DONE);
    },
  );

  it.each([
    ["an older version", { version: 1, preferredProvider: "codex", completedAt: "t" }],
    ["a string version", { version: "2", preferredProvider: "codex", completedAt: "t" }],
    ["no version", { preferredProvider: "codex", completedAt: "t" }],
    ["an unknown provider", { version: 2, preferredProvider: "gpt-9", completedAt: "t" }],
    ["a null provider", { version: 2, preferredProvider: null, completedAt: "t" }],
    ["no completedAt", { version: 2, preferredProvider: "codex" }],
    ["a numeric completedAt", { version: 2, preferredProvider: "codex", completedAt: 5 }],
    ["an array", [2, "codex", "t"]],
    ["a number", 42],
  ])("reports not completed for %s", async (_label, content) => {
    await writeFile(file, JSON.stringify(content));
    await expect(readSetupState(file)).resolves.toEqual(NOT_DONE);
  });

  it("re-throws other read errors", async () => {
    const dir = join(folder, "a-folder");
    await mkdir(dir);
    await expect(readSetupState(dir)).rejects.toBeInstanceOf(Error);
  });

  it("returns a fresh object every time", async () => {
    const first = await readSetupState(file);
    first.completed = true;
    await expect(readSetupState(file)).resolves.toEqual(NOT_DONE);
  });
});

describe("writeSetupState", () => {
  it("writes the compact v2 format with a trailing newline and returns the state", async () => {
    const before = Date.now();
    const state = await writeSetupState(file, "claude");
    const after = Date.now();
    expect(state).toEqual({ completed: true, preferredProvider: "claude" });

    const text = await readFile(file, "utf8");
    expect(text.endsWith("}\n")).toBe(true);
    expect(text.split("\n")).toHaveLength(2);
    expect(text).not.toMatch(/: /);

    const stored = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(stored)).toEqual(["version", "preferredProvider", "completedAt"]);
    expect(stored.version).toBe(2);
    expect(stored.preferredProvider).toBe("claude");
    const when = stored.completedAt as string;
    expect(new Date(when).toISOString()).toBe(when);
    expect(Date.parse(when)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(when)).toBeLessThanOrEqual(after);
  });

  it("overwrites an earlier choice and reads back the new one", async () => {
    await writeSetupState(file, "codex");
    await writeSetupState(file, "qwen");
    await expect(readSetupState(file)).resolves.toEqual({
      completed: true,
      preferredProvider: "qwen",
    });
  });

  it("replaces a corrupt file", async () => {
    await writeFile(file, "garbage");
    await writeSetupState(file, "opencode");
    await expect(readSetupState(file)).resolves.toEqual({
      completed: true,
      preferredProvider: "opencode",
    });
  });

  it("does not create missing folders", async () => {
    await expect(
      writeSetupState(join(folder, "missing", "sahkarmi-setup-v2.json"), "claude"),
    ).rejects.toBeInstanceOf(Error);
  });
});
