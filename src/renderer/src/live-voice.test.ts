import { describe, expect, it } from "vitest";
import type { VoiceModelInfo } from "../../shared/ipc";
import { pickLiveDictation, sizeLabel } from "./live-voice";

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

const MODELS = [
  model("english-fast", ["en"], 120e6),
  model("bengali", ["bn"], 130e6),
  model("whisper-turbo", ["auto"], 900e6),
];

describe("Live voice model choice", () => {
  it("keeps the installed model the owner chose", () => {
    const models = [...MODELS, model("hindi", ["hi"], 130e6, true)];
    expect(pickLiveDictation(models, "hindi", "en")?.id).toBe("hindi");
  });

  it("offers the small model made for the app language, else the many-language one", () => {
    expect(pickLiveDictation(MODELS, null, "bn")?.id).toBe("bengali");
    expect(pickLiveDictation(MODELS, null, "en")?.id).toBe("english-fast");
    expect(pickLiveDictation(MODELS, null, "ja")?.id).toBe("whisper-turbo");
    expect(pickLiveDictation([], null, "en")).toBeNull();
  });

  it("shows sizes the way people read them", () => {
    expect(sizeLabel(130e6)).toBe("124 MB");
    expect(sizeLabel(2 * 1024 ** 3)).toBe("2.0 GB");
  });
});
