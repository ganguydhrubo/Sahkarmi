import { expect, it } from "vitest";
import labelSource from "../../backend/intelligence/outcome-label.ts?raw";
import {
  BASIS_KEYS,
  basisWord,
  INTEL_WORD_KEYS,
  INTEL_WORDS,
  plainOperations,
} from "./intel-words";
import { TRADE_NAMES, TRADES } from "./trade-names";

it("has the lines of work and the words about results in 17 languages (43, 45)", () => {
  for (const [words, parts] of [
    [INTEL_WORDS, INTEL_WORD_KEYS.length],
    [TRADE_NAMES, TRADES.length],
  ] as const) {
    expect(Object.keys(words)).toHaveLength(17);
    for (const [language, text] of Object.entries(words)) {
      const list = text.split("|");
      expect(list, language).toHaveLength(parts);
      expect(
        list.every((word) => word.trim()),
        language,
      ).toBe(true);
      if (language !== "en") expect(text, language).not.toBe(words.en);
    }
  }
});

it("knows every reason the service gives, and shows no technical name", () => {
  const seen = new Set([...labelSource.matchAll(/basis: "([^"]+)"/g)].map((match) => match[1]));
  expect([...seen].sort()).toEqual(Object.keys(BASIS_KEYS).sort());
  expect(basisWord({ labelBasis: "finished, not verified", status: "completed" })).toBe(
    "Finished, not checked",
  );
  expect(basisWord({ labelBasis: null, status: "interrupted" })).toBe("Cut off");
  const one = (name: string, totalMs: number) => ({ name, count: 1, totalMs, maxMs: 5, cpuMs: 1 });
  const rows = plainOperations([
    one("event:end", 10),
    one("db:insert-outcome", 30),
    one("status", 5),
  ]);
  expect(rows).toEqual([
    { name: "Saving results", count: 2, totalMs: 40, maxMs: 5, cpuMs: 2 },
    { name: "Looking things up", count: 1, totalMs: 5, maxMs: 5, cpuMs: 1 },
  ]);
});
