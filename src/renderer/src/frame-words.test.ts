import { expect, it } from "vitest";
import { FRAME_KEYS, FRAME_WORDS } from "./frame-words";
import { MODEL_KEYS, MODEL_WORDS } from "./model-words";

const holes = (text: string | undefined) => (text?.match(/\{\w+\}/g) ?? []).sort();

it.each([
  ["frame", FRAME_WORDS, FRAME_KEYS],
  ["model", MODEL_WORDS, MODEL_KEYS],
] as const)("has every %s word in 17 languages, with the same places", (_name, all, keys) => {
  expect(Object.keys(all)).toHaveLength(17);
  const english = all.en.split("|");
  for (const [code, text] of Object.entries(all)) {
    const words = text.split("|");
    expect(words, code).toHaveLength(keys.length);
    words.forEach((word, index) => {
      expect(word.trim(), `${code} ${keys[index]}`).not.toBe("");
      expect(holes(word), `${code} ${keys[index]}`).toEqual(holes(english[index]));
    });
  }
});
