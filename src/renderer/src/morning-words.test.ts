import { expect, it } from "vitest";
import { MORNING_WORD_KEYS, MORNING_WORDS } from "./morning-words";

it("has every line of the morning in 17 languages", () => {
  expect(Object.keys(MORNING_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(MORNING_WORDS)) {
    expect(words.split("|"), language).toHaveLength(MORNING_WORD_KEYS.length);
  }
});
