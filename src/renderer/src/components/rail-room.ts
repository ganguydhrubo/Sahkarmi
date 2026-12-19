/**
 * The left menu's places (Home, Coworkers, Work, …) follow the room (owner, 19 Dec): they become
 * one row of icons when the team has nine or more coworkers, or when the team list cannot show
 * the whole team (up to eight rows) with the places as a list. They come back as a list only
 * when there is clear room again (two rows to spare), so the menu never flips while someone
 * scrolls or adds one coworker. A person's own pin ("Show menu as icons" / "as a list") wins.
 */
export const RAIL_ROWS_WANTED = 8;
/** From this many coworkers the places are icons. */
export const RAIL_TEAM_FOLD = 9;
const SPARE_ROWS = 2;
/** At this window height or less the places are always icons (the old fixed rule). */
export const RAIL_SHORT_WINDOW = 780;

export interface RailRoom {
  /** The team list's visible height now, in px. */
  listHeight: number;
  /** One coworker row, in px. */
  rowHeight: number;
  coworkers: number;
  /** The places are icons now. */
  compact: boolean;
  /** How much taller the places are as a list than as icons, in px. */
  listExtra: number;
  windowHeight: number;
  /** The person's pin from the team's ⋯ menu; it wins over the room. */
  pinned?: "icons" | "list" | null;
}

export function railPlacesCompact(room: RailRoom): boolean {
  if (room.pinned === "icons") return true;
  if (room.pinned === "list") return false;
  if (room.windowHeight <= RAIL_SHORT_WINDOW) return true;
  if (room.coworkers >= RAIL_TEAM_FOLD) return true;
  if (room.rowHeight <= 0 || room.listHeight <= 0) return room.compact;
  const wanted = Math.min(room.coworkers, RAIL_ROWS_WANTED);
  if (wanted === 0) return false;
  // Rows the list would show with the places as a list.
  const rowsAsList = (room.listHeight - (room.compact ? room.listExtra : 0)) / room.rowHeight;
  return room.compact ? rowsAsList < wanted + SPARE_ROWS : rowsAsList < wanted;
}
