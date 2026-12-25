// @vitest-environment node
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIX_NOTE_PREFIX, REVIEW_NOTE_PREFIX } from "../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  BotSummary,
  ConversationMessage,
  ConversationSnapshot,
  QueueDelivery,
  QueuedMessageReceipt,
  QueueSnapshot,
  SendMessageInput,
  WorkspaceState,
} from "../shared/ipc";
import { type BoardPort, BoardService, type BoardServiceOptions } from "./board-service";
import { BoardStore } from "./board-store";

/** A stand-in for the coworkers: the same queue calls the app has, answered by the test. */
class FakeTeam extends EventEmitter implements BoardPort {
  bots: BotSummary[] = [
    { id: "mitra", workspaceId: "ws", name: "Mitra", role: "Team · Lead", description: "" },
    { id: "asha", workspaceId: "ws", name: "Asha", role: "Team · Accounts", description: "" },
    { id: "vikram", workspaceId: "ws", name: "Vikram", role: "Team · Sales", description: "" },
  ] as BotSummary[];
  deliveries: QueueDelivery[] = [];
  messages = new Map<string, ConversationMessage[]>();
  sent: SendMessageInput[] = [];
  failSend = false;
  #count = 0;

  async sendMessage(input: SendMessageInput): Promise<QueuedMessageReceipt> {
    if (this.failSend) throw new Error("No AI connected");
    this.sent.push(input);
    this.#count += 1;
    const delivery: QueueDelivery = {
      id: `d${this.#count}`,
      messageId: `m${this.#count}`,
      recipientBotId: input.botId,
      sender: { kind: "user" },
      origin: input.origin ?? "owner",
      text: input.text,
      attachments: [],
      replyToMessageId: null,
      status: "queued",
      position: 0,
      turnId: null,
      error: null,
      createdAt: new Date().toISOString(),
    };
    this.deliveries.push(delivery);
    this.#changed(input.botId);
    return {
      messageId: delivery.messageId,
      deliveries: [{ id: delivery.id, recipientBotId: input.botId, status: "queued", position: 0 }],
    };
  }

  async cancelQueuedMessage(botId: string, deliveryId: string): Promise<void> {
    this.set(deliveryId, "cancelled");
    this.#changed(botId);
  }

  listQueue(botId: string): QueueSnapshot {
    return {
      botId,
      paused: false,
      deliveries: this.deliveries.filter((item) => item.recipientBotId === botId),
    };
  }

  async readConversation(botId: string): Promise<ConversationSnapshot> {
    return {
      botId,
      threadId: "thread",
      activeTurnId: null,
      revision: 1,
      messages: this.messages.get(botId) ?? [],
    };
  }

  listBots(): BotSummary[] {
    return this.bots;
  }

  listWorkspaces(): WorkspaceState {
    return {
      activeWorkspaceId: "ws",
      workspaces: [{ id: "ws", name: "Team", ceoBotId: "mitra" }],
    } as unknown as WorkspaceState;
  }

  listApprovals(): ApprovalRequest[] {
    return [];
  }

  get(id: string): QueueDelivery {
    const found = this.deliveries.find((item) => item.id === id);
    if (!found) throw new Error(`no delivery ${id}`);
    return found;
  }

  set(id: string, status: QueueDelivery["status"]): void {
    this.get(id).status = status;
  }

  last(botId: string): QueueDelivery {
    const found = [...this.deliveries].reverse().find((item) => item.recipientBotId === botId);
    if (!found) throw new Error(`nothing sent to ${botId}`);
    return found;
  }

  /** The coworker starts the message. */
  start(id: string): void {
    this.set(id, "running");
    this.get(id).turnId = `turn-${id}`;
    this.#changed(this.get(id).recipientBotId);
  }

  /** The coworker finishes the message with this reply. */
  finish(id: string, reply: string, files: string[] = []): void {
    const delivery = this.get(id);
    delivery.status = "completed";
    delivery.turnId = `turn-${id}`;
    const list = this.messages.get(delivery.recipientBotId) ?? [];
    list.push({
      id: `reply-${id}`,
      author: "assistant",
      text: reply,
      createdAt: new Date().toISOString(),
      status: "completed",
      turnId: delivery.turnId,
      attachments: files.map((name) => ({ id: `local:${name}`, name })),
    } as ConversationMessage);
    this.messages.set(delivery.recipientBotId, list);
    this.#changed(delivery.recipientBotId);
  }

  fail(id: string, status: "failed" | "interrupted" = "failed"): void {
    this.set(id, status);
    this.#changed(this.get(id).recipientBotId);
  }

  #changed(botId: string): void {
    const event: AgentEvent = { type: "queue-changed", snapshot: this.listQueue(botId) };
    this.emit("event", event);
  }
}

const dirs: string[] = [];
const services: BoardService[] = [];
afterEach(async () => {
  for (const service of services.splice(0)) service.stop();
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function setup(options: BoardServiceOptions = {}, dir?: string, team = new FakeTeam()) {
  const folder = dir ?? (await mkdtemp(join(tmpdir(), "sahkarmi-board-service-")));
  if (!dir) dirs.push(folder);
  const store = new BoardStore(folder);
  await store.initialize();
  const changes: number[] = [];
  const service = new BoardService(store, team, {
    retryGraceMs: 0,
    onChanged: (state) => changes.push(state.cards.length),
    ...options,
  });
  services.push(service);
  service.start();
  await service.idle();
  const card = () => {
    const found = service.get().cards[0];
    if (!found) throw new Error("no card");
    return found;
  };
  return { team, service, store, folder, changes, card };
}

/** Creates a card for Asha, lets her finish it, and returns the review request sent out. */
async function finishedCard(ctx: Awaited<ReturnType<typeof setup>>, reply = "Here is the summary") {
  const made = await ctx.service.createCard({
    botId: "asha",
    text: "Make the GST summary for last month",
    acceptanceCriteria: ["Totals match the sales sheet"],
  });
  const work = ctx.card().deliveryId as string;
  ctx.team.start(work);
  ctx.team.finish(work, reply, ["gst-summary.xlsx"]);
  await ctx.service.idle();
  return { made, work };
}

describe("BoardService", () => {
  it("hands a new card to its coworker through the normal send path", async () => {
    const ctx = await setup();
    const result = await ctx.service.createCard({
      botId: "asha",
      text: "Make the GST summary for last month",
      acceptanceCriteria: ["Totals match the sales sheet", "  "],
    });
    expect(result.problem).toBeUndefined();
    expect(result.key).toBe(`card:${ctx.card().id}`);
    expect(ctx.team.sent).toEqual([
      {
        botId: "asha",
        origin: "owner",
        text: "Make the GST summary for last month\n\nDone when:\n- Totals match the sales sheet",
      },
    ]);
    expect(ctx.card()).toMatchObject({
      botId: "asha",
      stage: "doing",
      title: "Make the GST summary for last month",
      deliveryId: "d1",
      acceptanceCriteria: ["Totals match the sales sheet"],
      workspaceId: "ws",
    });
    expect(ctx.changes.length).toBeGreaterThan(0);
  });

  it("says so, and makes no card, when the work cannot be handed over", async () => {
    const ctx = await setup();
    ctx.team.failSend = true;
    const result = await ctx.service.createCard({ botId: "asha", text: "Do it" });
    expect(result.problem).toBe("send-failed");
    expect(ctx.service.get().cards).toEqual([]);
    expect((await ctx.service.createCard({ botId: "nobody", text: "Do it" })).problem).toBe(
      "no-coworker",
    );
  });

  it("PASS: asks a different coworker to check finished work, then moves it to Done", async () => {
    const reviewed = vi.fn();
    const ctx = await setup({ onReviewed: reviewed });
    await finishedCard(ctx);

    // Accounts work: the lead is not the one who did it, and no other role matches better.
    const card = ctx.card();
    expect(card.stage).toBe("review");
    expect(card.reviewerBotId).toBe("mitra");
    expect(card.reviewerBotId).not.toBe(card.botId);
    const request = ctx.team.last("mitra");
    expect(request.origin).toBe("system");
    expect(request.text.startsWith(REVIEW_NOTE_PREFIX)).toBe(true);
    expect(request.text).toContain("Here is the summary");
    expect(request.text).toContain("Totals match the sales sheet");
    expect(request.text).toContain("gst-summary.xlsx");
    expect(card.reviewDeliveryId).toBe(request.id);

    ctx.team.start(request.id);
    await ctx.service.idle();
    expect(ctx.card().stage).toBe("review");
    ctx.team.finish(request.id, "I checked it.\nVERDICT: PASS\nREASON: Totals match the sheet.");
    await ctx.service.idle();
    expect(ctx.card()).toMatchObject({
      stage: "done",
      doneBy: "review",
      review: { verdict: "pass", reason: "Totals match the sheet.", reviewerBotId: "mitra" },
    });
    expect(reviewed).toHaveBeenCalledTimes(1);
  });

  it("with reviews off, looks a second time only above the owner's money limit (F1 point 6)", async () => {
    const stage = async (reply: string, above?: number) => {
      const ctx = await setup({ secondLookAbove: () => above });
      await ctx.service.setCoworkerReview(false);
      await finishedCard(ctx, reply);
      return ctx.card().stage;
    };
    expect(await stage("The supplier gets $12,000.", 10_000)).toBe("review");
    expect(await stage("The supplier gets $900.", 10_000)).toBe("done");
    expect(await stage("The supplier gets $12,000.")).toBe("done");
  });

  it("FIX: sends the card back with the reason, and the next finish is reviewed again", async () => {
    const ctx = await setup();
    await finishedCard(ctx);
    const first = ctx.team.last("mitra");
    ctx.team.finish(first.id, "VERDICT: FIX\nREASON: March is missing.");
    await ctx.service.idle();

    expect(ctx.card()).toMatchObject({
      stage: "doing",
      fixRounds: 1,
      review: { verdict: "fix", reason: "March is missing." },
    });
    const fix = ctx.team.last("asha");
    expect(fix.id).toBe(ctx.card().deliveryId);
    expect(fix.text.startsWith(FIX_NOTE_PREFIX)).toBe(true);
    expect(fix.text).toContain("March is missing.");
    expect(fix.text).toContain("Mitra");

    ctx.team.finish(fix.id, "Added March");
    await ctx.service.idle();
    const second = ctx.team.last("mitra");
    expect(second.id).not.toBe(first.id);
    expect(second.text).toContain("Added March");
    ctx.team.finish(second.id, "VERDICT: PASS\nREASON: Complete now.");
    await ctx.service.idle();
    expect(ctx.card()).toMatchObject({ stage: "done", doneBy: "review", fixRounds: 1 });
  });

  it("a point the coworker checked again and keeps goes to the owner, with both readings (F9)", async () => {
    const ctx = await setup();
    await finishedCard(ctx);
    expect(ctx.team.last("mitra").text).toContain("Go back to the source");
    const verdict = [
      "CHECKED: the names | ok",
      "POINT: total of March | 210 | 200 | sales.xlsx, B14",
      "VERDICT: FIX",
      "REASON: The total is off.",
    ].join("\n");
    ctx.team.finish(ctx.team.last("mitra").id, verdict);
    await ctx.service.idle();
    const fix = ctx.team.last("asha");
    expect(fix.text).toContain('your work says "210", the checker reads "200"');
    const sent = ctx.team.sent.length;
    ctx.team.finish(fix.id, "I looked again.\nKEEP: total of March | B14 says 210");
    await ctx.service.idle();
    expect(ctx.team.sent).toHaveLength(sent);
    // Read back from the disk, nothing of it is lost.
    const again = await setup({}, ctx.folder);
    expect(again.card()).toMatchObject({
      stage: "needs-ok",
      waitReason: "disagree",
      review: {
        checks: [{ what: "the names", ok: true }],
        points: [{ point: "total of March", written: "210", found: "200" }],
        kept: ["total of March | B14 says 210"],
      },
    });
  });

  it("tells workflows once when a card reaches Done, with the finished work", async () => {
    const done: Array<{ title: string; result: string }> = [];
    const ctx = await setup({ onCardDone: (task) => done.push(task) });
    await finishedCard(ctx);
    expect(done).toEqual([]);
    ctx.team.finish(ctx.team.last("mitra").id, "VERDICT: PASS\nREASON: Good.");
    await ctx.service.idle();
    expect(ctx.card().stage).toBe("done");
    expect(done).toHaveLength(1);
    expect(done[0]?.result).toBe("Here is the summary");
    expect(done[0]?.title).toContain("GST summary");
    await ctx.service.idle();
    expect(done).toHaveLength(1);
  });

  it("stops after two fix rounds and waits for the owner: it can never loop", async () => {
    const ctx = await setup();
    await finishedCard(ctx);
    for (let round = 0; round < 6; round += 1) {
      if (ctx.card().stage !== "review") break;
      ctx.team.finish(ctx.team.last("mitra").id, "VERDICT: FIX\nREASON: Still wrong.");
      await ctx.service.idle();
      if (ctx.card().stage !== "doing") break;
      ctx.team.finish(ctx.card().deliveryId as string, `Try ${round}`);
      await ctx.service.idle();
    }
    expect(ctx.card()).toMatchObject({ stage: "needs-ok", waitReason: "fix-limit", fixRounds: 2 });
    // Work once, two fixes; three checks. Nothing more is ever sent for this card.
    expect(ctx.team.sent.filter((item) => item.botId === "asha")).toHaveLength(3);
    expect(ctx.team.sent.filter((item) => item.botId === "mitra")).toHaveLength(3);
    const before = ctx.team.sent.length;
    ctx.team.fail(ctx.team.last("mitra").id);
    await ctx.service.idle();
    expect(ctx.team.sent).toHaveLength(before);
  });

  it("owner override: his move to Done is final, a late verdict changes nothing", async () => {
    const ctx = await setup();
    await finishedCard(ctx);
    const request = ctx.team.last("mitra");
    const key = `card:${ctx.card().id}`;
    await ctx.service.move({ key, column: "done", basis: "review" });
    expect(ctx.card()).toMatchObject({ stage: "done", doneBy: "owner", movedByOwner: true });
    ctx.team.finish(request.id, "VERDICT: FIX\nREASON: Too late.");
    await ctx.service.idle();
    expect(ctx.card()).toMatchObject({ stage: "done", doneBy: "owner", review: null });
  });

  it("the owner can ask for a check himself by moving a finished card to Review", async () => {
    const ctx = await setup();
    await ctx.service.setCoworkerReview(false);
    await finishedCard(ctx);
    expect(ctx.card()).toMatchObject({ stage: "done", doneBy: "no-review" });
    expect(ctx.team.sent.some((item) => item.botId === "mitra")).toBe(false);

    await ctx.service.move({ key: `card:${ctx.card().id}`, column: "review", basis: "done" });
    expect(ctx.card()).toMatchObject({ stage: "review", reviewerBotId: "mitra" });
    ctx.team.finish(ctx.team.last("mitra").id, "VERDICT: PASS\nREASON: Fine.");
    await ctx.service.idle();
    expect(ctx.card()).toMatchObject({ stage: "done", doneBy: "review" });
  });

  it("waits for the owner when there is nobody else to review, or the answer is not clear", async () => {
    const alone = new FakeTeam();
    alone.bots = alone.bots.filter((bot) => bot.id === "asha");
    const single = await setup({}, undefined, alone);
    await finishedCard(single);
    expect(single.card()).toMatchObject({ stage: "needs-ok", waitReason: "no-reviewer" });

    const ctx = await setup();
    await finishedCard(ctx);
    ctx.team.finish(ctx.team.last("mitra").id, "It seems all right to me.");
    await ctx.service.idle();
    expect(ctx.card()).toMatchObject({ stage: "needs-ok", waitReason: "review-unclear" });
  });

  it("puts failed or stopped work, and a failed check, in Needs your OK", async () => {
    const ctx = await setup();
    await ctx.service.createCard({ botId: "asha", text: "Do it" });
    ctx.team.fail(ctx.card().deliveryId as string, "interrupted");
    await ctx.service.idle();
    expect(ctx.card()).toMatchObject({ stage: "needs-ok", waitReason: "stopped" });

    const other = await setup();
    await finishedCard(other);
    other.team.fail(other.team.last("mitra").id);
    await other.service.idle();
    expect(other.card()).toMatchObject({ stage: "needs-ok", waitReason: "review-failed" });
  });

  it("follows a message that was sent again, and gives a failure one look again first", async () => {
    vi.useFakeTimers();
    try {
      const ctx = await setup({ retryGraceMs: 5_000 });
      await ctx.service.createCard({ botId: "asha", text: "Do it" });
      const first = ctx.card().deliveryId as string;
      ctx.team.fail(first);
      await ctx.service.idle();
      expect(ctx.card().stage).toBe("doing");
      // The app sends it again on another model and links the two.
      const again = await ctx.team.sendMessage({ botId: "asha", text: "Do it" });
      ctx.team.get(first).retriedAs = again.deliveries[0]?.id;
      await vi.advanceTimersByTimeAsync(5_100);
      await ctx.service.idle();
      expect(ctx.card()).toMatchObject({ stage: "doing", deliveryId: again.deliveries[0]?.id });

      ctx.team.fail(ctx.card().deliveryId as string);
      await ctx.service.idle();
      expect(ctx.card().stage).toBe("doing");
      await vi.advanceTimersByTimeAsync(5_100);
      await ctx.service.idle();
      expect(ctx.card()).toMatchObject({ stage: "needs-ok", waitReason: "failed" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives a waiting card to another coworker, but not one that is being worked on", async () => {
    const ctx = await setup();
    await ctx.service.createCard({ botId: "asha", text: "Call the customer" });
    const key = `card:${ctx.card().id}`;
    const first = ctx.card().deliveryId as string;

    ctx.team.start(first);
    const busy = await ctx.service.reassign({ key, botId: "vikram", fromBotId: "asha" });
    expect(busy.problem).toBe("busy");
    expect(ctx.card().botId).toBe("asha");

    ctx.team.set(first, "queued");
    const moved = await ctx.service.reassign({ key, botId: "vikram", fromBotId: "asha" });
    expect(moved.problem).toBeUndefined();
    expect(ctx.team.get(first).status).toBe("cancelled");
    expect(ctx.card()).toMatchObject({ botId: "vikram", stage: "doing", fixRounds: 0 });
    expect(ctx.team.last("vikram").text).toBe("Call the customer");
    expect(ctx.team.last("vikram").id).toBe(ctx.card().deliveryId);
    // The cancelled message does not come back to move the card.
    await ctx.service.idle();
    expect(ctx.card().stage).toBe("doing");
  });

  it("turns a chat task into a card when it is given to someone else", async () => {
    const ctx = await setup();
    const receipt = await ctx.team.sendMessage({ botId: "asha", text: "Old task from the chat" });
    const old = receipt.deliveries[0]?.id as string;
    ctx.team.set(old, "failed");

    const result = await ctx.service.reassign({
      key: `delivery:${old}`,
      botId: "vikram",
      fromBotId: "asha",
    });
    expect(result.problem).toBeUndefined();
    expect(result.key).toBe(`card:${ctx.card().id}`);
    expect(ctx.card()).toMatchObject({ botId: "vikram", text: "Old task from the chat" });
    expect(ctx.service.get().hidden).toEqual([old]);
    expect(ctx.team.last("vikram").text).toBe("Old task from the chat");

    const gone = await ctx.service.reassign({
      key: "delivery:missing",
      botId: "vikram",
      fromBotId: "asha",
    });
    expect(gone.problem).toBe("not-found");
  });

  it("remembers the owner's move of a card that is not Board-made, and refuses approvals", async () => {
    const ctx = await setup();
    await ctx.service.move({ key: "delivery:abc", column: "done", basis: "todo" });
    expect(ctx.service.get().moves).toMatchObject([
      { key: "delivery:abc", column: "done", basis: "todo" },
    ]);
    expect(
      (await ctx.service.move({ key: "approval:1", column: "done", basis: "needs-ok" })).problem,
    ).toBe("not-found");
    expect(ctx.service.get().moves).toHaveLength(1);
  });

  it("survives a restart: the card is still there and work that ended meanwhile is picked up", async () => {
    const ctx = await setup();
    await ctx.service.createCard({ botId: "asha", text: "Make the GST summary" });
    const work = ctx.card().deliveryId as string;
    ctx.service.stop();

    // The coworker finishes while the Board is not listening (the app was closed).
    ctx.team.finish(work, "Done while you were away");
    const again = await setup({}, ctx.folder, ctx.team);
    expect(again.card()).toMatchObject({ text: "Make the GST summary", stage: "review" });
    expect(again.team.last("mitra").text).toContain("Done while you were away");
  });

  it("counts yesterday's finished work and what waits for an approval", async () => {
    const now = new Date(2026, 11, 4, 10);
    const ctx = await setup({ now: () => now });
    const receipt = await ctx.team.sendMessage({ botId: "asha", text: "Yesterday's job" });
    const id = receipt.deliveries[0]?.id as string;
    ctx.team.get(id).status = "completed";
    ctx.team.get(id).createdAt = new Date(2026, 11, 3, 15).toISOString();
    const failed = await ctx.team.sendMessage({ botId: "vikram", text: "Broken job" });
    ctx.team.get(failed.deliveries[0]?.id as string).status = "failed";
    ctx.team.get(failed.deliveries[0]?.id as string).createdAt = now.toISOString();
    // The broken job is marked on the Board, but it waits for no approval.
    expect(await ctx.service.summary()).toEqual({ finishedYesterday: 1, waiting: 0 });
  });
});
