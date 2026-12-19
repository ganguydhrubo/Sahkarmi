import { type JSX, onCleanup, onMount, Show, splitProps } from "solid-js";
import { Portal } from "solid-js/web";
import "../../surfaces.css";
import { placeBeside, refocusOpener } from "./floating";

/**
 * The one floating surface of the app (owner, 18 Dec: "he must not find the next ugly pop-up").
 * Every menu, popover and small picker is built from these parts and the `.sk-*` rules in
 * surfaces.css: one radius, border, shadow, padding, 36 px rows, 18 px icons, hover tint,
 * keyboard-only focus ring, section label, separator and grey footnote, a 120 ms open.
 * The surface closes on Esc and on a press outside it (or outside `keep`, e.g. its button),
 * and arrow keys move between its rows.
 */
export function MenuSurface(
  props: {
    onClose: () => void;
    /** Presses inside this element do not close the surface (its own button). */
    keep?: () => Element | null | undefined;
    role?: "menu" | "dialog" | "listbox";
    label?: string;
    class?: string;
    style?: JSX.CSSProperties | Record<string, string>;
    /** Focus the first row when opened (keyboard opening). */
    focusFirst?: boolean;
    children: JSX.Element;
    ref?: (element: HTMLDivElement) => void;
    /** Drawn at the end of the page, fixed beside this element, so no scrolling box cuts it. */
    anchor?: () => Element | null | undefined;
  } & Omit<JSX.HTMLAttributes<HTMLDivElement>, "style" | "ref" | "role">,
) {
  const [own, rest] = splitProps(props, [
    "onClose",
    "keep",
    "role",
    "label",
    "class",
    "style",
    "focusFirst",
    "children",
    "ref",
    "anchor",
  ]);
  let surface: HTMLDivElement | undefined;
  const rows = () => [
    ...(surface?.querySelectorAll<HTMLElement>(
      ".sk-item:not(:disabled), .sk-switch button:not(:disabled)",
    ) ?? []),
  ];
  onMount(() => {
    const anchor = own.anchor?.();
    if (surface && anchor) placeBeside(surface, anchor);
    if (own.focusFirst !== false) rows()[0]?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || surface?.contains(target) || own.keep?.()?.contains(target)) return;
      own.onClose();
    };
    const scroll = (event: Event) => {
      if (!surface?.contains(event.target as Node)) own.onClose();
    };
    document.addEventListener("pointerdown", outside, true);
    if (own.anchor) document.addEventListener("scroll", scroll, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", scroll, true);
    });
  });
  const view = () => (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role comes from props (menu, dialog or listbox)
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role comes from props, so it carries a label
    <div
      {...rest}
      ref={(element) => {
        surface = element;
        own.ref?.(element);
      }}
      class={`sk-surface${own.class ? ` ${own.class}` : ""}`}
      style={own.style as JSX.CSSProperties}
      role={own.role ?? "menu"}
      aria-label={own.label}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          own.onClose();
          refocusOpener(own.keep);
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        const list = rows();
        if (!list.length) return;
        event.preventDefault();
        const at = list.indexOf(document.activeElement as HTMLElement);
        const next = event.key === "ArrowDown" ? at + 1 : at - 1;
        list[(next + list.length) % list.length]?.focus();
      }}
    >
      {own.children}
    </div>
  );
  return own.anchor ? <Portal>{view()}</Portal> : view();
}

/** One row: an icon, a label and an optional short second line. */
export function MenuItem(props: {
  label: string;
  detail?: string;
  icon?: JSX.Element;
  onSelect: () => void;
  disabled?: boolean;
  /** Shown as chosen (a tick at the end). */
  checked?: boolean;
  danger?: boolean;
  role?: "menuitem" | "menuitemradio" | "option";
}) {
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-checked is set only for menuitemradio
    <button
      type="button"
      role={props.role ?? "menuitem"}
      class="sk-item own-look"
      classList={{ "sk-item-danger": Boolean(props.danger), "sk-item-on": Boolean(props.checked) }}
      aria-checked={props.role === "menuitemradio" ? Boolean(props.checked) : undefined}
      disabled={props.disabled}
      onClick={() => props.onSelect()}
    >
      <Show when={props.icon}>
        <span class="sk-icon" aria-hidden="true">
          {props.icon}
        </span>
      </Show>
      <span class="sk-text">
        <span class="sk-label">{props.label}</span>
        <Show when={props.detail}>
          <span class="sk-detail">{props.detail}</span>
        </Show>
      </span>
      <Show when={props.checked}>
        <span class="sk-check" aria-hidden="true">
          ✓
        </span>
      </Show>
    </button>
  );
}

/** A small section label above a group of rows. */
export function MenuLabel(props: { children: JSX.Element }) {
  return <div class="sk-section">{props.children}</div>;
}

export function MenuSeparator() {
  return <hr class="sk-sep" />;
}

/** One grey line at the bottom of a surface. */
export function MenuNote(props: { children: JSX.Element; role?: "status" }) {
  return (
    <p class="sk-note" role={props.role}>
      {props.children}
    </p>
  );
}

/** A small two-part (or more) switch at the top of a surface. */
export function MenuSwitch<T>(props: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div class="sk-switch" role="radiogroup" aria-label={props.label}>
      {props.options.map((option) => (
        // biome-ignore lint/a11y/useSemanticElements: a segmented switch, styled as two buttons
        <button
          type="button"
          role="radio"
          class="own-look"
          aria-checked={option.value === props.value}
          classList={{ "sk-switch-on": option.value === props.value }}
          onClick={() => props.onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Line icons for rows, drawn the same way everywhere (20 px box, 1.6 stroke). */
export function LineIcon(props: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d={props.d} />
    </svg>
  );
}
