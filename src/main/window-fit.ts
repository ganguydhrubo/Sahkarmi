/**
 * The window's size and smallest size, fitted to the screen it opens on.
 *
 * A small laptop at 150% scaling (1366x768 gives 911x480 of usable space) or a Full HD screen at
 * 200% (960x500) is smaller than Sahkarmi's usual smallest window (960x640). Without this the
 * window would be taller than the screen and the message box at its bottom could not be reached.
 */
export interface Size {
  width: number;
  height: number;
}

export const USUAL_MIN: Size = { width: 960, height: 640 };
export const USUAL_START: Size = { width: 1200, height: 820 };

export function fitWindow(
  saved: Partial<Size> | null | undefined,
  workArea: Size | null | undefined,
): { width: number; height: number; minWidth: number; minHeight: number } {
  const usable =
    workArea && workArea.width >= 320 && workArea.height >= 240
      ? workArea
      : { width: Number.POSITIVE_INFINITY, height: Number.POSITIVE_INFINITY };
  const minWidth = Math.floor(Math.min(USUAL_MIN.width, usable.width));
  const minHeight = Math.floor(Math.min(USUAL_MIN.height, usable.height));
  const wanted = (value: number | undefined, usual: number) =>
    typeof value === "number" && Number.isFinite(value) && value > 0 ? value : usual;
  return {
    width: Math.floor(
      Math.max(minWidth, Math.min(wanted(saved?.width, USUAL_START.width), usable.width)),
    ),
    height: Math.floor(
      Math.max(minHeight, Math.min(wanted(saved?.height, USUAL_START.height), usable.height)),
    ),
    minWidth,
    minHeight,
  };
}

/**
 * Where the window opens: where it was, moved just enough to be whole on the screen. A window
 * remembered low on the screen (or on a screen that is gone) opened with its bottom edge, and
 * the message box there, below the screen.
 */
export function placeWindow(
  saved: { x?: number; y?: number } | null | undefined,
  size: Size,
  workArea: (Size & { x: number; y: number }) | null | undefined,
): { x: number; y: number } | null {
  if (typeof saved?.x !== "number" || typeof saved.y !== "number" || !workArea) return null;
  const keep = (at: number, length: number, start: number, room: number) =>
    Math.round(Math.max(start, Math.min(at, start + room - length)));
  return {
    x: keep(saved.x, size.width, workArea.x, workArea.width),
    y: keep(saved.y, size.height, workArea.y, workArea.height),
  };
}
