import type { RunEvent } from "./ipc";
import type { Ending } from "./proof";
import type { TurnFailReason } from "./turn-failure";

/**
 * How well each coworker works, counted in results: a task, however many turns it took, is one.
 * Long chats and many AI calls earn nothing. What was not the coworker's fault stands apart, and
 * advice comes only from enough tasks, each with the tasks it rests on.
 */
export interface PerformanceLine {
  key: string;
  botId: string;
  name: string;
  provider: string | null;
  kind: string;
  given: number;
  done: number;
  /** Done, and something outside the AI's own words shows it. */
  checked: number;
  /** Done in one go and not corrected by the owner. */
  firstTry: number;
  failed: number;
  /** An outside action may or may not have happened. */
  unknown: number;
  /** Cut off by an outside service, an AI that did not answer, or the owner's own Stop. */
  outside: number;
  corrected: number;
  /** Tasks in which the owner had to say yes, sign in or help. */
  helped: number;
  retries: number;
  medianMs: number;
  /** Tokens as the AI reported them; null when it reported none. */
  tokens: number | null;
  /** Of those, the tokens of tasks that failed or were cut off. */
  lostTokens: number;
  /** Input the AI took from its own memory. */
  cachedTokens: number;
  /** Tasks another AI took over. */
  covered: number;
}

export type PerformanceAdvice = {
  /** The tasks it rests on: when each began. */
  tasks: string[];
  name: string;
  kind: string;
} & (
  | { say: "other-ai"; from: string; to: string; fromRate: number; toRate: number }
  | { say: "rule"; share: number }
  | { say: "connection"; reason: TurnFailReason; share: number }
);

export interface PerformanceReport {
  /** Days, both included. */
  from: string;
  to: string;
  lines: PerformanceLine[];
  total: PerformanceTotal;
  before: PerformanceTotal;
  advice: PerformanceAdvice[];
}
export type PerformanceTotal = Pick<
  PerformanceLine,
  "given" | "done" | "checked" | "firstTry" | "failed" | "outside"
>;

export interface PerformanceFacts {
  endings: ReadonlyMap<string, Ending>;
  /** The owner's thumbs, by turn. */
  ratings: ReadonlyMap<string, "good" | "bad">;
}

/** Fewer tasks of one kind than this say nothing about a coworker or an AI. */
export const ENOUGH_TASKS = 10;

const NOT_THEIRS = new Set<string>([
  "stopped-by-you",
  "stop-all",
  "new-message",
  "team-run",
  "interrupted-other",
  "free-limit",
  "usage-limit",
  "sign-in",
  "network",
  "ai-silent",
  "ai-refused",
  "model-gone",
  "plan-too-small",
  "tool-server",
] satisfies TurnFailReason[]);

interface Task {
  events: RunEvent[];
  last: RunEvent;
  state: "done" | "failed" | "unknown" | "outside";
  checked: boolean;
  corrected: boolean;
}

function tasksOf(events: readonly RunEvent[], facts: PerformanceFacts): Task[] {
  const groups = new Map<string, RunEvent[]>();
  for (const event of [...events].sort((a, b) => a.id - b.id)) {
    const key = event.taskId ?? `turn:${event.id}`;
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return [...groups.values()].flatMap((all) => {
    const last = all.at(-1);
    if (!last) return [];
    const ending = last.turnId ? facts.endings.get(last.turnId) : undefined;
    const state =
      last.outcome !== "completed"
        ? last.outcome !== "failed" || NOT_THEIRS.has(last.failReason ?? "")
          ? "outside"
          : "failed"
        : ending === "unknown"
          ? "unknown"
          : ending === "gap"
            ? "failed"
            : "done";
    const corrected = all.some((one) => one.turnId && facts.ratings.get(one.turnId) === "bad");
    return [{ events: all, last, state, checked: ending === "checked", corrected }];
  });
}

const firstTry = (task: Task) =>
  task.state === "done" && task.events.length === 1 && !task.corrected;

function totalOf(tasks: readonly Task[]): PerformanceTotal {
  const count = (fits: (task: Task) => boolean) => tasks.filter(fits).length;
  return {
    given: tasks.length,
    done: count((task) => task.state === "done"),
    checked: count((task) => task.state === "done" && task.checked),
    firstTry: count(firstTry),
    failed: count((task) => task.state === "failed"),
    outside: count((task) => task.state === "outside"),
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const high = sorted[middle] ?? 0;
  return sorted.length % 2 ? high : Math.round(((sorted[middle - 1] ?? 0) + high) / 2);
}

function lineOf(key: string, tasks: Task[]): PerformanceLine {
  const last = tasks.at(-1)?.last as RunEvent;
  const events = tasks.flatMap((task) => task.events);
  const used = (all: readonly RunEvent[]) =>
    all.reduce((sum, one) => sum + (one.inputTokens ?? 0) + (one.outputTokens ?? 0), 0);
  const lost = tasks.filter((task) => task.state === "failed" || task.state === "outside");
  const told = events.filter((one) => one.inputTokens !== null || one.outputTokens !== null);
  return {
    key,
    botId: last.botId,
    name: last.botName ?? last.botId,
    provider: last.provider,
    kind: last.kind ?? "general",
    ...totalOf(tasks),
    unknown: tasks.filter((task) => task.state === "unknown").length,
    corrected: tasks.filter((task) => task.corrected).length,
    helped: tasks.filter((task) => task.events.some((one) => (one.approvals ?? 0) > 0)).length,
    retries: events.length - tasks.length,
    medianMs: median(
      tasks
        .filter((task) => task.state === "done")
        .map((task) => task.events.reduce((sum, one) => sum + one.durationMs, 0)),
    ),
    tokens: told.length ? used(told) : null,
    lostTokens: used(lost.flatMap((task) => task.events)),
    cachedTokens: events.reduce((sum, one) => sum + (one.cachedTokens ?? 0), 0),
    covered: tasks.filter((task) => task.events.some((one) => one.covered)).length,
  };
}

function groupBy(tasks: readonly Task[], keyOf: (task: Task) => string): Map<string, Task[]> {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) groups.set(keyOf(task), [...(groups.get(keyOf(task)) ?? []), task]);
  return groups;
}

const began = (tasks: readonly Task[]) =>
  tasks.map((task) => task.events[0]?.startedAt ?? task.last.startedAt).slice(-50);

/** What the numbers support, and nothing more. */
function adviceFrom(tasks: readonly Task[]): PerformanceAdvice[] {
  const advice: PerformanceAdvice[] = [];
  const about = (task: Task) => `${task.last.botId}\n${task.last.kind ?? "general"}`;
  for (const own of groupBy(tasks, about).values()) {
    const latest = own.at(-1)?.last;
    if (!latest || own.length < ENOUGH_TASKS) continue;
    const { botName, botId, kind } = latest;
    const who = { name: botName ?? botId, kind: kind ?? "general" };
    const corrected = own.filter((task) => task.corrected);
    if (corrected.length >= own.length * 0.3) {
      const share = corrected.length / own.length;
      advice.push({ say: "rule", ...who, share, tasks: began(corrected) });
    }
    const cut = groupBy(
      own.filter((task) => REPAIRABLE.has(task.last.failReason ?? "")),
      (task) => task.last.failReason ?? "",
    );
    for (const [reason, hit] of cut) {
      if (hit.length < own.length * 0.3) continue;
      const share = hit.length / own.length;
      const why = reason as TurnFailReason;
      advice.push({ say: "connection", ...who, share, tasks: began(hit), reason: why });
    }
    // Another AI is worth a word only when the same kind of work went clearly better with it.
    const judged = (all: readonly Task[]) =>
      all.filter((task) => task.state === "done" || task.state === "failed");
    const rate = (all: readonly Task[]) => all.filter(firstTry).length / all.length;
    const mine = latest.provider;
    const byAi = groupBy(
      judged(tasks.filter((task) => task.last.kind === kind && task.last.provider)),
      (task) => task.last.provider ?? "",
    );
    const now = judged(own.filter((task) => task.last.provider === mine));
    if (!mine || now.length < ENOUGH_TASKS) continue;
    const best = [...byAi]
      .filter(([ai, all]) => ai !== mine && all.length >= ENOUGH_TASKS)
      .sort((a, b) => rate(b[1]) - rate(a[1]))[0];
    if (best && rate(best[1]) - rate(now) >= 0.2) {
      advice.push({
        say: "other-ai",
        ...who,
        from: mine,
        to: best[0],
        fromRate: rate(now),
        toRate: rate(best[1]),
        tasks: began([...now, ...best[1]]),
      });
    }
  }
  return advice;
}
const REPAIRABLE = new Set<string>(["sign-in", "tool-server", "network", "model-gone"]);

/** `dayOf` gives the person's own calendar day of a moment. */
export function performanceReport(
  events: readonly RunEvent[],
  facts: PerformanceFacts,
  range: { from: string; to: string; beforeFrom: string },
  dayOf: (at: string) => string,
): PerformanceReport {
  const tasks = tasksOf(events, facts);
  // A task belongs to the day it began, so a retry next morning is not a second task.
  const day = (task: Task) => dayOf(task.events[0]?.startedAt ?? task.last.startedAt);
  const now = tasks.filter((task) => day(task) >= range.from && day(task) <= range.to);
  const before = tasks.filter((task) => day(task) >= range.beforeFrom && day(task) < range.from);
  const lines = [
    ...groupBy(now, ({ last }) => `${last.botId}\n${last.provider}\n${last.kind ?? "general"}`),
  ]
    .map(([key, own]) => lineOf(key, own))
    .sort((a, b) => a.name.localeCompare(b.name) || b.given - a.given);
  return {
    from: range.from,
    to: range.to,
    lines,
    total: totalOf(now),
    before: totalOf(before),
    advice: adviceFrom(now),
  };
}
