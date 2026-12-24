// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  dropLateEnglish,
  LATE_ENGLISH,
  NO_LATE,
  NO_LOADERS,
  SPLIT_TABLES,
  splitTables,
} from "./split-word-tables";

const root = join(import.meta.dirname, "../src/renderer/src");

it.each(SPLIT_TABLES)("%s keeps English and gives every other language its line", (file) => {
  const source = readFileSync(join(root, file), "utf8");
  const split = splitTables(file, source, "/word-tables.ts");
  expect(Object.keys(split.words)).toHaveLength(16);
  const tables = Object.keys(split.words.bn ?? {});
  expect(tables.length).toBeGreaterThan(0);
  for (const words of Object.values(split.words)) expect(Object.keys(words)).toEqual(tables);
  expect(split.code.match(/splitTable\("/g)).toHaveLength(tables.length);
  expect(split.code).not.toMatch(/[\u0980-\u09ff\u0900-\u097f\u4e00-\u9fff]{4}/);
  // Safe only when the app's own language picks the line.
  for (const id of tables) {
    const name = id.split(":")[1];
    expect(source).not.toMatch(
      new RegExp(`(Object\\.\\w+\\(${name}|\\b${name}\\[(?!language\\(\\)))`),
    );
  }
});

it("refuses a table it cannot move whole", () => {
  const type = "Record<LanguageCode, string>";
  expect(() => splitTables("a.ts", `const A: ${type} = { en: "x", bn: word() };`, "r")).toThrow(
    "one plain text",
  );
  expect(() => splitTables("a.ts", "const a = 1;", "r")).toThrow("no word table");
});

it("finds the place for the loaders", () => {
  const runtime = readFileSync(join(root, "word-tables.ts"), "utf8");
  expect(runtime).toMatch(NO_LOADERS);
  expect(runtime).toMatch(NO_LATE);
});

it("takes later screens' English out of the dictionary, but for the first screen's own keys", () => {
  const read = (file: string) => readFileSync(join(root, file), "utf8");
  const code = dropLateEnglish(read("i18n.ts"), read);
  for (const [file, first] of Object.entries(LATE_ENGLISH)) {
    expect(code).not.toContain(`"./${file.replace(".ts", "")}"`);
    for (const key of first) expect(code).toMatch(new RegExp(`^  ${key}:\\s*"`, "m"));
  }
});
