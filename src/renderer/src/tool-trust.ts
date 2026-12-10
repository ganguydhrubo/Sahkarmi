/**
 * Tool steps open or closed by default, per coworker (A5): closed once the owner trusts the
 * coworker (no step opened in its last 10 tasks), open again while the owner keeps opening them.
 */
const KEY = "sahkarmi.toolTrust";
const WINDOW = 10;

type Counts = Record<string, number[]>;

function read(): Counts {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return value && typeof value === "object" ? (value as Counts) : {};
  } catch {
    return {};
  }
}

function write(counts: Counts): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(counts));
  } catch {
    // Private mode or full storage: the default simply stays closed.
  }
}

/** A new task began for this coworker. */
export function noteToolTurn(botId: string): void {
  const counts = read();
  counts[botId] = [...(counts[botId] ?? []), 0].slice(-WINDOW);
  write(counts);
}

/** The owner opened a tool step of this coworker. */
export function noteToolOpened(botId: string): void {
  const counts = read();
  const list = counts[botId]?.length ? [...(counts[botId] ?? [])] : [0];
  list[list.length - 1] = (list.at(-1) ?? 0) + 1;
  counts[botId] = list;
  write(counts);
}

/** Open tool steps by default: the owner opened one in this coworker's last 10 tasks. */
export function toolsOpenByDefault(botId: string | undefined): boolean {
  if (!botId) return false;
  return (read()[botId] ?? []).some((count) => count > 0);
}
