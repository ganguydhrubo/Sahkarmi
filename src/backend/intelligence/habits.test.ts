// @vitest-environment node

import { describe, expect, it } from "vitest";
import { alike, jobWords, repeatDays, usualNext } from "./habits";

const DAY = 86_400_000;
const MIN = 60_000;
const NOW = Date.UTC(2026, 0, 31, 12);

const job = (summary: string, at: number, more: object = {}) => ({
  botId: "a",
  summary,
  startedAt: at,
  endedAt: at + 5 * MIN,
  origin: "chat" as const,
  status: "succeeded" as const,
  ...more,
});
const report = (daysAgo: number) =>
  job(`Make the sales report for ${daysAgo} Jan`, NOW - daysAgo * DAY);
const sheet = (daysAgo: number, after = 10) =>
  job("Sync the numbers to the Sheet", NOW - daysAgo * DAY + after * MIN);

describe("habits (C0c point 3)", () => {
  it("knows the job that comes after this one, after three times", () => {
    const three = [1, 2, 3].flatMap((day) => [report(day), sheet(day)]);
    expect(usualNext([...three, report(0)], report(0), NOW)).toMatchObject({
      job: { summary: "Sync the numbers to the Sheet" },
      times: 3,
    });
    const two = [1, 2].flatMap((day) => [report(day), sheet(day)]);
    expect(usualNext(two, report(0), NOW)).toBeNull();
  });

  it("says nothing when the next job differs, comes much later or is long ago", () => {
    const mixed = [1, 2, 3, 4, 5, 6].flatMap((day) =>
      day <= 3
        ? [report(day), sheet(day)]
        : [report(day), job(`Call customer number ${day}`, report(day).startedAt + 9 * MIN)],
    );
    expect(usualNext(mixed, report(0), NOW)).toBeNull();
    const later = [1, 2, 3].flatMap((day) => [report(day), sheet(day, 180)]);
    expect(usualNext(later, report(0), NOW)).toBeNull();
    const old = [70, 71, 72].flatMap((day) => [report(day), sheet(day)]);
    expect(usualNext(old, report(0), NOW)).toBeNull();
  });

  it("does not take a routine's run or a short yes for a habit", () => {
    const routine = [1, 2, 3].flatMap((day) => [
      report(day),
      { ...sheet(day), origin: "routine" as const },
    ]);
    expect(usualNext(routine, report(0), NOW)).toBeNull();
    const yes = [1, 2, 3].flatMap((day) => [
      report(day),
      job("Okay", report(day).startedAt + 6 * MIN),
    ]);
    expect(usualNext(yes, report(0), NOW)).toBeNull();
  });

  it("counts different days, not times", () => {
    expect(
      repeatDays([report(1), report(1), report(2)], "Make the sales report for 5 Jan", NOW),
    ).toBe(2);
    expect(
      repeatDays([report(1), report(2), report(3), report(40)], "make the SALES report", NOW),
    ).toBe(3);
  });

  it("reads Hindi, Bengali and Japanese words whole", () => {
    expect([...jobWords("बिक्री की रिपोर्ट")]).toContain("बिक्री");
    expect(alike(jobWords("আজকের বিক্রির রিপোর্ট বানাও"), jobWords("আজকের বিক্রির রিপোর্ট বানাও ১২"))).toBe(
      true,
    );
    expect(jobWords("売上報告を作成").size).toBeGreaterThan(0);
  });
});
