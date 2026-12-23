import type { DiskFree, ProviderUsageSummary, ScheduledTask } from "../../shared/ipc";

/**
 * Heads-up on Home: a problem the owner can still avoid, in one line, with the one thing to
 * do about it. Built only from what this PC already knows (free disk space, the AI limits
 * already read, Windows' device list). No AI call, nothing sent anywhere.
 */
export type HeadsUpKind = "disk" | "limit" | "device" | "rest" | "signin" | "late";

export interface HeadsUpItem {
  /** Stable for one cause, so "Hide for today" hides this cause only. */
  id: string;
  kind: HeadsUpKind;
  level: "warning" | "critical";
  /** Values for the text: {free}, {name}, {percent}, {count}. */
  values: Record<string, string>;
  /** late: the schedule to move and its new time ("09:30"). */
  move?: { scheduleId: string; time: string };
}

export interface HeadsUpSignals {
  disk: DiskFree | null;
  providers: ReadonlyArray<Pick<ProviderUsageSummary, "provider" | "limits">>;
  /** Names of devices Windows reports as not working. */
  deviceProblems: readonly string[];
  /** AIs (or one of their accounts) resting after their limit, and until when (ISO). */
  resting?: ReadonlyArray<{ provider: string; until: string }>;
  /** AIs whose sign-in stopped working, with the scheduled jobs of the next day that use them. */
  signedOut?: ReadonlyArray<{ provider: string; jobs: number }>;
  /** Schedules that started late twice, from lateTwice(). */
  late?: ReadonlyArray<{ id: string; text: string; due: string; to: string }>;
  now?: number;
}

const LATE_KEY = "sahkarmi:late-runs";
const two = (value: number) => String(value).padStart(2, "0");

/**
 * Schedules that started late in two different runs because the PC was off, with the time to move
 * them to: the later of the two real starts, on the next half hour. Remembered on this PC, for a
 * schedule keeps only its last note.
 */
export function lateTwice(
  schedules: readonly ScheduledTask[],
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): Array<{ id: string; text: string; due: string; to: string }> {
  let seen: Record<string, string[]> = {};
  try {
    seen = JSON.parse(storage?.getItem(LATE_KEY) ?? "{}") ?? {};
  } catch {
    seen = {};
  }
  const kept: Record<string, string[]> = {};
  const found = [];
  for (const task of schedules) {
    if (!task.enabled || task.cadence.kind === "once" || task.cadence.kind === "hourly") continue;
    // On time again: the count starts over.
    if (task.lastRunAt && !task.lastNote) continue;
    const before = Array.isArray(seen[task.id]) ? seen[task.id] : [];
    const at = task.lastNote?.kind === "late" ? task.lastNote.at : null;
    const runs = at && !before.includes(at) ? [...before, at].slice(-2) : before;
    if (runs.length > 0) kept[task.id] = runs;
    if (runs.length < 2) continue;
    const minutes = Math.max(
      ...runs.map((run) => new Date(run).getHours() * 60 + new Date(run).getMinutes()),
    );
    const next = Math.min(Math.ceil(minutes / 30) * 30, 23 * 60 + 30);
    const to = `${two(Math.floor(next / 60))}:${two(next % 60)}`;
    if (to <= task.cadence.time) continue;
    found.push({ id: task.id, text: task.text, due: task.cadence.time, to });
  }
  try {
    storage?.setItem(LATE_KEY, JSON.stringify(kept));
  } catch {
    // Counted again from the next late run.
  }
  return found;
}

/** For each signed-out AI: the jobs of the next 24 hours whose coworker works on it. */
export function signedOutJobs(
  signedOut: readonly string[],
  schedules: ReadonlyArray<Pick<ScheduledTask, "botId" | "enabled" | "nextRunAt">>,
  providerOf: (botId: string) => string | null,
  now = Date.now(),
): Array<{ provider: string; jobs: number }> {
  return signedOut
    .map((provider) => ({
      provider,
      jobs: schedules.filter(
        (task) =>
          task.enabled &&
          task.nextRunAt &&
          Date.parse(task.nextRunAt) - now < 24 * 60 * 60_000 &&
          providerOf(task.botId) === provider,
      ).length,
    }))
    .filter((item) => item.jobs > 0);
}

/**
 * "2 jobs will run tonight": schedules and routines due from now until 6 in the morning.
 * Tonight starts at 6 in the evening; before that the footer stays quiet.
 */
export function jobsTonight(
  due: ReadonlyArray<{ enabled: boolean; nextRunAt: string | null }>,
  now: Date = new Date(),
): number {
  if (now.getHours() < 18 && now.getHours() >= 6) return 0;
  const end = new Date(now);
  if (now.getHours() >= 18) end.setDate(end.getDate() + 1);
  end.setHours(6, 0, 0, 0);
  return due.filter((job) => {
    if (!job.enabled || !job.nextRunAt) return false;
    const at = Date.parse(job.nextRunAt);
    return at >= now.getTime() && at < end.getTime();
  }).length;
}

const GB = 1024 ** 3;
const AI_NAMES: Record<string, string> = {
  codex: "ChatGPT",
  claude: "Claude",
  antigravity: "Gemini",
  opencode: "OpenCode",
};

/** At most two, the most serious first: a short list gets read, a long one gets ignored. */
export function headsUpItems(
  signals: HeadsUpSignals,
  hidden: ReadonlySet<string> = new Set(),
): HeadsUpItem[] {
  const items: HeadsUpItem[] = [];
  const disk = signals.disk;
  if (disk && disk.totalBytes > 0 && Number.isFinite(disk.freeBytes)) {
    const freeGb = disk.freeBytes / GB;
    const critical = freeGb < 2;
    if (critical || freeGb < 5 || disk.freeBytes / disk.totalBytes < 0.03) {
      items.push({
        id: "disk",
        kind: "disk",
        level: critical ? "critical" : "warning",
        values: { free: freeGb < 10 ? freeGb.toFixed(1) : String(Math.round(freeGb)) },
      });
    }
  }
  let worst: { provider: string; percent: number; limited: boolean } | null = null;
  for (const provider of signals.providers) {
    for (const limit of provider.limits) {
      const limited = limit.status === "limited";
      const percent = limited ? 100 : (limit.usedPercent ?? 0);
      if (!limited && percent < 85) continue;
      if (!worst || percent > worst.percent) {
        worst = { provider: provider.provider, percent, limited };
      }
    }
  }
  if (worst) {
    items.push({
      id: `limit:${worst.provider}`,
      kind: "limit",
      level: worst.limited || worst.percent >= 95 ? "critical" : "warning",
      values: {
        name: AI_NAMES[worst.provider] ?? worst.provider,
        percent: String(Math.min(100, Math.round(worst.percent))),
      },
    });
  }
  const now = signals.now ?? Date.now();
  const rest = (signals.resting ?? [])
    .filter((entry) => Date.parse(entry.until) > now)
    .sort((a, b) => Date.parse(b.until) - Date.parse(a.until))[0];
  if (rest && !worst?.limited) {
    items.push({
      id: `rest:${rest.provider}`,
      kind: "rest",
      level: "warning",
      values: { name: AI_NAMES[rest.provider] ?? rest.provider, until: rest.until },
    });
  }
  for (const { provider, jobs } of signals.signedOut ?? []) {
    items.push({
      id: `signin:${provider}`,
      kind: "signin",
      level: "critical",
      values: { name: AI_NAMES[provider] ?? provider, count: String(jobs) },
    });
  }
  const late = signals.late?.[0];
  if (late) {
    items.push({
      id: `late:${late.id}`,
      kind: "late",
      level: "warning",
      values: { name: late.text.trim().slice(0, 60), due: late.due, to: late.to },
      move: { scheduleId: late.id, time: late.to },
    });
  }
  if (signals.deviceProblems.length > 0) {
    items.push({
      id: `device:${signals.deviceProblems.length}`,
      kind: "device",
      level: "warning",
      values: {
        count: String(signals.deviceProblems.length),
        name: signals.deviceProblems[0].slice(0, 60),
      },
    });
  }
  return items
    .filter((item) => !hidden.has(item.id))
    .sort((a, b) => Number(b.level === "critical") - Number(a.level === "critical"))
    .slice(0, 2);
}

const HIDDEN_KEY = "sahkarmi:heads-up-hidden";

/** What the owner hid today (a new day shows a still-open problem again). */
export function hiddenToday(today: string, storage: Pick<Storage, "getItem"> | null): Set<string> {
  try {
    const saved = JSON.parse(storage?.getItem(HIDDEN_KEY) ?? "null") as unknown;
    if (
      typeof saved === "object" &&
      saved !== null &&
      (saved as { day?: unknown }).day === today &&
      Array.isArray((saved as { ids?: unknown }).ids)
    ) {
      return new Set((saved as { ids: unknown[] }).ids.filter((id) => typeof id === "string"));
    }
  } catch {
    // An unreadable note only means nothing is hidden.
  }
  return new Set();
}

export function hideToday(
  id: string,
  today: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): Set<string> {
  const ids = hiddenToday(today, storage);
  ids.add(id);
  try {
    storage?.setItem(HIDDEN_KEY, JSON.stringify({ day: today, ids: [...ids] }));
  } catch {
    // Hidden for this visit only.
  }
  return ids;
}
