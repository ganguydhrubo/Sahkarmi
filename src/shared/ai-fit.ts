import { type AgentModelId, type AgentProviderStatus, providerForModel } from "./ipc";

/**
 * Which AI fits a task, and what the app may never do by itself: take work from an AI on this
 * PC to one outside, or from a free AI to one that is charged. It may offer that; the owner
 * decides. A backup order the owner wrote is such a decision for the cost, never for the place.
 */
const FREE_OPENCODE_MODEL = /^opencode:opencode\/[^/]+-free$/;
const OWN_AI_MODEL = /^opencode:(sahkarmi-[a-z0-9]{1,8})\//;
/** AIs whose usual account costs nothing. */
const FREE_ACCOUNTS = new Set(["antigravity", "copilot", "kiro"]);

export function isFreeModel(id: string): boolean {
  return (
    id === "opencode-free" || id === "opencode:opencode/big-pickle" || FREE_OPENCODE_MODEL.test(id)
  );
}

export function isOwnAiModel(id: string): boolean {
  return OWN_AI_MODEL.test(id);
}

export interface AiKind {
  /** On this PC or the owner's own network: the work does not go to a company. */
  here: boolean;
  cost: "free" | "charged";
}

/** `outside` names the owner's own AIs that are at a company's address. */
export function aiKind(model: string, outside: ReadonlySet<string>): AiKind {
  const own = OWN_AI_MODEL.exec(model)?.[1];
  if (own) {
    const here = !outside.has(own);
    return { here, cost: here ? "free" : "charged" };
  }
  const free = isFreeModel(model) || FREE_ACCOUNTS.has(providerForModel(model as AgentModelId));
  return { here: false, cost: free ? "free" : "charged" };
}

/** May the app move work by itself? `ordered`: the owner put this AI in the backup order. */
export function mayMove(from: AiKind, to: AiKind, ordered = false): boolean {
  if (from.here && !to.here) return false;
  return to.cost === "free" || from.cost === "charged" || ordered;
}

export const AI_STATES = [
  "checking",
  "ready",
  "no-answer",
  "sign-in",
  "limit",
  "no-network",
  "loading",
  "no-memory",
  "not-installed",
  "update",
] as const;
export type AiState = (typeof AI_STATES)[number];

/** One plain state for an AI, with the reason that matters most first. */
export function aiState(
  status: Pick<AgentProviderStatus, "state" | "message" | "limitedUntil">,
  now: { online: boolean; here?: boolean; at?: number } = { online: true },
): AiState {
  if (status.state === "not-installed") return "not-installed";
  if (status.state === "outdated") return "update";
  if (status.state === "sign-in-required") return "sign-in";
  if (!now.online && !now.here) return "no-network";
  if (status.limitedUntil && Date.parse(status.limitedUntil) > (now.at ?? Date.now()))
    return "limit";
  if (status.state === "available") return "ready";
  if (status.state === "error") {
    return /out of memory|not enough memory|ENOMEM/i.test(status.message ?? "")
      ? "no-memory"
      : "no-answer";
  }
  return now.here ? "loading" : "checking";
}

const HARD =
  /\b(analy[sz]e|analysis|audit|contract|legal|compare|decide|decision|strategy|forecast|reconcile|tax|invoice|budget|architecture|debug|refactor)\w*/i;
const LIGHT =
  /\b(sort|rename|list|summar\w+|short|label|tag|tidy|translate|format|remind|thank|routine)\b/i;

/** "strong": hard work, a long read or money in it; "light": sorting, short or routine work. */
export function taskWeight(text: string): "light" | "normal" | "strong" {
  if (HARD.test(text) || text.length > 6_000) return "strong";
  return LIGHT.test(text) && text.length < 800 ? "light" : "normal";
}
