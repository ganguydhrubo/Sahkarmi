/**
 * A finished job, told to the small rewards that watch for it: the logo's light sweep and the
 * office's "first light" on the very first job this PC ever finished.
 */
export const JOB_DONE_EVENT = "sahkarmi:job-done";
const FIRST_LIGHT_KEY = "sahkarmi.firstLight";

export function announceJobDone(): void {
  window.dispatchEvent(new CustomEvent(JOB_DONE_EVENT));
}

/** True once: the first finished job ever. Later calls return false. */
export function takeFirstLight(): boolean {
  try {
    if (localStorage.getItem(FIRST_LIGHT_KEY)) return false;
    localStorage.setItem(FIRST_LIGHT_KEY, new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

/** Plays a CSS animation on these elements again from the start (no loop, once per call). */
export function replayAnimation(elements: Iterable<Element>): void {
  for (const element of elements) {
    for (const animation of element.getAnimations?.() ?? []) {
      animation.cancel();
      animation.play();
    }
  }
}
