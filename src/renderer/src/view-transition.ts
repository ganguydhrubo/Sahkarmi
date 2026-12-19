/**
 * P2-10: a short cross-fade when the screen changes, Ctrl+K opens, an approval is decided or a
 * toast appears, with the browser's View Transitions. Only the parts named in motion.css move;
 * the rail and the coworker list stay still. With "reduce motion" on, or without the API (tests),
 * the change simply happens.
 */
type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => {
    finished: Promise<void>;
    ready?: Promise<void>;
    updateCallbackDone?: Promise<void>;
  };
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
    const transition = doc.startViewTransition(update);
    // A transition cut short by the next click rejects "ready" with "Transition was aborted";
    // the screen still changed, so that is not an error anyone should see in the console.
    transition.ready?.catch(() => undefined);
    transition.updateCallbackDone?.catch(() => undefined);
    void transition.finished
      .catch(() => undefined)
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
