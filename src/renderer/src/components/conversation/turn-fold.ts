import type { ToolCallSummary } from "../../../../shared/ipc";
import type { BotMessage } from "../../data";

/**
 * A finished turn's steps fold into one "Worked for 42 s · 7 steps" line (owner, 18 Dec: work
 * like the best coding-assistant chat). The line sits where the turn's first steps were and opens
 * to every step; the text between steps stays where it was. The turn still at work is left as is,
 * so its steps keep ticking live.
 */
export interface TurnFold {
  /** Row index → all the steps of that finished turn (shown at its first step row). */
  starts: Map<number, ToolCallSummary[]>;
  /** Step rows folded into an earlier line of the same turn. */
  hidden: Set<number>;
  /** Row index of a fold start → the turn's working time, when the turn's receipt knows it. */
  workedMs: Map<number, number>;
}

/** A turn: from one owner message to the next. Steps keep their own turn id when they have one. */
export function foldFinishedTurns(messages: BotMessage[], working: boolean): TurnFold {
  const starts = new Map<number, ToolCallSummary[]>();
  const hidden = new Set<number>();
  const workedMs = new Map<number, number>();
  let turn: { start: number | null; tools: ToolCallSummary[]; rows: number[]; ms?: number } = {
    start: null,
    tools: [],
    rows: [],
  };
  const turns: (typeof turn)[] = [turn];
  messages.forEach((message, index) => {
    if (message.author === "you" && !message.kind) {
      turn = { start: null, tools: [], rows: [] };
      turns.push(turn);
      return;
    }
    if (message.receipt && typeof message.workedMs === "number") turn.ms = message.workedMs;
    if (message.kind === "tool" && message.tool) {
      if (turn.start === null) turn.start = index;
      turn.tools.push(message.tool);
      turn.rows.push(index);
    }
  });
  const last = turns.at(-1);
  for (const item of turns) {
    if (item.start === null) continue;
    // The newest turn while the coworker still works, or with a step still running, stays live.
    if ((item === last && working) || item.tools.some((tool) => tool.status === "running"))
      continue;
    starts.set(item.start, item.tools);
    if (item.ms !== undefined) workedMs.set(item.start, item.ms);
    for (const row of item.rows) if (row !== item.start) hidden.add(row);
  }
  return { starts, hidden, workedMs };
}
