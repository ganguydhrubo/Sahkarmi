/**
 * The live browser page is a native layer above the whole window: whatever lies over it is cut
 * off. This says when something does, so that a still picture can stand in for the page.
 *
 * It asks what is drawn, not how it was built: a sheet that is always in the page and only
 * switched on by a class (Support, owner's fault of 25 Dec) counts like one that is added.
 */
export const COVERS = [
  ".dlg-backdrop",
  ".tour-veil",
  ".sk-surface",
  '[role="menu"]',
  '[role="listbox"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="tooltip"]',
  // Floating things without such a role. scripts/css-floating-layers.test.ts fails when a new one is not here.
  ".ai-outcome-menu",
  ".attachment-drop-overlay",
  ".exchange-agent-menu",
  ".folder-editor-backdrop",
  ".tour-card",
  ".tour-go-on",
  ".undo-toast",
  ".update-notice",
  ".voice-panel",
].join(", ");
/** What can show, hide, move or grow something. */
const WATCHED = ["class", "hidden", "open", "style", "aria-hidden", "aria-expanded", "popover"];
/** At most one look in this time. */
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
  return false;
}

/** A pop-up is open somewhere; a tooltip is none. Escape then closes that and nothing behind it. */
export function popUpOpen(): boolean {
  return [
    ...document.querySelectorAll('[role="menu"], [role="dialog"], [role="alertdialog"]'),
  ].some((element) => isDrawn(element));
}

/** Something that can lie over the page changed: it, what is in it, or what it is in. */
function touchesCover(record: MutationRecord): boolean {
  const { target } = record;
  if (!(target instanceof Element)) return false;
  if (target.closest(COVERS)) return true;
  if (record.type === "attributes") return target.querySelector(COVERS) !== null;
  for (const node of [...record.addedNodes, ...record.removedNodes]) {
    if (node instanceof Element && (node.matches(COVERS) || node.querySelector(COVERS)))
      return true;
  }
  return false;
}

/**
 * Calls `look` now and after a cover changed. An answer that is being written changes the page
 * many times a second and no cover: it costs no look (R7). Returns the stop.
 */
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
  const observer = new MutationObserver((records) => {
    if (timer === undefined && frame === undefined && records.some(touchesCover)) soon();
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: WATCHED,
  });
  // A sheet that slides in ends somewhere else than it began.
  const moved = (event: Event) => {
    if (event.target instanceof Element && event.target.closest(COVERS)) soon();
  };
  const moves = ["transitionend", "animationend"] as const;
  for (const name of moves) document.addEventListener(name, moved, true);
  window.addEventListener("resize", soon);
  soon();
  return () => {
    observer.disconnect();
    for (const name of moves) document.removeEventListener(name, moved, true);
    window.removeEventListener("resize", soon);
    clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}
