/**
 * Where the chat stands while messages arrive (A13 points 28 and 29). It follows the newest
 * message until the person moves up themselves: wheel, touch, keys, or holding the scrollbar or
 * the page. A position alone never stops it, because the app moves the view too, and a slow
 * scrollbar drag moves by parts of a pixel.
 */

/** Closer to the end than this, the "jump to latest" button is not needed. */
export const NEAR_END_PX = 80;
/** A scroll this soon after a wheel, touch or key is the person's (a smooth wheel glides on). */
const INPUT_MS = 600;
/** The view is this long away from the end with nobody following: something else moved it. */
const SETTLE_MS = 250;
const MOVE_KEYS = new Set([
  "PageUp",
  "ArrowUp",
  "Home",
  "PageDown",
  "ArrowDown",
  "End",
  "Tab",
  " ",
]);

export interface ChatFollow {
  /** True while the view stays with the newest message. */
  readonly following: boolean;
  /** To the very end, now, and stay there. */
  pin(): void;
  /** The person asked for an older message: leave the view where that puts it. */
  release(): void;
  /** Content changed: keeps the end in view while following. */
  keep(): void;
  onScroll(): void;
  dispose(): void;
}

export function followChat(
  element: HTMLElement,
  onChange: (away: boolean) => void,
  now: () => number = () => performance.now(),
): ChatFollow {
  let following = true;
  /** The lowest place seen since it follows: anything above it is a move up. */
  let anchor = element.scrollTop;
  let inputAt = Number.NEGATIVE_INFINITY;
  /** The height of the view at the last look: a bar or the message box can take some of it. */
  let height = element.clientHeight;
  let held = false;
  let settle: ReturnType<typeof setTimeout> | undefined;
  const remaining = () => element.scrollHeight - element.scrollTop - element.clientHeight;
  const report = () => onChange(!following && remaining() > NEAR_END_PX);
  const toEnd = () => {
    if (remaining() > 1) element.scrollTop = element.scrollHeight - element.clientHeight;
    anchor = element.scrollTop;
  };
  const onInput = () => {
    inputAt = now();
  };
  const onKey = (event: KeyboardEvent) => {
    if (MOVE_KEYS.has(event.key)) onInput();
  };
  const onDown = () => {
    held = true;
  };
  const onUp = () => {
    if (held) onInput();
    held = false;
  };
  const passive = { passive: true } as const;
  element.addEventListener("wheel", onInput, passive);
  element.addEventListener("touchmove", onInput, passive);
  element.addEventListener("keydown", onKey);
  element.addEventListener("pointerdown", onDown, passive);
  window.addEventListener("pointerup", onUp, passive);
  window.addEventListener("pointercancel", onUp, passive);

  const follow: ChatFollow = {
    get following() {
      return following;
    },
    pin() {
      following = true;
      // A click on Send or on the button is not a move up.
      inputAt = Number.NEGATIVE_INFINITY;
      toEnd();
      report();
    },
    release() {
      following = false;
      report();
    },
    keep() {
      const lost = height - element.clientHeight;
      height = element.clientHeight;
      // The person may have moved up in this very frame, before the scroll event came.
      const mine = held || now() - inputAt < INPUT_MS;
      if (following && mine && element.scrollTop < anchor && remaining() > 0) following = false;
      if (following) toEnd();
      else if (lost > 0 && remaining() - lost <= NEAR_END_PX) {
        // Reading the last lines: they stay in sight when something below takes room (point 17).
        element.scrollTop += lost;
        anchor = element.scrollTop;
      }
      report();
    },
    onScroll() {
      clearTimeout(settle);
      const mine = held || now() - inputAt < INPUT_MS;
      const top = element.scrollTop;
      const movedUp = mine && top < anchor;
      // Even part of a pixel up counts; content that got shorter leaves nothing below the view.
      if (remaining() <= 0 || (remaining() <= 2 && !movedUp)) {
        following = true;
        anchor = top;
      } else if (following && movedUp) following = false;
      else if (!following && mine && top > anchor && remaining() <= NEAR_END_PX) {
        // Moved down again to just above the end: that is the end for a person.
        following = true;
      }
      if (following) anchor = Math.max(anchor, top);
      else anchor = top;
      if (following && remaining() > NEAR_END_PX) {
        settle = setTimeout(() => {
          if (!following || remaining() <= NEAR_END_PX) return;
          // Search or a screen reader moved the view up: it stays there, with the button.
          if (element.scrollTop < anchor - 1) following = false;
          else toEnd();
          report();
        }, SETTLE_MS);
      }
      report();
    },
    dispose() {
      clearTimeout(settle);
      element.removeEventListener("wheel", onInput);
      element.removeEventListener("touchmove", onInput);
      element.removeEventListener("keydown", onKey);
      element.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    },
  };
  return follow;
}
