/**
 * The room of the pixel office and its small things: wall, floor, window, whiteboard, desks,
 * the Approvals counter, the owner's desk, chai, diya, plant, flag, and the little signs above
 * a character's head. Everything is drawn with filled rectangles: original work, no image file.
 */
import { type OfficeLayout, type Point, TILE, WALL_ROWS } from "./layout";

type Ctx = CanvasRenderingContext2D;

export type DayPhase = "day" | "dusk" | "night";

/** The sky outside the window, by the user's own clock (dawn looks like dusk). */
export function dayPhase(hour: number): DayPhase {
  if (hour >= 7 && hour < 17) return "day";
  if ((hour >= 17 && hour < 19) || (hour >= 5 && hour < 7)) return "dusk";
  return "night";
}

function box(ctx: Ctx, colour: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

/** Rows of letters as pixels; "." is see-through. */
function stamp(
  ctx: Ctx,
  rows: readonly string[],
  colours: Record<string, string>,
  x: number,
  y: number,
): void {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const colour = colours[row[dx]];
      if (colour) box(ctx, colour, x + dx, y + dy, 1, 1);
    }
  });
}

const WOOD = {
  light: "#dba768",
  top: "#c98f55",
  front: "#a56c3b",
  dark: "#7a4a2b",
  line: "#5c3620",
};

/** 3 x 5 digits for the whiteboard. */
const DIGITS: Record<string, string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", ".##", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", ".#.", ".#.", ".#."],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
  "+": ["...", ".#.", "###", ".#.", "..."],
};

/** The text the whiteboard shows for a count: at most three signs ("999" then "99+"). */
export function boardText(count: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  return safe > 999 ? "99+" : String(safe);
}

function drawDigits(ctx: Ctx, text: string, x: number, y: number, size: number, colour: string) {
  let left = x;
  for (const sign of text) {
    const rows = DIGITS[sign];
    if (!rows) continue;
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < 3; dx++) {
        if (row[dx] === "#") box(ctx, colour, left + dx * size, y + dy * size, size, size);
      }
    });
    left += 4 * size;
  }
}

function drawTick(ctx: Ctx, x: number, y: number, colour: string): void {
  // A check mark, 7 x 6.
  const rows = ["......#", ".....##", "#...##.", "##.##..", ".###...", "..#...."];
  stamp(ctx, rows, { "#": colour }, x, y);
}

function drawFloor(ctx: Ctx, layout: OfficeLayout): void {
  for (let ty = WALL_ROWS; ty < layout.tilesHigh; ty++) {
    for (let tx = 0; tx < layout.tilesWide; tx++) {
      const x = tx * TILE;
      const y = ty * TILE;
      box(ctx, (tx + ty) % 2 === 0 ? "#ecdcbd" : "#e6d3b0", x, y, TILE, TILE);
      box(ctx, "#d9c49c", x, y, TILE, 1);
      box(ctx, "#d9c49c", x, y, 1, TILE);
      // Mosaic chips, always in the same places.
      const seed = (tx * 73 + ty * 151) % 97;
      box(ctx, "#cfb98f", x + 3 + (seed % 9), y + 4 + (seed % 7), 1, 1);
      box(ctx, "#f5e9cf", x + 2 + ((seed * 3) % 11), y + 3 + ((seed * 5) % 10), 1, 1);
      if (seed % 3 === 0) box(ctx, "#c9a57a", x + 9 + (seed % 4), y + 11, 1, 1);
    }
  }
  // The wall throws a soft shadow on the floor.
  box(ctx, "rgba(70, 45, 20, 0.18)", 0, WALL_ROWS * TILE, layout.width, 2);
  box(ctx, "rgba(70, 45, 20, 0.08)", 0, WALL_ROWS * TILE + 2, layout.width, 2);
}

function drawWall(ctx: Ctx, layout: OfficeLayout): void {
  const bottom = WALL_ROWS * TILE;
  box(ctx, "#f8edd3", 0, 0, layout.width, bottom);
  box(ctx, "#f1e2c1", 0, 28, layout.width, 6);
  box(ctx, WOOD.dark, 0, 0, layout.width, 3);
  box(ctx, WOOD.line, 0, 3, layout.width, 1);
  // Painted dado and skirting.
  box(ctx, "#63b3aa", 0, bottom - 13, layout.width, 1);
  box(ctx, "#3f918b", 0, bottom - 12, layout.width, 10);
  for (let x = 4; x < layout.width; x += 8) box(ctx, "#358079", x, bottom - 9, 2, 2);
  box(ctx, "#27605d", 0, bottom - 2, layout.width, 2);
  // Marigold toran along the top: flowers and mango leaves on a string.
  for (let x = 2, n = 0; x < layout.width - 3; x += 6, n++) {
    const sag = n % 4 === 0 ? 0 : n % 4 === 2 ? 2 : 1;
    box(ctx, "#6f8f2f", x, 4 + sag, 6, 1);
    if (n % 2 === 0) {
      const colour = n % 4 === 0 ? "#f2a007" : "#f07a1c";
      box(ctx, colour, x + 1, 5 + sag, 3, 3);
      box(ctx, "#fbd24a", x + 2, 6 + sag, 1, 1);
      box(ctx, shadeOf(colour), x + 1, 8 + sag, 3, 1);
    } else {
      box(ctx, "#3f8f3a", x + 2, 5 + sag, 2, 3);
      box(ctx, "#2e6f2c", x + 2, 8 + sag, 1, 1);
    }
  }
}

function shadeOf(colour: string): string {
  return colour === "#f2a007" ? "#c97f05" : "#c75f12";
}

function drawWindow(ctx: Ctx, x: number, y: number, phase: DayPhase): void {
  const w = 44;
  const h = 27;
  box(ctx, WOOD.line, x - 1, y - 1, w + 2, h + 2);
  box(ctx, "#9a6537", x, y, w, h);
  const sx = x + 3;
  const sy = y + 3;
  const sw = w - 6;
  const sh = h - 6;
  const bands: Record<DayPhase, string[]> = {
    day: ["#6fbfee", "#84ccf3", "#9fd9f7", "#bfe7fa", "#d8f1fc", "#e9f8fd", "#f3fbfe"],
    dusk: ["#4b4a8c", "#7a4f93", "#b3568a", "#de6b74", "#f08a54", "#f7ad52", "#fbd06b"],
    night: ["#0f1533", "#121a3d", "#162046", "#1a2650", "#1d2b58", "#213061", "#253567"],
  };
  bands[phase].forEach((colour, index) => {
    box(ctx, colour, sx, sy + index * 3, sw, 3);
  });
  if (phase === "day") {
    box(ctx, "#fff3b0", sx + sw - 11, sy + 2, 7, 7);
    box(ctx, "#ffe066", sx + sw - 10, sy + 3, 5, 5);
    box(ctx, "#ffffff", sx + 4, sy + 6, 9, 2);
    box(ctx, "#ffffff", sx + 6, sy + 4, 5, 2);
    box(ctx, "#ffffff", sx + 17, sy + 10, 7, 2);
  } else if (phase === "dusk") {
    box(ctx, "#fff0a8", sx + 14, sy + 12, 9, 5);
    box(ctx, "#ffd76a", sx + 15, sy + 11, 7, 1);
    box(ctx, "#f9b0a0", sx + 3, sy + 5, 8, 1);
    box(ctx, "#f9b0a0", sx + 26, sy + 8, 7, 1);
  } else {
    stamp(
      ctx,
      ["..mmm.", ".mmm..", "mmm...", "mmm...", ".mmm.m", "..mmm."],
      { m: "#f6f2d6" },
      sx + sw - 11,
      sy + 2,
    );
    for (const [dx, dy] of [
      [4, 3],
      [10, 8],
      [16, 2],
      [22, 6],
      [7, 12],
      [30, 11],
    ]) {
      box(ctx, "#fdfbe8", sx + dx, sy + dy, 1, 1);
    }
  }
  // Rooftops, a water tank and a small temple dome outside.
  const far = phase === "day" ? "#8fb9a8" : phase === "dusk" ? "#5a3f6b" : "#0a0f24";
  const lit = phase === "night" ? "#f7d154" : far;
  box(ctx, far, sx, sy + sh - 4, sw, 4);
  box(ctx, far, sx + 2, sy + sh - 8, 7, 4);
  box(ctx, far, sx + 4, sy + sh - 10, 3, 2);
  box(ctx, far, sx + 13, sy + sh - 6, 9, 2);
  box(ctx, far, sx + 26, sy + sh - 9, 8, 5);
  box(ctx, far, sx + 28, sy + sh - 11, 4, 2);
  box(ctx, far, sx + 29, sy + sh - 13, 2, 2);
  box(ctx, lit, sx + 4, sy + sh - 6, 1, 1);
  box(ctx, lit, sx + 15, sy + sh - 4, 1, 1);
  box(ctx, lit, sx + 29, sy + sh - 6, 2, 2);
  // Frame bars and sill.
  box(ctx, "#9a6537", x + w / 2 - 1, y, 2, h);
  box(ctx, "#9a6537", x, y + 12, w, 2);
  box(ctx, "#b98455", x + 1, y + 1, w - 2, 1);
  box(ctx, WOOD.light, x - 3, y + h, w + 6, 3);
  box(ctx, WOOD.line, x - 3, y + h + 3, w + 6, 1);
}

/** Where the whiteboard hangs, in room pixels; a click on it opens the Board. */
export const WHITEBOARD_BOX = { x: 10 * 16 - 4, y: 9, w: 48, h: 26 } as const;

function drawWhiteboard(ctx: Ctx, x: number, y: number, count: number, tick = false): void {
  const w = 46;
  const h = 24;
  box(ctx, "#7d818d", x - 1, y - 1, w + 2, h + 2);
  box(ctx, "#c3c6cf", x, y, w, h);
  box(ctx, "#fdfdf8", x + 2, y + 2, w - 4, h - 5);
  box(ctx, "#eef0ea", x + 2, y + h - 5, w - 4, 2);
  // Marker tray with two pens and a duster.
  box(ctx, "#8e929e", x + 4, y + h, w - 8, 2);
  box(ctx, "#d7372b", x + 8, y + h - 1, 4, 1);
  box(ctx, "#27408b", x + 14, y + h - 1, 4, 1);
  box(ctx, "#5c6170", x + w - 14, y + h - 2, 6, 2);
  // Just after a task finishes, the tick is freshly marked: a yellow highlight behind it.
  if (tick) box(ctx, "#ffe27a", x + 4, y + 6, 9, 8);
  drawTick(ctx, x + 5, y + 7, "#2e8b57");
  const text = boardText(count);
  drawDigits(ctx, text, x + 15 + (3 - text.length) * 4, y + 5, 2, "#27408b");
  // A wavy underline in red marker.
  for (let dx = 0; dx < 26; dx += 2)
    box(ctx, "#d7372b", x + 15 + dx, y + 17 + ((dx / 2) % 2), 2, 1);
}

function drawClock(ctx: Ctx, x: number, y: number, hour: number, minute: number): void {
  const rows = [
    "...ooooo...",
    ".ooWWWWWoo.",
    ".oWWWWWWWo.",
    "oWWWWWWWWWo",
    "oWWWWWWWWWo",
    "oWWWWWWWWWo",
    "oWWWWWWWWWo",
    "oWWWWWWWWWo",
    ".oWWWWWWWo.",
    ".ooWWWWWoo.",
    "...ooooo...",
  ];
  stamp(ctx, rows, { o: "#8e2440", W: "#fffaf0" }, x, y);
  const hand = (turns: number, length: number, colour: string) => {
    const angle = turns * Math.PI * 2;
    for (let step = 1; step <= length; step++) {
      box(
        ctx,
        colour,
        x + 5 + Math.round(Math.sin(angle) * step),
        y + 5 - Math.round(Math.cos(angle) * step),
        1,
        1,
      );
    }
  };
  hand(minute / 60, 4, "#5d6270");
  hand(((hour % 12) + minute / 60) / 12, 2, "#1e2a5a");
  box(ctx, "#1e2a5a", x + 5, y + 5, 1, 1);
}

/** Where the diya stands, so the flame can be drawn on top of the still room. */
export function diyaSpot(): Point {
  return { x: 7 * TILE + 13, y: 25 };
}

function drawShelfAndDiya(ctx: Ctx): void {
  const spot = diyaSpot();
  box(ctx, WOOD.top, spot.x - 12, spot.y + 5, 30, 2);
  box(ctx, WOOD.line, spot.x - 12, spot.y + 7, 30, 1);
  box(ctx, WOOD.dark, spot.x - 9, spot.y + 8, 1, 2);
  box(ctx, WOOD.dark, spot.x + 14, spot.y + 8, 1, 2);
  // Clay diya.
  stamp(
    ctx,
    ["cCCCCCc", ".ccccc.", "..ccc.."],
    { c: "#b5551d", C: "#d9772e" },
    spot.x - 2,
    spot.y + 2,
  );
  // A small brass lota and a steel tiffin keep it company.
  stamp(
    ctx,
    [".bb.", "bBBb", "bBBb", ".bb."],
    { b: "#b8862b", B: "#e9c46a" },
    spot.x - 10,
    spot.y + 1,
  );
  stamp(
    ctx,
    [".ss.", "sSSs", "ssss", "sSSs", "ssss"],
    { s: "#9aa3b2", S: "#d5dbe5" },
    spot.x + 10,
    spot.y,
  );
}

/** The diya's flame: two shapes, swapped by the slow timer. */
export function drawDiyaFlame(ctx: Ctx, tick: number, glow: boolean): void {
  const spot = diyaSpot();
  if (glow) {
    box(ctx, "rgba(255, 196, 80, 0.16)", spot.x - 5, spot.y - 6, 13, 12);
    box(ctx, "rgba(255, 196, 80, 0.14)", spot.x - 3, spot.y - 4, 9, 8);
  }
  const rows =
    tick % 2 === 0 ? ["..y..", ".yYy.", ".yYy.", "..o.."] : [".y...", ".yY..", ".yYy.", "..o.."];
  stamp(ctx, rows, { y: "#f9a826", Y: "#fff3a0", o: "#e2571c" }, spot.x - 1, spot.y - 2);
}

function drawPlant(ctx: Ctx, x: number, y: number): void {
  const rows = [
    "......gg........",
    "..g..gGGg..g....",
    ".gGg.gGGg.gGg...",
    ".gGGggGGggGGg...",
    "..gGGgGGgGGg.gg.",
    "g..gGGDGGDg.gGg.",
    "gGg.gGDDGGggGGg.",
    "gGGg.gDGDGGGGg..",
    ".gGGggDGDGGGg...",
    "..gGGGDDDGGg....",
    "...ggGDDGgg.....",
    ".....gDDg.......",
    "....pPPPPPp.....",
    "....pppppppp....",
    ".....pPPPPp.....",
    ".....pPPPpp.....",
    ".....pppppp.....",
    "......pppp......",
  ];
  box(ctx, "rgba(60, 40, 20, 0.2)", x + 4, y + 29, 9, 2);
  stamp(
    ctx,
    rows,
    { g: "#1f6b41", G: "#3fa864", D: "#2e8b57", p: "#b55a2c", P: "#d9773f" },
    x,
    y + 12,
  );
}

function drawMatka(ctx: Ctx, x: number, y: number): void {
  // A clay water pot on a small stool, with a steel glass on top.
  const rows = [
    "....ss....",
    "....ss....",
    "..cccccc..",
    ".cCCcccc..",
    "cCCccccccc",
    "cCcccccccc",
    "cccccccccc",
    ".cccccccc.",
    "..cccccc..",
    ".wwwwwwww.",
    ".w......w.",
  ];
  box(ctx, "rgba(60, 40, 20, 0.2)", x, y + 11, 11, 2);
  stamp(ctx, rows, { c: "#b5551d", C: "#dd8a4c", s: "#c9d0db", w: WOOD.dark }, x, y);
}

function drawChaiTable(ctx: Ctx, x: number, y: number): void {
  box(ctx, "rgba(60, 40, 20, 0.2)", x + 1, y + 14, 30, 2);
  box(ctx, WOOD.dark, x + 2, y + 8, 2, 7);
  box(ctx, WOOD.dark, x + 28, y + 8, 2, 7);
  box(ctx, WOOD.light, x, y + 2, 32, 2);
  box(ctx, WOOD.top, x, y + 4, 32, 3);
  box(ctx, WOOD.front, x, y + 7, 32, 2);
  box(ctx, WOOD.line, x, y + 9, 32, 1);
  // Steel kettle with a spout and a little steam.
  stamp(
    ctx,
    ["...kk....", "..kKKk...", ".kKKKKk.k", "kKKKKKKkk", "kKKKKKKk.", "kkkkkkkk.", ".kkkkkk.."],
    { k: "#8d96a6", K: "#d5dbe5" },
    x + 3,
    y - 5,
  );
  box(ctx, "rgba(255,255,255,0.75)", x + 12, y - 8, 1, 2);
  box(ctx, "rgba(255,255,255,0.55)", x + 13, y - 11, 1, 2);
  // Three small glasses of chai and a plate of biscuits.
  for (const dx of [15, 19, 23]) {
    box(ctx, "#f3ead6", x + dx, y - 1, 3, 1);
    box(ctx, "#b06a2c", x + dx, y, 3, 3);
    box(ctx, "#d18a45", x + dx, y, 1, 3);
  }
  box(ctx, "#f5f1e6", x + 26, y + 2, 5, 1);
  box(ctx, "#d6a257", x + 27, y + 1, 3, 1);
}

function drawRug(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  box(ctx, "#7c1f38", x, y, w, h);
  box(ctx, "#f2b705", x + 2, y + 2, w - 4, h - 4);
  box(ctx, "#b5303f", x + 3, y + 3, w - 6, h - 6);
  box(ctx, "#f4e3bd", x + 5, y + 5, w - 10, h - 10);
  for (let dx = 9; dx < w - 12; dx += 12) {
    const cx = x + dx;
    const cy = y + Math.floor(h / 2) - 3;
    stamp(
      ctx,
      ["..ii..", ".iooi.", "iooooi", "iooooi", ".iooi.", "..ii.."],
      { i: "#3f4fa3", o: "#f08a24" },
      cx,
      cy,
    );
  }
  // Tassels on both short sides.
  for (let dy = 1; dy < h - 1; dy += 2) {
    box(ctx, "#f4e3bd", x - 2, y + dy, 2, 1);
    box(ctx, "#f4e3bd", x + w, y + dy, 2, 1);
  }
}

function drawCounter(ctx: Ctx, x: number, y: number): void {
  const w = 64;
  box(ctx, "rgba(60, 40, 20, 0.22)", x + 1, y + 31, w - 2, 2);
  box(ctx, WOOD.line, x - 1, y + 7, w + 2, 1);
  box(ctx, "#f0c98a", x, y + 8, w, 2);
  box(ctx, WOOD.light, x, y + 10, w, 5);
  box(ctx, WOOD.line, x, y + 15, w, 1);
  box(ctx, WOOD.front, x + 1, y + 16, w - 2, 15);
  box(ctx, WOOD.dark, x + 1, y + 29, w - 2, 2);
  for (const dx of [4, 44]) {
    box(ctx, "#8f5a30", x + dx, y + 18, 16, 9);
    box(ctx, "#b97a45", x + dx + 1, y + 19, 14, 7);
  }
  // The emblem on the front: a tick in a cream circle.
  stamp(
    ctx,
    [
      "..cccccccc..",
      ".cccccccccc.",
      "cccccccccccc",
      "cccccccccccc",
      "cccccccccccc",
      "cccccccccccc",
      "cccccccccccc",
      "cccccccccccc",
      ".cccccccccc.",
      "..cccccccc..",
    ],
    { c: "#fbf3df" },
    x + 26,
    y + 18,
  );
  drawTick(ctx, x + 28, y + 20, "#2e8b57");
  // On top: the brass bell, a register and a small vase.
  drawBell(ctx, x + 28, y + 1, 0);
  box(ctx, "#7c1f38", x + 6, y + 9, 12, 4);
  box(ctx, "#fbf3df", x + 7, y + 9, 10, 3);
  box(ctx, "#c9bfa5", x + 12, y + 9, 1, 3);
  stamp(
    ctx,
    [".r.r.", "rgrgr", ".ggg.", ".bbb.", ".bBb.", ".bbb."],
    { r: "#e2574c", g: "#3fa864", b: "#3f918b", B: "#63b3aa" },
    x + 52,
    y + 6,
  );
}

function drawSign(ctx: Ctx, x: number, y: number): void {
  // Hangs above the counter: a bell and a tick, so no words are needed.
  box(ctx, WOOD.line, x + 5, y - 4, 1, 4);
  box(ctx, WOOD.line, x + 26, y - 4, 1, 4);
  box(ctx, WOOD.line, x - 1, y - 1, 34, 17);
  box(ctx, "#9a6537", x, y, 32, 15);
  box(ctx, "#fbf3df", x + 2, y + 2, 28, 11);
  drawBell(ctx, x + 5, y + 3, 0);
  drawTick(ctx, x + 19, y + 5, "#2e8b57");
}

function drawOwnerDesk(ctx: Ctx, x: number, y: number): void {
  // High-backed chair behind the desk.
  stamp(
    ctx,
    [
      "..oooooooooooo..",
      ".oRRRRRRRRRRRRo.",
      "oRRrrrrrrrrrrRRo",
      "oRrrrrrrrrrrrrRo",
      "oRrrrrrrrrrrrrRo",
      "oRrrrrrrrrrrrrRo",
      "oRrrrrrrrrrrrrRo",
      "oRrrrrrrrrrrrrRo",
      "oRrrrrrrrrrrrrRo",
      "oRRrrrrrrrrrrRRo",
      "oRRRRRRRRRRRRRRo",
    ],
    { o: "#3d1420", R: "#7c1f38", r: "#a3324d" },
    x + 16,
    y - 2,
  );
  box(ctx, "rgba(60, 40, 20, 0.22)", x + 1, y + 31, 46, 2);
  box(ctx, WOOD.line, x - 1, y + 9, 50, 1);
  box(ctx, "#b97a45", x, y + 10, 48, 2);
  box(ctx, "#9b5e30", x, y + 12, 48, 7);
  box(ctx, WOOD.line, x, y + 19, 48, 1);
  box(ctx, "#7a4522", x + 1, y + 20, 46, 11);
  box(ctx, "#5c3218", x + 1, y + 29, 46, 2);
  box(ctx, "#8a5229", x + 3, y + 22, 8, 6);
  box(ctx, "#8a5229", x + 37, y + 22, 8, 6);
  // Brass nameplate with a small star.
  box(ctx, "#8a6a1f", x + 13, y + 22, 22, 7);
  box(ctx, "#e9c46a", x + 14, y + 23, 20, 5);
  box(ctx, "#fff1b8", x + 14, y + 23, 20, 1);
  stamp(ctx, [".s.", "sss", ".s."], { s: "#8e2440" }, x + 16, y + 24);
  box(ctx, "#6b4a12", x + 21, y + 24, 11, 1);
  box(ctx, "#6b4a12", x + 21, y + 26, 8, 1);
  // Laptop.
  box(ctx, "#5c6170", x + 17, y + 2, 14, 10);
  box(ctx, "#cfd5df", x + 18, y + 3, 12, 8);
  box(ctx, "#e8772e", x + 23, y + 6, 2, 2);
  box(ctx, "#9aa3b2", x + 15, y + 12, 18, 2);
  box(ctx, "#5c6170", x + 15, y + 14, 18, 1);
  // Chai, papers and the tricolour.
  drawCup(ctx, x + 5, y + 11);
  box(ctx, "#fbf3df", x + 34, y + 14, 6, 4);
  box(ctx, "#c9bfa5", x + 35, y + 15, 4, 1);
  drawFlag(ctx, x + 41, y + 4, 2);
}

/** A small tricolour on a stand. size 2 is the owner's, size 1 a coworker's. */
function drawFlag(ctx: Ctx, x: number, y: number, size: number): void {
  const w = 3 * size;
  const band = size;
  box(ctx, "#5c6170", x, y, 1, 3 * band + 5 + size);
  box(ctx, "#b8862b", x - 1, y + 3 * band + 5 + size, 3, 1);
  box(ctx, "#ff9933", x + 1, y, w, band);
  box(ctx, "#ffffff", x + 1, y + band, w, band);
  box(ctx, "#138808", x + 1, y + 2 * band, w, band);
  box(ctx, "#1a3c8f", x + 1 + Math.floor(w / 2) - (size > 1 ? 1 : 0), y + band, size, band);
}

function drawCup(ctx: Ctx, x: number, y: number): void {
  stamp(
    ctx,
    ["wwww.", "wccww", "wwwww", ".ww..", "ssss."],
    { w: "#fbf7ee", c: "#a8622a", s: "#d9d2c2" },
    x,
    y,
  );
}

/** Brass bell, 8 x 8. lean -1 or 1 tilts it while it rings. */
export function drawBell(ctx: Ctx, x: number, y: number, lean: number): void {
  const rows = [
    "...bb...",
    "..bBBb..",
    ".bBBBBb.",
    ".bBBbBb.",
    ".bBBbBb.",
    "bBBBBbBb",
    "bbbbbbbb",
    "...dd...",
  ];
  rows.forEach((row, dy) => {
    const shift = dy >= 5 ? lean : 0;
    for (let dx = 0; dx < row.length; dx++) {
      const letter = row[dx];
      if (letter === ".") continue;
      const colour = letter === "B" ? "#f7d154" : letter === "b" ? "#a8741a" : "#5c3d0c";
      box(ctx, colour, x + dx + shift, y + dy, 1, 1);
    }
  });
}

/** The still room, drawn once (and again only when the clock, the count or the theme changes). */
export function drawRoom(
  ctx: Ctx,
  layout: OfficeLayout,
  options: {
    phase: DayPhase;
    dark: boolean;
    finished: number;
    hour: number;
    minute: number;
    tick?: boolean;
  },
): void {
  drawWall(ctx, layout);
  drawFloor(ctx, layout);
  const wide = layout.width;
  drawWindow(ctx, 2 * TILE + 2, 10, options.phase);
  drawShelfAndDiya(ctx);
  drawWhiteboard(ctx, 10 * TILE - 3, 10, options.finished, options.tick);
  drawClock(ctx, 13 * TILE + 5, 13, options.hour, options.minute);
  drawSign(ctx, layout.counter.x + 16, 13);
  // A wider room gets more windows between the clock and the sign.
  for (let x = 15 * TILE; x + 44 < layout.counter.x - 4; x += 4 * TILE) {
    drawWindow(ctx, x, 10, options.phase);
  }
  drawRug(ctx, 6 * TILE + 4, 5 * TILE + 3, wide - 12 * TILE - 8, 26);
  drawPlant(ctx, 0, 3 * TILE - 12);
  drawOwnerDesk(ctx, layout.ownerDesk.x, layout.ownerDesk.y);
  drawChaiTable(ctx, 7 * TILE, 3 * TILE);
  drawCounter(ctx, layout.counter.x, layout.counter.y);
  drawMatka(ctx, wide - TILE + 3, 4 * TILE + 2);
  if (options.dark) {
    // Evening light for the night theme: the room dims, screens and the diya stand out.
    ctx.fillStyle = "rgba(18, 22, 54, 0.34)";
    ctx.fillRect(0, 0, layout.width, layout.height);
  }
}

// ---------------------------------------------------------------------------------------------
// Desks (drawn every frame in depth order with the characters).
// ---------------------------------------------------------------------------------------------

export const DESK_W = 32;
export const DESK_H = 34;

/** The chair behind a desk; the seated character hides most of it. */
export function drawChair(ctx: Ctx, x: number, y: number): void {
  stamp(
    ctx,
    [
      "..oooooooooo..",
      ".occcccccccco.",
      "occCCCCCCCCcco",
      "ocCCCCCCCCCCco",
      "ocCCCCCCCCCCco",
      "ocCCCCCCCCCCco",
      "ocCCCCCCCCCCco",
      "ocCCCCCCCCCCco",
      "ocCCCCCCCCCCco",
      "occCCCCCCCCcco",
      "oooooooooooooo",
    ],
    { o: "#2a3152", c: "#3f4a78", C: "#5262a0" },
    x + 3,
    y - 3,
  );
}

/** A coworker's desk with its dark monitor, keyboard and chai. 32 x 34, origin = cell corner. */
export function drawDesk(ctx: Ctx, x: number, y: number, item: number): void {
  box(ctx, "rgba(60, 40, 20, 0.2)", x + 1, y + 32, 30, 2);
  // Top.
  box(ctx, WOOD.line, x, y + 9, 32, 1);
  box(ctx, WOOD.light, x, y + 10, 32, 2);
  box(ctx, WOOD.top, x, y + 12, 32, 7);
  box(ctx, "#bd8349", x + 2, y + 16, 9, 1);
  box(ctx, "#bd8349", x + 19, y + 14, 8, 1);
  box(ctx, WOOD.line, x, y + 19, 32, 1);
  // Front with a drawer.
  box(ctx, WOOD.front, x + 1, y + 20, 30, 12);
  box(ctx, WOOD.dark, x + 1, y + 30, 30, 2);
  box(ctx, "#8f5a30", x + 18, y + 22, 11, 6);
  box(ctx, "#b97a45", x + 19, y + 23, 9, 4);
  box(ctx, "#f0c98a", x + 22, y + 24, 3, 1);
  box(ctx, "#8f5a30", x + 3, y + 22, 12, 1);
  // Monitor: stand, bezel, dark screen.
  box(ctx, "#4a4e5e", x + 22, y + 11, 4, 2);
  box(ctx, "#3a3d4c", x + 20, y + 13, 8, 1);
  box(ctx, "#1f2130", x + 16, y - 1, 15, 12);
  box(ctx, "#3a3d4c", x + 17, y, 13, 10);
  box(ctx, "#252838", x + 18, y + 1, 11, 8);
  // Keyboard.
  box(ctx, "#8e929e", x + 4, y + 13, 12, 3);
  box(ctx, "#e4e6ec", x + 4, y + 13, 12, 2);
  for (let dx = 5; dx < 15; dx += 2) box(ctx, "#a9adb9", x + dx, y + 14, 1, 1);
  // Chai.
  drawCup(ctx, x + 0, y + 13);
  if (item === 1) drawFlag(ctx, x + 29, y + 12, 1);
  else if (item === 2) {
    stamp(
      ctx,
      [".g.g", "gGg.", ".gGg", ".pp.", ".pp."],
      { g: "#2e8b57", G: "#3fa864", p: "#b55a2c" },
      x + 28,
      y + 12,
    );
  } else if (item === 3) {
    stamp(
      ctx,
      ["ffff", "fbyf", "fggf", "ffff"],
      { f: "#b8862b", b: "#84ccf3", y: "#ffe066", g: "#3fa864" },
      x + 28,
      y + 14,
    );
  }
}

export type ScreenMode = "type" | "error";

/** The lit screen of a desk (the dark one is part of the desk itself). */
export function drawScreen(ctx: Ctx, x: number, y: number, mode: ScreenMode, tick: number): void {
  const sx = x + 18;
  const sy = y + 1;
  if (mode === "error") {
    box(ctx, "#ffd9d2", sx, sy, 11, 8);
    stamp(ctx, ["r...r", ".r.r.", "..r..", ".r.r.", "r...r"], { r: "#d7372b" }, sx + 3, sy + 1);
    return;
  }
  box(ctx, tick % 2 === 0 ? "#e2fbff" : "#cdf5ff", sx, sy, 11, 8);
  const lines = [
    [1, 6, "#2a9fd6"],
    [2, 4, "#f08a24"],
    [1, 7, "#3fa864"],
    [3, 5, "#2a9fd6"],
  ] as const;
  for (let row = 0; row < 4; row++) {
    const [indent, length, colour] = lines[(row + tick) % lines.length];
    box(ctx, colour, sx + indent, sy + 1 + row * 2, Math.min(length, 10 - indent), 1);
  }
}

/** Soft light around a working screen. Drawn before the desk so the monitor stays crisp. */
export function drawScreenGlow(ctx: Ctx, x: number, y: number, tick: number, dark: boolean): void {
  const alpha = (dark ? 0.26 : 0.34) + (tick % 2) * 0.06;
  box(ctx, `rgba(150, 232, 255, ${alpha * 0.55})`, x + 12, y - 5, 23, 19);
  box(ctx, `rgba(170, 240, 255, ${alpha})`, x + 14, y - 3, 19, 15);
}

/** Two hands on the keyboard; they take turns pressing. */
export function drawHands(
  ctx: Ctx,
  x: number,
  y: number,
  sleeve: string,
  skin: string,
  tick: number,
): void {
  const left = tick % 2 === 0 ? 1 : 0;
  const right = 1 - left;
  box(ctx, sleeve, x + 6, y + 10, 2, 2 + left);
  box(ctx, skin, x + 6, y + 12 + left, 2, 2);
  box(ctx, sleeve, x + 12, y + 10, 2, 2 + right);
  box(ctx, skin, x + 12, y + 12 + right, 2, 2);
}

// ---------------------------------------------------------------------------------------------
// Signs above a character's head.
// ---------------------------------------------------------------------------------------------

/** Sleep: a small z and a bigger Z drift up; four steps. */
export function drawSleep(ctx: Ctx, x: number, y: number, tick: number): void {
  const step = tick % 4;
  const small = ["zzz", ".z.", "zzz"];
  const big = ["ZZZZ", "..Z.", ".Z..", "ZZZZ"];
  const colours = { z: "#5b68a8", Z: "#3f4fa3" };
  if (step !== 3) stamp(ctx, small, colours, x + 12 + (step === 2 ? 1 : 0), y - 1 - step);
  if (step >= 1) stamp(ctx, big, colours, x + 15 + (step === 3 ? 1 : 0), y - 5 - step);
}

function bubble(ctx: Ctx, x: number, y: number, fill: string, edge: string): void {
  const rows = [
    ".eeeeeeeee.",
    "efffffffffe",
    "efffffffffe",
    "efffffffffe",
    "efffffffffe",
    "efffffffffe",
    "efffffffffe",
    ".eeeefeeee.",
    "....efe....",
    ".....e.....",
  ];
  stamp(ctx, rows, { e: edge, f: fill }, x, y);
}

/** Error: a red sign with "!". */
export function drawAlert(ctx: Ctx, x: number, y: number, tick: number): void {
  const top = y - 11 - (tick % 2);
  bubble(ctx, x + 3, top, "#d7372b", "#7c1410");
  box(ctx, "#ffffff", x + 8, top + 1, 1, 4);
  box(ctx, "#ffffff", x + 8, top + 6, 1, 1);
}

/** Talking to another coworker: a speech bubble with moving dots. */
export function drawTalk(ctx: Ctx, x: number, y: number, tick: number): void {
  bubble(ctx, x + 3, y - 11, "#ffffff", "#33242a");
  const dots = (tick % 3) + 1;
  for (let dot = 0; dot < dots; dot++) box(ctx, "#1e2a5a", x + 5 + dot * 3, y - 8, 1, 2);
}

/** A finished task: a green tick with two sparkles. */
export function drawDone(ctx: Ctx, x: number, y: number, tick: number): void {
  const top = y - 12 - (tick % 2);
  bubble(ctx, x + 3, top, "#ffffff", "#246f45");
  drawTick(ctx, x + 5, top + 1, "#2e8b57");
  const spark = tick % 2 === 0 ? "#f2b705" : "#f08a24";
  stamp(ctx, [".s.", "sss", ".s."], { s: spark }, x - 1, top - 1 + (tick % 2) * 2);
  stamp(ctx, [".s.", "sss", ".s."], { s: spark }, x + 15, top + 3 - (tick % 2) * 2);
}

/** Waiting for the owner: a ringing bell. */
export function drawWaitBell(ctx: Ctx, x: number, y: number, tick: number): void {
  const lean = tick % 2 === 0 ? -1 : 1;
  drawBell(ctx, x + 4, y - 10, lean);
  const mark = "#b8862b";
  if (lean < 0) {
    box(ctx, mark, x + 1, y - 8, 2, 1);
    box(ctx, mark, x + 2, y - 5, 1, 1);
  } else {
    box(ctx, mark, x + 13, y - 8, 2, 1);
    box(ctx, mark, x + 13, y - 5, 1, 1);
  }
}

/** Corner marks around the character under the pointer or the keyboard focus. */
export function drawHighlight(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const colour = "#e8772e";
  const light = "#fff3d6";
  for (const [cx, cy, sx, sy] of [
    [x, y, 1, 1],
    [x + w - 1, y, -1, 1],
    [x, y + h - 1, 1, -1],
    [x + w - 1, y + h - 1, -1, -1],
  ]) {
    box(ctx, light, Math.min(cx, cx + sx * 4), cy - (sy > 0 ? 1 : -1), 5, 1);
    box(ctx, colour, Math.min(cx, cx + sx * 3), cy, 4, 1);
    box(ctx, colour, cx, Math.min(cy, cy + sy * 3), 1, 4);
  }
}

/** The soft shadow under a standing character. */
export function drawShadow(ctx: Ctx, x: number, y: number): void {
  box(ctx, "rgba(60, 40, 20, 0.22)", x - 5, y - 1, 10, 2);
  box(ctx, "rgba(60, 40, 20, 0.16)", x - 4, y + 1, 8, 1);
}
