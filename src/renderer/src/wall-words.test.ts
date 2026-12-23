import { expect, it } from "vitest";
import { WALL_WORD_KEYS, WALL_WORDS } from "./wall-words";

it("has the lines about workspaces in 17 languages", () => {
  expect(Object.keys(WALL_WORDS)).toHaveLength(17);
  for (const [language, words] of Object.entries(WALL_WORDS)) {
    expect(words.split("|"), language).toHaveLength(WALL_WORD_KEYS.length);
  }
});
