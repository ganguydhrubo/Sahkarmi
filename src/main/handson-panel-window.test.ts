import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  app: { getPath: () => "" },
  BrowserWindow: class {},
  nativeTheme: { shouldUseDarkColors: false },
  screen: {},
}));

const { clampPanelBounds, fitPanelBounds, PANEL_MAX, PANEL_MIN } = await import(
  "./handson-panel-window"
);

const area = { x: 0, y: 0, width: 1366, height: 728 };

describe("the Open Dive panel's size and place", () => {
  it("opens at the bottom right the first time", () => {
    expect(clampPanelBounds(null, area)).toEqual({ width: 340, height: 240, x: 1002, y: 464 });
  });

  it("keeps a remembered size inside its limits", () => {
    expect(clampPanelBounds({ width: 100, height: 50, x: 10, y: 10 }, area)).toMatchObject(
      PANEL_MIN,
    );
    expect(clampPanelBounds({ width: 2000, height: 2000, x: 10, y: 10 }, area)).toMatchObject(
      PANEL_MAX,
    );
  });

  it("grows for what it asks, upwards when there is no room below, and never past the limits", () => {
    const now = { x: 1002, y: 464, width: 340, height: 240 };
    expect(fitPanelBounds(now, 240, 400, area)).toEqual({ ...now, height: 400, y: 328 });
    expect(fitPanelBounds(now, 240, 90, area)).toEqual(now);
    expect(fitPanelBounds(now, 240, 5000, area).height).toBe(PANEL_MAX.height);
  });

  it("comes back onto the screen when it was left off it (a screen unplugged)", () => {
    const bounds = clampPanelBounds({ width: 400, height: 200, x: 3000, y: -400 }, area);
    expect(bounds).toEqual({ width: 400, height: 200, x: 966, y: 0 });
  });
});
