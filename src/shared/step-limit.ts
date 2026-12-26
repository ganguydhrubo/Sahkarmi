import type { ToolCallSummary } from "./ipc";

/** A step that says nothing for this long is named in the chat. */
export const STEP_TOLD_MS = 2 * 60_000;
/** After this long without a sign of life the step is stopped (fault 41). */
export const STEP_LIMIT_MS = 5 * 60_000;

/** Steps that may rightly say nothing for long; they keep the time limit of the whole turn. */
const MAY_BE_LONG = /\bwait\b|install|helper|^(?:task|agent)$/i;

/** Commands, installs, waits, teammates, helpers and the owner's own tool servers have none. */
export function hasStepLimit(tool: ToolCallSummary): boolean {
  if (tool.kind === "command" || tool.kind === "coworker" || tool.kind === "approval") return false;
  return !tool.ownServer && !MAY_BE_LONG.test(tool.name);
}

/** The step that holds a turn up: the last one still open, when every open one has a limit. */
export function limitedStep<T extends { tool?: ToolCallSummary | null }>(turn: readonly T[]) {
  const open = turn.filter((message) => message.tool?.status === "running");
  if (!open.every((message) => message.tool && hasStepLimit(message.tool))) return null;
  return open.at(-1) ?? null;
}
