import type { AgentProviderId, AgentProviderStatus } from "../../shared/ipc";

/**
 * C0, first case: the AI a coworker used reached its limit. The task waits; the easiest way on
 * this PC is offered with one button, using the AI check the app already makes:
 *  - an AI program installed and signed in: "Use <AI> and continue" (switch, send again);
 *  - installed, not signed in: "Sign in to <AI>";
 *  - nothing found: the usual "Open AI & models".
 * No selling and no pushing one company: the order below is only the order of the check.
 */
export type AiOffer = { kind: "ready" | "sign-in"; provider: AgentProviderId } | null;

/** Engines a person signs in to with a plan they may already have; the free one is not offered. */
const OFFER_ORDER: readonly AgentProviderId[] = [
  "codex",
  "claude",
  "antigravity",
  "copilot",
  "cursor",
  "grok",
  "qwen",
  "kimi",
  "kiro",
];

export function aiOfferFor(
  providers: readonly AgentProviderStatus[] | undefined,
  current: AgentProviderId | null,
): AiOffer {
  const state = (id: AgentProviderId) => providers?.find((row) => row.id === id)?.state;
  const candidates = OFFER_ORDER.filter((id) => id !== current);
  const ready = candidates.find((id) => state(id) === "available");
  if (ready) return { kind: "ready", provider: ready };
  const signIn = candidates.find((id) => state(id) === "sign-in-required");
  if (signIn) return { kind: "sign-in", provider: signIn };
  return null;
}

/**
 * The person chose `provider` when the free AI was used up: it becomes the free AI's backup, so
 * next time the app moves there by itself and says so in one line (C0 point 6).
 */
export function orderAfterChoice(
  order: readonly AgentProviderId[],
  provider: AgentProviderId,
): AgentProviderId[] {
  const rest = order.filter((id) => id !== provider);
  const free = rest.indexOf("opencode");
  if (free === -1) return [provider, ...rest];
  return [...rest.slice(0, free + 1), provider, ...rest.slice(free + 1)];
}
