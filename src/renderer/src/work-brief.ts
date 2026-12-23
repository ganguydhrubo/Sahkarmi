import { type BoardState, buildBoardCards, emptyBoardState, taskTitle } from "../../shared/board";
import type { ApprovalRequest, QueueSnapshot } from "../../shared/ipc";
import { dayWord } from "./day-words";
import { friendlyTaskText } from "./message-display";
import { type BriefLine, isEvening, names, type WorkBrief } from "./morning-brief";

const DAY_MS = 24 * 60 * 60_000;
/** Open this long, a task is late: the owner should know. */
const SLOW_MS = 2 * 60 * 60_000;
/** These have their own lines in the brief already (or are nobody's task). */
const OWN_LINES = new Set(["schedule", "routine", "system"]);

/** C6: the person's own tasks of the last day, for the brief: what is done and what is stuck. */
export async function readWorkBrief(input: {
  botIds: string[];
  queues: Record<string, QueueSnapshot | undefined>;
  approvals: ApprovalRequest[];
  now?: number;
}): Promise<WorkBrief> {
  const now = input.now ?? Date.now();
  const [state, runs, proofs, recovery] = await Promise.all([
    Promise.resolve(window.sahkarmi?.board?.get?.()).catch(() => null),
    Promise.resolve(window.sahkarmi?.orchestrator?.getRuns?.()).catch(() => null),
    Promise.resolve(window.sahkarmi?.proof?.list?.()).catch(() => null),
    Promise.resolve(window.sahkarmi?.proof?.recovery?.()).catch(() => null),
  ]);
  const checked = new Set(
    (proofs ?? []).flatMap((proof) => (proof.ending === "checked" ? [proof.key] : [])),
  );
  const evening = isEvening(new Date(now));
  const since = evening ? new Date(now).setHours(0, 0, 0, 0) : now - DAY_MS;
  const day = { checked: [], unchecked: [], running: [], risk: [] } as Record<
    "checked" | "unchecked" | "running" | "risk",
    string[]
  >;
  const skip = new Set<string>();
  for (const queue of Object.values(input.queues)) {
    for (const item of queue?.deliveries ?? []) {
      if (item.origin && OWN_LINES.has(item.origin)) skip.add(`delivery:${item.id}`);
    }
  }
  const work: WorkBrief = { done: [], stuck: [] };
  for (const card of buildBoardCards({
    botIds: input.botIds,
    queues: input.queues,
    runs: Array.isArray(runs) ? runs : [],
    approvals: input.approvals,
    state: (state as BoardState | null) ?? emptyBoardState(),
    now,
  })) {
    if (skip.has(card.key) || card.kind === "approval") continue;
    const at = Date.parse(card.finishedAt ?? card.createdAt);
    const title = card.kind === "delivery" ? taskTitle(friendlyTaskText(card.text)) : card.title;
    const open = card.column !== "done" && !card.error;
    if (open && at <= now) {
      const age = now - at;
      if (card.running && age < SLOW_MS) day.running.push(title);
      // Work the owner has to answer has its own line ("waits for you").
      else if (!card.waiting && age >= SLOW_MS && age <= 7 * DAY_MS) day.risk.push(title);
    }
    if (!(at <= now && at >= since)) continue;
    if (card.error || card.waitReason === "failed" || card.waitReason === "stopped") {
      work.stuck.push(title);
      day.risk.push(title);
    } else if (card.column === "done" && card.finishedAt) {
      work.done.push(title);
      const last = card.turns.at(-1)?.turnId;
      day[last && checked.has(last) ? "checked" : "unchecked"].push(title);
    }
  }
  const line = (key: keyof typeof day, mark: string, tone?: BriefLine["tone"]): BriefLine[] =>
    day[key].length
      ? [
          {
            mark,
            text: dayWord(key, day[key].length),
            detail: names([...new Set(day[key])]),
            open: "board",
            ...(tone ? { tone } : {}),
          },
        ]
      : [];
  const carried = recovery?.carriedOn.length ?? 0;
  work.lines = [
    ...line("checked", "✓"),
    ...line("unchecked", "✓"),
    ...line("running", "→"),
    ...line("risk", "!", "failed"),
    ...(carried > 0
      ? [{ mark: "↻", text: dayWord("carried", carried), open: "board" as const }]
      : []),
  ];
  if (evening) work.title = dayWord("title");
  return work;
}
