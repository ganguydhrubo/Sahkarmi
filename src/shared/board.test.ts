// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  type BoardCardRecord,
  buildBoardCards,
  columnForDelivery,
  columnForTask,
  emptyBoardState,
  MAX_FIX_ROUNDS,
  parseReviewVerdict,
  pickReviewer,
  reviewRequestMessage,
  stepBoardCard,
  summarizeBoard,
  workMessage,
} from "./board";
import type {
  ApprovalRequest,
  OrchestratorRun,
  OrchestratorTask,
  QueueDelivery,
  QueueSnapshot,
} from "./ipc";

const NOW = Date.parse("2026-12-04T10:00:00.000Z");
const AT = "2026-12-04T10:00:00.000Z";

function delivery(id: string, botId: string, extra: Partial<QueueDelivery> = {}): QueueDelivery {
  return {
    id,
    messageId: `m-${id}`,
    recipientBotId: botId,
    sender: { kind: "user" },
    origin: "owner",
    text: `Task ${id}`,
    attachments: [],
    replyToMessageId: null,
    status: "queued",
    position: null,
    turnId: null,
    error: null,
    createdAt: "2026-12-04T09:00:00.000Z",
    ...extra,
  };
}

function queues(...list: QueueDelivery[]): Record<string, QueueSnapshot> {
  const result: Record<string, QueueSnapshot> = {};
  for (const item of list) {
    const bot = item.recipientBotId;
    result[bot] ??= { botId: bot, paused: false, deliveries: [] };
    result[bot].deliveries.push(item);
  }
  return result;
}

function task(id: string, extra: Partial<OrchestratorTask> = {}): OrchestratorTask {
  return {
    id,
    runId: "run-1",
    title: `Step ${id}`,
    description: `Do ${id}`,
    role: "ops",
    assignedBotId: "asha",
    assignedInstanceId: null,
    dependencies: [],
    inputs: {},
    deliverables: [],
    acceptanceCriteria: ["It is correct"],
    status: "pending",
    attemptCount: 1,
    maxAttempts: 3,
    error: null,
    evidence: [],
    createdAt: "2026-12-04T08:00:00.000Z",
    updatedAt: "2026-12-04T08:30:00.000Z",
    ...extra,
  };
}

function run(tasks: OrchestratorTask[], extra: Partial<OrchestratorRun> = {}): OrchestratorRun {
  return {
    id: "run-1",
    workspaceId: "ws",
    objective: "Big job",
    strategy: "multi-agent",
    status: "running",
    tasks,
    instances: [],
    messages: [],
    deliverables: [],
    error: null,
    startedAt: "2026-12-04T08:00:00.000Z",
    completedAt: null,
    ...extra,
  };
}

function approval(id: string, extra: Partial<ApprovalRequest> = {}): ApprovalRequest {
  return {
    id,
    botId: "asha",
    title: "Send the email",
    details: "To the customer",
    category: "other",
    amount: null,
    status: "pending",
    createdAt: "2026-12-04T09:30:00.000Z",
    decidedAt: null,
    note: null,
    ...extra,
  };
}

function record(extra: Partial<BoardCardRecord> = {}): BoardCardRecord {
  return {
    id: "c1",
    title: "Make the GST summary",
    text: "Make the GST summary for last month",
    botId: "asha",
    createdAt: AT,
    updatedAt: AT,
    workspaceId: "ws",
    acceptanceCriteria: ["Totals match"],
    stage: "doing",
    deliveryId: "d1",
    deliveryIds: ["d1"],
    reviewerBotId: null,
    reviewDeliveryId: null,
    review: null,
    fixRounds: 0,
    waitReason: null,
    doneBy: null,
    movedByOwner: false,
    finishedAt: null,
    ...extra,
  };
}

const BOTS = ["asha", "mitra", "vikram"];
const build = (extra: Partial<Parameters<typeof buildBoardCards>[0]> = {}) =>
  buildBoardCards({
    botIds: BOTS,
    queues: {},
    runs: [],
    approvals: [],
    state: emptyBoardState(),
    now: NOW,
    ...extra,
  });

describe("status to column", () => {
  it("puts a queue message in the right column", () => {
    expect(columnForDelivery("queued")).toBe("todo");
    expect(columnForDelivery("starting")).toBe("doing");
    expect(columnForDelivery("running")).toBe("doing");
    expect(columnForDelivery("running", true)).toBe("needs-ok");
    expect(columnForDelivery("completed")).toBe("done");
    // Failed work is not an approval: back to To do, marked "could not finish".
    expect(columnForDelivery("failed")).toBe("todo");
    expect(columnForDelivery("interrupted")).toBe("todo");
    expect(columnForDelivery("cancelled")).toBeNull();
  });

  it("puts a team-run task in the right column", () => {
    expect(columnForTask("pending")).toBe("todo");
    expect(columnForTask("blocked")).toBe("todo");
    expect(columnForTask("running")).toBe("doing");
    expect(columnForTask("repairing")).toBe("doing");
    expect(columnForTask("completed")).toBe("done");
    expect(columnForTask("failed")).toBe("todo");
    expect(columnForTask("running", true)).toBe("needs-ok");
  });
});

describe("the Board over 0.38 data (no Board notes on disk yet)", () => {
  it("shows queued, running, finished and failed work in the right columns", () => {
    const cards = build({
      queues: queues(
        delivery("q", "asha"),
        delivery("r", "mitra", { status: "running", turnId: "t-r" }),
        delivery("c", "vikram", { status: "completed", turnId: "t-c" }),
        delivery("f", "asha", { status: "failed", error: "No credit" }),
        delivery("x", "asha", { status: "cancelled" }),
      ),
    });
    const column = (id: string) => cards.find((card) => card.key === `delivery:${id}`)?.column;
    expect(column("q")).toBe("todo");
    expect(column("r")).toBe("doing");
    expect(column("c")).toBe("done");
    expect(column("f")).toBe("todo");
    expect(column("x")).toBeUndefined();
    expect(cards.find((card) => card.key === "delivery:r")?.running).toBe(true);
    expect(cards.find((card) => card.key === "delivery:f")?.waitReason).toBe("failed");
  });

  it("leaves out app notes, team-run messages, coworker-to-coworker messages and other teams", () => {
    const cards = build({
      queues: queues(
        delivery("sys", "asha", { origin: "system" }),
        delivery("team", "asha", { origin: "team-run" }),
        delivery("bot", "asha", { sender: { kind: "bot", botId: "mitra" } }),
        delivery("other", "stranger"),
        delivery("old", "asha", { status: "completed", createdAt: "2026-10-01T09:00:00.000Z" }),
        delivery("retried", "asha", { status: "failed", retriedAs: "again" }),
        delivery("again", "asha", { status: "running" }),
        delivery("routine", "asha", { origin: "routine" }),
      ),
    });
    expect(cards.map((card) => card.key).sort()).toEqual(["delivery:again", "delivery:routine"]);
  });

  it("moves running work to Needs your OK while its approval is open", () => {
    const cards = build({
      queues: queues(delivery("r", "asha", { status: "running", turnId: "turn-1" })),
      approvals: [approval("a1", { taskId: "turn-1" }), approval("a2", { botId: "mitra" })],
    });
    const card = cards.find((item) => item.key === "delivery:r");
    expect(card?.column).toBe("needs-ok");
    expect(card?.waitReason).toBe("approval");
    expect(card?.approvalId).toBe("a1");
    // The approval with no card of its own work gets a card; the linked one does not get two.
    expect(cards.filter((item) => item.kind === "approval").map((item) => item.key)).toEqual([
      "approval:a2",
    ]);
    expect(cards.find((item) => item.key === "approval:a2")?.canMove).toBe(false);
  });

  it("shows team-run tasks, the open dependency and the review evidence", () => {
    const cards = build({
      runs: [
        run(
          [
            task("a", { status: "running" }),
            task("b", { status: "blocked", dependencies: ["a"] }),
            task("c", {
              status: "completed",
              evidence: [
                {
                  type: "review",
                  passed: true,
                  verdict: "passed",
                  summary: "Looks right",
                  timestamp: AT,
                },
              ],
            }),
            task("d", { status: "failed", error: "Broke" }),
            task("e", { status: "pending", assignedBotId: "stranger" }),
          ],
          { waitingOn: null },
        ),
      ],
    });
    const card = (id: string) => cards.find((item) => item.key === `task:run-1:${id}`);
    expect(card("a")?.column).toBe("doing");
    expect(card("b")?.column).toBe("todo");
    expect(card("b")?.blockedBy).toEqual(["Step a"]);
    expect(card("c")?.column).toBe("done");
    expect(card("c")?.review).toMatchObject({ verdict: "pass", reason: "Looks right" });
    expect(card("d")?.column).toBe("todo");
    expect(card("d")?.waitReason).toBe("failed");
    expect(card("e")).toBeUndefined();
    expect(card("a")?.canReassign).toBe(false);
  });

  it("puts a task that waits on an approval in Needs your OK, and drops unstarted work of a dead run", () => {
    const waiting = build({
      runs: [
        run([task("a", { status: "running" })], {
          status: "paused",
          waitingOn: { approvalId: "a1", botId: "asha", taskId: "a", title: "Send" },
        }),
      ],
      approvals: [approval("a1")],
    });
    expect(waiting.map((card) => [card.key, card.column])).toEqual([["task:run-1:a", "needs-ok"]]);
    const dead = build({
      runs: [run([task("a", { status: "completed" }), task("b")], { status: "failed" })],
    });
    expect(dead.map((card) => card.key)).toEqual(["task:run-1:a"]);
  });

  it("keeps the owner's own move until the work itself moves on", () => {
    const state = {
      ...emptyBoardState(),
      moves: [{ key: "delivery:q", column: "done" as const, basis: "todo" as const, at: AT }],
    };
    const parked = build({ queues: queues(delivery("q", "asha")), state });
    expect(parked[0]).toMatchObject({ column: "done", derivedColumn: "todo", movedByOwner: true });
    const moved = build({ queues: queues(delivery("q", "asha", { status: "running" })), state });
    expect(moved[0]).toMatchObject({ column: "doing", movedByOwner: false });
  });

  it("shows a Board card once, not also as the messages it sent", () => {
    const state = {
      ...emptyBoardState(),
      cards: [record({ deliveryIds: ["d1", "rev1"], stage: "doing" })],
      hidden: ["adopted"],
    };
    const cards = build({
      queues: queues(
        delivery("d1", "asha", { status: "queued" }),
        delivery("rev1", "mitra", { status: "completed", turnId: "t-rev" }),
        delivery("adopted", "vikram", { status: "failed" }),
      ),
      state,
    });
    expect(cards.map((card) => card.key)).toEqual(["card:c1"]);
    // Handed over but not started yet: still To do.
    expect(cards[0]?.column).toBe("todo");
    expect(cards[0]?.turns).toEqual([{ botId: "mitra", turnId: "t-rev" }]);
  });
});

describe("the morning summary", () => {
  it("counts yesterday's finished work and what waits for the owner's approval", () => {
    // The owner's own calendar day, whatever the time zone of the PC.
    const local = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();
    const now = new Date(2026, 11, 4, 10).getTime();
    const cards = build({
      now,
      queues: queues(
        delivery("y1", "asha", { status: "completed", createdAt: local(3, 0) }),
        delivery("y2", "asha", { status: "completed", createdAt: local(3, 23) }),
        delivery("today", "asha", { status: "completed", createdAt: local(4, 1) }),
        delivery("older", "asha", { status: "completed", createdAt: local(2, 23) }),
        delivery("f", "mitra", { status: "failed", createdAt: local(4, 9) }),
      ),
      approvals: [approval("a1")],
    });
    // Home says "waiting for your approval": the failed task needs the owner, but no approval.
    expect(cards.filter((card) => card.waiting)).toHaveLength(2);
    expect(summarizeBoard(cards, now)).toEqual({ finishedYesterday: 2, waiting: 1 });
    expect(summarizeBoard([], NOW)).toEqual({ finishedYesterday: 0, waiting: 0 });
  });
});

describe("review state machine", () => {
  const finished = { type: "work-finished", reviewOn: true, reviewerBotId: "mitra" } as const;

  it("PASS: finished work goes to Review, a pass takes it to Done", () => {
    const review = stepBoardCard(record(), finished, AT);
    expect(review.action).toBe("ask-review");
    expect(review.card).toMatchObject({ stage: "review", reviewerBotId: "mitra" });
    const done = stepBoardCard(
      { ...review.card, reviewDeliveryId: "rev1" },
      { type: "verdict", verdict: "pass", reason: "All good" },
      AT,
    );
    expect(done.action).toBe("none");
    expect(done.card).toMatchObject({
      stage: "done",
      doneBy: "review",
      reviewDeliveryId: null,
      finishedAt: AT,
      review: { verdict: "pass", reason: "All good", reviewerBotId: "mitra" },
    });
  });

  it("FIX: back to In progress with the reason, and the coworker is asked to fix it", () => {
    const review = stepBoardCard(record(), finished, AT).card;
    const fix = stepBoardCard(
      review,
      { type: "verdict", verdict: "fix", reason: "Totals are wrong" },
      AT,
    );
    expect(fix.action).toBe("send-fix");
    expect(fix.card).toMatchObject({
      stage: "doing",
      fixRounds: 1,
      review: { verdict: "fix", reason: "Totals are wrong" },
    });
  });

  it("never loops: after two fix rounds the card waits for the owner", () => {
    let card = record();
    const sent: string[] = [];
    for (let round = 0; round < 10; round += 1) {
      const review = stepBoardCard(card, finished, AT);
      if (review.action !== "ask-review") break;
      const verdict = stepBoardCard(
        review.card,
        { type: "verdict", verdict: "fix", reason: "Still wrong" },
        AT,
      );
      card = verdict.card;
      sent.push(verdict.action);
    }
    expect(sent).toEqual(["send-fix", "send-fix", "none"]);
    expect(card).toMatchObject({
      stage: "needs-ok",
      waitReason: "fix-limit",
      fixRounds: MAX_FIX_ROUNDS,
    });
    // Parked for the owner: nothing a coworker does moves it again.
    expect(stepBoardCard(card, finished, AT)).toEqual({ card, action: "none" });
    expect(
      stepBoardCard(card, { type: "verdict", verdict: "pass", reason: "" }, AT).card.stage,
    ).toBe("needs-ok");
  });

  it("never reaches Done without a PASS unless the owner moves it or review is off", () => {
    const noReviewer = stepBoardCard(
      record(),
      { type: "work-finished", reviewOn: true, reviewerBotId: null },
      AT,
    );
    expect(noReviewer.card).toMatchObject({ stage: "needs-ok", waitReason: "no-reviewer" });
    const sameCoworker = stepBoardCard(
      record(),
      { type: "work-finished", reviewOn: true, reviewerBotId: "asha" },
      AT,
    );
    expect(sameCoworker.card.stage).toBe("needs-ok");
    const unclear = stepBoardCard(
      record({ stage: "review", reviewerBotId: "mitra" }),
      { type: "review-failed", reason: "review-unclear" },
      AT,
    );
    expect(unclear.card).toMatchObject({ stage: "needs-ok", waitReason: "review-unclear" });
    const off = stepBoardCard(
      record(),
      { type: "work-finished", reviewOn: false, reviewerBotId: null },
      AT,
    );
    expect(off.card).toMatchObject({ stage: "done", doneBy: "no-review" });
    const failed = stepBoardCard(record(), { type: "work-failed", reason: "failed" }, AT);
    expect(failed.card).toMatchObject({ stage: "needs-ok", waitReason: "failed" });
  });

  it("owner override: his move wins, and a late verdict cannot undo it", () => {
    const inReview = record({ stage: "review", reviewerBotId: "mitra", reviewDeliveryId: "rev1" });
    const done = stepBoardCard(inReview, { type: "owner-move", column: "done" }, AT);
    expect(done.card).toMatchObject({
      stage: "done",
      doneBy: "owner",
      movedByOwner: true,
      reviewDeliveryId: null,
      deliveryId: null,
    });
    expect(
      stepBoardCard(done.card, { type: "verdict", verdict: "fix", reason: "Late" }, AT).card,
    ).toBe(done.card);
    // Out of a "sent back twice" wait, straight to Done.
    const parked = record({ stage: "needs-ok", waitReason: "fix-limit", fixRounds: 2 });
    expect(stepBoardCard(parked, { type: "owner-move", column: "done" }, AT).card.stage).toBe(
      "done",
    );
    // Asking for a check himself starts the fix count again.
    const again = stepBoardCard(
      parked,
      { type: "owner-move", column: "review", reviewerBotId: "mitra" },
      AT,
    );
    expect(again.action).toBe("ask-review");
    expect(again.card).toMatchObject({ stage: "review", fixRounds: 0, reviewerBotId: "mitra" });
    // Back out of Done clears how it got there.
    const back = stepBoardCard(done.card, { type: "owner-move", column: "todo" }, AT);
    expect(back.card).toMatchObject({ stage: "todo", doneBy: null, finishedAt: null });
  });

  it("giving the card to someone else starts the work afresh", () => {
    const reassigned = stepBoardCard(
      record({ stage: "needs-ok", waitReason: "fix-limit", fixRounds: 2 }),
      { type: "reassigned", botId: "vikram" },
      AT,
    );
    expect(reassigned.action).toBe("send-work");
    expect(reassigned.card).toMatchObject({
      botId: "vikram",
      stage: "doing",
      fixRounds: 0,
      review: null,
      waitReason: null,
    });
  });
});

describe("the reviewer's answer", () => {
  it("reads the fixed two-line form, however it is decorated", () => {
    expect(
      parseReviewVerdict("Looks fine.\nVERDICT: PASS\nREASON: Totals match the sheet."),
    ).toEqual({ verdict: "pass", reason: "Totals match the sheet." });
    expect(parseReviewVerdict("**VERDICT:** FIX\n**REASON:** March is missing.")).toEqual({
      verdict: "fix",
      reason: "March is missing.",
    });
    expect(parseReviewVerdict("- verdict - pass\n- reason: ok")).toEqual({
      verdict: "pass",
      reason: "ok",
    });
    // The last verdict in the reply is the one that counts.
    expect(parseReviewVerdict("VERDICT: PASS\nwait\nVERDICT: FIX\nREASON: No.")?.verdict).toBe(
      "fix",
    );
    expect(parseReviewVerdict("VERDICT: PASS")).toEqual({ verdict: "pass", reason: "" });
  });

  it("treats anything else as not clear", () => {
    expect(parseReviewVerdict("I think it passes.")).toBeNull();
    expect(parseReviewVerdict("VERDICT: MAYBE")).toBeNull();
    expect(parseReviewVerdict("")).toBeNull();
    expect(parseReviewVerdict(null)).toBeNull();
  });
});

describe("who reviews", () => {
  const team = [
    { id: "mitra", workspaceId: "ws", name: "Mitra", role: "Team · Lead" },
    { id: "asha", workspaceId: "ws", name: "Asha", role: "Team · Accounts and GST" },
    { id: "vikram", workspaceId: "ws", name: "Vikram", role: "Team · Sales" },
    { id: "far", workspaceId: "other", name: "Far", role: "Accounts" },
  ];
  const card = (botId: string, text: string) => ({ botId, text, title: text, workspaceId: "ws" });

  it("is never the coworker that did the work", () => {
    for (const bot of team) {
      expect(pickReviewer(card(bot.id, "Anything"), team, "mitra")).not.toBe(bot.id);
    }
    expect(pickReviewer(card("asha", "Anything"), [team[1] as (typeof team)[number]], null)).toBe(
      null,
    );
  });

  it("prefers the role that matches, then the lead, and stays inside the workspace", () => {
    expect(pickReviewer(card("vikram", "Check the accounts for March"), team, "mitra")).toBe(
      "asha",
    );
    expect(pickReviewer(card("vikram", "Write a poem"), team, "mitra")).toBe("mitra");
    expect(pickReviewer(card("mitra", "Write a poem"), team, "mitra")).toBe("asha");
    expect(pickReviewer(card("asha", "Accounts"), team, null)).not.toBe("far");
  });
});

describe("messages to the coworkers", () => {
  it("adds what done means to the work message, and asks for the fixed form in a review", () => {
    expect(workMessage({ text: "Do it", acceptanceCriteria: [] })).toBe("Do it");
    expect(workMessage({ text: "Do it", acceptanceCriteria: ["A", "B"] })).toBe(
      "Do it\n\nDone when:\n- A\n- B",
    );
    const request = reviewRequestMessage(
      { title: "T", text: "Do it", acceptanceCriteria: ["A"] },
      "Asha",
      "Here is the result",
      ["summary.xlsx"],
    );
    expect(request).toContain("Here is the result");
    expect(request).toContain("- A");
    expect(request).toContain("summary.xlsx");
    expect(request).toContain("VERDICT: PASS");
    // The question itself is never an answer, even if a coworker echoes it back.
    expect(parseReviewVerdict(request)).toBeNull();
  });
});

describe("follow-ups join their task (A13 point 23)", () => {
  const at = (minutes: number) =>
    new Date(Date.parse("2026-12-04T09:00:00.000Z") + minutes * 60_000).toISOString();
  const cards = (...texts: [string, number, Partial<QueueDelivery>?][]) =>
    buildBoardCards({
      botIds: ["asha"],
      queues: queues(
        ...texts.map(([text, minutes, extra], index) =>
          delivery(`d${index}`, "asha", {
            text,
            createdAt: at(minutes),
            status: "completed",
            turnId: `t${index}`,
            ...extra,
          }),
        ),
      ),
      runs: [],
      approvals: [],
      state: emptyBoardState(),
      now: Date.parse(at(200)),
    });

  it("shows one card for a task and its short follow-ups, as the newest part stands", () => {
    const [card, ...rest] = cards(
      ["# Find **LinkedIn** jobs above 18 LPA\nin Pune", 0],
      ["fix it", 5],
      ["next 18 lpa and finish", 9],
      ["Keep going, only 18 LPA or above, then finish.", 20, { status: "running" }],
    );
    expect(rest).toEqual([]);
    expect(card).toMatchObject({
      key: "delivery:d0",
      title: "Find LinkedIn jobs above 18 LPA",
      column: "doing",
      running: true,
    });
    expect(card?.turns).toHaveLength(4);
  });

  it("a new task, or one much later, is a card of its own", () => {
    expect(
      cards(
        ["Write the offer letter", 0],
        ["Make the salary sheet for December", 5],
        ["Next week's rota for the shop", 8],
        ["continue", 190],
      ),
    ).toHaveLength(4);
  });
});
