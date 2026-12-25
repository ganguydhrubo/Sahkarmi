/** Small line icons used by the coworker sidebar and the navigation rail. */

/** Magnifier: a lens with its handle pointing down and to the right. */
export function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="size-4 fill-none stroke-current"
      stroke-width="1.6"
      stroke-linecap="round"
    >
      <circle cx="8.7" cy="8.7" r="5.1" />
      <path d="m12.5 12.5 4 4" />
    </svg>
  );
}

/** A plus sign. */
export function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="size-[18px] fill-none stroke-current"
      stroke-width="1.5"
      stroke-linecap="round"
    >
      <path d="M10 4.6v10.8M4.6 10h10.8" />
    </svg>
  );
}

/** A panel: a rounded frame split by a line close to its left edge. */
export function SidebarToggleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="sidebar-toggle-icon">
      <rect x="2.9" y="3.6" width="14.2" height="12.8" rx="2.6" />
      <path d="M7.4 3.9v12.2" />
    </svg>
  );
}

/** A pencil leaning to the right. */
export function EditIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="bot-context-icon size-4 fill-none stroke-current"
      stroke-width="1.4"
    >
      <path d="M13 3.8a1.5 1.5 0 0 1 2.1 0l1.1 1.1a1.5 1.5 0 0 1 0 2.1l-8.6 8.6-3.7 1 1-3.7Z" />
      <path d="m11.6 5.3 3.1 3.1" />
    </svg>
  );
}

/** A bin with its lid and handle, and two lines down the body. */
export function DeleteIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="bot-context-icon size-4 fill-none stroke-current"
      stroke-width="1.35"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M3.9 5.7h12.2M8.1 5.7V4.3c0-.5.4-.9.9-.9h2c.5 0 .9.4.9.9v1.4" />
      <path d="m5.5 5.7.8 10a1.3 1.3 0 0 0 1.3 1.2h4.8a1.3 1.3 0 0 0 1.3-1.2l.8-10" />
      <path d="M8.5 8.7v5.2M11.5 8.7v5.2" />
    </svg>
  );
}

/** A shield holding a tick. */
export function ApprovalsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M10 2.9 4.3 5.1v4.5c0 3.3 2.3 6 5.7 7.5 3.4-1.5 5.7-4.2 5.7-7.5V5.1Z" />
      <path d="m7.4 10.1 1.9 1.9 3.4-3.6" />
    </svg>
  );
}

/** A bar chart: four bars of different heights on a base line. */
export function UsageIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
      <path d="M3 16.4h14M5.6 13.8v-3.2M8.6 13.8V6.2M11.6 13.8V9.1M14.6 13.8V4.4" />
    </svg>
  );
}

/** A menu icon in the same size and stroke as the others (every item has one). */
export function MenuGlyph(props: { d: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="bot-context-icon size-4 fill-none stroke-current"
      stroke-width="1.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={props.d} />
    </svg>
  );
}

export const MENU_GLYPHS = {
  pin: "M12 3l5 5-3 1-3 3 .5 3.5L4 8.5 7.5 9l3-3z M7.5 12.5 3 17",
  unread: "M3 6h14v9H3z M3 6l7 5 7-5 M16 4.5a1.5 1.5 0 1 0 0 .01",
  mute: "M4 8h3l4-3v10l-4-3H4z M14 8l4 4 M18 8l-4 4",
  unmute: "M4 8h3l4-3v10l-4-3H4z M14 7.5a3.5 3.5 0 0 1 0 5",
  folder: "M3 6h5l2 2h7v8H3z",
  chat: "M4 4.5h12v8.5H9.5l-3.5 3v-3H4z",
  share: "M10 12.5V3.5 M6.5 7 10 3.5 13.5 7 M4 11.5v5h12v-5",
  up: "M10 16V4.5 M5.5 9 10 4.5 14.5 9",
  down: "M10 4v11.5 M5.5 11 10 15.5 14.5 11",
  newFolder: "M3 6h5l2 2h7v8H3z M10 10v4 M8 12h4",
  rename: "M4 16l1-3.7L13 4.3l2.7 2.7L7.7 15z",
  moveOut: "M3 9V6h5l2 2h7v8H9 M8 12.5H2.5 M5 10l-2.5 2.5L5 15",
  // An eraser: only the chat is emptied. The bin stays for "Delete coworker" alone.
  clear:
    "M8.2 16h7.8 M3.9 11.9l7.2-7.2a1.4 1.4 0 0 1 2 0l2.7 2.7a1.4 1.4 0 0 1 0 2L9.2 16H6.6l-2.7-2.7a1 1 0 0 1 0-1.4 M7.6 8.2l4.7 4.7",
};
