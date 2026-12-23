import { expect, it } from "vitest";
import { RULE_STOP_WORD_KEYS, RULE_STOP_WORDS } from "./rule-stop-words";

it("has every line about a step a rule stopped in 17 languages", () => {
  expect(Object.keys(RULE_STOP_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(RULE_STOP_WORDS)) {
    expect(words.split("|"), language).toHaveLength(RULE_STOP_WORD_KEYS.length);
  }
});
