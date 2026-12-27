import { expect, it } from "vitest";
import { AGENT_REASONING_EFFORTS } from "../../shared/ipc";
import { EFFORT_WORDS, reasoningLabel } from "./effort-words";
import type { LanguageCode } from "./preferences";

it("names every effort in every language, each by another word (45)", () => {
  for (const code of Object.keys(EFFORT_WORDS) as LanguageCode[]) {
    const words = AGENT_REASONING_EFFORTS.map((effort) => reasoningLabel(effort, code));
    expect(
      words.every((word) => word.trim()),
      code,
    ).toBe(true);
    expect(new Set(words).size, code).toBe(AGENT_REASONING_EFFORTS.length);
  }
  expect(reasoningLabel("xhigh", "en")).toBe("Extra high");
  expect(reasoningLabel("medium", "bn")).toBe("মাঝারি");
});
