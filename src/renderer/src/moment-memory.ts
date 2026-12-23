import type { TurnErrorReason } from "../../shared/turn-failure";
import { requestKey } from "./request-key";

/**
 * Two things this PC remembers to help at the right moment (C0, C0c point 3): what set a failed
 * task right the last time, and at which site a job usually stops. No words of the owner are
 * kept beyond the first five of a request; nothing leaves the PC.
 */
export type FixAction = "again" | "other-ai" | "new-chat" | "connect";
type Fixes = Record<string, Partial<Record<FixAction, { ok: number; bad: number }>>>;
type Stops = Record<string, { site: string; url: string; days: string[] }>;

const FIXES = "sahkarmi.what-fixed-it";
const STOPS = "sahkarmi.where-it-stops";
/** Jobs remembered; the oldest go first. */
const STOPS_KEPT = 60;

function read<T extends object>(key: string): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    return (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as T;
  } catch {
    return {} as T;
  }
}

function write(key: string, value: object): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Learned again from the next time.
  }
}

/** The failure each coworker stands at, and what the owner did about it. */
const open = new Map<string, { place: string; action: FixAction | null }>();
const placeOf = (workspaceId: string, reason: TurnErrorReason) => `${workspaceId}|${reason}`;

export function taskFailed(botId: string, workspaceId: string, reason: TurnErrorReason): void {
  // Failed again after a try: that try did not help, whichever of the two is told first.
  afterFix(botId, false);
  open.set(botId, { place: placeOf(workspaceId, reason), action: null });
}

/** The strongest thing done counts: another AI and then "send again" is "another AI". */
export function triedFix(botId: string, action: FixAction): void {
  const now = open.get(botId);
  if (now && (!now.action || action !== "again")) now.action = action;
}

export function afterFix(botId: string, ok: boolean): void {
  const tried = open.get(botId);
  if (!tried?.action) return;
  open.delete(botId);
  const fixes = read<Fixes>(FIXES);
  const line = fixes[tried.place] ?? {};
  const count = line[tried.action] ?? { ok: 0, bad: 0 };
  line[tried.action] = { ok: count.ok + (ok ? 1 : 0), bad: count.bad + (ok ? 0 : 1) };
  write(FIXES, { ...fixes, [tried.place]: line });
}

/** What worked more often than not for this kind of failure in this workspace, or null. */
export function whatFixedIt(workspaceId: string, reason: TurnErrorReason): FixAction | null {
  const line = read<Fixes>(FIXES)[placeOf(workspaceId, reason)] ?? {};
  const best = (Object.entries(line) as Array<[FixAction, { ok: number; bad: number }]>)
    .filter(([, count]) => count.ok > count.bad)
    .sort((left, right) => right[1].ok - left[1].ok)[0];
  return best?.[0] ?? null;
}

/** A coworker asked for the owner's hands on a page while it worked on this request. */
export function stoppedAt(botId: string, request: string, url: string, today: string): void {
  const { key } = requestKey(request);
  let page: URL;
  try {
    page = new URL(url);
  } catch {
    return;
  }
  if (!key || !/^https?:$/.test(page.protocol)) return;
  const stops = read<Stops>(STOPS);
  const id = `${botId}|${key}`;
  const before = stops[id]?.site === page.hostname ? stops[id].days : [];
  const days = [...new Set([...before, today])].slice(-5);
  delete stops[id];
  // The address without what follows it: a sign-in link may carry a secret.
  stops[id] = { site: page.hostname, url: `${page.origin}/`, days };
  write(STOPS, Object.fromEntries(Object.entries(stops).slice(-STOPS_KEPT)));
}

/** The site this job stopped at on two or more other days; null once it went through today. */
export function usuallyStopsAt(
  botId: string,
  request: string,
  today: string,
): { site: string; url: string } | null {
  const found = read<Stops>(STOPS)[`${botId}|${requestKey(request).key}`];
  if (!found || found.days.includes(today) || found.days.length < 2) return null;
  return { site: found.site, url: found.url };
}

/** The job was done without stopping there: what was remembered is wrong now. */
export function wentThrough(botId: string, request: string, today: string): void {
  const stops = read<Stops>(STOPS);
  const id = `${botId}|${requestKey(request).key}`;
  if (!stops[id] || stops[id].days.includes(today)) return;
  delete stops[id];
  write(STOPS, stops);
}
