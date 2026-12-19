import { describe, expect, it } from "vitest";
import { bestModel, presetsForKey } from "./own-ai-presets";

// A made-up key in Groq's published shape (gsk_ + 52 letters and digits); not a real key.
const FAKE_GROQ_KEY = `gsk_${"Ab3".repeat(17)}X`;

describe("one-tap own AI: the model picked from a pasted key's list", () => {
  it("a Groq-shaped key is recognised by its shape alone", () => {
    expect(presetsForKey(FAKE_GROQ_KEY).map((preset) => preset.id)).toEqual(["groq"]);
  });

  it("Groq: the versatile 70B model wins over speech, guard and small models", () => {
    const models = [
      "whisper-large-v3",
      "llama-guard-4-12b",
      "llama-3.1-8b-instant",
      "openai/gpt-oss-120b",
      "llama-3.3-70b-versatile",
      "playai-tts",
    ];
    expect(bestModel(models, "groq")).toBe("llama-3.3-70b-versatile");
    expect(
      bestModel(
        models.filter((m) => !m.includes("70b")),
        "groq",
      ),
    ).toBe("openai/gpt-oss-120b");
  });

  it("an unknown company: the biggest chat model by parameter count, small ones last", () => {
    expect(bestModel(["tiny-1b", "big-70b-instruct", "mid-32b", "text-embedding-3"])).toBe(
      "big-70b-instruct",
    );
    expect(bestModel(["gpt-4o-mini", "gpt-4o"], "openai")).toBe("gpt-4o");
  });

  it("nothing usable gives the first model; an empty list gives null", () => {
    expect(bestModel(["whisper-large-v3"])).toBe("whisper-large-v3");
    expect(bestModel([])).toBeNull();
  });
});

describe("Meta Muse API key preset (dev.meta.ai, 19 Dec 2026)", () => {
  it("knows a Meta key by its LLM_<id>_ shape and nothing else", () => {
    expect(presetsForKey("LLM_1234567_abcdefghijklmnop").map((preset) => preset.id)).toEqual([
      "meta",
    ]);
    expect(presetsForKey("LLMabc").map((preset) => preset.id)).toEqual([]);
  });

  it("picks Muse Spark 1.3, never an image, video, voice or SAM model", () => {
    const listed = [
      "muse-video-2.0",
      "muse-image-2.0",
      "sam-3.1",
      "muse-voice-transcribe-1.0",
      "muse-realtime-voice-1.0",
      "muse-wonder-1.0",
      "muse-ember-1.1",
      "muse-spark-1.2",
      "muse-spark-1.3",
    ];
    expect(bestModel(listed, "meta")).toBe("muse-spark-1.3");
    expect(bestModel(["muse-image-2.0", "muse-ember-1.1"], "meta")).toBe("muse-ember-1.1");
  });
});
