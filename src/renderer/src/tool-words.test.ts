import { expect, it } from "vitest";
import { TOOL_WORD_KEYS, TOOL_WORDS } from "./tool-words";

it("has every line about tools an AI cannot use in 17 languages", () => {
  expect(Object.keys(TOOL_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(TOOL_WORDS)) {
    expect(words.split("|"), language).toHaveLength(TOOL_WORD_KEYS.length);
  }
});
