import type { AgentModelOption, AgentReasoningEffort, AgentStatus } from "../../shared/ipc";

/** A thread whose last turn used this share of its context window is compacted first. */
export const CONTEXT_COMPACTION_THRESHOLD = 0.8;
/** A requested compaction that has not finished by then no longer holds queued work back. */
export const CONTEXT_COMPACTION_TIMEOUT_MS = 120_000;

const notStarted = (id: "codex" | "claude" | "antigravity" | "opencode") => ({
  id,
  state: "not-started" as const,
  version: null,
  message: null,
});

/** What the service reports before anything has been started. */
export const INITIAL_STATUS: AgentStatus = {
  phase: "idle",
  cliVersion: null,
  auth: { kind: "unknown" },
  providers: [
    notStarted("codex"),
    notStarted("claude"),
    notStarted("antigravity"),
    notStarted("opencode"),
  ],
  capabilities: { chat: "unavailable", browser: "ready", computerUse: "unavailable" },
  message: null,
  fullAccess: true,
};

const UP_TO_MAX: AgentReasoningEffort[] = ["low", "medium", "high", "xhigh", "max"];
const UP_TO_ULTRA: AgentReasoningEffort[] = [...UP_TO_MAX, "ultra"];

function model(
  id: AgentModelOption["id"],
  name: string,
  description: string,
  defaultReasoningEffort: AgentReasoningEffort,
  supportedReasoningEfforts: AgentReasoningEffort[],
): AgentModelOption {
  return {
    id,
    name,
    description,
    defaultReasoningEffort,
    supportedReasoningEfforts: [...supportedReasoningEfforts],
  };
}

/** The built-in models, shown until (or instead of) a provider's own list. */
export const FALLBACK_MODELS: AgentModelOption[] = [
  model(
    "gpt-5.6-luna",
    "GPT-5.6 Luna",
    "Fast and efficient for everyday agent work.",
    "medium",
    UP_TO_MAX,
  ),
  model(
    "gpt-5.6-terra",
    "GPT-5.6 Terra",
    "Balanced speed and capability for involved tasks.",
    "medium",
    UP_TO_ULTRA,
  ),
  model(
    "gpt-5.6-sol",
    "GPT-5.6 Sol",
    "Most capable for complex, long-running work.",
    "medium",
    UP_TO_ULTRA,
  ),
  model(
    "claude-fable-5",
    "Claude Fable 5",
    "Fast Claude model for everyday agent work.",
    "high",
    UP_TO_MAX,
  ),
  model(
    "claude-opus-5",
    "Claude Opus 5",
    "Most capable Claude model for complex work.",
    "high",
    UP_TO_MAX,
  ),
  model(
    "claude-sonnet-5",
    "Claude Sonnet 5",
    "Balanced Claude model for general agent work.",
    "high",
    UP_TO_MAX,
  ),
  model(
    "opencode-free",
    "OpenCode Free",
    "Free model through OpenCode, bundled with Sahkarmi. No login needed.",
    "medium",
    ["medium"],
  ),
  model(
    "opencode-default",
    "Your OpenCode model",
    "Whatever model you chose in OpenCode (`opencode auth login` for other providers).",
    "medium",
    ["medium"],
  ),
];

/** A `model/list` answer. `stale: true` marks a list served from a cache. */
export interface ModelListResponse {
  data: Array<{
    model?: string;
    displayName?: string;
    defaultReasoningEffort?: string;
    supportedReasoningEfforts?: Array<{ reasoningEffort?: string }>;
    hidden?: boolean;
  }>;
  stale?: boolean;
}
