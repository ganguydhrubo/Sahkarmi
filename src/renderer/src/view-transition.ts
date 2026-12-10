/**
 * P2-10: a short cross-fade when the screen changes, Ctrl+K opens, an approval is decided or a
 * toast appears, with the browser's View Transitions. Only the parts named in motion.css move;
 * the rail and the coworker list stay still. With "reduce motion" on, or without the API (tests),
 * the change simply happens.
 */
type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

/** The kind of change, so motion.css can pick its animation (html[data-vt="..."]). */
export type TransitionKind = "screen" | "palette" | "approval" | "toast";

let running = false;

export function withTransition(kind: TransitionKind, update: () => void): void {
  const doc = document as TransitionDocument;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  // One at a time: a second change during a transition just happens.
  if (!doc.startViewTransition || reduced || running) {
    update();
    return;
  }
  running = true;
  document.documentElement.dataset.vt = kind;
  try {
    void doc
      .startViewTransition(update)
      .finished.catch(() => undefined)
      .finally(() => {
        running = false;
        delete document.documentElement.dataset.vt;
      });
  } catch {
    running = false;
    delete document.documentElement.dataset.vt;
    update();
  }
}
