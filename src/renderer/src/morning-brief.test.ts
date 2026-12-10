import { describe, expect, it } from "vitest";

describe("morning brief on the phone", () => {
  it("sends the card's own lines, once a day, from the owner's time", async () => {
    const mb = await import("./morning-brief");
    const brief = { ran: ["Daily sales"], failed: [], waiting: 2, next: null };
    const text = mb.morningBriefText(brief, (iso) => iso, new Date("2026-12-11T08:05:00"));
    const lines = mb.morningBriefLines(brief, (iso) => iso);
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
