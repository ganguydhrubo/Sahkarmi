import { describe, expect, it } from "vitest";
import { morningBriefLines } from "./morning-brief";

describe("morning brief on the phone", () => {
  it("sends the card's own lines, once a day, from the owner's time", async () => {
    const mb = await import("./brief-to-phone");
    const brief = { ran: ["Daily sales"], failed: [], waiting: 2, next: null };
    const text = mb.morningBriefText(brief, (iso) => iso, new Date("2026-12-11T08:05:00"));
    const lines = morningBriefLines(brief, (iso) => iso);
    expect(text.split("\n")).toHaveLength(1 + lines.length);
    expect(text).toContain(lines[0]?.text ?? "missing");
    localStorage.clear();
    const on = { on: true, time: "08:00" };
    expect(mb.briefPhoneDue({ on: false, time: "08:00" }, new Date("2026-12-11T08:05:00"))).toBe(
      false,
    );
    expect(mb.briefPhoneDue(on, new Date("2026-12-11T07:59:00"))).toBe(false);
    expect(mb.briefPhoneDue(on, new Date("2026-12-11T08:05:00"))).toBe(true);
    mb.markBriefSent(new Date("2026-12-11T08:05:00"));
    expect(mb.briefPhoneDue(on, new Date("2026-12-11T09:00:00"))).toBe(false);
    expect(mb.briefPhoneDue(on, new Date("2026-12-12T21:00:00"))).toBe(false);
  });
});

describe("a morning brief that did not go out (F17)", () => {
  it("is tried again the same day, not every minute, and sent once", async () => {
    const mb = await import("./brief-to-phone");
    localStorage.clear();
    const on = { on: true, time: "08:00" };
    const at = (minute: number) => new Date(2026, 11, 14, 8, minute);
    let tries = 0;
    const answers: Array<() => Promise<string[]>> = [
      () => Promise.reject(new Error("no internet")),
      () => Promise.resolve([]),
      () => Promise.resolve(["telegram"]),
    ];
    const send = () => (answers[tries++] ?? (() => Promise.resolve(["twice"])))();
    for (let minute = 0; minute < 60; minute += 1) await mb.sendBriefWhenDue(send, on, at(minute));
    expect(tries).toBe(3);
    expect(mb.briefPhoneDue(on, at(59))).toBe(false);
  });
});

describe("morning brief: what to do today", () => {
  it("lists up to three things, each leading to its place", async () => {
    const { morningBriefToday, morningBriefLines } = await import("./morning-brief");
    const now = new Date(2026, 11, 18, 8, 0);
    const brief = {
      ran: ["Sales report"],
      failed: ["Invoice reminder"],
      waiting: 2,
      next: { title: "Stock check", at: new Date(2026, 11, 18, 17, 0).toISOString() },
    };
    const today = morningBriefToday(brief, () => "5:00 PM", now);
    // The next run is the card's Next line already: never repeated under For today (B3).
    expect(today.map((line) => line.open)).toEqual(["approvals", "schedules"]);
    expect(today[0]?.text).toContain("2");
    expect(today[1]?.text).toContain("Invoice reminder");
    expect(today.some((line) => line.text.includes("Stock check"))).toBe(false);
    // Every line of the brief opens a place.
    expect(morningBriefLines(brief, () => "5:00 PM").every((line) => line.open)).toBe(true);
    // Nothing waiting, nothing failed, next run tomorrow: nothing to do today.
    expect(
      morningBriefToday(
        {
          ran: [],
          failed: [],
          waiting: 0,
          next: { title: "x", at: new Date(2026, 11, 19, 9).toISOString() },
        },
        () => "",
        now,
      ),
    ).toEqual([]);
  });
});
