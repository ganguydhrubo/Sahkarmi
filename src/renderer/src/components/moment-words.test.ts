import { expect, it } from "vitest";
import { MOMENT_WORD_KEYS, MOMENT_WORDS } from "./moment-words";

it("has every offer line and button in 17 languages", () => {
  expect(Object.keys(MOMENT_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(MOMENT_WORDS)) {
    expect(words.split("|"), language).toHaveLength(MOMENT_WORD_KEYS.length);
  }
});
