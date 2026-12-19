import { describe, expect, it } from "vitest";
import type { ApprovalRequest } from "../shared/ipc";
import { pickVoiceApproval } from "./voice-approval";

const T0 = Date.UTC(2026, 11, 17, 9, 0, 0);

function approval(id: string, botId: string, at: number, extra: Partial<ApprovalRequest> = {}) {
  return {
    id,
    botId,
    title: id,
    details: "",
    category: "other",
    amount: null,
    status: "pending",
    createdAt: new Date(at).toISOString(),
    decidedAt: null,
    note: null,
    ...extra,
  } as ApprovalRequest;
}

const session = { id: "live-1", botId: "maya", startedAt: T0 };

describe("voice approvals are bound to the exact request", () => {
  it("answers the one request this coworker raised during this session, shown before the owner spoke", () => {
    const pick = pickVoiceApproval(
      [approval("a", "maya", T0 + 1_000)],
      session,
      "live-1",
      T0 + 5_000,
    );
    expect(pick).toEqual({ approval: expect.objectContaining({ id: "a" }) });
  });

  it("never answers another coworker's request, an older one, or one that appeared while the owner was speaking", () => {
    const approvals = [
      approval("other-bot", "ravi", T0 + 1_000),
      approval("before-live", "maya", T0 - 60_000),
      approval("mid-word", "maya", T0 + 6_000),
      approval("done", "maya", T0 + 1_000, { status: "approved" }),
      approval("expired", "maya", T0 + 1_000, { expiresAt: new Date(T0 + 2_000).toISOString() }),
    ];
    expect(pickVoiceApproval(approvals, session, "live-1", T0 + 5_000)).toEqual({ reason: "none" });
  });

  it("decides nothing when several requests wait, or when the session is not the live one", () => {
    const two = [approval("a", "maya", T0 + 1_000), approval("b", "maya", T0 + 2_000)];
    expect(pickVoiceApproval(two, session, "live-1", T0 + 5_000)).toEqual({ reason: "several" });
    expect(pickVoiceApproval(two.slice(0, 1), session, "old-session", T0 + 5_000)).toEqual({
      reason: "no-session",
    });
    expect(pickVoiceApproval(two.slice(0, 1), null, "live-1", T0 + 5_000)).toEqual({
      reason: "no-session",
    });
  });

  it("takes no spoken yes or no for a critical card: phone or Allow only", () => {
    const pick = pickVoiceApproval(
      [approval("c", "maya", T0 + 1_000, { noVoice: true })],
      session,
      "live-1",
      T0 + 5_000,
    );
    expect(pick).toEqual({ reason: "phone-or-button" });
  });
});
