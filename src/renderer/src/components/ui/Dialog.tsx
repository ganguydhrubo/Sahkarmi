import { createUniqueId, type JSX, onCleanup, onMount, Show } from "solid-js";
import { Dynamic, Portal } from "solid-js/web";
import { t } from "../../i18n";
import "../../surfaces.css";
import "./dialog.css";

const FOCUSABLE =
  'a[href],button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';

/** Elements Tab can reach inside `root`, in order (hidden ones left out). */
export function focusables(root: Element | null | undefined): HTMLElement[] {
  if (!root) return [];
  // jsdom lays nothing out; there every element counts as shown.
  const laidOut = document.documentElement.getClientRects().length > 0;
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => !laidOut || element.getClientRects().length > 0,
  );
}

/** Keeps Tab and Shift+Tab inside `root`. Returns true when it moved focus. */
export function trapTab(event: KeyboardEvent, root: Element | null | undefined): boolean {
  if (event.key !== "Tab") return false;
  const list = focusables(root);
  if (!list.length) {
    event.preventDefault();
    return true;
  }
  const at = list.indexOf(document.activeElement as HTMLElement);
  let next: HTMLElement | undefined;
  if (at === -1) next = event.shiftKey ? list.at(-1) : list[0];
  else if (!event.shiftKey && at === list.length - 1) next = list[0];
  else if (event.shiftKey && at === 0) next = list.at(-1);
  if (!next) return false;
  event.preventDefault();
  next.focus();
  return true;
}

/** Puts focus back on `element` (the opener) if it is still on the page, else on `fallback`. */
export function refocus(element: Element | null, fallback?: () => HTMLElement | null | undefined) {
  if (element instanceof HTMLElement && element.isConnected && element !== document.body) {
    element.focus({ preventScroll: true });
    // A button that became disabled cannot take focus; then the fallback does.
    if (document.activeElement === element) return;
  }
  fallback?.()?.focus({ preventScroll: true });
}

/** Open dialogs, newest last: only the newest one answers Esc and Tab. */
const stack: HTMLElement[] = [];

export interface DialogProps {
  title: JSX.Element;
  /** One short grey line under the title. */
  subtitle?: JSX.Element;
  /** A small mark before the title (an avatar or an emoji). */
  icon?: JSX.Element;
  onClose: () => void;
  children: JSX.Element;
  /** The buttons at the bottom right: Cancel first, then the main one. */
  foot?: JSX.Element;
  /** Extra class on the box (keeps each dialog's own inner styles). */
  class?: string;
  size?: "sm" | "md" | "lg" | "xl";
  role?: "dialog" | "alertdialog";
  /** A press outside does not close it (it waits for an answer). */
  stay?: boolean;
  /** Busy: Esc, × and a press outside do nothing. */
  locked?: boolean;
  /** Render where it is written (keeps a page's scoped styles) instead of at the end of body. */
  inPlace?: boolean;
  /** false: no backdrop and no portal; the caller places it (a coach mark, a corner card). */
  modal?: boolean;
  style?: JSX.CSSProperties;
  describedBy?: string;
  /** The title's id, when other code points at it. */
  titleId?: string;
  /** Extra class on the backdrop. */
  backdropClass?: string;
  /** The box is a form; Enter in a field submits. */
  onSubmit?: (event: SubmitEvent) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  /** Where focus goes on close when the opener has left the page. */
  returnFocus?: () => HTMLElement | null | undefined;
  ref?: (element: HTMLElement) => void;
}

/**
 * The one dialog of the app: a head (title, optional subtitle, × at the top right), a body that
 * scrolls inside itself and a foot with Cancel then the main button. Esc closes it, Tab stays
 * inside, focus goes back to whatever opened it, and it never grows past the window.
 */
export function Dialog(props: DialogProps) {
  const id = createUniqueId();
  const opener = document.activeElement;
  let box: HTMLElement | undefined;
  const close = () => {
    if (!props.locked) props.onClose();
  };
  const top = () => stack.at(-1) === box;

  onMount(() => {
    if (!box) return;
    stack.push(box);
    const first =
      box.querySelector<HTMLElement>("[data-autofocus],[autofocus]") ??
      focusables(box.querySelector(".dlg-body"))[0] ??
      focusables(box.querySelector(".dlg-foot"))[0] ??
      box.querySelector<HTMLElement>(".dlg-x");
    if (!box.contains(document.activeElement)) (first ?? box).focus({ preventScroll: true });
    // Everything may be disabled at first (busy); then the box itself holds focus.
    if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
    // Keys pressed while focus sits outside (on the page body) still belong to the top dialog.
    const onKey = (event: KeyboardEvent) => {
      if (!top() || event.defaultPrevented || box?.contains(event.target as Node)) return;
      if (props.modal === false && event.key !== "Escape") return;
      if (event.key === "Escape") {
        if (props.modal === false && !box?.contains(document.activeElement)) return;
        event.preventDefault();
        close();
      } else if (event.key === "Tab") trapTab(event, box);
    };
    document.addEventListener("keydown", onKey);
    onCleanup(() => document.removeEventListener("keydown", onKey));
  });
  onCleanup(() => {
    const at = stack.indexOf(box as HTMLElement);
    if (at >= 0) stack.splice(at, 1);
    if (!box || box.contains(document.activeElement) || document.activeElement === document.body)
      refocus(opener, props.returnFocus);
  });

  const frame = () => (
    <Dynamic
      component={props.onSubmit ? "form" : "section"}
      ref={(element: HTMLElement) => {
        box = element;
        props.ref?.(element);
      }}
      class={`dlg dlg-${props.size ?? "md"}${props.class ? ` ${props.class}` : ""}`}
      role={props.role ?? "dialog"}
      aria-modal={props.modal === false ? "false" : "true"}
      aria-labelledby={props.titleId ?? `${id}-t`}
      aria-describedby={props.describedBy}
      tabIndex={-1}
      style={props.style}
      onSubmit={props.onSubmit}
      onKeyDown={(event: KeyboardEvent) => {
        props.onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        } else if (trapTab(event, box)) event.stopPropagation();
      }}
    >
      <header class="dlg-head">
        <Show when={props.icon}>
          <span class="dlg-icon">{props.icon}</span>
        </Show>
        <div class="dlg-titles">
          <h2 class="dlg-title" id={props.titleId ?? `${id}-t`}>
            {props.title}
          </h2>
          <Show when={props.subtitle}>
            <p class="dlg-sub">{props.subtitle}</p>
          </Show>
        </div>
        <button
          type="button"
          class="dlg-x own-look"
          aria-label={t("close")}
          title={t("close")}
          disabled={props.locked}
          onClick={close}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>
      <div class="dlg-body">{props.children}</div>
      <Show when={props.foot}>
        <footer class="dlg-foot">{props.foot}</footer>
      </Show>
    </Dynamic>
  );

  if (props.modal === false) return frame();
  const backdrop = () => (
    <div
      class={`dlg-backdrop${props.backdropClass ? ` ${props.backdropClass}` : ""}`}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !props.stay) close();
      }}
    >
      {frame()}
    </div>
  );
  return props.inPlace ? backdrop() : <Portal>{backdrop()}</Portal>;
}
