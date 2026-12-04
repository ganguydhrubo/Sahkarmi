// @vitest-environment node

import { describe, expect, it } from "vitest";
import type { AgentEvent, ApprovalRequest, BotSummary } from "../shared/ipc";
import { notificationForAgentEvent, notificationsForNewApprovals } from "./agent-notifications";

function coworker(id: string, name: string, notifications = true): BotSummary {
  return { id, name, notifications } as unknown as BotSummary;
}

function request(
  id: string,
  botId: string,
  title: string,
  status: ApprovalRequest["status"] = "pending",
): ApprovalRequest {
  return { id, botId, title, status } as unknown as ApprovalRequest;
}

const team = [coworker("b-ana", "Ana"), coworker("b-ravi", "Ravi", false)];

function finished(botId: string, status = "completed", quiet?: boolean): AgentEvent {
  return {
    type: "turn-completed",
    botId,
    threadId: "th",
    turnId: "tu",
    status,
    ...(quiet === undefined ? {} : { quiet }),
  };
}

function asking(botId: string): AgentEvent {
  return { type: "prompt", requestId: 1, botId, threadId: "th", turnId: "tu", questions: [] };
}

describe("notificationForAgentEvent", () => {
  it("announces a finished turn", () => {
    expect(notificationForAgentEvent(finished("b-ana"), team)).toEqual({
      title: "Ana",
      body: "Finished working.",
      botId: "b-ana",
    });
  });

  it("announces a question for the owner", () => {
    expect(notificationForAgentEvent(asking("b-ana"), team)).toEqual({
      title: "Ana",
      body: "Needs your input.",
      botId: "b-ana",
    });
  });

  it("stays quiet for failed or interrupted turns", () => {
    expect(notificationForAgentEvent(finished("b-ana", "failed"), team)).toBeNull();
    expect(notificationForAgentEvent(finished("b-ana", "interrupted"), team)).toBeNull();
  });

  it("stays quiet for runs marked quiet, but not quiet:false", () => {
    expect(notificationForAgentEvent(finished("b-ana", "completed", true), team)).toBeNull();
    expect(notificationForAgentEvent(finished("b-ana", "completed", false), team)).not.toBeNull();
  });

  it("respects the coworker's notifications switch", () => {
    expect(notificationForAgentEvent(finished("b-ravi"), team)).toBeNull();
    expect(notificationForAgentEvent(asking("b-ravi"), team)).toBeNull();
  });

  it("returns null for unknown coworkers", () => {
    expect(notificationForAgentEvent(finished("b-ghost"), team)).toBeNull();
    expect(notificationForAgentEvent(asking("b-ghost"), [])).toBeNull();
  });

  it("ignores every other event type", () => {
    const others: AgentEvent[] = [
      { type: "approvals-changed", approvals: [] },
      { type: "bots-changed", bots: team },
      { type: "turn-retrying", botId: "b-ana", attempt: 1, maxRetries: 3, delayMs: 100 },
    ];
    for (const event of others) expect(notificationForAgentEvent(event, team)).toBeNull();
  });
});

describe("notificationsForNewApprovals", () => {
  it("notifies each new pending request once", () => {
    const seen = new Set<string>();
    const list = [request("ap-1", "b-ana", "Send the invoice")];
    expect(notificationsForNewApprovals(list, team, seen)).toEqual([
      {
        title: "Ana needs your approval",
        body: "Send the invoice",
        botId: "b-ana",
        approvalId: "ap-1",
      },
    ]);
    expect([...seen]).toEqual(["ap-1"]);
    expect(notificationsForNewApprovals(list, team, seen)).toEqual([]);
  });

  it("keeps list order and only reports the new ones", () => {
    const seen = new Set(["ap-1"]);
    const list = [
      request("ap-3", "b-ana", "Third"),
      request("ap-1", "b-ana", "First"),
      request("ap-2", "b-ana", "Second"),
    ];
    const out = notificationsForNewApprovals(list, team, seen);
    expect(out.map((item) => item.approvalId)).toEqual(["ap-3", "ap-2"]);
  });

  it("skips requests that are not pending and forgets them", () => {
    const seen = new Set(["ap-1", "ap-old"]);
    const list = [
      request("ap-1", "b-ana", "Done", "approved"),
      request("ap-2", "b-ana", "Late", "expired"),
      request("ap-4", "b-ana", "No", "rejected"),
    ];
    expect(notificationsForNewApprovals(list, team, seen)).toEqual([]);
    expect(seen.size).toBe(0);
  });

  it("silences coworkers with notifications off but still marks them seen", () => {
    const seen = new Set<string>();
    const list = [request("ap-9", "b-ravi", "Pay rent")];
    expect(notificationsForNewApprovals(list, team, seen)).toEqual([]);
    expect(seen.has("ap-9")).toBe(true);
    const turnedOn = [coworker("b-ravi", "Ravi", true)];
    expect(notificationsForNewApprovals(list, turnedOn, seen)).toEqual([]);
  });

  it("names an unknown coworker generically", () => {
    const out = notificationsForNewApprovals(
      [request("ap-5", "b-gone", "Delete files")],
      team,
      new Set(),
    );
    expect(out).toEqual([
      {
        title: "A coworker needs your approval",
        body: "Delete files",
        botId: "b-gone",
        approvalId: "ap-5",
      },
    ]);
  });

  it("leaves botId undefined when the request has none", () => {
    const [only] = notificationsForNewApprovals([request("ap-6", "", "Hi")], team, new Set());
    expect(only?.botId).toBeUndefined();
    expect(only?.title).toBe("A coworker needs your approval");
    expect(only?.approvalId).toBe("ap-6");
  });

  it("uses a fallback body for an empty title", () => {
    const [only] = notificationsForNewApprovals([request("ap-7", "b-ana", "")], team, new Set());
    expect(only?.body).toBe("Open Sahkarmi to approve or decline.");
  });

  it("collapses whitespace and trims the body", () => {
    const [only] = notificationsForNewApprovals(
      [request("ap-8", "b-ana", "  Book\n\n a   cab\tnow  ")],
      team,
      new Set(),
    );
    expect(only?.body).toBe("Book a cab now");
  });

  it("gives an empty body for a whitespace-only title", () => {
    const [only] = notificationsForNewApprovals(
      [request("ap-w", "b-ana", " \n ")],
      team,
      new Set(),
    );
    expect(only?.body).toBe("");
  });

  it("keeps a 160-character body and clips longer ones to 160 with an ellipsis", () => {
    const exact = "a".repeat(160);
    const long = "b".repeat(161);
    const out = notificationsForNewApprovals(
      [request("ap-x", "b-ana", exact), request("ap-y", "b-ana", long)],
      team,
      new Set(),
    );
    expect(out[0]?.body).toBe(exact);
    expect(out[1]?.body).toBe(`${"b".repeat(159)}…`);
    expect(out[1]?.body).toHaveLength(160);
  });

  it("measures length after collapsing whitespace", () => {
    const spaced = `${"c ".repeat(80)}`.replace(/ /g, "   ");
    const [only] = notificationsForNewApprovals(
      [request("ap-z", "b-ana", spaced)],
      team,
      new Set(),
    );
    expect(only?.body).toBe("c ".repeat(80).trim());
  });

  it("prunes seen ids that are no longer pending in the list", () => {
    const seen = new Set(["ap-a", "ap-b"]);
    notificationsForNewApprovals([request("ap-b", "b-ana", "x")], team, seen);
    expect([...seen]).toEqual(["ap-b"]);
    expect(notificationsForNewApprovals([], team, seen)).toEqual([]);
    expect(seen.size).toBe(0);
  });
});
