import type { BotProfile } from "../../data";
import { errorText } from "../../failure-note";

/**
 * Keeps the coworkers whose name, job or last message contain the search text. Case and
 * surrounding spaces are ignored; an empty search keeps everyone. Order is unchanged.
 */
export function searchCoworkers(bots: BotProfile[], search: string): BotProfile[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return bots;
  return bots.filter((bot) =>
    [bot.name, bot.role, bot.preview].join(" ").toLowerCase().includes(needle),
  );
}

/** Keeps a value inside [low, high]; the low edge wins when the range is empty. */
function within(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(value, high));
}

/** Where the coworker actions menu may sit so it stays inside the window. */
export function menuPosition(x: number, y: number): { x: number; y: number } {
  return {
    x: within(x, 8, window.innerWidth - 190),
    y: within(y, 8, window.innerHeight - 116),
  };
}

/** The text of an error or thrown value, for showing to the owner. */
export function reasonText(error: unknown): string {
  return errorText(error);
}
