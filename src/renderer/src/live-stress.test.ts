import { describe, expect, it } from "vitest";
import { floatFromPcm16, pcm16Base64 } from "./live-realtime-audio";
import { SpeechSegmenter } from "./local-dictation";

/** Load for the Live panel's audio parts: an hour of microphone audio, exact PCM round trips. */
describe("Hands-on Live audio under load", () => {
  it("cuts an hour of speech-and-silence into the right phrases, faster than real time", () => {
    const segmenter = new SpeechSegmenter({ pauseMs: 900 });
    const block = 2_048;
    const rate = 16_000;
    let phrases = 0;
    let longest = 0;
    const started = performance.now();
    // Each minute: 3 s speech, 2 s silence, repeated (12 phrases a minute), plus room noise.
    const seconds = 3_600;
    for (let at = 0; at < seconds * rate; at += block) {
      const second = Math.floor(at / rate) % 5;
      const samples = new Float32Array(block);
      for (let i = 0; i < block; i += 1) {
        const noise = (Math.random() - 0.5) * 0.004;
        samples[i] =
          second < 3 ? Math.sin(((at + i) / rate) * 2 * Math.PI * 180) * 0.3 + noise : noise;
      }
      for (const phrase of segmenter.push(samples)) {
        phrases += 1;
        longest = Math.max(longest, phrase.length / rate);
      }
    }
    const elapsed = performance.now() - started;
    expect(phrases).toBeGreaterThanOrEqual(715);
    expect(phrases).toBeLessThanOrEqual(721);
    expect(longest).toBeLessThan(5);
    expect(elapsed).toBeLessThan(60_000);
  }, 120_000);

  it("turns microphone samples into 16-bit PCM and back without drift, at volume", () => {
    const samples = new Float32Array(2_048 * 500);
    for (let i = 0; i < samples.length; i += 1) samples[i] = Math.sin(i / 7) * 0.9;
    const back = floatFromPcm16(pcm16Base64(samples));
    expect(back.length).toBe(samples.length);
    let worst = 0;
    for (let i = 0; i < samples.length; i += 1) {
      worst = Math.max(worst, Math.abs((back[i] ?? 0) - (samples[i] ?? 0)));
    }
    expect(worst).toBeLessThan(1 / 16_000);
    // Clipped input stays in range instead of wrapping round.
    const loud = floatFromPcm16(pcm16Base64(new Float32Array([1.5, -1.5, 1, -1])));
    expect([...loud].map((value) => Math.round(value * 100) / 100)).toEqual([1, -1, 1, -1]);
  });
});
