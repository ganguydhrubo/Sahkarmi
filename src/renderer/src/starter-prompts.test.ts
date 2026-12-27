import { expect, it } from "vitest";
import type { BotProfile } from "./data";
import { bn } from "./i18n-bn";
import { type LanguageCode, setLanguage } from "./preferences";
import { starterPrompts } from "./starter-prompts";
import { STARTER_WORDS } from "./starter-words";

const ROLES = "orchestrator accounts sales support research content code ops security".split(" ");

it("suggests nothing that needs a coworker of a certain name or one country's tax", () => {
  for (const role of ROLES) {
    const prompts = starterPrompts({ role } as BotProfile);
    expect(prompts).toHaveLength(3);
    for (const prompt of prompts) {
      expect(prompt).not.toMatch(/\b(Asha|Vikram|Meera|Arjun|Kavya|Tara|Kabir|Mitra)\b/);
      expect(prompt).not.toMatch(/GST|kurti|rupee|lakh/i);
    }
  }
});

it("suggests first tasks in the owner's own language", () => {
  for (const [code, row] of Object.entries(STARTER_WORDS)) {
    const words = row.split("|");
    expect(words.length, code).toBe((ROLES.length + 1) * 3);
    expect(
      words.every((word) => word.trim()),
      code,
    ).toBe(true);
    setLanguage(code as LanguageCode);
    expect(starterPrompts({ role: "Accounts" } as BotProfile)).toEqual(words.slice(3, 6));
    expect(starterPrompts({ role: "Tailor" } as BotProfile)).toEqual(words.slice(-3));
  }
  setLanguage("en");
  expect(starterPrompts(undefined)[0]).toBe("What can you help me with?");
});

it("a coworker at rest is ready in Bengali, not empty", () => {
  expect(bn.statusIdle).toBe("তৈরি আছে");
});
