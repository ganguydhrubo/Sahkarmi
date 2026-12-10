// @vitest-environment node

import { describe, expect, it } from "vitest";
import { StartupTimings } from "./startup-timings";

describe("startup timings", () => {
  it("times each step, names the slowest and judges slowness by the first screen", () => {
    let now = 0;
    const timings = new StartupTimings(() => now);
    now = 300;
    timings.mark("window");
    now = 900;
    timings.moment("first paint");
    now = 1_400;
    timings.moment("first screen");
    now = 1_500;
    timings.moment("first screen"); // a second report of the same moment changes nothing
    now = 9_500;
    timings.mark("AI engines ready");
    expect(timings.summary()).toEqual({
      totalMs: 9_500,
      steps: [
        { step: "window", ms: 300 },
        { step: "AI engines ready", ms: 9_200 },
      ],
      slowest: "AI engines ready",
      moments: { "first paint": 900, "first screen": 1_400 },
      slow: false,
    });
  });

  it("is slow when the first screen takes over three seconds, or the whole start does without one", () => {
    let now = 0;
    const late = new StartupTimings(() => now);
    now = 3_200;
    late.moment("first screen");
    expect(late.summary().slow).toBe(true);
    now = 0;
    const unknown = new StartupTimings(() => now);
    now = 2_000;
    unknown.mark("services");
    expect(unknown.summary().slow).toBe(false);
    now = 3_100;
    unknown.mark("page loaded");
    expect(unknown.summary().slow).toBe(true);
  });
});
