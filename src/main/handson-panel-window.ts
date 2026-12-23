import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, BrowserWindow, nativeTheme, type Rectangle, screen } from "electron";

/**
 * The Open Dive pop-up (B0): a small window of its own on top of every app, opened from the top
 * bar, the shortcut, the tray or a chat. The one voice session runs in it, so changing screen or
 * coworker, or minimising Sahkarmi, never ends it. What it needs from the app comes from the main
 * window (LiveContext). Made on first use and closed with its X, so people who never use it pay
 * no memory. It is left out of screen captures, so it never appears in the pictures sent to the AI.
 * People can resize it within limits; its size and place are kept for next time (owner, 19 Dec).
 */
const WIDTH = 340;
const HEIGHT = 240;
export const PANEL_MIN = { width: 300, height: 120 };
export const PANEL_MAX = { width: 560, height: 640 };
const BOUNDS_FILE = "open-dive-panel.json";

/** A remembered place, kept inside the limits and on the visible part of a screen. */
export function clampPanelBounds(saved: Partial<Rectangle> | null, area: Rectangle): Rectangle {
  const width = Math.min(
    Math.max(Math.round(saved?.width ?? WIDTH), PANEL_MIN.width),
    PANEL_MAX.width,
    area.width,
  );
  const height = Math.min(
    Math.max(Math.round(saved?.height ?? HEIGHT), PANEL_MIN.height),
    PANEL_MAX.height,
    area.height,
  );
  const x = Number.isFinite(saved?.x)
    ? Math.round(saved?.x as number)
    : area.x + area.width - width - 24;
  const y = Number.isFinite(saved?.y)
    ? Math.round(saved?.y as number)
    : area.y + area.height - height - 24;
  return {
    width,
    height,
    x: Math.min(Math.max(x, area.x), area.x + area.width - width),
    y: Math.min(Math.max(y, area.y), area.y + area.height - height),
  };
}

/**
 * The place for the height the content needs: never shorter than the person's own height, never
 * past the limits or the screen. It grows upwards when there is no room below.
 */
export function fitPanelBounds(
  now: Rectangle,
  ownHeight: number,
  needed: number,
  area: Rectangle,
): Rectangle {
  const height = Math.min(
    Math.max(Math.ceil(needed), ownHeight, PANEL_MIN.height),
    PANEL_MAX.height,
    area.height,
  );
  const y = Math.max(area.y, Math.min(now.y, area.y + area.height - height));
  return { ...now, height, y };
}

function boundsPath(): string {
  return join(app.getPath("userData"), BOUNDS_FILE);
}

function savedBounds(): Partial<Rectangle> | null {
  try {
    const value: unknown = JSON.parse(readFileSync(boundsPath(), "utf8"));
    return value && typeof value === "object" ? (value as Partial<Rectangle>) : null;
  } catch {
    return null;
  }
}

const ownHeights = new WeakMap<BrowserWindow, number>();

/** The content asks for its height (longer while something is asked, short again after). */
export function fitPanel(panel: BrowserWindow, needed: number): void {
  if (!Number.isFinite(needed) || needed <= 0) return;
  const now = panel.getBounds();
  const area = screen.getDisplayMatching(now).workArea;
  const next = fitPanelBounds(now, ownHeights.get(panel) ?? HEIGHT, needed, area);
  if (next.height !== now.height || next.y !== now.y) panel.setBounds(next);
}

export function createHandsOnPanel(url: string): BrowserWindow {
  const saved = savedBounds();
  // The screen the panel was on last, if it is still there; else the main screen.
  const display =
    saved?.x !== undefined && saved?.y !== undefined
      ? screen.getDisplayMatching({ x: saved.x, y: saved.y, width: 1, height: 1 })
      : screen.getPrimaryDisplay();
  const bounds = clampPanelBounds(saved, display.workArea);
  const panel = new BrowserWindow({
    ...bounds,
    minWidth: PANEL_MIN.width,
    minHeight: PANEL_MIN.height,
    maxWidth: PANEL_MAX.width,
    maxHeight: PANEL_MAX.height,
    frame: false,
    resizable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    title: "Sahkarmi Open Dive",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0F1220" : "#FBF7F0",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      // It listens while another app is in front: never slowed down.
      backgroundThrottling: false,
    },
  });
  // Above ordinary windows (also full-screen ones on a Mac), never in screen captures.
  panel.setAlwaysOnTop(true, "floating");
  panel.setContentProtection(true);
  if (process.platform === "darwin") panel.setVisibleOnAllWorkspaces(true);
  panel.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  panel.webContents.on("will-navigate", (event) => event.preventDefault());
  panel.once("ready-to-show", () => panel.showInactive());
  // Only the person's own resize changes the height kept for next time (see fitPanel).
  ownHeights.set(panel, bounds.height);
  panel.on("resized", () => ownHeights.set(panel, panel.getBounds().height));
  // Keep its size and place for next time (written when it closes, not on every move).
  panel.on("close", () => {
    try {
      const height = ownHeights.get(panel) ?? bounds.height;
      writeFileSync(boundsPath(), JSON.stringify({ ...panel.getBounds(), height }));
    } catch {
      // Next time it opens at the default place.
    }
  });
  void panel.loadURL(`${url}#handson-panel`);
  return panel;
}
