import type { ApprovalRequest } from "../shared/ipc";

/**
 * Which waiting approval a spoken "yes" or "no" in Hands-on Live answers, if any. A voice answer
 * is bound to the exact request it was said to, never "whatever is newest":
 * - only while this Live session is on, and only for this session's coworker;
 * - only requests that appeared during this session;
 * - only requests already showing when the owner started speaking (a card that pops up
 *   mid-word is never answered by that word);
 * - only when exactly one such request waits; with several, the owner taps the one they mean.
 */
export interface LiveVoiceSession {
  id: string;
  botId: string;
  startedAt: number;
}

export type VoiceApprovalPick =
  | { approval: ApprovalRequest }
  | { reason: "no-session" | "none" | "several" | "phone-or-button" };

export function pickVoiceApproval(
  approvals: readonly ApprovalRequest[],
  session: LiveVoiceSession | null,
  sessionId: string,
  heardAt: number,
): VoiceApprovalPick {
  if (!session || session.id !== sessionId) return { reason: "no-session" };
  const waiting = approvals.filter((approval) => {
    if (approval.status !== "pending" || approval.botId !== session.botId) return false;
    const created = Date.parse(approval.createdAt);
    if (!Number.isFinite(created)) return false;
    if (approval.expiresAt && Date.parse(approval.expiresAt) <= heardAt) return false;
    return created >= session.startedAt && created <= heardAt;
  });
  if (waiting.length === 0) return { reason: "none" };
  if (waiting.length > 1) return { reason: "several" };
  const [approval] = waiting;
  // A critical step takes no spoken yes (or no): phone or the Allow button only.
  if (approval?.noVoice) return { reason: "phone-or-button" };
  return approval ? { approval } : { reason: "none" };
}
