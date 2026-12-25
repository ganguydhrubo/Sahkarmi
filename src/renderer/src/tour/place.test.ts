import { describe, expect, it } from "vitest";
import { type Box, holeFor, placeCard, roundedPath, splitText, trimFor } from "./place";

const SCREENS = [
  { width: 961, height: 640 },
  { width: 1366, height: 768 },
];
const card = { width: 360, height: 300 };

describe("the light and its card", () => {
  it("lights only the top of a part too tall to leave the card a place", () => {
    const view = SCREENS[0];
    const tall = { left: 270, top: 195, width: 660, height: 440 };
    const hole = trimFor(tall, card, view);
    const at = placeCard(hole, card, view);
    expect(at.side).toBe("below");
    expect(at.top).toBeGreaterThanOrEqual(hole.top + hole.height);
    expect(at.room).toBeGreaterThanOrEqual(card.height);
    const small = { ...tall, height: 60 };
    expect(trimFor(small, card, view)).toBe(small);
  });

  it("keeps the card inside the window and off the lit part wherever there is room", () => {
    for (const view of SCREENS)
      for (const rtl of [false, true])
        for (const part of [
          { left: 10, top: 90, width: 90, height: 500 },
          { left: view.width - 50, top: 6, width: 40, height: 32 },
          { left: 380, top: view.height - 110, width: view.width - 420, height: 90 },
          { left: 380, top: 60, width: view.width - 400, height: 50 },
        ] satisfies Box[]) {
          const hole = holeFor(part, view);
          const at = placeCard(hole, card, view, rtl);
          const height = Math.min(card.height, at.room);
          expect(at.left).toBeGreaterThanOrEqual(12);
          expect(at.left + card.width).toBeLessThanOrEqual(view.width - 12);
          expect(at.top).toBeGreaterThanOrEqual(12);
          expect(at.top + height).toBeLessThanOrEqual(view.height - 12);
          const covers =
            at.left < hole.left + hole.width &&
            at.left + card.width > hole.left &&
            at.top < hole.top + hole.height &&
            at.top + height > hole.top;
          expect(covers, JSON.stringify({ view, part, at })).toBe(false);
        }
  });

  it("lays the card over a part that fills the window, never outside it", () => {
    const view = SCREENS[0];
    const at = placeCard(holeFor({ left: 0, top: 0, ...view }, view), card, view);
    expect(at.side).toBe("over");
    expect(at.left + card.width).toBeLessThanOrEqual(view.width - 12);
  });

  it("gives the part 6 px of air and one closed path", () => {
    const hole = holeFor({ left: 100, top: 100, width: 50, height: 20 }, SCREENS[0]);
    expect(hole).toEqual({ left: 94, top: 94, width: 62, height: 32 });
    expect(roundedPath(hole, 12)).toMatch(/^M106 94H144A12 12.*Z$/);
  });

  it("shows whole sentences only, and loses none", () => {
    const long = `${"One two three four five six seven eight nine ten. ".repeat(8)}`.trim();
    const [lead, rest] = splitText(long);
    expect(lead.endsWith(".")).toBe(true);
    expect(lead.length).toBeLessThanOrEqual(150);
    expect(`${lead} ${rest}`).toBe(long);
    expect(splitText("Short.")).toEqual(["Short.", ""]);
  });
});
