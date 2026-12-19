/**
 * The left menu's places (Home, Coworkers, Work, …) follow the room (owner, 19 Dec): when the
 * team list cannot show the whole team, or at least eight rows, with the places as a list, the
 * places become one row of icons. They come back as a list only when there is clear room again
 * (two rows to spare), so the menu never flips while someone scrolls or adds one coworker.
 */
export const RAIL_ROWS_WANTED = 8;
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
}

export function railPlacesCompact(room: RailRoom): boolean {
  if (room.windowHeight <= RAIL_SHORT_WINDOW) return true;
  if (room.rowHeight <= 0 || room.listHeight <= 0) return room.compact;
  const wanted = Math.min(room.coworkers, RAIL_ROWS_WANTED);
  if (wanted === 0) return false;
  // Rows the list would show with the places as a list.
  const rowsAsList = (room.listHeight - (room.compact ? room.listExtra : 0)) / room.rowHeight;
  return room.compact ? rowsAsList < wanted + SPARE_ROWS : rowsAsList < wanted;
}
