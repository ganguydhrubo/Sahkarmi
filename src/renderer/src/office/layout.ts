/**
 * Where everything stands in the pixel office: the room size, one desk per coworker, the
 * Approvals counter, and the grid characters walk on. Pure numbers, no drawing.
 */

export const TILE = 16;
/** One desk cell: two tiles of desk and one tile of passage, three rows (seat, desk, aisle). */
export const CELL_TILES = 3;
/** Wall rows at the top of the room. */
export const WALL_ROWS = 3;
/** First seat row: below the wall and the front zone (owner's desk, counter, rug). */
export const FIRST_DESK_ROW = 7;
export const MIN_DESKS_PER_ROW = 6;
export const MAX_DESKS_PER_ROW = 14;

export interface Tile {
  tx: number;
  ty: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface DeskSpot {
  /** Index of the coworker this desk belongs to (the order of the crew list). */
  index: number;
  /** Top-left corner of the cell, in room pixels. */
  x: number;
  y: number;
  /** Where the feet of the seated character are (centre, bottom). */
  seat: Point;
  /** The free tile beside the chair: the way in and out, and where a visitor stands. */
  door: Tile;
}

export interface OfficeLayout {
  count: number;
  desksPerRow: number;
  deskRows: number;
  tilesWide: number;
  tilesHigh: number;
  width: number;
  height: number;
  desks: DeskSpot[];
  /** Top-left pixel of the owner's desk cell (3 tiles wide, 2 high). */
  ownerDesk: Point;
  /** Top-left pixel of the Approvals counter (4 tiles wide, 2 high). */
  counter: Point;
  /** How many waiting places there are in one line in front of the counter. */
  slotsPerLine: number;
  /** 1 = a character cannot stand or walk here. Row by row, tilesWide * tilesHigh. */
  blocked: Uint8Array;
}

/** A pleasant number of desks in one row for this many coworkers. */
export function idealDesksPerRow(count: number): number {
  const wanted = Math.ceil(Math.sqrt(Math.max(1, count) * 1.7));
  return Math.min(MAX_DESKS_PER_ROW, Math.max(MIN_DESKS_PER_ROW, wanted));
}

export function roomTilesWide(desksPerRow: number): number {
  return 1 + desksPerRow * CELL_TILES + 1;
}

export function roomTilesHigh(deskRows: number): number {
  return FIRST_DESK_ROW + Math.max(1, deskRows) * CELL_TILES + 1;
}

/** Centre-bottom pixel of a tile: where a walking character's feet are. */
export function tileAnchor(tile: Tile): Point {
  return { x: tile.tx * TILE + TILE / 2, y: tile.ty * TILE + TILE - 2 };
}

export function layoutOffice(count: number, desksPerRow = idealDesksPerRow(count)): OfficeLayout {
  const perRow = Math.min(
    MAX_DESKS_PER_ROW,
    Math.max(MIN_DESKS_PER_ROW, Math.floor(desksPerRow) || MIN_DESKS_PER_ROW),
  );
  const safeCount = Math.max(0, Math.floor(count));
  const deskRows = Math.max(1, Math.ceil(safeCount / perRow));
  const tilesWide = roomTilesWide(perRow);
  const tilesHigh = roomTilesHigh(deskRows);
  const blocked = new Uint8Array(tilesWide * tilesHigh);
  const block = (tx: number, ty: number) => {
    if (tx >= 0 && ty >= 0 && tx < tilesWide && ty < tilesHigh) blocked[ty * tilesWide + tx] = 1;
  };

  for (let ty = 0; ty < WALL_ROWS; ty++) for (let tx = 0; tx < tilesWide; tx++) block(tx, ty);
  // The plant in the corner, the owner's chair and desk, the coffee table, the counter.
  block(0, 3);
  block(0, 4);
  for (let tx = 2; tx <= 4; tx++) for (let ty = 3; ty <= 4; ty++) block(tx, ty);
  block(7, 3);
  block(8, 3);
  for (let tx = tilesWide - 5; tx <= tilesWide - 2; tx++) {
    block(tx, 3);
    block(tx, 4);
  }

  const desks: DeskSpot[] = [];
  for (let index = 0; index < safeCount; index++) {
    const col = index % perRow;
    const row = Math.floor(index / perRow);
    const tx = 1 + col * CELL_TILES;
    const ty = FIRST_DESK_ROW + row * CELL_TILES;
    block(tx, ty);
    block(tx + 1, ty);
    block(tx, ty + 1);
    block(tx + 1, ty + 1);
    desks.push({
      index,
      x: tx * TILE,
      y: ty * TILE,
      seat: { x: tx * TILE + 10, y: ty * TILE + 17 },
      door: { tx: tx + 2, ty },
    });
  }

  return {
    count: safeCount,
    desksPerRow: perRow,
    deskRows,
    tilesWide,
    tilesHigh,
    width: tilesWide * TILE,
    height: tilesHigh * TILE,
    desks,
    ownerDesk: { x: 2 * TILE, y: 3 * TILE },
    counter: { x: (tilesWide - 5) * TILE, y: 3 * TILE },
    slotsPerLine: Math.max(4, Math.min(10, tilesWide - 10)),
    blocked,
  };
}

/** The tile where the n-th waiting coworker stands in front of the Approvals counter. */
export function counterSlot(layout: OfficeLayout, slot: number): Tile {
  const line = Math.floor(slot / layout.slotsPerLine) % 2;
  const place = slot % layout.slotsPerLine;
  return { tx: layout.tilesWide - 3 - place, ty: 5 + line };
}

export function isBlocked(layout: OfficeLayout, tile: Tile): boolean {
  if (tile.tx < 0 || tile.ty < 0 || tile.tx >= layout.tilesWide || tile.ty >= layout.tilesHigh) {
    return true;
  }
  return layout.blocked[tile.ty * layout.tilesWide + tile.tx] === 1;
}

/**
 * Shortest way from one tile to another, by breadth-first search over free tiles (four
 * directions). Returns every tile from start to goal, or null when there is no way.
 */
export function findPath(layout: OfficeLayout, from: Tile, to: Tile): Tile[] | null {
  if (isBlocked(layout, from) || isBlocked(layout, to)) return null;
  const wide = layout.tilesWide;
  const start = from.ty * wide + from.tx;
  const goal = to.ty * wide + to.tx;
  if (start === goal) return [{ ...from }];
  const cameFrom = new Int32Array(wide * layout.tilesHigh).fill(-1);
  cameFrom[start] = start;
  const queue = new Int32Array(wide * layout.tilesHigh);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  while (head < tail) {
    const current = queue[head++];
    if (current === goal) break;
    const tx = current % wide;
    const ty = (current - tx) / wide;
    const around = [
      tx > 0 ? current - 1 : -1,
      tx < wide - 1 ? current + 1 : -1,
      ty > 0 ? current - wide : -1,
      ty < layout.tilesHigh - 1 ? current + wide : -1,
    ];
    for (const next of around) {
      if (next < 0 || cameFrom[next] !== -1 || layout.blocked[next] === 1) continue;
      cameFrom[next] = current;
      queue[tail++] = next;
    }
  }
  if (cameFrom[goal] === -1) return null;
  const path: Tile[] = [];
  for (let at = goal; ; at = cameFrom[at]) {
    path.push({ tx: at % wide, ty: Math.floor(at / wide) });
    if (at === start) break;
  }
  return path.reverse();
}

/** The miniature on Home is never higher than this (screen pixels). */
export const MINIATURE_HEIGHT = 264;

/**
 * The whole room as a miniature: nothing is cut, whatever the width and the size of the team.
 * Takes the number of desks in a row at which the room gets biggest.
 */
export function fitMiniature(count: number, availWidth: number): OfficeFit {
  let best: OfficeFit = { scale: 0, desksPerRow: MIN_DESKS_PER_ROW };
  for (let perRow = MIN_DESKS_PER_ROW; perRow <= MAX_DESKS_PER_ROW; perRow++) {
    const { width, height } = layoutOffice(count, perRow);
    const scale = Math.min(availWidth / width, MINIATURE_HEIGHT / height);
    if (scale > best.scale + 0.001) best = { scale, desksPerRow: perRow };
  }
  return best;
}

export interface OfficeFit {
  /** Whole-number zoom: one room pixel is drawn as scale x scale screen pixels. */
  scale: number;
  desksPerRow: number;
}

/**
 * Zoom-to-fit: the biggest whole-number zoom at which the whole room fits the space. When even
 * the smallest useful zoom does not fit, the room keeps a readable zoom and scrolls.
 */
export function fitOffice(count: number, availWidth: number, availHeight: number): OfficeFit {
  const ideal = idealDesksPerRow(count);
  const maxPerRow = (scale: number) =>
    Math.min(MAX_DESKS_PER_ROW, Math.floor((availWidth / scale / TILE - 2) / CELL_TILES));
  for (const scale of [4, 3, 2]) {
    const most = maxPerRow(scale);
    if (most < MIN_DESKS_PER_ROW) continue;
    for (let perRow = Math.min(ideal, most); perRow <= most; perRow++) {
      const rows = Math.max(1, Math.ceil(count / perRow));
      if (roomTilesHigh(rows) * TILE * scale <= availHeight) return { scale, desksPerRow: perRow };
    }
  }
  // Nothing fits whole: use the full width and scroll down.
  const atTwo = maxPerRow(2);
  if (atTwo >= MIN_DESKS_PER_ROW) return { scale: 2, desksPerRow: atTwo };
  return { scale: 1, desksPerRow: Math.max(MIN_DESKS_PER_ROW, maxPerRow(1)) };
}
