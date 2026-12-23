import { describe, expect, it } from "vitest";
import { buildBoardCards, emptyBoardState } from "../../shared/board";
import type { ApprovalRequest, SecureInputRequest } from "../../shared/ipc";
import { listOwnerAsks, needsYouTotal } from "./owner-asks";

const secure = {
  id: "s1",
  botId: "sheet",
  kind: "password",
  label: "Password",
  origin: "https://www.mail.example",
  tabId: "t",
  createdAt: "2026-12-23T04:00:00.000Z",
} as SecureInputRequest;

describe("one 'Needs you' list (A13 point 11)", () => {
  it("counts sign-ins, take-overs and questions with the approvals", () => {
    const asks = listOwnerAsks({
      secureInputs: [secure],
      takeovers: [{ id: "t1", botId: "a", reason: "Solve the puzzle", createdAt: "" }],
      prompts: {
        b: {
          type: "prompt",
          requestId: 4,
          botId: "b",
          threadId: "",
          turnId: "",
          questions: [],
        },
        c: undefined,
      },
    });
    expect(asks.map((ask) => ask.botId)).toEqual(["sheet", "a", "b"]);
    expect(asks[0]?.title).toBe("Enter your password · mail.example");
    const approvals = [{ status: "pending" }, { status: "approved" }] as ApprovalRequest[];
    expect(needsYouTotal(approvals, asks)).toBe(4);
  });

  it("the Board shows them under Needs your OK", () => {
    const cards = buildBoardCards({
      botIds: ["sheet"],
      queues: {},
      runs: [],
      approvals: [],
      asks: listOwnerAsks({ secureInputs: [secure], takeovers: [], prompts: {} }),
      state: emptyBoardState(),
      now: Date.parse("2026-12-23T04:10:00.000Z"),
    });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ column: "needs-ok", waiting: true, approvalId: null });
  });
});
