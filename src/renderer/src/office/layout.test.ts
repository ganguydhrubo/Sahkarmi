import { describe, expect, it } from "vitest";
import {
  counterSlot,
  findPath,
  fitMiniature,
  fitOffice,
  idealDesksPerRow,
  isBlocked,
  layoutOffice,
  MIN_DESKS_PER_ROW,
  MINIATURE_HEIGHT,
  TILE,
  type Tile,
} from "./layout";

function isStep(from: Tile, to: Tile): boolean {
  return Math.abs(from.tx - to.tx) + Math.abs(from.ty - to.ty) === 1;
}

describe("path finding (breadth-first search)", () => {
  const room = layoutOffice(8);

  it("returns the single tile when start and goal are the same", () => {
    expect(findPath(room, { tx: 0, ty: 6 }, { tx: 0, ty: 6 })).toEqual([{ tx: 0, ty: 6 }]);
  });

  it("walks a straight corridor in the fewest steps", () => {
    const path = findPath(room, { tx: 0, ty: 6 }, { tx: 6, ty: 6 });
    expect(path).toHaveLength(7);
    expect(path?.[0]).toEqual({ tx: 0, ty: 6 });
    expect(path?.at(-1)).toEqual({ tx: 6, ty: 6 });
  });

  it("goes around desks, one free tile at a time", () => {
    const from = room.desks[0].door;
    const to = room.desks[7].door;
    const path = findPath(room, from, to);
    expect(path).not.toBeNull();
    const tiles = path ?? [];
    expect(tiles[0]).toEqual(from);
    expect(tiles.at(-1)).toEqual(to);
    for (let index = 1; index < tiles.length; index++) {
      expect(isStep(tiles[index - 1], tiles[index])).toBe(true);
      expect(isBlocked(room, tiles[index])).toBe(false);
    }
    // No way is shorter than the distance on the grid.
    const direct = Math.abs(from.tx - to.tx) + Math.abs(from.ty - to.ty);
    expect(tiles.length - 1).toBeGreaterThanOrEqual(direct);
  });

  it("takes the gap in a wall, and the long way round when the gap is far", () => {
    // A hand-made room: a wall down column 5 with one gap in row 4.
    const maze = layoutOffice(0);
    maze.blocked.fill(0);
    for (let ty = 0; ty < maze.tilesHigh; ty++) {
      if (ty !== 4) maze.blocked[ty * maze.tilesWide + 5] = 1;
    }
    expect(findPath(maze, { tx: 4, ty: 4 }, { tx: 6, ty: 4 })).toEqual([
      { tx: 4, ty: 4 },
      { tx: 5, ty: 4 },
      { tx: 6, ty: 4 },
    ]);
    // From row 8: up four rows, through the gap, down four rows = 10 steps, 11 tiles.
    const round = findPath(maze, { tx: 4, ty: 8 }, { tx: 6, ty: 8 });
    expect(round).toHaveLength(11);
    expect(round).toContainEqual({ tx: 5, ty: 4 });
  });

  it("says so when there is no way", () => {
    const sealed = layoutOffice(0);
    sealed.blocked.fill(0);
    for (let ty = 0; ty < sealed.tilesHigh; ty++) sealed.blocked[ty * sealed.tilesWide + 5] = 1;
    expect(findPath(sealed, { tx: 1, ty: 1 }, { tx: 9, ty: 1 })).toBeNull();
    // A wall tile is never a start, and outside the room is never one either.
    expect(findPath(room, { tx: 0, ty: 0 }, { tx: 0, ty: 6 })).toBeNull();
    expect(findPath(room, { tx: -1, ty: 6 }, { tx: 0, ty: 6 })).toBeNull();
  });
});

describe("desk layout", () => {
  it.each([1, 8, 39, 60])("fits %i coworkers, each with a desk of their own", (count) => {
    const room = layoutOffice(count);
    expect(room.desks).toHaveLength(count);
    expect(room.width).toBe(room.tilesWide * TILE);
    expect(room.height).toBe(room.tilesHigh * TILE);
    const corners = new Set<string>();
    for (const desk of room.desks) {
      // Inside the room, below the wall, and not on top of another desk.
      expect(desk.x).toBeGreaterThanOrEqual(TILE);
      expect(desk.x + 2 * TILE).toBeLessThanOrEqual(room.width - TILE);
      expect(desk.y).toBeGreaterThanOrEqual(7 * TILE);
      expect(desk.y + 3 * TILE).toBeLessThanOrEqual(room.height);
      const key = `${desk.x},${desk.y}`;
      expect(corners.has(key)).toBe(false);
      corners.add(key);
      // The desk blocks walking; its door does not.
      expect(isBlocked(room, { tx: desk.x / TILE, ty: desk.y / TILE + 1 })).toBe(true);
      expect(isBlocked(room, desk.door)).toBe(false);
    }
    // Everyone can reach the counter, and the first coworker can reach everyone.
    const first = room.desks[0].door;
    for (const desk of room.desks) {
      expect(findPath(room, first, desk.door)).not.toBeNull();
      expect(findPath(room, desk.door, counterSlot(room, 0))).not.toBeNull();
    }
  });

  it("keeps a room for the owner even with no coworkers", () => {
    const room = layoutOffice(0);
    expect(room.desks).toHaveLength(0);
    expect(room.deskRows).toBe(1);
    expect(room.desksPerRow).toBe(MIN_DESKS_PER_ROW);
  });

  it("uses more desks in a row as the team grows", () => {
    expect(idealDesksPerRow(1)).toBe(6);
    expect(idealDesksPerRow(8)).toBe(6);
    expect(idealDesksPerRow(39)).toBe(9);
    expect(idealDesksPerRow(60)).toBe(11);
    expect(layoutOffice(39).deskRows).toBe(5);
    expect(layoutOffice(60).deskRows).toBe(6);
  });

  it("gives every waiting coworker a free place by the counter", () => {
    for (const count of [1, 39, 60]) {
      const room = layoutOffice(count);
      const places = new Set<string>();
      for (let slot = 0; slot < room.slotsPerLine * 2; slot++) {
        const tile = counterSlot(room, slot);
        expect(isBlocked(room, tile)).toBe(false);
        places.add(`${tile.tx},${tile.ty}`);
      }
      expect(places.size).toBe(room.slotsPerLine * 2);
    }
  });
});

describe("zoom to fit", () => {
  it("shows a small team big", () => {
    expect(fitOffice(3, 1040, 760)).toEqual({ scale: 3, desksPerRow: 6 });
  });

  it("fits 39 coworkers whole at zoom 2 in a normal window", () => {
    const fit = fitOffice(39, 1040, 760);
    expect(fit.scale).toBe(2);
    const room = layoutOffice(39, fit.desksPerRow);
    expect(room.width * fit.scale).toBeLessThanOrEqual(1040);
    expect(room.height * fit.scale).toBeLessThanOrEqual(760);
  });

  it("scrolls rather than shrinking below a readable zoom", () => {
    const fit = fitOffice(60, 700, 400);
    expect(fit.scale).toBe(2);
    expect(layoutOffice(60, fit.desksPerRow).width * 2).toBeLessThanOrEqual(700);
  });

  it("falls back to zoom 1 in a very narrow window", () => {
    expect(fitOffice(8, 500, 300).scale).toBe(1);
  });
});

describe("the miniature on Home shows the whole room (3o J)", () => {
  it("fits width and height for every team and every width", () => {
    for (const count of [1, 7, 20, 40]) {
      for (const wide of [340, 560, 890, 1200]) {
        const { scale, desksPerRow } = fitMiniature(count, wide);
        const room = layoutOffice(count, desksPerRow);
        expect(room.width * scale).toBeLessThanOrEqual(wide + 0.01);
        expect(room.height * scale).toBeLessThanOrEqual(MINIATURE_HEIGHT + 0.01);
      }
    }
  });

  it("people are at least as big as in the big Office at its smallest", () => {
    for (const count of [1, 7, 20]) expect(fitMiniature(count, 890).scale).toBeGreaterThan(1);
  });
});
