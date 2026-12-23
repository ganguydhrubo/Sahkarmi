import { expect, it } from "vitest";
import { SKILL_WORD_KEYS, SKILL_WORDS } from "./skill-words";

it("has every line about adding a skill in 17 languages", () => {
  expect(Object.keys(SKILL_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(SKILL_WORDS)) {
    expect(words.split("|"), language).toHaveLength(SKILL_WORD_KEYS.length);
  }
});
