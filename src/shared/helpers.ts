import type { ToolCallSummary } from "./ipc";

/** A11 G3: one line for each helper of a coworker, in the chat. */
export type HelperState = "waiting" | "working" | "done" | "failed";

export interface HelperView {
  title: string;
  state: HelperState;
  /** The step it is on now. */
  doing: Pick<ToolCallSummary, "name" | "kind" | "input"> | null;
  /** Its answer, once it ended. */
  answer: string;
}
