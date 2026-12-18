import { For, onCleanup, onMount, Show } from "solid-js";

export type PlusMenuItem = {
  label: string;
  icon: "file" | "side" | "clock" | "ai" | "team";
  run: () => void;
  disabled?: boolean;
  /** Shown as on (e.g. the AI choices row is open). */
  pressed?: boolean;
};

const ICONS: Record<PlusMenuItem["icon"], string> = {
  file: "M6 3h5l4 4v10H6zM11 3v4h4",
  side: "M4 5h12v8H9l-4 3v-3H4z",
  clock: "M10 4a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM10 7v3l2 2",
  ai: "M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6z",
  team: "M7 9a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5zM13.5 9.5a2 2 0 1 0 0-4M3 16c0-2.5 1.8-4 4-4s4 1.5 4 4M12.5 12c2 0 4 1.2 4 4",
};

/**
 * The + menu by the message box (design D114 "More options"): a small menu anchored to the +
 * button, opening upward. Esc or a click outside closes it and focus goes back to +; arrow keys
 * move between items.
 */
export function PlusMenu(props: { items: PlusMenuItem[]; hint: string; onClose: () => void }) {
  let menu: HTMLDivElement | undefined;
  const buttons = () => [
    ...(menu?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []),
  ];
  onMount(() => {
    buttons()[0]?.focus();
    const outside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && menu?.contains(target)) return;
      if ((target as Element | null)?.closest?.(".plus-anchor")) return;
      props.onClose();
    };
    document.addEventListener("pointerdown", outside, true);
    onCleanup(() => document.removeEventListener("pointerdown", outside, true));
  });
  return (
    <div
      class="plus-menu"
      role="menu"
      ref={menu}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          props.onClose();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const list = buttons();
        const at = list.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "ArrowDown" ? at + 1 : at - 1;
        list[(next + list.length) % list.length]?.focus();
      }}
    >
      <For each={props.items}>
        {(item) => (
          <button
            type="button"
            role="menuitem"
            class="plus-menu-item own-look"
            classList={{ "plus-menu-item-on": Boolean(item.pressed) }}
            disabled={item.disabled}
            onClick={() => {
              props.onClose();
              item.run();
            }}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20">
              <path d={ICONS[item.icon]} />
            </svg>
            <span>{item.label}</span>
            <Show when={item.pressed}>
              <span class="plus-menu-check" aria-hidden="true">
                ✓
              </span>
            </Show>
          </button>
        )}
      </For>
      <p class="plus-menu-hint">{props.hint}</p>
    </div>
  );
}
