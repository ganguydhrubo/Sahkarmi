/**
 * Open Dive (the call in which a coworker listens and sees the screen) is out of the app since
 * 0.43 (owner, 26 Dec 2026). Its code stays. While this is off no button, menu, shortcut, tip,
 * help page or command shows it, and the main process refuses its requests. Voice typing, read
 * aloud and the coworker's own work on the screen do not depend on it.
 */
let on = false;

export const openDiveOn = (): boolean => on;

/** Tests of Open Dive's own code switch it on (setupTests.ts); the app never does. */
export function switchOpenDive(next: boolean): void {
  on = next;
}
