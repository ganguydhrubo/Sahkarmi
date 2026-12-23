import type { QueueSnapshot } from "../../shared/ipc";
import { isTeammateReply } from "../../shared/teammate-reply";
import { deriveActivity } from "./activity";
import { primaryLine } from "./components/ActivityIndicator";
import { type WorkKind, workKind } from "./components/WorkBadge";
import type { BotMessage, BotProfile } from "./data";

/** What one working coworker is doing right now, and for whom. */
export interface TeamWork {
  kind: WorkKind;
  /** "Writing the file for Mitra" - from the real activity, never made up. */
  line: string;
  /** The coworker who gave this job, when one did (the team rail ties them together). */
  from?: string;
}

/**
 * Who is doing what, for every coworker that is working. The words come from the same real
 * events as the activity line in the chat; "for <name>" is the coworker who gave the job
 * (nothing is added when the owner gave it).
 */
export function teamWork(input: {
  bots: BotProfile[];
  workingBotIds: string[];
  queues: Record<string, QueueSnapshot | undefined>;
  activeTurns: Record<string, string | null | undefined>;
  messages: Record<string, BotMessage[] | undefined>;
  /** A coworker's own plan step ("Step 2 of 4: ...") says more than the activity word. */
  planLines: Record<string, string | null | undefined>;
  /** "{doing} for {name}" in the app language. */
  forTemplate: string;
  now: number;
}): Record<string, TeamWork> {
  const names = new Map(input.bots.map((bot) => [bot.id, bot.name]));
  const work: Record<string, TeamWork> = {};
  for (const botId of input.workingBotIds) {
    const queue = input.queues[botId];
    const activity = deriveActivity({
      queue,
      activeTurnId: input.activeTurns[botId] ?? null,
      messages: input.messages[botId] ?? [],
      retry: null,
      waitingForUser: false,
      waitingForApproval: false,
      outcome: null,
      now: input.now,
      sending: false,
    });
    const running = queue?.deliveries.find(
      (delivery) => delivery.status === "running" || delivery.status === "starting",
    );
    // What the work is (owner, 18 Dec: "Working on your request" says nothing): the plan step,
    // else the task's own first words, else what it is doing right now.
    const task = (running?.text ?? "").replace(/\s+/g, " ").trim();
    const doing =
      input.planLines[botId] ||
      (task ? (task.length > 60 ? `${task.slice(0, 59)}…` : task) : "") ||
      primaryLine(activity)
        .replace(/[\s.…]+$/u, "")
        .trim();
    // A teammate's answer is not a job it gave (A13 point 13).
    const from =
      running?.sender.kind === "bot" && !isTeammateReply(running, input.queues)
        ? running.sender.botId
        : undefined;
    const giver = from ? names.get(from) : undefined;
    const line =
      doing && giver ? input.forTemplate.replace("{doing}", doing).replace("{name}", giver) : doing;
    work[botId] = {
      kind: workKind(activity.phase, activity.category) ?? "thinking",
      line,
      ...(from ? { from } : {}),
    };
  }
  return work;
}
