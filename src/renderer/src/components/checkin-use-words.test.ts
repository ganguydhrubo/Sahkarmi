import { expect, it } from "vitest";
import { CHECKIN_USE, checkInUseLine } from "./checkin-use-words";

it("says what the check-ins used, or that the AI does not say, in 17 languages (C3)", () => {
  expect(Object.keys(CHECKIN_USE)).toHaveLength(17);
  for (const [code, [known, unknown]] of Object.entries(CHECKIN_USE)) {
    expect(known, code).toMatch(/\{count\}[\s\S]*\{tokens\}/);
    expect(unknown, code).toContain("{count}");
    expect(unknown, code).not.toContain("{tokens}");
  }
  expect(checkInUseLine("en", { count: 12, tokens: 34_000 })).toBe(
    "Last 30 days: 12 check-ins, about 34,000 tokens",
  );
  expect(checkInUseLine("en", { count: 3, tokens: null })).toContain("does not say");
});
