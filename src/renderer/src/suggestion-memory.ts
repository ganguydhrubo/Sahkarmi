import type { Suggestion } from "../../backend/suggest/matcher";

/**
 * What the person did with each suggestion, kept on this PC only (C0b points 6 and 7). It decides
 * what is not shown again: a thing put off, a thing passed over again and again, and a whole kind
 * the person never takes up.
 */
interface Row {
  kind: string;
  shown: number;
  taken: number;
  closed: number;
  /** When it was last closed, or last shown without an answer. */
  at: number;
}

const KEY = "sahkarmi:suggest-memory";
/** The older store: ids with the time of "Not now". Still read, so nothing put off comes back. */
const OLD_KEY = "sahkarmi:suggest-muted";
const REST_MS = 30 * 24 * 60 * 60 * 1000;
/** Shown this often without a press: it is not wanted. */
const PASSED_OVER = 4;
/** This many closes of one kind, and never one taken up. */
const KIND_CLOSED = 4;

function read<T>(key: string): Record<string, T> {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" ? (value as Record<string, T>) : {};
  } catch {
    return {};
  }
}

export function noteSuggestion(
  found: Pick<Suggestion, "id" | "kind">,
  what: "shown" | "taken" | "closed",
  now = Date.now(),
): void {
  const rows = read<Row>(KEY);
  const row = rows[found.id] ?? { kind: found.kind, shown: 0, taken: 0, closed: 0, at: now };
  rows[found.id] = { ...row, kind: found.kind, [what]: row[what] + 1, at: now };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(rows));
  } catch {
    // Without storage it may show again next time.
  }
}

/** Not shown for 30 days: what was closed, and what was passed over four times. */
export function mutedSuggestions(now = Date.now()): string[] {
  const old = Object.entries(read<number>(OLD_KEY)).filter(([, at]) => now - Number(at) < REST_MS);
  const rows = Object.entries(read<Row>(KEY)).filter(
    ([, row]) =>
      now - row.at < REST_MS &&
      // Closed twice stays closed, also when it was taken once before.
      (row.closed > row.taken || row.closed >= 2 || (row.taken === 0 && row.shown >= PASSED_OVER)),
  );
  return [...new Set([...old, ...rows].map(([id]) => id))];
}

/** Kinds (ready coworkers, skill packs…) closed again and again and never taken up. */
export function mutedKinds(now = Date.now()): string[] {
  const sums = new Map<string, { taken: number; closed: number }>();
  for (const row of Object.values(read<Row>(KEY))) {
    const sum = sums.get(row.kind) ?? { taken: 0, closed: 0 };
    sum.taken += row.taken;
    if (now - row.at < REST_MS) sum.closed += row.closed;
    sums.set(row.kind, sum);
  }
  return [...sums]
    .filter(([, sum]) => sum.taken === 0 && sum.closed >= KIND_CLOSED)
    .map(([k]) => k);
}
