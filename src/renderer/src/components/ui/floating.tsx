import { type JSX, onCleanup, onMount, splitProps } from "solid-js";
import { Portal } from "solid-js/web";

/* Placement and closing shared by every floating surface. No stylesheet here, so code on the
   first screen can use it without loading the menu styles at start-up. */

/**
 * Puts a fixed-position surface next to `anchor` without leaving the window: below it (above
 * when there is no room), lined up with its start edge (its end edge near the right side).
 */
export function placeBeside(surface: HTMLElement, anchor: Element, gap = 4): void {
  surface.style.position = "fixed";
  surface.style.transform = "none";
  surface.style.margin = "0";
  surface.style.zIndex = "300";
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 8;
  // Never taller than the window (nor than its own limit); measure after that.
  const ownMax = Number.parseFloat(getComputedStyle(surface).maxHeight);
  surface.style.maxHeight = `${Math.min(Number.isFinite(ownMax) ? ownMax : vh, vh - 2 * margin)}px`;
  surface.style.overflowY = "auto";
  const at = anchor.getBoundingClientRect();
  const box = surface.getBoundingClientRect();
  let top = at.bottom + gap;
  if (top + box.height > vh - margin && at.top - gap - box.height >= margin) {
    top = at.top - gap - box.height;
  }
  top = Math.max(margin, Math.min(top, vh - box.height - margin));
  let left = at.left;
  if (left + box.width > vw - margin) left = at.right - box.width;
  left = Math.max(margin, Math.min(left, vw - box.width - margin));
  surface.style.top = `${Math.round(top)}px`;
  surface.style.left = `${Math.round(left)}px`;
  surface.style.right = "auto";
  surface.style.bottom = "auto";
}

/**
 * The small behaviour every floating surface shares: Esc and a press outside close it, and
 * after Esc focus goes back to the control that opened it. Use it on surfaces that keep their
 * own markup; MenuSurface already does this.
 */
export function useDismiss(options: {
  surface: () => HTMLElement | undefined;
  onClose: () => void;
  /** Presses inside this element do not close it (its own button); focus returns here. */
  keep?: () => Element | null | undefined;
  /** Where focus goes after Esc, when not `keep` (e.g. the canvas that opened it). */
  returnTo?: () => Element | null | undefined;
  /** Close when the page under a fixed surface scrolls (it would float away from its button). */
  closeOnScroll?: boolean;
}): void {
  onMount(() => {
    const inside = (target: EventTarget | null) => {
      if (!(target instanceof Node)) return false;
      const keep = options.keep?.();
      return Boolean(
        options.surface()?.contains(target) ||
          (keep && keep !== document.body && keep.contains(target)),
      );
    };
    const outside = (event: PointerEvent) => {
      if (!inside(event.target)) options.onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      options.onClose();
      refocusOpener(options.returnTo ?? options.keep);
    };
    const scroll = (event: Event) => {
      if (!inside(event.target)) options.onClose();
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", key, true);
    if (options.closeOnScroll) document.addEventListener("scroll", scroll, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", key, true);
      document.removeEventListener("scroll", scroll, true);
    });
  });
}

/** After a surface closes, focus its opener when focus was left nowhere. */
export function refocusOpener(keep?: () => Element | null | undefined) {
  queueMicrotask(() => {
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const opener = keep?.();
    if (!opener || opener === document.body) return;
    const target =
      opener instanceof HTMLElement && opener.matches("button,[tabindex],a,input")
        ? opener
        : opener?.querySelector<HTMLElement>("button,[tabindex]");
    target?.focus({ preventScroll: true });
  });
}

/**
 * A surface with its own markup, drawn at the end of the page and fixed beside `anchor`, so a
 * scrolling box never cuts it off. Presses inside it do not reach page-wide close handlers.
 */
export function Anchored(
  props: {
    anchor: () => Element | null | undefined;
    children: JSX.Element;
    class?: string;
    role?: "menu" | "dialog" | "listbox";
  } & Omit<JSX.HTMLAttributes<HTMLDivElement>, "ref" | "role" | "class">,
) {
  const [own, rest] = splitProps(props, ["anchor", "children", "class", "role"]);
  return (
    <Portal>
      <div
        {...rest}
        class={own.class}
        role={own.role}
        onPointerDown={(event) => event.stopPropagation()}
        ref={(element) =>
          requestAnimationFrame(() => {
            const anchor = own.anchor();
            if (anchor) placeBeside(element, anchor);
          })
        }
      >
        {own.children}
      </div>
    </Portal>
  );
}
