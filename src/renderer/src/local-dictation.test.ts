import { describe, expect, it, vi } from "vitest";
import { DICTATION_SAMPLE_RATE, SpeechSegmenter } from "./local-dictation";

const CHUNK = 4_096;

function audio(ms: number, loud: boolean): Float32Array[] {
  const total = Math.round((ms / 1_000) * DICTATION_SAMPLE_RATE);
  const chunks: Float32Array[] = [];
  for (let start = 0; start < total; start += CHUNK) {
    const chunk = new Float32Array(Math.min(CHUNK, total - start));
    for (let index = 0; index < chunk.length; index += 1) {
      chunk[index] = loud ? 0.2 * Math.sin(index / 5) : 0.001 * Math.sin(index);
    }
    chunks.push(chunk);
  }
  return chunks;
}

function feed(segmenter: SpeechSegmenter, chunks: Float32Array[]): Float32Array[] {
  return chunks.flatMap((chunk) => segmenter.push(chunk));
}

describe("SpeechSegmenter", () => {
  it("ignores silence", () => {
    const segmenter = new SpeechSegmenter();
    expect(feed(segmenter, audio(3_000, false))).toHaveLength(0);
    expect(segmenter.flush()).toBeNull();
  });

  it("cuts a phrase at a pause and keeps a little lead-in", () => {
    const segmenter = new SpeechSegmenter();
    feed(segmenter, audio(2_000, false));
    const phrases = feed(segmenter, [...audio(1_500, true), ...audio(1_000, false)]);
    expect(phrases).toHaveLength(1);
    const seconds = (phrases[0]?.length ?? 0) / DICTATION_SAMPLE_RATE;
    expect(seconds).toBeGreaterThan(2.1);
    expect(seconds).toBeLessThan(3.2);
  });

  it("splits two phrases separated by a pause", () => {
    const segmenter = new SpeechSegmenter();
    const phrases = feed(segmenter, [
      ...audio(1_000, true),
      ...audio(900, false),
      ...audio(1_000, true),
      ...audio(900, false),
    ]);
    expect(phrases).toHaveLength(2);
  });

  it("cuts long speech without a pause so text keeps coming", () => {
    const segmenter = new SpeechSegmenter({ maxMs: 5_000 });
    const phrases = feed(segmenter, audio(12_000, true));
    expect(phrases.length).toBeGreaterThanOrEqual(2);
    expect(segmenter.flush()).not.toBeNull();
  });

  it("ends a whole command after a short pause, and only that phrase", () => {
    const segmenter = new SpeechSegmenter({ pauseMs: 1_500 });
    const feed = (block: Float32Array, times: number) => {
      let cut = 0;
      for (let index = 0; index < times; index += 1) cut += segmenter.push(block).length;
      return cut;
    };
    const loud = new Float32Array(1_600).fill(0.3);
    const quiet = new Float32Array(1_600);
    expect(feed(loud, 8)).toBe(0);
    segmenter.hurry();
    expect(feed(quiet, 4)).toBe(0);
    expect(feed(quiet, 2)).toBe(1);
    expect(segmenter.endedAfterMs).toBeLessThan(600);
    expect(feed(loud, 8)).toBe(0);
    expect(feed(quiet, 10)).toBe(0);
    expect(feed(quiet, 6)).toBe(1);
  });

  it("does not cut a sentence that only began like a command", () => {
    const segmenter = new SpeechSegmenter({ pauseMs: 1_500 });
    // "হ্যাঁ" is a command by itself; "হ্যাঁ, কালকের মিটিংয়ের জন্য … একটা তালিকা বানাও" is not.
    feed(segmenter, audio(600, true));
    segmenter.hurry(segmenter.heard);
    expect(feed(segmenter, [...audio(1_200, true), ...audio(800, false)])).toHaveLength(0);
    expect(feed(segmenter, [...audio(900, true), ...audio(1_800, false)])).toHaveLength(1);
  });

  it("does not cut a phrase for words that belong to the one before", () => {
    const segmenter = new SpeechSegmenter({ pauseMs: 1_500 });
    feed(segmenter, audio(600, true));
    const before = segmenter.heard;
    expect(feed(segmenter, audio(1_800, false))).toHaveLength(1);
    feed(segmenter, audio(260, true));
    segmenter.hurry(before);
    expect(feed(segmenter, audio(800, false))).toHaveLength(0);
  });

  it("drops a short click", () => {
    const segmenter = new SpeechSegmenter();
    const click = new Float32Array(400).fill(0.3);
    const phrases = feed(segmenter, [click, ...audio(1_000, false)]);
    expect(phrases).toHaveLength(0);
  });

  it("returns the phrase still being spoken when stopped", () => {
    const segmenter = new SpeechSegmenter();
    feed(segmenter, audio(1_200, true));
    expect(segmenter.flush()?.length).toBeGreaterThan(16_000);
  });
});

describe("LocalDictation for Hands-on Live", () => {
  it("says when the owner starts speaking, shows text while they speak and sends the phrase after the pause", async () => {
    const { LocalDictation } = await import("./local-dictation");
    const calls: number[] = [];
    const transcribe = vi.fn(async (samples: Float32Array) => {
      calls.push(samples.length);
      return { text: `heard ${calls.length}`, modelId: "m" };
    });
    vi.stubGlobal("window", { ...window, sahkarmi: { voice: { transcribe } } });
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const started = vi.fn();
    const partials: string[] = [];
    const texts: string[] = [];
    const dictation = new LocalDictation(
      {
        onSpeechStart: started,
        onPartial: (text) => {
          partials.push(text);
          return false;
        },
        onText: (text) => texts.push(text),
        onError: () => undefined,
      },
      { pauseMs: 700, partialEveryMs: 1_000 },
    );
    for (const chunk of audio(2_400, true)) {
      now += (chunk.length / DICTATION_SAMPLE_RATE) * 1_000;
      dictation.handle(chunk);
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(started).toHaveBeenCalledTimes(1);
    expect(partials.length).toBeGreaterThan(0);
    for (const chunk of audio(1_000, false)) dictation.handle(chunk);
    await dictation.stop();
    expect(texts.length).toBe(1);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
