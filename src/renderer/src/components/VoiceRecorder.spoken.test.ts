import { describe, expect, it } from "vitest";
import { defaultSpokenForEnglish, SPOKEN_CHOICES } from "./VoiceRecorder";

describe("voice typing languages", () => {
  it("offers every app language: 3 with their own models and 14 through the on-PC model", () => {
    const codes = SPOKEN_CHOICES.map((choice) => choice.code);
    for (const code of ["en", "hi", "bn"]) expect(codes).toContain(code);
    const world = SPOKEN_CHOICES.filter((choice) => choice.whisper);
    expect(world.map((choice) => choice.code).sort()).toEqual(
      ["ar", "de", "es", "fr", "he", "it", "ja", "ko", "nl", "pl", "pt", "ru", "tr", "zh"].sort(),
    );
    // Each one tells the model which language to expect.
    for (const choice of world) expect(choice.whisper).toBe(choice.code);
  });

  it("offers exactly the app's 17 languages: no Hinglish row (owner's point 14)", () => {
    expect(SPOKEN_CHOICES.map((choice) => choice.code).sort()).toEqual([
      "ar",
      "bn",
      "de",
      "en",
      "es",
      "fr",
      "he",
      "hi",
      "it",
      "ja",
      "ko",
      "nl",
      "pl",
      "pt",
      "ru",
      "tr",
      "zh",
    ]);
  });

  it("with the app in English, speaks Hindi (Hinglish) in India and English elsewhere", () => {
    expect(defaultSpokenForEnglish("en-IN")).toBe("hi");
    expect(defaultSpokenForEnglish("hi-IN")).toBe("hi");
    expect(defaultSpokenForEnglish("en-US")).toBe("en");
    expect(defaultSpokenForEnglish("de-DE")).toBe("en");
    expect(defaultSpokenForEnglish(undefined)).toBe("en");
  });
});

describe("the language menu inside the recorder (owner, 18 Dec)", () => {
  it("puts the last used first, leads with world languages and keeps every choice", async () => {
    const { spokenMenuOrder, SPOKEN_CHOICES } = await import("./VoiceRecorder");
    const fresh = spokenMenuOrder("en").map((choice) => choice.code);
    expect(fresh[0]).toBe("en");
    expect(fresh.slice(0, 3)).not.toContain("hi");
    expect(new Set(fresh)).toEqual(new Set(SPOKEN_CHOICES.map((choice) => choice.code)));
    expect(spokenMenuOrder("hi")[0]?.code).toBe("hi");
    expect(spokenMenuOrder("bn").map((choice) => choice.code)).toHaveLength(SPOKEN_CHOICES.length);
  });
});
