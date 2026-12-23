import type { ApprovalRequest, PermissionCategory } from "../shared/ipc";

/**
 * Which waiting approval a spoken "yes" or "no" in Hands-on Live answers, if any. A voice answer
 * is bound to the exact request it was said to, never "whatever is newest":
 * - only while this Live session is on, and only for this session's coworker;
 * - only requests that appeared during this session;
 * - only requests already showing when the owner started speaking (a card that pops up
 *   mid-word is never answered by that word);
 * - only when exactly one such request waits; with several, the owner taps the one they mean.
 * The Open Dive pop-up shows one request at a time and says which: then only that one is answered,
 * of any coworker, and only when it was showing before the owner began to speak.
 * Paying, sending, posting, deleting, installing, commands and passwords never take a spoken yes
 * (owner, 22 Dec); a spoken no always counts.
 */
export interface LiveVoiceSession {
  id: string;
  botId: string;
  startedAt: number;
}

/** The request the pop-up shows now, and since when. */
export interface ShownApproval {
  id: string;
  at: number;
}

/** Kinds of step a spoken yes may allow; anything not listed needs a click or the phone. */
const VOICE_SAFE: ReadonlySet<PermissionCategory> = new Set([
  "research",
  "file_read",
  "file_create",
  "file_modify",
  "browser_navigation",
  "browser_interaction",
  "desktop_control",
  "downloads",
]);

export function voiceMayAllow(approval: ApprovalRequest): boolean {
  if (approval.noVoice || approval.ownerOnly || approval.bindsAccount) return false;
  if (["payment", "message", "submission"].includes(approval.category)) return false;
  // Connected apps, web APIs and a coworker's own question carry no kind of step: what such a
  // card does may be a delete or an install, so it takes a click.
  return Boolean(approval.permissionCategory && VOICE_SAFE.has(approval.permissionCategory));
}

export type VoiceApprovalPick =
  | { approval: ApprovalRequest }
  | { reason: "no-session" | "none" | "several" | "phone-or-button" };

export function pickVoiceApproval(
  approvals: readonly ApprovalRequest[],
  session: LiveVoiceSession | null,
  sessionId: string,
  heardAt: number,
  approve = true,
  shown: ShownApproval | null = null,
): VoiceApprovalPick {
  if (!session || session.id !== sessionId) return { reason: "no-session" };
  const waiting = approvals.filter((approval) => {
    if (approval.status !== "pending") return false;
    const created = Date.parse(approval.createdAt);
    if (!Number.isFinite(created)) return false;
    if (approval.expiresAt && Date.parse(approval.expiresAt) <= heardAt) return false;
    if (shown) return approval.id === shown.id && shown.at <= heardAt;
    return approval.botId === session.botId && created >= session.startedAt && created <= heardAt;
  });
  if (waiting.length === 0) return { reason: "none" };
  if (waiting.length > 1) return { reason: "several" };
  const [approval] = waiting;
  if (approval && approve && !voiceMayAllow(approval)) return { reason: "phone-or-button" };
  return approval ? { approval } : { reason: "none" };
}
