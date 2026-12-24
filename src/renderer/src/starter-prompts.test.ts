import { expect, it } from "vitest";
import type { BotProfile } from "./data";
import { bn } from "./i18n-bn";
import { starterPrompts } from "./starter-prompts";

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

it("a coworker at rest is ready in Bengali, not empty", () => {
  expect(bn.statusIdle).toBe("তৈরি আছে");
});
