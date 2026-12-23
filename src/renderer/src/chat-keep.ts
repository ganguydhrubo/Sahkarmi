/** Chats kept in full: the open one and the few opened before it (A16 point 11). */
export const FULL_CHATS = 4;
/** The others keep this many last lines, for the list and the office; opening one reads it again. */
export const TAIL_LINES = 12;

/** The open chat first, then the ones before it; a chat appears once. */
export function noteOpened(recent: readonly string[], botId: string): string[] {
  return [botId, ...recent.filter((id) => id !== botId)].slice(0, FULL_CHATS);
}

/** Chats that may shrink to their last lines: not recent, not at work, and longer than that. */
export function chatsToShorten(
  lengths: Record<string, number>,
  recent: readonly string[],
  working: (botId: string) => boolean,
): string[] {
  return Object.keys(lengths).filter(
    (botId) => (lengths[botId] ?? 0) > TAIL_LINES && !recent.includes(botId) && !working(botId),
  );
}
