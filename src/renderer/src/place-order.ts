import { createSignal } from "solid-js";
import type { CenterView } from "./components/Sidebar";
import { hubOf } from "./hubs";

/**
 * P2-6: the Simple rail's order follows use. The places opened most in the last 14 days move
 * up; pinned places keep their own spot. Nothing moves until there are 14 days of use, and the
 * order is worked out once when the app opens, so a button never jumps under the pointer.
 * Everything stays on this PC (localStorage), and the owner can switch it off in Settings.
 */

/** The rail's places, in their usual order. */
export const RAIL_PLACES = [
  "home",
  "coworkers",
  "work",
  "approvals",
  "automate",
  "insights",
  "connections",
  "library",
] as const;
export type RailPlace = (typeof RAIL_PLACES)[number];

/** Days of use counted, and the days needed before the order may change. */
export const USE_DAYS = 14;

const USE_KEY = "sahkarmi:place-use";
const PIN_KEY = "sahkarmi:pinned-places";
const BY_USE_KEY = "sahkarmi:rail-by-use";
const DAY_MS = 86_400_000;

export interface PlaceUse {
  /** The first day anything was counted (YYYY-MM-DD). */
  since: string;
  /** Opens per place, per day; days older than USE_DAYS are dropped. */
  days: Record<string, Partial<Record<RailPlace, number>>>;
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ordering by use is a convenience; the usual order still works.
  }
}

const isPlace = (value: unknown): value is RailPlace => RAIL_PLACES.includes(value as RailPlace);
const dayOf = (now: Date) => now.toISOString().slice(0, 10);

export function readPlaceUse(): PlaceUse | null {
  try {
    const parsed = JSON.parse(read(USE_KEY) ?? "null") as PlaceUse | null;
    return parsed && typeof parsed.since === "string" && typeof parsed.days === "object"
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/** The rail place a screen belongs to, or null for screens outside the rail (Settings, Search). */
export function placeOf(view: CenterView): RailPlace | null {
  if (view === "home" || view === "approvals" || view === "connections") return view;
  if (view === "coworker") return "coworkers";
  const hub = hubOf(view);
  return hub && isPlace(hub) ? hub : null;
}

/** Counts one open of a place today. */
export function recordPlaceUse(place: RailPlace, now = new Date()): void {
  const today = dayOf(now);
  const record = readPlaceUse() ?? { since: today, days: {} };
  const oldest = dayOf(new Date(now.getTime() - (USE_DAYS - 1) * DAY_MS));
  const days: PlaceUse["days"] = {};
  for (const [day, counts] of Object.entries(record.days)) if (day >= oldest) days[day] = counts;
  const counts = days[today] ?? {};
  counts[place] = (counts[place] ?? 0) + 1;
  days[today] = counts;
  write(USE_KEY, JSON.stringify({ since: record.since, days }));
}

/**
 * The rail's order: pinned places in their usual spots, the others filling the remaining spots
 * by how often they were opened in the last 14 days (ties keep the usual order). The usual
 * order until there are 14 days of use.
 */
export function orderPlaces(
  use: PlaceUse | null,
  pinned: readonly RailPlace[],
  now = new Date(),
): RailPlace[] {
  const usual = [...RAIL_PLACES];
  if (!use || now.getTime() - Date.parse(use.since) < USE_DAYS * DAY_MS) return usual;
  const oldest = dayOf(new Date(now.getTime() - (USE_DAYS - 1) * DAY_MS));
  const count = (place: RailPlace) =>
    Object.entries(use.days).reduce(
      (sum, [day, counts]) => (day >= oldest ? sum + (counts[place] ?? 0) : sum),
      0,
    );
  const free = usual
    .filter((place) => !pinned.includes(place))
    .sort((a, b) => count(b) - count(a) || usual.indexOf(a) - usual.indexOf(b));
  return usual.map((place) => (pinned.includes(place) ? place : (free.shift() ?? place)));
}

function readPinned(): RailPlace[] {
  try {
    const parsed: unknown = JSON.parse(read(PIN_KEY) ?? '["home"]');
    return Array.isArray(parsed) ? parsed.filter(isPlace) : ["home"];
  } catch {
    return ["home"];
  }
}

/**
 * Off unless the owner switched it on: a place never moves by itself (design ticket 09).
 * An explicit "on" from before keeps working.
 */
const [railByUse, setRailByUseSignal] = createSignal(read(BY_USE_KEY) === "on");
const [pinnedPlaces, setPinnedSignal] = createSignal<RailPlace[]>(readPinned());
/** The use counted up to this app start: the order does not shift while the app is open. */
const useAtStart = readPlaceUse();

export { pinnedPlaces, railByUse };

export function setRailByUse(on: boolean): void {
  setRailByUseSignal(on);
  write(BY_USE_KEY, on ? "on" : "off");
}

export function togglePinnedPlace(place: RailPlace): void {
  const next = pinnedPlaces().includes(place)
    ? pinnedPlaces().filter((entry) => entry !== place)
    : [...pinnedPlaces(), place];
  setPinnedSignal(next);
  write(PIN_KEY, JSON.stringify(next));
}

/** The four main places of the simple menu; the rest are in All features and Ctrl+K. */
export const MAIN_PLACES: readonly RailPlace[] = ["home", "coworkers", "work", "automate"];
const MENU_KEY = "sahkarmi:menu-style";
export type MenuStyle = "simple" | "full";
const [menuStyle, setMenuStyleSignal] = createSignal<MenuStyle>(
  read(MENU_KEY) === "full" ? "full" : "simple",
);

export { menuStyle };

export function setMenuStyle(style: MenuStyle): void {
  setMenuStyleSignal(style);
  write(MENU_KEY, style);
}

/**
 * The rail order to draw now. The open column has room for every place, two in a row (A14 row 2);
 * the menu style is for the slim rail. There, the simple menu keeps the four main places, any place the owner
 * pinned (in its spot) and Approvals; the rail shows Approvals only while something waits.
 */
export function railOrder(column = false): RailPlace[] {
  const order = railByUse() ? orderPlaces(useAtStart, pinnedPlaces()) : [...RAIL_PLACES];
  if (column || menuStyle() === "full") return order;
  return order.filter(
    (place) =>
      MAIN_PLACES.includes(place) || pinnedPlaces().includes(place) || place === "approvals",
  );
}
