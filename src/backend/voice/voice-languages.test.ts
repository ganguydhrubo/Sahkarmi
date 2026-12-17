import { describe, expect, it } from "vitest";
import { VOICE_MODELS } from "./voice-catalog";
import { spokenLanguage } from "./voice-service";

describe("which language a reply is read in", () => {
  it("knows the script of every app language that is not written in Latin letters", () => {
    expect(spokenLanguage("আমি ভাত খাই")).toBe("bn");
    expect(spokenLanguage("मैं घर जा रहा हूँ")).toBe("hi");
    expect(spokenLanguage("Привет, как дела?")).toBe("ru");
    expect(spokenLanguage("你好，今天天气很好")).toBe("zh");
    expect(spokenLanguage("こんにちは、元気ですか")).toBe("ja");
    expect(spokenLanguage("안녕하세요")).toBe("ko");
    expect(spokenLanguage("مرحبا بك")).toBe("ar");
    expect(spokenLanguage("שלום לכולם")).toBe("he");
  });

  it("reads Latin text in the owner's chosen voice language, else English", () => {
    expect(spokenLanguage("Guten Morgen, wie geht es?", "de")).toBe("de");
    expect(spokenLanguage("Buenos días", "es-MX")).toBe("es");
    expect(spokenLanguage("Good morning", "")).toBe("en");
    // A non-Latin choice never makes Latin text sound foreign.
    expect(spokenLanguage("Good morning", "bn")).toBe("en");
  });
});

describe("the voice catalog", () => {
  it("pins every download and never lists a model twice", () => {
    const ids = VOICE_MODELS.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const model of VOICE_MODELS) {
      const pins = model.archive
        ? [model.archive.sha256]
        : (model.files ?? []).map((f) => f.sha256);
      expect(pins.length).toBeGreaterThan(0);
      for (const pin of pins) expect(pin).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it("speaks replies in English, Hindi, Bengali and Chinese of the 17 app languages", () => {
    const spoken = new Set(
      VOICE_MODELS.filter((model) => model.type === "speech").flatMap((model) => model.languages),
    );
    const app = [
      "en",
      "hi",
      "bn",
      "ar",
      "de",
      "es",
      "fr",
      "he",
      "it",
      "ja",
      "ko",
      "nl",
      "pl",
      "pt",
      "ru",
      "tr",
      "zh",
    ];
    expect(app.filter((code) => spoken.has(code))).toEqual(["en", "hi", "bn", "zh"]);
  });
});

describe("spoken replies with the computer's own voice", () => {
  it("uses the system voice when it speaks the language, and says so in the voice state", async () => {
    const { mkdtemp, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { VoiceService } = await import("./voice-service");
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-osvoice-"));
    const spoken: string[] = [];
    const service = new VoiceService({
      userDataPath: root,
      platform: "linux",
      osVoice: {
        languages: async () => ["en", "de"],
        speak: async (text, language) => {
          spoken.push(`${language}:${text}`);
          return new Uint8Array([82, 73, 70, 70]);
        },
        dispose: async () => undefined,
      },
    });
    await service.initialize();
    await service.loadSystemVoices();
    expect(service.getState().systemVoiceLanguages).toEqual(["en", "de"]);
    expect(await service.speak("Guten Morgen", "de")).toEqual(new Uint8Array([82, 73, 70, 70]));
    expect(spoken).toEqual(["de:Guten Morgen"]);
    // A language the system cannot speak (and no model here): nothing to play.
    expect(await service.speak("Bonjour", "fr")).toBeNull();
    await rm(root, { recursive: true, force: true });
  });
});
