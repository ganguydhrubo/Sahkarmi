/**
 * The live browser page is a native layer above the whole window: whatever lies over it is cut
 * off. This says when something does, so that a still picture can stand in for the page.
 *
 * It asks what is drawn, not how it was built: a sheet that is always in the page and only
 * switched on by a class (Support, owner's fault of 25 Dec) counts like one that is added.
 */
const COVERS =
  '.dlg-backdrop, .tour-veil, .sk-surface, [role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], [role="tooltip"]';
/** Everything inside the browser's own panel is laid out around the page, never by chance over it. */
const OWN_PANEL = ".browser-panel";
/** What can show, hide, move or grow something. */
const WATCHED = ["class", "hidden", "open", "style", "aria-hidden", "aria-expanded", "popover"];
/** At most one look in this time, so that chats that write fast cost nothing to speak of. */
export const COVER_LOOK_MS = 100;

function isDrawn(element: Element): boolean {
  return (
    element.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ??
    getComputedStyle(element).display !== "none"
  );
}

/** True when anything lies over `area`. A dimming backdrop covers the whole window. */
export function paneCovered(area: Element): boolean {
  const box = area.getBoundingClientRect();
  for (const element of document.querySelectorAll(COVERS)) {
    if (area.contains(element) || !isDrawn(element)) continue;
    if (element.matches(".dlg-backdrop, .tour-veil")) return true;
    const cover = element.getBoundingClientRect();
    if (
      cover.width > 0 &&
      cover.height > 0 &&
      cover.left < box.right &&
      cover.right > box.left &&
      cover.top < box.bottom &&
      cover.bottom > box.top
    ) {
      return true;
    }
  }
  // Whatever has none of those marks (a toast, a card): what is on top at points of the area?
  if (!document.elementFromPoint || box.width < 8 || box.height < 8) return false;
  const panel = area.closest(OWN_PANEL) ?? area;
  for (let row = 0; row <= 8; row += 1) {
    for (let column = 0; column <= 8; column += 1) {
      const top = document.elementFromPoint(
        box.left + 2 + ((box.width - 4) * column) / 8,
        box.top + 2 + ((box.height - 4) * row) / 8,
      );
      if (top && !panel.contains(top) && !top.contains(area)) return true;
    }
  }
  return false;
}

/** Calls `look` now and after anything that can have changed what is drawn. Returns the stop. */
export function watchPaneCover(look: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame: number | undefined;
  let last = Number.NEGATIVE_INFINITY;
  const run = () => {
    timer = undefined;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      last = performance.now();
      look();
    });
  };
  const soon = () => {
    if (timer !== undefined || frame !== undefined) return;
    timer = setTimeout(run, Math.max(0, last + COVER_LOOK_MS - performance.now()));
  };
  const observer = new MutationObserver(soon);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: WATCHED,
  });
  // A sheet that slides in, or moves with the window, ends somewhere else than it began.
  const moves = ["transitionend", "animationend", "toggle", "scroll"] as const;
  for (const name of moves) document.addEventListener(name, soon, true);
  window.addEventListener("resize", soon);
  soon();
  return () => {
    observer.disconnect();
    for (const name of moves) document.removeEventListener(name, soon, true);
    window.removeEventListener("resize", soon);
    clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}
