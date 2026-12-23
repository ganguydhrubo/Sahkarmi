import { describe, expect, it } from "vitest";
import { type RailRoom, railPlacesCompact } from "./rail-room";

const room = (over: Partial<RailRoom>): RailRoom => ({
  listHeight: 600,
  rowHeight: 44,
  coworkers: 6,
  compact: false,
  listExtra: 220,
  windowHeight: 1080,
  ...over,
});

describe("the left menu follows the room", () => {
  it("keeps the words while at least three coworkers show, however big the team is", () => {
    expect(railPlacesCompact(room({ coworkers: 8, listHeight: 3 * 44 }))).toBe(false);
    expect(railPlacesCompact(room({ coworkers: 60, listHeight: 3 * 44 }))).toBe(false);
  });

  it("follows the person's pin over the room", () => {
    expect(railPlacesCompact(room({ coworkers: 26, pinned: "list" }))).toBe(false);
    expect(railPlacesCompact(room({ coworkers: 1, pinned: "icons" }))).toBe(true);
    expect(railPlacesCompact(room({ coworkers: 1, windowHeight: 600, pinned: "list" }))).toBe(
      false,
    );
  });

  it("turns the places into icons when fewer than three coworkers would show", () => {
    expect(railPlacesCompact(room({ coworkers: 8, listHeight: 2 * 44 }))).toBe(true);
  });

  it("asks only for the team when it is smaller than three", () => {
    expect(railPlacesCompact(room({ coworkers: 2, listHeight: 2 * 44 }))).toBe(false);
    expect(railPlacesCompact(room({ coworkers: 0, listHeight: 10 }))).toBe(false);
  });

  it("comes back as a list only with two rows to spare, so one more coworker never flips it", () => {
    // Icons now; with words the team would show 4 rows: 3 + 2 spare not met.
    const four = 4 * 44 + 220;
    expect(railPlacesCompact(room({ compact: true, coworkers: 8, listHeight: four }))).toBe(true);
    const five = 5 * 44 + 220;
    expect(railPlacesCompact(room({ compact: true, coworkers: 8, listHeight: five }))).toBe(false);
  });

  it("is icons on a very short window, and has words on a 768 px one", () => {
    expect(railPlacesCompact(room({ windowHeight: 600, coworkers: 1 }))).toBe(true);
    expect(railPlacesCompact(room({ windowHeight: 768, coworkers: 8 }))).toBe(false);
  });

  it("keeps its state while nothing can be measured", () => {
    expect(railPlacesCompact(room({ compact: true, rowHeight: 0 }))).toBe(true);
    expect(railPlacesCompact(room({ compact: false, listHeight: 0 }))).toBe(false);
  });
});
