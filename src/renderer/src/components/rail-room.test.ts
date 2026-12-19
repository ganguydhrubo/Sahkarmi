import { describe, expect, it } from "vitest";
import { type RailRoom, railPlacesCompact } from "./rail-room";

const room = (over: Partial<RailRoom>): RailRoom => ({
  listHeight: 600,
  rowHeight: 44,
  coworkers: 9,
  compact: false,
  listExtra: 220,
  windowHeight: 1080,
  ...over,
});

describe("the left menu follows the room", () => {
  it("keeps the places as a list while the team fits", () => {
    expect(railPlacesCompact(room({ coworkers: 9, listHeight: 9 * 44 }))).toBe(false);
  });

  it("turns the places into icons when eight rows no longer fit", () => {
    expect(railPlacesCompact(room({ coworkers: 20, listHeight: 7 * 44 }))).toBe(true);
  });

  it("asks only for the team when it is smaller than eight", () => {
    expect(railPlacesCompact(room({ coworkers: 3, listHeight: 3 * 44 }))).toBe(false);
    expect(railPlacesCompact(room({ coworkers: 0, listHeight: 10 }))).toBe(false);
  });

  it("comes back as a list only with two rows to spare, so one more coworker never flips it", () => {
    // Icons now; as a list the team would show 9 rows: 8 wanted + 2 spare is not met.
    const nine = (9 * 44 + 220) as number;
    expect(railPlacesCompact(room({ compact: true, coworkers: 20, listHeight: nine }))).toBe(true);
    const ten = 10 * 44 + 220;
    expect(railPlacesCompact(room({ compact: true, coworkers: 20, listHeight: ten }))).toBe(false);
  });

  it("is always icons on a short window, as before", () => {
    expect(railPlacesCompact(room({ windowHeight: 768, coworkers: 1 }))).toBe(true);
  });

  it("keeps its state while nothing can be measured", () => {
    expect(railPlacesCompact(room({ compact: true, rowHeight: 0 }))).toBe(true);
    expect(railPlacesCompact(room({ compact: false, listHeight: 0 }))).toBe(false);
  });
});
