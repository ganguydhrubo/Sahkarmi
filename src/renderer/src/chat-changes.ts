/** One change to a chat, waiting for the next frame. */
export interface ChatChange {
  botId: string;
  revision: number;
  apply: () => void;
  /** The whole chat again, not a few words more. */
  whole?: boolean;
}

/**
 * Which waiting changes this frame takes (A7). Words that come in run together, but a whole chat
 * is work: when twelve coworkers start at once, one of them goes in per frame, the open chat
 * always first, so the window answers in between. What follows a waiting chat waits with it.
 */
export function chatChangesFor(
  waiting: readonly ChatChange[],
  shownBotId: string | null | undefined,
): { now: ChatChange[]; later: ChatChange[] } {
  const now: ChatChange[] = [];
  const later: ChatChange[] = [];
  const held = new Set<string>();
  let room = !waiting.some((change) => change.whole && change.botId === shownBotId);
  for (const change of waiting) {
    const open = change.botId === shownBotId;
    if (!open && (held.has(change.botId) || (change.whole && !room))) {
      held.add(change.botId);
      later.push(change);
      continue;
    }
    if (change.whole && !open) room = false;
    now.push(change);
  }
  return { now, later };
}
