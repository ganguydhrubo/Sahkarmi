import { expect, it } from "vitest";
import { AI_WORD_KEYS, AI_WORDS } from "./ai-words";

it("has every word about the AIs in 17 languages", () => {
  expect(Object.keys(AI_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(AI_WORDS)) {
    expect(words.split("|"), language).toHaveLength(AI_WORD_KEYS.length);
  }
});
