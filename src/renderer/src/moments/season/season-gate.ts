import { seasonPhaseFor } from "./calendar";

const MAX_TIMEOUT_MS = 2_147_483_647;

/** The next local calendar or lighting boundary; null once this one-off season is over. */
export function nextSeasonCheck(now: Date): number | null {
  const time = now.getTime();
  if (!Number.isFinite(time)) return null;
  const launch = new Date(2026, 11, 19).getTime();
  const end = new Date(2027, 0, 5).getTime();
  if (time >= end) return null;
  if (time < launch) return Math.min(launch - time, MAX_TIMEOUT_MS);
  if (!seasonPhaseFor(now)) return null;

  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const next = [
    new Date(year, month, day + 1).getTime(),
    new Date(year, month, day, 6).getTime(),
    new Date(year, month, day, 17).getTime(),
  ].filter((boundary) => boundary > time);
  return Math.min(...next) - time;
}
