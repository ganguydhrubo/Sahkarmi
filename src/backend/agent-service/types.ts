import type { AgentEvent } from "../../shared/ipc";
import type { AgentClient, AgentProvider } from "../agent-client";
import type { RequestId } from "../protocol";

/** What the service emits: UI events, app-log lines, and each runtime that came up. */
export interface AgentServiceEvents {
  event: [event: AgentEvent];
  log: [line: string];
  "runtime-started": [provider: AgentProvider, executable: string];
}

/** An AI's question to the owner, waiting for an answer on the client that asked it. */
export interface PendingPrompt {
  client: AgentClient;
  id: RequestId;
  /** Who asked; it holds no place while it waits. */
  botId: string;
}

/** Operating-system permissions computer use needs. */
export interface ComputerUsePrerequisites {
  screenRecording: boolean;
  accessibility: boolean;
}

/** Context-window bookkeeping for one thread. */
export interface ThreadContextBudget {
  usedTokens: number;
  contextWindow: number;
  /** A compaction should run before the next queued message. */
  pending: boolean;
  phase: "idle" | "requested" | "running";
  compactionTurnId: string | null;
  /** Tokens at the last compaction (or failed attempt); null when not compacted since. */
  lastCompactedTokens: number | null;
  /** Automatic compactions that failed in a row. */
  failures?: number;
}
