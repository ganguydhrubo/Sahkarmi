// @vitest-environment node

import { describe, expect, it } from "vitest";
import type { OutcomeRow } from "./intelligence-db";
import { predictionTrust } from "./predictor";

const NOW = Date.UTC(2026, 0, 31);
const DAY = 86_400_000;

/** `failed` of `count` tasks with this guess did not work out. */
const tasks = (guess: number, count: number, failed: number, daysAgo = 1) =>
  Array.from({ length: count }, (_, i) => ({
    predictedFailure: guess,
    startedAt: NOW - daysAgo * DAY,
    status: "succeeded",
    verification: i < failed ? "failed" : "verified",
    excluded: false,
    feedback: null,
    errorSignature: null,
  })) as unknown as OutcomeRow[];

describe("is its warning worth anything (C0c point 6)", () => {
  it("gives no advice when warned tasks fail no more often than safe ones", () => {
    const history = [...tasks(0.7, 100, 3), ...tasks(0.1, 100, 4)];
    expect(predictionTrust(history, NOW)).toEqual({
      state: "silent",
      warned: 100,
      hit: 3,
      calm: 100,
      missed: 4,
    });
  });

  it("is useful when the warned tasks really fail more often", () => {
    expect(predictionTrust([...tasks(0.7, 20, 12), ...tasks(0.1, 60, 5)], NOW).state).toBe(
      "useful",
    );
  });

  it("says it is still learning on little or old work", () => {
    expect(predictionTrust([], NOW).state).toBe("learning");
    expect(predictionTrust([...tasks(0.7, 5, 5), ...tasks(0.1, 60, 1)], NOW).state).toBe(
      "learning",
    );
    const old = [...tasks(0.7, 50, 50, 40), ...tasks(0.1, 50, 0, 40)];
    expect(predictionTrust(old, NOW).state).toBe("learning");
  });
});
