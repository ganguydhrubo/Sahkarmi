// @vitest-environment node

import { describe, expect, it } from "vitest";
import { errorSignature } from "./error-signature";
import {
  adviceFor,
  afterTask,
  isDropped,
  isWaitingNotError,
  LESSON_ADVICE,
  LESSON_CHARS,
  LESSON_TRIAL,
  type LessonTrial,
  parseTrials,
} from "./lesson-book";

describe("the lesson book", () => {
  it.each([
    ["Stale browser references. Take a fresh snapshot before acting.", "stale-page"],
    ["That element is no longer on the page (it changed).", "stale-page"],
    ["Path is outside the allowed workspace folders.", "outside-folder"],
    ["ENOENT: no such file or directory, open 'C:\\a\\b\\c.txt'", "missing-file"],
    ["'foo' is not recognized as an internal or external command", "missing-program"],
    ["EBUSY: resource busy or locked", "file-in-use"],
    ["The step timed out after 30 seconds", "too-slow"],
    ["Invalid arguments: tabId is required", "wrong-fields"],
  ])("knows %s", (error, key) => {
    expect(adviceFor(errorSignature(error))?.key).toBe(key);
  });

  it("has nothing to say about an unknown error", () => {
    expect(adviceFor(errorSignature("The moon is upside down"))).toBeNull();
    expect(adviceFor(null)).toBeNull();
  });

  it("keeps any three lessons within the room there is", () => {
    const longest = LESSON_ADVICE.map((advice) => advice.text.length).sort((a, b) => b - a);
    expect(longest.slice(0, 3).reduce((sum, n) => sum + n, 0)).toBeLessThanOrEqual(LESSON_CHARS);
  });

  it("tells waiting for a yes from an error", () => {
    expect(isWaitingNotError("Waiting for the owner's approval. Do not retry now")).toBe(true);
    expect(isWaitingNotError("Stale browser references.")).toBe(false);
  });

  it("drops a lesson that did not help after ten tasks, and keeps one that did", () => {
    const run = (hits: number) => {
      let trial: LessonTrial = { before: 0.4, tasks: 0, hits: 0 };
      for (let i = 0; i < LESSON_TRIAL; i += 1) trial = afterTask(trial, i < hits, 1_000);
      return trial;
    };
    expect(isDropped(run(4), 2_000)).toBe(true);
    expect(run(1)).toEqual({ before: 0.4, tasks: 0, hits: 0 });
    // It may be tried again after a month.
    expect(isDropped(run(4), 1_000 + 31 * 86_400_000)).toBe(false);
  });

  it("reads only well-formed trials back", () => {
    expect(parseTrials({ a: { before: 0.5, tasks: 1, hits: 0 }, b: "x", c: null })).toEqual({
      a: { before: 0.5, tasks: 1, hits: 0 },
    });
    expect(parseTrials(null)).toEqual({});
  });
});
