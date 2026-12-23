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
    permissionCategory: "file_modify",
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

  it("takes no spoken yes for a connected app, a web API or a coworker's own question", () => {
    for (const category of ["data", "other"] as const) {
      const card = approval("a", "maya", T0 + 1_000, { category, permissionCategory: undefined });
      expect(pickVoiceApproval([card], session, "live-1", T0 + 5_000)).toEqual({
        reason: "phone-or-button",
      });
    }
  });

  it("takes no spoken yes for a critical card (phone or Allow only), but always a spoken no", () => {
    const pick = pickVoiceApproval(
      [approval("c", "maya", T0 + 1_000, { noVoice: true })],
      session,
      "live-1",
      T0 + 5_000,
    );
    expect(pick).toEqual({ reason: "phone-or-button" });
    const no = pickVoiceApproval(
      [approval("c", "maya", T0 + 1_000, { noVoice: true })],
      session,
      "live-1",
      T0 + 5_000,
      false,
    );
    expect(no).toMatchObject({ approval: { id: "c" } });
  });

  it("never lets a voice pay, send, post, delete, install or run commands (owner, 22 Dec)", () => {
    for (const permissionCategory of [
      "payments",
      "external_messages",
      "publication",
      "file_delete",
      "shell",
      "account_settings",
      "official_forms",
      "business_actions",
      "app_updates",
    ] as const) {
      const pick = pickVoiceApproval(
        [approval("c", "maya", T0 + 1_000, { permissionCategory })],
        session,
        "live-1",
        T0 + 5_000,
      );
      expect(pick, permissionCategory).toEqual({ reason: "phone-or-button" });
    }
    const pay = approval("p", "maya", T0 + 1_000, { category: "payment" });
    expect(pickVoiceApproval([pay], session, "live-1", T0 + 5_000)).toEqual({
      reason: "phone-or-button",
    });
  });

  it("answers only the request the pop-up shows, of any coworker, shown before the words", () => {
    const waiting = [approval("a", "maya", T0 - 60_000), approval("b", "ravi", T0 + 1_000)];
    const say = (at: number, shownAt: number) =>
      pickVoiceApproval(waiting, session, "live-1", at, true, { id: "a", at: shownAt });
    expect(say(T0 + 5_000, T0 + 2_000)).toMatchObject({ approval: { id: "a" } });
    expect(say(T0 + 5_000, T0 + 6_000)).toEqual({ reason: "none" });
  });
});
