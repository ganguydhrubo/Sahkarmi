import { describe, expect, it } from "vitest";
import { isTooLateRun, lateLine, lateNote, withoutLateLine } from "./run-notes";

const due = new Date(2026, 0, 5, 9, 0);
const at = (hours: number) => new Date(due.getTime() + hours * 3_600_000);
const line = (hours: number) => lateLine(lateNote(due.toISOString(), at(hours)), at(hours));

describe("a run that starts late (F13 point 3)", () => {
  it("says the real times, and nothing when it is on time", () => {
    expect(line(0)).toBe("");
    expect(line(2)).toContain("due at 2026-01-05 09:00 and starts now, at 2026-01-05 11:00");
    expect(isTooLateRun(`Job${line(2)}`)).toBe(false);
  });

  it("holds messages back after six hours or on another day", () => {
    expect(isTooLateRun(`Job${line(7)}`)).toBe(true);
    expect(isTooLateRun(`Job${line(72)}`)).toBe(true);
  });

  it("is the same job on a late day", () => {
    expect(withoutLateLine(`Job${line(72)}`)).toBe("Job");
    expect(withoutLateLine("Job")).toBe("Job");
  });
});
