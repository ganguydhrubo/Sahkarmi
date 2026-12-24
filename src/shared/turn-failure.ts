/**
 * Why a task did not finish, as one word from a fixed list. The same word goes to the chat (a
 * plain line with one next step) and to the anonymous usage data, never the error text itself.
 */

/** What the service says of an AI whose sign-in has ended; the app shows it in its own language. */
export const SIGN_IN_ENDED = "Your sign-in has ended. Press Sign in again.";

/** A task stopped on purpose: by the owner, by a newer message, or by the app's own guards. */
export const TURN_STOP_REASONS = [
  "stopped-by-you",
  "stop-all",
  "new-message",
  "watchdog",
  "team-run",
  "interrupted-other",
] as const;

/** A task that failed: what the error says went wrong. */
export const TURN_ERROR_REASONS = [
  "free-limit",
  "usage-limit",
  "sign-in",
  "network",
  "ai-silent",
  "ai-refused",
  "model-gone",
  "chat-too-long",
  "plan-too-small",
  "tool-server",
  "ai-error",
] as const;

export const TURN_FAIL_REASONS = [...TURN_STOP_REASONS, ...TURN_ERROR_REASONS] as const;

export type TurnStopReason = (typeof TURN_STOP_REASONS)[number];
export type TurnErrorReason = (typeof TURN_ERROR_REASONS)[number];
export type TurnFailReason = (typeof TURN_FAIL_REASONS)[number];

const ERROR_REASONS = new Set<string>(TURN_ERROR_REASONS);

export function isTurnErrorReason(value: unknown): value is TurnErrorReason {
  return typeof value === "string" && ERROR_REASONS.has(value);
}
