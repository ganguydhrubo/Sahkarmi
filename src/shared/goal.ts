import type { OrchestratorRun, OrchestratorTask } from "./ipc";

/** What the lead read in the owner's goal (F2 point 1). */
export interface GoalBrief {
  outcome: string;
  due: string | null;
  concerns: string;
  needs: string[];
  /** What may be done without asking. */
  allowed: string[];
  /** How success is checked. */
  success: string[];
}

/** A coworker the lead made for this goal; the owner is asked once whether it stays. */
export interface MadeForGoal {
  botId: string;
  name: string;
  answer: "keep" | "removed" | null;
}

export interface GoalClosing {
  /** What it means for the business. */
  means: string;
  next: string;
}

/** A finished goal in the archive: enough to show and to open. */
export interface ArchivedGoal {
  id: string;
  workspaceId: string;
  objective: string;
  status: OrchestratorRun["status"];
  startedAt: string;
  completedAt: string | null;
  targetId: string | null;
}

/** Made coworkers nobody said anything about are taken away this long after the goal ended. */
export const KEEP_MADE_MS = 3 * 86_400_000;

export type GoalTaskState = "checked" | "unchecked" | "working" | "stuck" | "left";

/** Only what was checked by something outside the coworker's own word counts as progress. */
export function goalTaskState(run: OrchestratorRun, task: OrchestratorTask): GoalTaskState {
  if (task.status === "completed") {
    return task.verification === "verified" ? "checked" : "unchecked";
  }
  if (task.status === "failed") return "stuck";
  // Once the goal is over nobody works on it any more, whatever the task last said (62).
  const over = run.status === "completed" || run.status === "failed";
  if (!over && (task.status === "running" || task.status === "repairing")) return "working";
  const broken = new Set(
    run.tasks.filter((other) => other.status === "failed").map((other) => other.id),
  );
  return task.dependencies.some((id) => broken.has(id)) ? "stuck" : "left";
}

export function goalProgress(run: OrchestratorRun): Record<GoalTaskState | "total", number> {
  const count = { checked: 0, unchecked: 0, working: 0, stuck: 0, left: 0, total: 0 };
  for (const task of run.tasks) {
    count[goalTaskState(run, task)] += 1;
    count.total += 1;
  }
  return count;
}

const line = (reply: string, word: string): string =>
  new RegExp(`^[\\s*#>-]*${word}[\\s*]*:[\\s*]*(.+)$`, "im").exec(reply)?.[1]?.trim() ?? "";

/** "PLAN CHANGE: ..." in a coworker's report: what it found changes the rest of the work. */
export const planChangeIn = (reply: string | null | undefined): string =>
  line(reply ?? "", "PLAN CHANGE").slice(0, 600);

/** "MEANS: ..." and "NEXT: ..." in the last report. */
export function closingIn(reply: string | null | undefined): GoalClosing | null {
  const means = line(reply ?? "", "MEANS").slice(0, 1_000);
  const next = line(reply ?? "", "NEXT").slice(0, 1_000);
  return means || next ? { means, next } : null;
}
