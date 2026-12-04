import { describe, expect, it } from "vitest";
import { boardText, dayPhase } from "./room";
import {
  CLOTHS,
  CYCLES,
  characterFrames,
  FRAME,
  FRAME_COUNT,
  hashId,
  lookFor,
  RAW_MAPS,
  SPRITE_H,
  SPRITE_W,
} from "./sprites";

describe("character sprites", () => {
  it("gives the same coworker the same clothes every time", () => {
    for (const id of ["mitra", "asha", "vikram", "b7c1e0f2-55aa-4c1d-9d0e-1a2b3c4d5e6f"]) {
      expect(lookFor(id)).toEqual(lookFor(id));
      expect(JSON.stringify(characterFrames(lookFor(id)))).toBe(
        JSON.stringify(characterFrames(lookFor(id))),
      );
    }
    // Pinned (FNV-1a): a change to the hash would silently re-dress every coworker.
    expect(hashId("")).toBe(0x811c9dc5);
    expect(hashId("a")).toBe(0xe40c292c);
    expect(lookFor("a")).toEqual({
      outfit: ["kurta", "sari", "shirt"][0xe40c292c % 3],
      cloth: (0xe40c292c >>> 3) % CLOTHS.length,
      skin: (0xe40c292c >>> 9) % 4,
      hair: (0xe40c292c >>> 13) % 4,
      style: lookFor("a").style,
      trousers: (0xe40c292c >>> 21) % 4,
      deskItem: (0xe40c292c >>> 25) % 4,
    });
  });

  it("dresses a team in kurtas, saris and shirts of many colours", () => {
    const looks = Array.from({ length: 39 }, (_, index) => lookFor(`coworker-${index}`));
    expect(new Set(looks.map((look) => look.outfit))).toEqual(new Set(["kurta", "sari", "shirt"]));
    expect(new Set(looks.map((look) => look.cloth)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(looks.map((look) => look.style)).size).toBeGreaterThanOrEqual(4);
    for (const look of looks) {
      expect(look.cloth).toBeLessThan(CLOTHS.length);
      if (look.outfit === "sari") expect(["long", "bun"]).toContain(look.style);
    }
  });

  it("draws every pixel map exactly 16 pixels wide", () => {
    for (const [name, rows] of Object.entries(RAW_MAPS)) {
      for (const row of rows) expect(`${name}:${row.length}`).toBe(`${name}:${SPRITE_W}`);
    }
  });

  it("builds 16 x 24 frames, four per state", () => {
    for (const id of ["a", "b", "c", "d", "e", "f", "g"]) {
      const frames = characterFrames(lookFor(id));
      expect(frames).toHaveLength(FRAME_COUNT);
      for (const frame of frames) {
        expect(frame).toHaveLength(SPRITE_H);
        for (const row of frame) expect(row).toHaveLength(SPRITE_W);
        // Something is drawn, and only real colours.
        const colours = frame.flat().filter(Boolean);
        expect(colours.length).toBeGreaterThan(80);
        for (const colour of colours) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
    for (const cycle of Object.values(CYCLES)) {
      expect(cycle).toHaveLength(4);
      for (const frame of cycle) expect(frame).toBeLessThan(FRAME_COUNT);
    }
  });

  it("mirrors the walk to the left from the walk to the right", () => {
    const frames = characterFrames(lookFor("asha"));
    expect(frames[FRAME.leftStand]).toEqual(
      frames[FRAME.rightStand].map((row) => [...row].reverse()),
    );
    expect(frames[FRAME.leftStride]).toEqual(
      frames[FRAME.rightStride].map((row) => [...row].reverse()),
    );
  });
});

describe("room details", () => {
  it("follows the user's clock for the sky", () => {
    expect(dayPhase(11)).toBe("day");
    expect(dayPhase(18)).toBe("dusk");
    expect(dayPhase(6)).toBe("dusk");
    expect(dayPhase(23)).toBe("night");
    expect(dayPhase(2)).toBe("night");
  });

  it("writes today's count on the whiteboard in at most three signs", () => {
    expect(boardText(0)).toBe("0");
    expect(boardText(12)).toBe("12");
    expect(boardText(999)).toBe("999");
    expect(boardText(1000)).toBe("99+");
    expect(boardText(-4)).toBe("0");
    expect(boardText(Number.NaN)).toBe("0");
  });
});
