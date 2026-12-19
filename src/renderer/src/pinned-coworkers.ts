import { createSignal } from "solid-js";

/**
 * Coworkers pinned to the top of My team, kept on this computer. One list for the rail's
 * "Pin to top" and the Coworkers page's pin, so the two always agree.
 */
const PINNED_KEY = "sahkarmi:pinned-coworkers";

function readPinned(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(PINNED_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

const [pinned, setPinned] = createSignal<string[]>(readPinned());

export const pinnedCoworkers = pinned;

export function togglePinnedCoworker(botId: string): void {
  const next = pinned().includes(botId)
    ? pinned().filter((id) => id !== botId)
    : [...pinned(), botId];
  setPinned(next);
  try {
    window.localStorage.setItem(PINNED_KEY, JSON.stringify(next));
  } catch {
    // The order still holds until Sahkarmi closes.
  }
}
