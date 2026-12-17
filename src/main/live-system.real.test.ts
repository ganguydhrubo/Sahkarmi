import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createOsVoice } from "../backend/voice/os-voice";
import { createScreenTextReader } from "./screen-text";

/**
 * The computer's own text recognition and voices, for real (no fakes): Windows here and in CI,
 * macOS on the Mac check runner. Other systems have neither, so the tests say so and pass.
 */
const supported = process.platform === "win32" || process.platform === "darwin";
const FIXTURE = join(__dirname, "__fixtures__", "live-screen.jpg");

describe.runIf(supported)("Live on this system's own text recognition and voices", () => {
  it("reads the words on a screen picture", async () => {
    const reader = createScreenTextReader();
    try {
      const started = Date.now();
      const lines = await reader.read(FIXTURE);
      const text = lines.join(" ");
      expect(text).toMatch(/Quarterly sales/i);
      expect(text).toMatch(/North/);
      expect(text).toMatch(/151/);
      expect(Date.now() - started).toBeLessThan(15_000);
    } finally {
      await reader.dispose();
    }
  }, 30_000);

  it("speaks English with a system voice when one is installed", async () => {
    const voice = createOsVoice();
    try {
      const languages = await voice.languages();
      if (!languages.includes("en")) return; // A system without English voices: nothing to test.
      const wav = await voice.speak("Excel is open.", "en", 1);
      expect(wav).not.toBeNull();
      expect(new TextDecoder().decode(wav?.slice(0, 4))).toBe("RIFF");
      expect(wav?.byteLength ?? 0).toBeGreaterThan(8_000);
    } finally {
      await voice.dispose();
    }
  }, 60_000);
});
