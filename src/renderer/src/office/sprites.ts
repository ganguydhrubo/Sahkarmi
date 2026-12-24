/**
 * Every character of the pixel office, drawn here as small pixel maps. All of it is original
 * work made for Sahkarmi (see ART_SOURCES.md): no image file, no outside art.
 *
 * A character is 16 x 24 pixels: a head (11 rows) on a body (13 rows). Each letter of a map is
 * one pixel and names a part (hair, skin, upper cloth...); the coworker's look decides the
 * colour of each part, so one set of maps gives every coworker their own clothes.
 */

export const SPRITE_W = 16;
export const SPRITE_H = 24;
const HEAD_ROWS = 11;

export type Outfit = "kurta" | "sari" | "shirt";
export type HairStyle = "short" | "long" | "bun" | "moustache" | "turban";

export interface Look {
  outfit: Outfit;
  /** Index into CLOTHS. */
  cloth: number;
  skin: number;
  hair: number;
  style: HairStyle;
  trousers: number;
  /** Which small thing stands on the desk (0 nothing, 1 flag, 2 plant, 3 photo frame). */
  deskItem: number;
}

/** Indian cloth colours: [main, border or accent]. */
export const CLOTHS: ReadonlyArray<readonly [string, string]> = [
  ["#f08a24", "#fbe08a"], // saffron with pale gold
  ["#f2b705", "#8e2440"], // marigold with maroon
  ["#d6336c", "#f7d154"], // rani pink with gold
  ["#1c7c8c", "#f7d154"], // peacock blue with gold
  ["#3fa34d", "#f6c1d5"], // parrot green with pink
  ["#8e2440", "#f7d154"], // maroon with gold
  ["#3f4fa3", "#f6a44c"], // indigo with saffron
  ["#2bb3a6", "#fdf3d0"], // turquoise with cream
  ["#7b4fb0", "#f7d154"], // jamun purple with gold
  ["#f4efe2", "#3f4fa3"], // white with indigo
  ["#5aa7e0", "#ffffff"], // sky blue with white
  ["#e2574c", "#fdf3d0"], // brick red with cream
];
export const SKINS = ["#f1c9a0", "#dfa97b", "#c98d5e", "#a97046"] as const;
export const HAIRS = ["#1d1616", "#2e1f1a", "#44302a", "#8f8d95"] as const;
export const TROUSERS = ["#2c3350", "#4a4038", "#5d6270", "#8a744f"] as const;
const TURBANS = ["#e2574c", "#f08a24", "#3f4fa3", "#d6336c", "#2bb3a6", "#f2b705"] as const;
const OUTLINE = "#33242a";

/** Small, stable hash of a coworker id (FNV-1a). The same id always gives the same number. */
export function hashId(id: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index++) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const OUTFITS: Outfit[] = ["kurta", "sari", "shirt"];
const STYLES_BY_OUTFIT: Record<Outfit, HairStyle[]> = {
  kurta: ["short", "moustache", "turban", "long", "short"],
  sari: ["long", "bun", "long", "bun"],
  shirt: ["short", "moustache", "long", "short", "turban", "bun"],
};

/** The look of a coworker, decided only by its id: the same coworker always looks the same. */
export function lookFor(id: string): Look {
  const hash = hashId(id);
  const outfit = OUTFITS[hash % OUTFITS.length];
  const styles = STYLES_BY_OUTFIT[outfit];
  return {
    outfit,
    cloth: (hash >>> 3) % CLOTHS.length,
    skin: (hash >>> 9) % SKINS.length,
    hair: (hash >>> 13) % HAIRS.length,
    style: styles[(hash >>> 17) % styles.length],
    trousers: (hash >>> 21) % TROUSERS.length,
    deskItem: (hash >>> 25) % 4,
  };
}

// ---------------------------------------------------------------------------------------------
// Pixel maps. Letters: o outline, h hair, H hair shine, s skin, e eye, c closed eye or brow,
// m mouth, r cheek, n neck, u upper cloth, a arm, l lower cloth, g leg, k between the legs,
// f foot, d drape, x border, t turban, T turban fold, b bindi, w collar, B belt.
// ---------------------------------------------------------------------------------------------

const HEAD_FRONT = [
  "................",
  ".....oooooo.....",
  "....ohhhhhho....",
  "...ohhHHhhhho...",
  "...ohhhhhhhho...",
  "...ohssssssho...",
  "...osesssseso...",
  "...osesssseso...",
  "...osrssssrso...",
  "....ossmmsso....",
  ".....oooooo.....",
];

const HEAD_BACK = [
  "................",
  ".....oooooo.....",
  "....ohhhhhho....",
  "...ohhHHhhhho...",
  "...ohhhhhhhho...",
  "...ohhhhhhhho...",
  "...ohhhhhhhho...",
  "...ohhhhhhhho...",
  "...oshhhhhhso...",
  "....osssssso....",
  ".....oooooo.....",
];

/** Facing right; the left-facing head is this one mirrored. */
const HEAD_SIDE = [
  "................",
  ".....oooooo.....",
  "....ohhhhhho....",
  "...ohhHHhhhho...",
  "...ohhhhhhsso...",
  "...ohhhhsssso...",
  "...ohhhssseso...",
  "...ohhsssseso...",
  "...ohhssssrso...",
  "....ohsssssso...",
  ".....ooooooo....",
];

const BODY_FRONT = [
  "......onno......",
  "...oauuuuuuao...",
  "...oauuuuuuao...",
  "...oauuuuuuao...",
  "...oauuuuuuao...",
  "...osllllllso...",
  "....ollllllo....",
  "....ollllllo....",
  "....oggkkggo....",
  "....oggkkggo....",
  "....oggkkggo....",
  "....offkkffo....",
  "....oooooooo....",
];

/** The last three rows of a step: one foot down, the other lifted. */
const STEP_A = ["....oggkkffo....", "....offkoooo....", "....oooo........"];
const STEP_B = ["....offkkggo....", "....ooookffo....", "........oooo...."];

const BODY_SIDE = [
  ".......onno.....",
  ".....ouuuuuo....",
  ".....ouuAuuo....",
  ".....ouuAuuo....",
  ".....ouuAuuo....",
  ".....ollsllo....",
  ".....olllllo....",
  ".....olllllo....",
  "......ogggo.....",
  "......ogggo.....",
  "......ogggo.....",
  "......offffo....",
  "......oooooo....",
];

/** The last five rows of a side step with the legs apart. */
const SIDE_STRIDE = [
  ".....oggggo.....",
  "....oggoggo.....",
  "....oggooggo....",
  "....offo.offo...",
  "....oooo.oooo...",
];

type Grid = string[][];
type View = "front" | "back" | "side";

function grid(head: string[], body: string[]): Grid {
  return [...head, ...body].map((row) => row.split(""));
}

function put(target: Grid, row: number, col: number, letter: string): void {
  if (row >= 0 && row < SPRITE_H && col >= 0 && col < SPRITE_W) target[row][col] = letter;
}

function replaceRows(target: Grid, fromRow: number, rows: string[]): void {
  rows.forEach((row, index) => {
    target[fromRow + index] = row.split("");
  });
}

function applyHair(target: Grid, style: HairStyle, view: View): void {
  if (style === "long") {
    if (view === "front") {
      for (let row = 5; row <= 13; row++) {
        put(target, row, 3, "h");
        put(target, row, 12, "h");
        put(target, row, 2, "o");
        put(target, row, 13, "o");
      }
      put(target, 14, 2, "o");
      put(target, 14, 13, "o");
    } else if (view === "back") {
      for (let row = 8; row <= 14; row++) {
        for (let col = 4; col <= 11; col++) put(target, row, col, col === 7 ? "H" : "h");
        put(target, row, 3, "o");
        put(target, row, 12, "o");
      }
      for (let col = 4; col <= 11; col++) put(target, 15, col, "o");
    } else {
      for (let row = 5; row <= 13; row++) {
        put(target, row, 3, "h");
        put(target, row, 4, "h");
        put(target, row, 5, row >= 9 ? "h" : target[row][5]);
        put(target, row, 2, "o");
      }
      put(target, 14, 3, "o");
      put(target, 14, 4, "o");
      put(target, 14, 5, "o");
    }
    return;
  }
  if (style === "bun") {
    if (view === "front") {
      for (let col = 6; col <= 9; col++) {
        put(target, 0, col, "o");
        put(target, 1, col, "h");
      }
      put(target, 1, 7, "H");
    } else if (view === "back") {
      put(target, 4, 7, "o");
      put(target, 4, 8, "o");
      put(target, 5, 6, "o");
      put(target, 5, 7, "H");
      put(target, 5, 8, "h");
      put(target, 5, 9, "o");
      put(target, 6, 7, "o");
      put(target, 6, 8, "o");
    } else {
      put(target, 3, 1, "o");
      put(target, 3, 2, "o");
      put(target, 4, 0, "o");
      put(target, 4, 1, "h");
      put(target, 4, 2, "h");
      put(target, 5, 0, "o");
      put(target, 5, 1, "h");
      put(target, 5, 2, "h");
      put(target, 6, 1, "o");
      put(target, 6, 2, "o");
    }
    return;
  }
  if (style === "moustache") {
    if (view === "front") {
      for (let col = 6; col <= 9; col++) put(target, 8, col, "h");
      put(target, 8, 5, "s");
      put(target, 8, 10, "s");
      put(target, 9, 7, "s");
      put(target, 9, 8, "s");
    } else if (view === "side") {
      put(target, 8, 10, "h");
      put(target, 8, 11, "h");
    }
    return;
  }
  if (style === "turban") {
    const lastRow = view === "back" ? 5 : 4;
    for (let row = 1; row <= lastRow; row++) {
      for (let col = 0; col < SPRITE_W; col++) {
        if (target[row][col] === "h" || target[row][col] === "H") target[row][col] = "t";
      }
    }
    for (let col = 5; col <= 10; col++) put(target, 0, col, "o");
    for (const row of [1, 2]) {
      put(target, row, 4, "t");
      put(target, row, 11, "t");
      put(target, row, 3, "o");
      put(target, row, 12, "o");
    }
    put(target, 1, 5, "t");
    put(target, 1, 10, "t");
    if (view === "front") {
      put(target, 2, 6, "T");
      put(target, 3, 7, "T");
      put(target, 4, 8, "T");
      put(target, 2, 9, "T");
      put(target, 3, 8, "T");
    } else {
      put(target, 3, 5, "T");
      put(target, 3, 6, "T");
      put(target, 3, 7, "T");
      put(target, 3, 8, "T");
    }
  }
}

function applyOutfit(target: Grid, outfit: Outfit, view: View): void {
  const row = (index: number) => target[index];
  const paintRow = (index: number, from: string[], to: string) => {
    row(index).forEach((letter, col) => {
      if (from.includes(letter)) target[index][col] = to;
    });
  };
  if (outfit === "shirt") {
    paintRow(16, ["l"], "B");
    if (view === "front") {
      put(target, 12, 6, "w");
      put(target, 12, 9, "w");
      put(target, 12, 7, "n");
      put(target, 12, 8, "n");
      put(target, 14, 7, "U");
    }
    return;
  }
  if (outfit === "kurta") {
    paintRow(18, ["l"], "x");
    if (view === "front") {
      put(target, 12, 7, "n");
      put(target, 12, 8, "n");
      put(target, 13, 7, "x");
      put(target, 14, 7, "x");
      put(target, 15, 4, "x");
      put(target, 15, 11, "x");
    }
    return;
  }
  // Sari: the cloth reaches the ground, with a border at the hem and a drape over one shoulder.
  for (let index = 19; index <= 23; index++) {
    paintRow(index, ["g", "k"], "l");
    paintRow(index, ["f"], "x");
  }
  if (view === "front") {
    for (let step = 0; step < 4; step++) {
      for (let col = 8 - step; col <= 11 - step; col++) {
        if (target[12 + step][col] !== "o") put(target, 12 + step, col, "d");
      }
      put(target, 12 + step, 8 - step, "x");
    }
    put(target, 14, 4, "s");
    put(target, 15, 4, "s");
    put(target, 15, 11, "s");
    put(target, 5, 7, "b");
    put(target, 18, 7, "L");
    put(target, 19, 7, "L");
    put(target, 20, 7, "L");
  } else if (view === "back") {
    for (let index = 12; index <= 17; index++) {
      for (let col = 8; col <= 10; col++) {
        if (target[index][col] !== "o") put(target, index, col, "d");
      }
    }
    for (let col = 8; col <= 10; col++) put(target, 17, col, "x");
  } else {
    for (let index = 12; index <= 15; index++) put(target, index, 6, "d");
    put(target, 14, 8, "s");
    put(target, 15, 8, "s");
  }
}

/** Arms up and a little apart, hands above the head: the stretch after a finished task. */
function raiseArms(target: Grid): void {
  for (let row = 13; row <= 16; row++) {
    put(target, row, 3, ".");
    put(target, row, 4, "o");
    put(target, row, 11, "o");
    put(target, row, 12, ".");
  }
  for (const [inner, mid, outer, edge] of [
    [3, 2, 1, 0],
    [12, 13, 14, 15],
  ]) {
    put(target, 13, inner, "o");
    put(target, 13, mid, "o");
    put(target, 12, inner, "a");
    put(target, 12, mid, "a");
    put(target, 12, outer, "o");
    // Upper arm beside the head, forearm and hand leaning outwards.
    for (let row = 8; row <= 11; row++) {
      put(target, row, mid, "a");
      put(target, row, outer, "o");
    }
    for (let row = 3; row <= 7; row++) {
      put(target, row, outer, row <= 4 ? "s" : "a");
      put(target, row, edge, "o");
      if (target[row][mid] === ".") put(target, row, mid, "o");
    }
    put(target, 2, outer, "o");
  }
}

function closeEyes(target: Grid): void {
  // A short dark line where each eye was.
  for (const col of [5, 10]) put(target, 6, col, "s");
  for (const col of [4, 5, 10, 11]) put(target, 7, col, "c");
}

function worry(target: Grid): void {
  put(target, 5, 5, "c");
  put(target, 5, 10, "c");
  put(target, 9, 7, "e");
  put(target, 9, 8, "e");
  put(target, 8, 5, "s");
  put(target, 8, 10, "s");
}

/** Happy eyes (small arches) and a wide smile. */
function smile(target: Grid): void {
  for (const col of [5, 10]) {
    put(target, 6, col, "c");
    put(target, 7, col, "s");
    put(target, 7, col - 1, "c");
    put(target, 7, col + 1, "c");
  }
  put(target, 9, 6, "m");
  put(target, 9, 9, "m");
}

/** The frames on a character's sheet, left to right. */
export const FRAME = {
  frontStand: 0,
  frontStepA: 1,
  frontStepB: 2,
  backStand: 3,
  backStepA: 4,
  backStepB: 5,
  rightStand: 6,
  rightStride: 7,
  leftStand: 8,
  leftStride: 9,
  cheer: 10,
  asleep: 11,
  worried: 12,
  blink: 13,
} as const;
export const FRAME_COUNT = 14;

/** The four frames of each state, played in a loop. */
export const CYCLES = {
  walkDown: [FRAME.frontStepA, FRAME.frontStand, FRAME.frontStepB, FRAME.frontStand],
  walkUp: [FRAME.backStepA, FRAME.backStand, FRAME.backStepB, FRAME.backStand],
  walkRight: [FRAME.rightStride, FRAME.rightStand, FRAME.rightStride, FRAME.rightStand],
  walkLeft: [FRAME.leftStride, FRAME.leftStand, FRAME.leftStride, FRAME.leftStand],
  type: [FRAME.frontStand, FRAME.frontStand, FRAME.frontStand, FRAME.blink],
  sleep: [FRAME.asleep, FRAME.asleep, FRAME.asleep, FRAME.asleep],
  wait: [FRAME.frontStand, FRAME.frontStand, FRAME.blink, FRAME.frontStand],
  error: [FRAME.worried, FRAME.worried, FRAME.worried, FRAME.worried],
  cheer: [FRAME.cheer, FRAME.frontStand, FRAME.cheer, FRAME.cheer],
} as const;

function frameGrids(look: Look): Grid[] {
  const make = (view: View, body = view === "side" ? BODY_SIDE : BODY_FRONT) => {
    const head = view === "front" ? HEAD_FRONT : view === "back" ? HEAD_BACK : HEAD_SIDE;
    return grid(head, body);
  };
  const dress = (target: Grid, view: View) => {
    applyOutfit(target, look.outfit, view);
    applyHair(target, look.style, view);
    return target;
  };
  const step = (view: View, rows: string[]) => {
    const target = make(view);
    replaceRows(target, 21, rows);
    return dress(target, view);
  };
  const stride = () => {
    const target = make("side");
    replaceRows(target, 19, SIDE_STRIDE);
    return dress(target, "side");
  };
  const mirror = (source: Grid): Grid => source.map((row) => [...row].reverse());
  const face = (change: (target: Grid) => void, arms = false) => {
    const target = make("front");
    if (arms) raiseArms(target);
    dress(target, "front");
    change(target);
    if (look.style === "moustache") {
      put(target, 9, 7, "s");
      put(target, 9, 8, "s");
    }
    return target;
  };
  const rightStand = dress(make("side"), "side");
  const rightStride = stride();
  const frames: Grid[] = [];
  frames[FRAME.frontStand] = dress(make("front"), "front");
  frames[FRAME.frontStepA] = step("front", STEP_A);
  frames[FRAME.frontStepB] = step("front", STEP_B);
  frames[FRAME.backStand] = dress(make("back"), "back");
  frames[FRAME.backStepA] = step("back", STEP_A);
  frames[FRAME.backStepB] = step("back", STEP_B);
  frames[FRAME.rightStand] = rightStand;
  frames[FRAME.rightStride] = rightStride;
  frames[FRAME.leftStand] = mirror(rightStand);
  frames[FRAME.leftStride] = mirror(rightStride);
  frames[FRAME.cheer] = face(smile, true);
  frames[FRAME.asleep] = face(closeEyes);
  frames[FRAME.worried] = face(worry);
  frames[FRAME.blink] = face(closeEyes);
  return frames;
}

/** Darker (factor below 1) or lighter (above 1) shade of a #rrggbb colour. */
export function shade(hex: string, factor: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const part = (shift: number) => {
    const channel = (value >> shift) & 0xff;
    const next = factor <= 1 ? channel * factor : channel + (255 - channel) * (factor - 1);
    return Math.max(0, Math.min(255, Math.round(next)));
  };
  return `#${((1 << 24) | (part(16) << 16) | (part(8) << 8) | part(0)).toString(16).slice(1)}`;
}

/** The colour of every letter for one coworker. */
export function paletteFor(look: Look): Record<string, string> {
  const [main, accent] = CLOTHS[look.cloth];
  const skin = SKINS[look.skin];
  const hair = HAIRS[look.hair];
  const trousers = TROUSERS[look.trousers];
  const base: Record<string, string> = {
    o: OUTLINE,
    h: hair,
    H: shade(hair, 1.28),
    s: skin,
    n: shade(skin, 0.86),
    e: "#2a1b1f",
    c: shade(skin, 0.48),
    m: "#b4504a",
    r: shade(skin, 0.9),
    b: skin,
    t: TURBANS[(look.cloth + look.trousers) % TURBANS.length],
    T: shade(TURBANS[(look.cloth + look.trousers) % TURBANS.length], 0.74),
    u: main,
    U: shade(main, 0.8),
    a: shade(main, 0.9),
    A: shade(main, 0.76),
    w: shade(main, 1.5),
    x: accent,
    B: "#2a1b1f",
    L: shade(main, 0.82),
    d: main,
  };
  if (look.outfit === "shirt") {
    return { ...base, l: trousers, g: trousers, k: OUTLINE, f: "#241a1c" };
  }
  if (look.outfit === "kurta") {
    const pyjama = look.cloth === 9 ? "#d9c9a3" : "#f4efe2";
    return { ...base, l: main, g: pyjama, k: OUTLINE, f: "#9a6a35" };
  }
  // Sari: a blouse in the border colour, the sari itself in the main colour.
  return {
    ...base,
    u: shade(accent, 0.92),
    a: shade(accent, 0.82),
    A: shade(accent, 0.74),
    l: main,
    g: main,
    k: main,
    f: accent,
    b: "#c0392b",
    d: main,
  };
}

/** Every frame of one coworker as rows of colours ("" is see-through). Used by tests too. */
export function characterFrames(look: Look): string[][][] {
  const palette = paletteFor(look);
  return frameGrids(look).map((frame) =>
    frame.map((row) => row.map((letter) => (letter === "." ? "" : (palette[letter] ?? OUTLINE)))),
  );
}

type Ctx = CanvasRenderingContext2D;

/** Draws all frames of one coworker side by side: the sheet the office copies from. */
export function drawCharacterSheet(ctx: Ctx, look: Look): void {
  characterFrames(look).forEach((frame, index) => {
    frame.forEach((row, y) => {
      // Neighbours of one colour in one stroke: a third of the strokes, the same picture.
      for (let x = 0, end = 0; x < row.length; x = end) {
        const colour = row[x];
        for (end = x + 1; end < row.length && row[end] === colour; ) end += 1;
        if (!colour) continue;
        ctx.fillStyle = colour;
        ctx.fillRect(index * SPRITE_W + x, y, end - x, 1);
      }
    });
  });
}

export const HEAD_HEIGHT = HEAD_ROWS;

/** The raw maps, for the tests that check every row is exactly 16 letters wide. */
export const RAW_MAPS: Record<string, string[]> = {
  HEAD_FRONT,
  HEAD_BACK,
  HEAD_SIDE,
  BODY_FRONT,
  BODY_SIDE,
  STEP_A,
  STEP_B,
  SIDE_STRIDE,
};
