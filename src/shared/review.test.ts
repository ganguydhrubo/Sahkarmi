import { describe, expect, it } from "vitest";
import { stepBoardCard } from "./board";
import { endingOf } from "./proof";
import { findingsIn, keptIn, settle, workOut } from "./review";

describe("a checker's findings (F9)", () => {
  it("reads checks, the exact point with both readings, and what is unsure", () => {
    const found = findingsIn(
      [
        "I opened the sheet.",
        "CHECKED: names of dealers | ok",
        "- **CHECKED:** total of March | wrong",
        "CHECKED: something",
        "POINT: total of March | 210.50 | 200.50 | sales.xlsx, B14",
        "SUM: 120.50 + 80",
        "UNSURE: the freight, the bill is not in the folder",
        "VERDICT: FIX",
      ].join("\n"),
    );
    expect(found.checks).toEqual([
      { what: "names of dealers", ok: true },
      { what: "total of March", ok: false },
    ]);
    expect(found.points).toEqual([
      {
        ...{ point: "total of March", written: "210.50", found: "200.50" },
        ...{ source: "sales.xlsx, B14", sum: "120.50 + 80", settled: "found" },
      },
    ]);
    expect(found.unsure).toHaveLength(1);
    expect(findingsIn("VERDICT: PASS")).toEqual({});
    expect(keptIn("Done.\nKEEP: total of March | the sheet says 210.50")).toHaveLength(1);
  });

  it("works a sum out itself, in any way of writing figures", () => {
    expect(workOut("2 * (3 + 4) - 1")).toBe(13);
    expect(workOut("10 / 4 = 3")).toBe(2.5);
    for (const bad of ["12", "1 / 0", "alert(1)", "2 + ", "1 2 + 3", "(1 + 2"]) {
      expect(workOut(bad)).toBeNull();
    }
    const point = (written: string, found: string, sum = "1000 + 234.5") =>
      settle({ point: "p", source: "", written, found, sum });
    expect(point("1.234,50 €", "1.243,50 €")).toBe("written");
    expect(point("Rs 1,243.50", "Rs 1,234.50")).toBe("found");
    expect(point("১,২৩৪.৫", "১,২৪৩.৫")).toBe("written");
    // Fits neither, or both: the app says nothing.
    expect(point("5", "6")).toBeNull();
    expect(point("1234.5", "1,234.50")).toBeNull();
  });

  it("two AIs that agree are not proof", () => {
    expect(endingOf([{ kind: "review", detail: "Mara" }])).toBe("unchecked");
    expect(
      endingOf([
        { kind: "review", detail: "Mara" },
        { kind: "files", detail: "a.xlsx" },
      ]),
    ).toBe("checked");
  });
});

describe("when the two disagree (F9)", () => {
  const card = (over: object = {}) =>
    ({
      ...{ id: "c", title: "t", text: "t", botId: "asha", createdAt: "", updatedAt: "" },
      ...{ workspaceId: "ws", acceptanceCriteria: [], stage: "review", deliveryId: "d" },
      ...{ deliveryIds: [], reviewerBotId: "mitra", reviewDeliveryId: "r", review: null },
      ...{ fixRounds: 0, waitReason: null, doneBy: null, movedByOwner: false, finishedAt: null },
      ...over,
    }) as Parameters<typeof stepBoardCard>[0];
  const point = { point: "Total", written: "5", found: "6", source: "a.xlsx" };
  const fix = (points: object[]) =>
    ({ type: "verdict", verdict: "fix", reason: "Total is off", points }) as Parameters<
      typeof stepBoardCard
    >[1];
  const at = "2026-12-23T10:00:00.000Z";

  it("a fault goes back with the point; the next pass says it was corrected", () => {
    const back = stepBoardCard(card(), fix([point]), at);
    expect(back.action).toBe("send-fix");
    const again = { ...back.card, stage: "review" as const };
    const done = stepBoardCard(again, { type: "verdict", verdict: "pass", reason: "Good" }, at);
    expect(done.card).toMatchObject({ stage: "done", review: { corrected: ["Total"] } });
  });

  it("the app's own sum that says the work is right ends it", () => {
    const done = stepBoardCard(card(), fix([{ ...point, sum: "2+3", settled: "written" }]), at);
    expect(done).toMatchObject({ action: "none", card: { stage: "done" } });
    // One point still open: it goes back.
    const open = stepBoardCard(card(), fix([{ ...point, settled: "written" }, point]), at);
    expect(open.action).toBe("send-fix");
  });

  it("the coworker looked again and keeps it: the owner sees both readings", () => {
    const back = stepBoardCard(card(), fix([point]), at).card;
    const kept = stepBoardCard(
      back,
      { type: "work-finished", reviewOn: true, reviewerBotId: "mitra", kept: ["Total | 5"] },
      at,
    );
    expect(kept).toMatchObject({
      action: "none",
      card: { stage: "needs-ok", waitReason: "disagree", review: { points: [point] } },
    });
    expect(kept.card.review?.kept).toEqual(["Total | 5"]);
  });
});
