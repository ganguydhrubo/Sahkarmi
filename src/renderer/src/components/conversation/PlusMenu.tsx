import { For } from "solid-js";
import { LineIcon, MenuItem, MenuNote, MenuSurface } from "../ui/Menu";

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
 * The + menu by the message box (design D114 "More options"), built on the shared surface:
 * anchored to +, opening upward; Esc or a press outside closes it and focus goes back to +.
 */
export function PlusMenu(props: {
  items: PlusMenuItem[];
  hint: string;
  onClose: () => void;
  keep?: () => Element | null | undefined;
}) {
  return (
    <MenuSurface class="plus-menu" onClose={props.onClose} keep={props.keep}>
      <For each={props.items}>
        {(item) => (
          <MenuItem
            label={item.label}
            icon={<LineIcon d={ICONS[item.icon]} />}
            checked={item.pressed}
            disabled={item.disabled}
            onSelect={() => {
              props.onClose();
              item.run();
            }}
          />
        )}
      </For>
      <MenuNote>{props.hint}</MenuNote>
    </MenuSurface>
  );
}
