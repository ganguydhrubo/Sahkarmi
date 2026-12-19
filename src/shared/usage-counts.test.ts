import { describe, expect, it } from "vitest";
import { TURN_FAIL_REASONS } from "./turn-failure";
import {
  APP_ID,
  COUNT_GROUPS,
  type CountGroupName,
  cleanCounts,
  countKey,
  isCountKey,
  JOB_FAIL_CODES,
  jobAiKind,
  jobFailCode,
  MAX_COUNT_KEYS,
  MAX_COUNT_VALUE,
  memoryBand,
  previewKindOf,
  startBand,
  timeBand,
} from "./usage-counts";

/** Text a person could have typed, named or opened. None of it may ever become part of a count. */
const PRIVATE_TEXT = [
  "Hello, please pay Ramesh 5000",
  "C:\\Users\\Dhrubo\\Desktop\\salary.xlsx",
  "/Users/anita/Documents/plan.docx",
  "https://bank.example.com/login?user=me",
  "anita@example.com",
  "sk-ant-api03-SECRETKEY",
  "Sharma Traders",
  "Board",
  "view.Board",
  "home ",
  " home",
  "../home",
  "home\n",
  "",
  "नमस्ते",
  "a".repeat(200),
];

/** A small seeded generator, so the property test is the same on every run. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
const ALPHABET = "abcdefghijklmnopqrstuvwxyzABCXYZ0123456789-_. /\\:@?=&%+\"'\n\té你";
function randomText(next: () => number): string {
  const length = Math.floor(next() * 24);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(next() * ALPHABET.length)];
  return out;
}

/** Every count name the list allows, with a sample app id where an id goes. */
function allKeys(): string[] {
  const keys: string[] = [];
  for (const [group, spec] of Object.entries(COUNT_GROUPS)) {
    let combos: string[][] = [[]];
    for (const part of spec.parts as ReadonlyArray<readonly string[] | "app-id">) {
      const values = part === "app-id" ? ["open-board"] : part;
      combos = combos.flatMap((combo) => values.map((value) => [...combo, value]));
    }
    for (const combo of combos) {
      const key = countKey(group as CountGroupName, ...combo);
      expect(key, `${group} ${combo.join(" ")}`).not.toBeNull();
      if (key) keys.push(key);
    }
  }
  return keys;
}

describe("usage counts list", () => {
  it("every allowed name is lower-case words, digits, dashes and dots, and short", () => {
    const keys = allKeys();
    expect(keys.length).toBeGreaterThan(200);
    for (const key of keys) {
      expect(key).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
      expect(key.length).toBeLessThanOrEqual(80);
      expect(isCountKey(key)).toBe(true);
    }
  });

  it("no part of a count can carry free text (property test over every group and part)", () => {
    const next = random(20261219);
    const enumWords = new Set<string>();
    for (const spec of Object.values(COUNT_GROUPS)) {
      for (const part of spec.parts as ReadonlyArray<readonly string[] | "app-id">) {
        if (part !== "app-id") for (const word of part) enumWords.add(word);
      }
    }
    const samples = [...PRIVATE_TEXT];
    for (let i = 0; i < 3000; i++) samples.push(randomText(next));
    for (const [group, spec] of Object.entries(COUNT_GROUPS)) {
      const parts = spec.parts as ReadonlyArray<readonly string[] | "app-id">;
      for (let slot = 0; slot < parts.length; slot++) {
        const part = parts[slot];
        for (const text of samples) {
          const args = parts.map((p, i) =>
            i === slot ? text : p === "app-id" ? "open-board" : (p[0] ?? ""),
          );
          const key = countKey(group as CountGroupName, ...args);
          if (key === null) continue;
          // It got in only because it is a listed word, or an app-defined id shape.
          if (part === "app-id") {
            expect(text, `${group}[${slot}]`).toMatch(APP_ID);
            expect(text).not.toMatch(/[\s/\\:@?=&%.A-Z]/);
          } else {
            expect(part?.includes(text), `${group}[${slot}] let in ${JSON.stringify(text)}`).toBe(
              true,
            );
            expect(enumWords.has(text)).toBe(true);
          }
        }
      }
    }
    for (const text of PRIVATE_TEXT) {
      expect(isCountKey(text)).toBe(false);
      expect(isCountKey(`view.${text}`)).toBe(false);
      expect(isCountKey(`moment.${text}.shown`)).toBe(false);
    }
  });

  it("whole-name check refuses unknown groups, missing or extra parts, and prototype names", () => {
    expect(isCountKey("view.board")).toBe(true);
    expect(isCountKey("view")).toBe(false);
    expect(isCountKey("view.board.extra")).toBe(false);
    expect(isCountKey("chat.text")).toBe(false);
    expect(isCountKey("constructor.x")).toBe(false);
    expect(isCountKey("__proto__.x")).toBe(false);
    expect(isCountKey(42)).toBe(false);
    expect(countKey("voice", "open-board", "look", "done")).toBe("voice.open-board.look.done");
    expect(countKey("voice", "Open Board", "look", "done")).toBeNull();
  });

  it("cleanCounts keeps only listed names with whole numbers, capped", () => {
    const cleaned = cleanCounts({
      "view.board": 3.7,
      "view.Board": 1,
      "chat.hello world": 4,
      "job.started": -2,
      "job.finished": Number.NaN,
      "job.failed": "3",
      "money.support": 10 ** 9,
    });
    expect(cleaned).toEqual({ "view.board": 3, "money.support": MAX_COUNT_VALUE });
    const many: Record<string, number> = {};
    for (const key of allKeys()) many[key] = 1;
    expect(Object.keys(cleanCounts(many))).toHaveLength(MAX_COUNT_KEYS);
    expect(cleanCounts("text")).toEqual({});
    expect(cleanCounts(["view.board"])).toEqual({});
  });

  it("every app fail reason maps to one of the six fail codes", () => {
    for (const reason of TURN_FAIL_REASONS) {
      expect(JOB_FAIL_CODES).toContain(jobFailCode(reason));
    }
    expect(jobFailCode("network")).toBe("no-network");
    expect(jobFailCode("stopped-by-you")).toBe("stopped-by-user");
    expect(jobFailCode("usage-limit")).toBe("limit-reached");
    expect(jobFailCode("ai-silent")).toBe("no-answer");
    expect(jobFailCode("tool-server")).toBe("tool-error");
    expect(jobFailCode(null)).toBe("other");
  });

  it("bands and kinds", () => {
    expect(timeBand(5_000)).toBe("under-10s");
    expect(timeBand(30_000)).toBe("10s-1m");
    expect(timeBand(4 * 3_600_000)).toBe("over-3h");
    expect(timeBand(Number.NaN)).toBe("under-10s");
    expect(startBand(3_000)).toBe("2-5s");
    expect(memoryBand(700)).toBe("600mb-1gb");
    expect(memoryBand(9_000)).toBe("over-4gb");
    expect(jobAiKind("own-ai")).toBe("own-key");
    expect(jobAiKind("opencode")).toBe("free");
    expect(jobAiKind("claude")).toBe("signed-in");
    expect(jobAiKind(null)).toBeNull();
    expect(previewKindOf("C:\\x\\Salary 2026.xlsx")).toBe("excel");
    expect(previewKindOf("notes.md")).toBe("markdown");
    expect(previewKindOf("http://localhost:5173/")).toBe("local-site");
    expect(previewKindOf("weird.zzz")).toBe("other");
  });
});
