import { type BoardState, buildBoardCards, emptyBoardState, taskTitle } from "../../shared/board";
import type { ApprovalRequest, QueueSnapshot } from "../../shared/ipc";
import { friendlyTaskText } from "./message-display";
import type { WorkBrief } from "./morning-brief";

const DAY_MS = 24 * 60 * 60_000;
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
  const [state, runs] = await Promise.all([
    Promise.resolve(window.sahkarmi?.board?.get?.()).catch(() => null),
    Promise.resolve(window.sahkarmi?.orchestrator?.getRuns?.()).catch(() => null),
  ]);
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
    if (!(at <= now && now - at <= DAY_MS)) continue;
    const title = card.kind === "delivery" ? taskTitle(friendlyTaskText(card.text)) : card.title;
    if (card.error || card.waitReason === "failed" || card.waitReason === "stopped") {
      work.stuck.push(title);
    } else if (card.column === "done" && card.finishedAt) work.done.push(title);
  }
  return work;
}
