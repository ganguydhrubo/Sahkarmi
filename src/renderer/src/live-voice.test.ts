import { describe, expect, it } from "vitest";
import type { VoiceModelInfo } from "../../shared/ipc";
import { earlierVoiceChoice, pickLiveDictation, sizeLabel, voiceLanguageRows } from "./live-voice";

function model(
  id: string,
  languages: string[],
  sizeBytes: number,
  installed = false,
): VoiceModelInfo {
  return {
    id,
    type: "dictation",
    group: "world",
    name: id,
    summary: "",
    licence: "",
    languages,
    sizeBytes,
    punctuates: true,
    speakers: [],
    installed,
    phase: "idle",
    receivedBytes: 0,
    message: null,
  };
}

// The catalog's dictation models as the app lists them (ids and languages as in voice-catalog).
const MODELS = [
  model("english-fast", ["en"], 174.6e6),
  model("indic-bn", ["bn"], 197.7e6),
  model("indic-ta", ["ta"], 197.7e6),
  model("hinglish-swift", ["hi-en"], 160.7e6),
  model("german-fast", ["de"], 131.7e6),
  model("spanish-fast", ["es"], 131.7e6),
  model("russian-fast", ["ru"], 224.7e6),
  model(
    "whisper-base",
    ["it", "pt", "ar", "fr", "he", "ja", "ko", "zh", "nl", "pl", "tr"],
    160.6e6,
  ),
  model(
    "whisper-small",
    ["ar", "fr", "he", "ja", "ko", "zh", "nl", "pl", "tr", "it", "pt"],
    375.5e6,
  ),
  model("whisper-turbo", ["auto"], 1036.7e6),
];

describe("Open Dive voice model choice (owner's point 14)", () => {
  it("keeps the installed model the person chose, even one outside the 17 (0.41 Tamil)", () => {
    const models = MODELS.map((m) => (m.id === "indic-ta" ? { ...m, installed: true } : m));
    expect(pickLiveDictation(models, "indic-ta", "en")?.id).toBe("indic-ta");
    expect(earlierVoiceChoice(models, "indic-ta")?.id).toBe("indic-ta");
  });

  it("offers the one model for the app language; never the many-language one", () => {
    expect(pickLiveDictation(MODELS, null, "bn")?.id).toBe("indic-bn");
    expect(pickLiveDictation(MODELS, null, "hi")?.id).toBe("hinglish-swift");
    expect(pickLiveDictation(MODELS, null, "de")?.id).toBe("german-fast");
    expect(pickLiveDictation(MODELS, null, "ru")?.id).toBe("russian-fast");
    expect(pickLiveDictation(MODELS, null, "it")?.id).toBe("whisper-base");
    expect(pickLiveDictation(MODELS, null, "ja")?.id).toBe("whisper-small");
    expect(pickLiveDictation(MODELS, null, "ja", true)?.id).toBe("whisper-base");
    expect(pickLiveDictation([], null, "en")).toBeNull();
  });

  it("lists exactly the app's 17 languages, no Indian extras, no many-language row", () => {
    const rows = voiceLanguageRows(MODELS);
    expect(rows.map((row) => row.code).sort()).toEqual([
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
    expect(
      rows.some((row) => row.model.id === "whisper-turbo" || row.model.id === "indic-ta"),
    ).toBe(false);
    // Shared Whisper and the 17 rows' own models are never shown as an "earlier" choice.
    const installed = MODELS.map((m) => ({ ...m, installed: true }));
    expect(earlierVoiceChoice(installed, "whisper-small")).toBeNull();
    expect(earlierVoiceChoice(installed, "german-fast")).toBeNull();
    expect(earlierVoiceChoice(installed, "whisper-turbo")?.id).toBe("whisper-turbo");
  });

  it("shows sizes in MB of 1,000,000 bytes, as the download pages do", () => {
    expect(sizeLabel(197_663_183)).toBe("198 MB");
    expect(sizeLabel(375_485_327)).toBe("375 MB");
    expect(sizeLabel(2e9)).toBe("2.0 GB");
  });
});
