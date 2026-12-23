import { expect, it } from "vitest";
import { PROTECTION_WORD_KEYS, PROTECTION_WORDS } from "./protection-words";

it("has every optional protection in 17 languages", () => {
  expect(Object.keys(PROTECTION_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(PROTECTION_WORDS)) {
    expect(words.split("|"), language).toHaveLength(PROTECTION_WORD_KEYS.length);
  }
});
