// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { FREEZE_ASK_MS, FREEZE_WORDS, FreezeOffer } from "./freeze-offer";

function setup(answer: "wait" | "restart", language = "en") {
  let now = 0;
  let pending: (() => void) | null = null;
  const asked: string[] = [];
  const freezes: number[] = [];
  const restartWindow = vi.fn();
  const offer = new FreezeOffer({
    language: () => language,
    ask: async (words) => {
      asked.push(words.title);
      return answer;
    },
    restartWindow,
    onFreeze: (seconds) => freezes.push(seconds),
    now: () => now,
    setTimer: (run, ms) => {
      expect(ms).toBe(FREEZE_ASK_MS);
      pending = run;
      return 1;
    },
    clearTimer: () => {
      pending = null;
    },
  });
  return {
    offer,
    asked,
    freezes,
    restartWindow,
    pass(ms: number) {
      now += ms;
    },
    fire() {
      const run = pending;
      pending = null;
      run?.();
    },
    hasTimer: () => pending !== null,
  };
}

describe("window freeze offer", () => {
  it("a short hang asks nothing and is reported once with its length", () => {
    const run = setup("wait");
    run.offer.unresponsive();
    run.offer.unresponsive();
    run.pass(4_000);
    run.offer.responsive();
    expect(run.asked).toEqual([]);
    expect(run.freezes).toEqual([4]);
    expect(run.hasTimer()).toBe(false);
  });

  it("after 10 seconds asks in the app language; Wait keeps the window", async () => {
    const run = setup("wait", "bn");
    run.offer.unresponsive();
    run.pass(10_000);
    run.fire();
    await Promise.resolve();
    expect(run.asked).toEqual([FREEZE_WORDS.bn?.title]);
    expect(run.restartWindow).not.toHaveBeenCalled();
    run.pass(5_000);
    run.offer.responsive();
    expect(run.freezes).toEqual([15]);
  });

  it("Restart window restarts only the window and reports the freeze", async () => {
    const run = setup("restart");
    run.offer.unresponsive();
    run.pass(12_000);
    run.fire();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(run.restartWindow).toHaveBeenCalledTimes(1);
    expect(run.freezes).toEqual([12]);
  });

  it("has the four lines in all 17 languages", () => {
    expect(Object.keys(FREEZE_WORDS).sort()).toEqual([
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
    for (const words of Object.values(FREEZE_WORDS)) {
      expect(words.title && words.detail && words.wait && words.restart).toBeTruthy();
    }
  });
});
