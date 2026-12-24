import { describe, expect, it } from "vitest";
import { fitWindow, placeWindow } from "./window-fit";

describe("window fitted to the screen", () => {
  it("keeps the usual sizes on an ordinary screen", () => {
    expect(fitWindow(null, { width: 1920, height: 1032 })).toEqual({
      width: 1200,
      height: 820,
      minWidth: 960,
      minHeight: 640,
    });
    expect(fitWindow({ width: 1500, height: 900 }, { width: 1920, height: 1032 })).toMatchObject({
      width: 1500,
      height: 900,
    });
  });

  it("never opens taller or wider than a small or zoomed screen", () => {
    // 1366x768 at 150% scaling.
    expect(fitWindow(null, { width: 911, height: 480 })).toEqual({
      width: 911,
      height: 480,
      minWidth: 911,
      minHeight: 480,
    });
    // Full HD at 200%: a window saved on a bigger screen is brought back inside.
    expect(fitWindow({ width: 1600, height: 1000 }, { width: 960, height: 500 })).toEqual({
      width: 960,
      height: 500,
      minWidth: 960,
      minHeight: 500,
    });
  });

  it("falls back to the usual sizes when the screen cannot be read", () => {
    expect(fitWindow({ width: Number.NaN }, null)).toMatchObject({ width: 1200, minHeight: 640 });
    expect(fitWindow(null, { width: 0, height: 0 })).toMatchObject({ minWidth: 960 });
  });
});

describe("where the window opens (A18: the message box is on the screen)", () => {
  const screen = { x: 0, y: 0, width: 1536, height: 912 };
  const size = { width: 1200, height: 839 };
  it("moves a window that hangs below or beside the screen just inside it", () => {
    expect(placeWindow({ x: 168, y: 46 }, size, screen)).toEqual({ x: 168, y: 46 });
    expect(placeWindow({ x: 168, y: 300 }, size, screen)).toEqual({ x: 168, y: 73 });
    expect(placeWindow({ x: 900, y: -40 }, size, screen)).toEqual({ x: 336, y: 0 });
    expect(placeWindow({ x: 50, y: 50 }, size, { ...screen, x: 1536 })).toEqual({ x: 1536, y: 50 });
  });

  it("lets the system choose when nothing is remembered", () => {
    expect(placeWindow(null, size, screen)).toBeNull();
    expect(placeWindow({ x: 1, y: 1 }, size, null)).toBeNull();
  });
});
