// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createOsVoice } from "./os-voice";

describe("the computer's own voices", () => {
  it("never puts the script on the command line (1.8 seconds with the window frozen, A2)", () => {
    const source = readFileSync(join(import.meta.dirname, "os-voice.ts"), "utf8");
    expect(source).not.toContain('"-EncodedCommand"');
    expect(source).toContain('"-File"');
  });

  it.runIf(process.platform === "win32")(
    "answers with its languages and a sound",
    async () => {
      const voice = createOsVoice();
      try {
        const languages = await voice.languages();
        expect(languages.every((language) => /^[a-z]{2,3}$/.test(language))).toBe(true);
        if (languages[0]) {
          expect((await voice.speak("1", languages[0], 1))?.length).toBeGreaterThan(100);
        }
      } finally {
        await voice.dispose();
      }
    },
    40_000,
  );
});
