import { describe, expect, it } from "vitest";
import { CHECKIN_HOURS, checkInPrompt, dueCheckIn, isQuietCheckIn, slotKey } from "./checkin";

const at = (hour: number, minute = 0) => new Date(2026, 11, 22, hour, minute);

describe("C3: check in on its own", () => {
  it("never more than four a day, all between 9 AM and 9 PM", () => {
    for (const hours of Object.values(CHECKIN_HOURS)) {
      expect(hours.length).toBeLessThanOrEqual(4);
      for (const hour of hours) {
        expect(hour).toBeGreaterThanOrEqual(9);
        expect(hour).toBeLessThan(21);
      }
    }
  });

  it("is off at the start and outside the day's window", () => {
    expect(dueCheckIn("off", at(10), new Set())).toBeNull();
    expect(dueCheckIn("active", at(8, 59), new Set())).toBeNull();
    expect(dueCheckIn("active", at(21), new Set())).toBeNull();
  });

  it("runs each slot once, and only the latest one after the PC was off", () => {
    expect(dueCheckIn("normal", at(9, 30), new Set())).toBeNull();
    const first = dueCheckIn("normal", at(10, 5), new Set());
    expect(first).toBe(slotKey(at(10), 10));
    expect(dueCheckIn("normal", at(11), new Set([first as string]))).toBeNull();
    // Off from 9 to 17: one check-in at 17, not two in a row.
    expect(dueCheckIn("normal", at(17), new Set())).toBe(slotKey(at(17), 16));
  });

  it("asks for nothing when nothing needs the person, and forbids risky actions", () => {
    expect(checkInPrompt()).toContain("Do not send, pay, post, delete or install");
    expect(isQuietCheckIn("NOTHING_TO_REPORT.")).toBe(true);
    expect(isQuietCheckIn("The invoice for Mehta is 5 days late. Send a reminder?")).toBe(false);
  });
});
