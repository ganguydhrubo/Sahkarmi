/**
 * P2-10: a short soft rise when the screen changes, Ctrl+K opens, an approval is decided or a
 * toast appears. Only the new part moves; the rail and the coworker list stay still. With "reduce
 * motion" on, or without the API (tests), the change simply happens.
 *
 * It is an animation of that one part, not the browser's View Transitions: those took a picture
 * of the window and restyled all of it, twice, at each change of screen, which held the window
 * for about 100 ms while coworkers were writing (A7).
 */
const PART = {
  screen: ".center-view",
  palette: ".global-search",
  toast: ".undo-toast",
  approval: ".approval-dock, .approvals-view",
} as const;
export type TransitionKind = keyof typeof PART;

export function withTransition(kind: TransitionKind, update: () => void): void {
  const before = document.querySelector(PART[kind]);
  update();
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const part = document.querySelector(PART[kind]);
  // A screen still being loaded shows the old one: nothing new to bring in yet.
  if (!part?.animate || (part === before && kind !== "approval")) return;
  const from =
    kind === "approval" ? { opacity: 0.4 } : { opacity: 0, transform: "translateY(6px)" };
  part.animate([from, {}], {
    duration: kind === "screen" ? 180 : 160,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  });
}
