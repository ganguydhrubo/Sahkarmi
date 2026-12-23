import { randomUUID } from "node:crypto";
import {
  type BoardActionResult,
  type BoardCardEvent,
  type BoardCardRecord,
  type BoardState,
  type BoardSummary,
  buildBoardCards,
  type CreateBoardCardInput,
  firstLine,
  fixRequestMessage,
  isBoardColumn,
  type MoveBoardCardInput,
  parseReviewVerdict,
  pickReviewer,
  type ReassignBoardCardInput,
  reviewRequestMessage,
  stepBoardCard,
  summarizeBoard,
  workMessage,
} from "../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  BotSummary,
  ConversationSnapshot,
  OrchestratorRun,
  QueueDelivery,
  QueuedMessageReceipt,
  QueueSnapshot,
  SendMessageInput,
  WorkspaceState,
} from "../shared/ipc";
import { needsSecondLook } from "../shared/money-at-stake";
import { keptIn } from "../shared/review";
import type { BoardStore } from "./board-store";

/** The parts of the app the Board uses. All of them exist already; the Board adds none. */
export interface BoardPort {
  sendMessage(input: SendMessageInput): Promise<QueuedMessageReceipt>;
  cancelQueuedMessage(botId: string, deliveryId: string): Promise<void>;
  listQueue(botId: string): QueueSnapshot;
  readConversation(botId: string): Promise<ConversationSnapshot>;
  listBots(): BotSummary[];
  listWorkspaces(): WorkspaceState;
  listApprovals(): ApprovalRequest[];
  on(event: "event", listener: (event: AgentEvent) => void): unknown;
  off(event: "event", listener: (event: AgentEvent) => void): unknown;
}

export interface BoardServiceOptions {
  now?: () => Date;
  /** A failed message may be sent again within moments; wait this long before calling it failed. */
  retryGraceMs?: number;
  /** Team runs, for the Home summary. */
  runs?: () => Promise<OrchestratorRun[]>;
  onChanged?: (state: BoardState) => void;
  /** A coworker gave a verdict (usage count: a fixed word, never text). */
  onReviewed?: () => void;
  /** Results naming more money than this are looked at by a second coworker (0: off). */
  secondLookAbove?: () => number | undefined;
  log?: (message: string, detail?: unknown) => void;
  /** A card reached Done (workflows that start "when a Board task is done" listen here). */
  onCardDone?: (task: { title: string; result: string }) => void;
}

const FAILED = new Set<QueueDelivery["status"]>(["failed", "interrupted", "cancelled"]);

/**
 * Runs the Board's own steps in the main process: hands a new card to its coworker through the
 * normal message queue, and when that work ends asks a different coworker to check it. It only
 * reacts to queue events (no timer loop), and every step goes through `stepBoardCard`, which
 * cannot loop: after two "fix it" rounds a card waits for the owner.
 */
export class BoardService {
  readonly #store: BoardStore;
  readonly #port: BoardPort;
  readonly #options: BoardServiceOptions;
  #work: Promise<void> = Promise.resolve();
  /** Failed messages given one look again; "over" once that look has happened. */
  #grace = new Map<string, ReturnType<typeof setTimeout> | "over">();
  #listening = false;

  constructor(store: BoardStore, port: BoardPort, options: BoardServiceOptions = {}) {
    this.#store = store;
    this.#port = port;
    this.#options = options;
  }

  /** Starts following the queues, and catches up on work that ended while the app was closed. */
  start(): void {
    if (this.#listening) return;
    this.#listening = true;
    this.#port.on("event", this.#onEvent);
    void this.#enqueue(() => this.#reconcile(null));
  }

  stop(): void {
    this.#listening = false;
    this.#port.off("event", this.#onEvent);
    for (const timer of this.#grace.values()) if (timer !== "over") clearTimeout(timer);
    this.#grace.clear();
  }

  /** Resolves when every step asked for so far is done (tests, shutdown). */
  async idle(): Promise<void> {
    let seen: Promise<void> | null = null;
    while (seen !== this.#work) {
      seen = this.#work;
      await seen.catch(() => undefined);
    }
  }

  get(): BoardState {
    return this.#store.get();
  }

  async summary(): Promise<BoardSummary> {
    const now = this.#now().getTime();
    const workspaceId = this.#port.listWorkspaces().activeWorkspaceId;
    const bots = this.#port
      .listBots()
      .filter((bot) => !workspaceId || bot.workspaceId === workspaceId);
    const queues: Record<string, QueueSnapshot> = {};
    for (const bot of bots) queues[bot.id] = this.#port.listQueue(bot.id);
    const runs = (await this.#options.runs?.().catch(() => [])) ?? [];
    const cards = buildBoardCards({
      botIds: bots.map((bot) => bot.id),
      queues,
      runs,
      approvals: this.#port.listApprovals(),
      state: this.#store.get(),
      now,
    });
    return summarizeBoard(cards, now);
  }

  createCard(input: CreateBoardCardInput): Promise<BoardActionResult> {
    return this.#enqueue(async () => {
      const bot = this.#port.listBots().find((candidate) => candidate.id === input.botId);
      if (!bot) return this.#result("no-coworker");
      const card = this.#newCard(bot, input.text.trim(), input.title, input.acceptanceCriteria);
      // The same call the chat uses, so a real coworker works it and the chat shows it.
      const deliveryId = await this.#send(card.botId, workMessage(card), "owner");
      if (!deliveryId) return this.#result("send-failed");
      card.deliveryId = deliveryId;
      card.deliveryIds = [deliveryId];
      await this.#save(card);
      return this.#result(undefined, `card:${card.id}`);
    });
  }

  move(input: MoveBoardCardInput): Promise<BoardActionResult> {
    return this.#enqueue(async () => {
      if (!isBoardColumn(input.column) || !isBoardColumn(input.basis)) {
        return this.#result("not-found");
      }
      if (input.key.startsWith("approval:")) return this.#result("not-found");
      if (!input.key.startsWith("card:")) {
        await this.#store.setMove({
          key: input.key,
          column: input.column,
          basis: input.basis,
          at: this.#now().toISOString(),
        });
        this.#changed();
        return this.#result(undefined, input.key);
      }
      const card = this.#store.card(input.key.slice("card:".length));
      if (!card) return this.#result("not-found");
      let reviewerBotId: string | null = null;
      if (input.column === "review" && (await this.#finishedWork(card))) {
        reviewerBotId = this.#reviewerFor(card);
      }
      await this.#apply(card, { type: "owner-move", column: input.column, reviewerBotId });
      return this.#result(undefined, input.key);
    });
  }

  /** Gives the card to another coworker, who starts the work afresh. */
  reassign(input: ReassignBoardCardInput): Promise<BoardActionResult> {
    return this.#enqueue(async () => {
      const bots = this.#port.listBots();
      const target = bots.find((bot) => bot.id === input.botId);
      if (!target) return this.#result("no-coworker");
      if (input.key.startsWith("card:")) {
        const card = this.#store.card(input.key.slice("card:".length));
        if (!card) return this.#result("not-found");
        if (card.botId === input.botId) return this.#result(undefined, input.key);
        const current = this.#delivery(card.botId, card.deliveryId);
        if (current && !(await this.#release(current))) return this.#result("busy");
        const sent = await this.#apply(card, { type: "reassigned", botId: input.botId });
        return this.#result(sent ? undefined : "send-failed", input.key);
      }
      if (!input.key.startsWith("delivery:")) return this.#result("not-found");
      const delivery = this.#delivery(input.fromBotId, input.key.slice("delivery:".length));
      if (delivery?.sender.kind !== "user") return this.#result("not-found");
      if (delivery.recipientBotId === input.botId) return this.#result(undefined, input.key);
      if (!(await this.#release(delivery))) return this.#result("busy");
      const card = this.#newCard(target, delivery.text);
      const sent = await this.#send(card.botId, workMessage(card), "owner");
      if (!sent) return this.#result("send-failed");
      card.deliveryId = sent;
      card.deliveryIds = [sent];
      // The old message is now this card: it is shown once.
      await this.#store.hide(delivery.id);
      await this.#save(card);
      return this.#result(undefined, `card:${card.id}`);
    });
  }

  async setCoworkerReview(enabled: boolean): Promise<BoardState> {
    await this.#store.setCoworkerReview(enabled);
    this.#changed();
    return this.#store.get();
  }

  /* ---------------------------------------------------------------------------------------- */

  #newCard(
    bot: BotSummary,
    text: string,
    title?: string,
    acceptanceCriteria: string[] = [],
  ): BoardCardRecord {
    const at = this.#now().toISOString();
    return {
      id: randomUUID(),
      title: (title ?? "").trim().slice(0, 200) || firstLine(text),
      text,
      botId: bot.id,
      createdAt: at,
      updatedAt: at,
      workspaceId: bot.workspaceId ?? null,
      acceptanceCriteria: acceptanceCriteria.map((line) => line.trim()).filter(Boolean),
      stage: "doing",
      deliveryId: null,
      deliveryIds: [],
      reviewerBotId: null,
      reviewDeliveryId: null,
      review: null,
      fixRounds: 0,
      waitReason: null,
      doneBy: null,
      movedByOwner: false,
      finishedAt: null,
    };
  }

  #onEvent = (event: AgentEvent): void => {
    if (event.type !== "queue-changed") return;
    const botId = event.snapshot.botId;
    // Cheap exit: most queue changes have nothing to do with a Board card.
    if (this.#store.follows(botId)) void this.#enqueue(() => this.#reconcile(botId));
  };

  /** Looks at every card that waits on a coworker (or only that coworker's) and moves it on. */
  async #reconcile(botId: string | null): Promise<void> {
    for (const snapshot of this.#store.get().cards) {
      if (snapshot.stage === "done" || snapshot.stage === "needs-ok") continue;
      const card = this.#store.card(snapshot.id);
      if (!card) continue;
      if (card.stage === "review") {
        if (
          card.reviewDeliveryId &&
          card.reviewerBotId &&
          (!botId || botId === card.reviewerBotId)
        ) {
          await this.#followReview(card, card.reviewerBotId, card.reviewDeliveryId);
        }
        continue;
      }
      if (card.deliveryId && (!botId || botId === card.botId)) {
        await this.#followWork(card, card.deliveryId);
      }
    }
  }

  async #followWork(card: BoardCardRecord, deliveryId: string): Promise<void> {
    const delivery = this.#delivery(card.botId, deliveryId);
    if (!delivery) {
      // The message is gone (cleared chat, removed coworker): the owner decides what next.
      await this.#apply(card, { type: "work-failed", reason: "stopped" });
      return;
    }
    if (delivery.id !== card.deliveryId) {
      // It was sent again (another model, a retry): follow the new copy.
      card.deliveryId = delivery.id;
      card.deliveryIds = [...card.deliveryIds, delivery.id];
      await this.#save(card);
    }
    if (delivery.status === "completed") {
      const above = this.#options.secondLookAbove?.();
      const reviewOn =
        this.#store.get().coworkerReview ||
        (Boolean(above && delivery.turnId) &&
          needsSecondLook(
            (await this.#reply(card.botId, delivery.turnId ?? ""))?.text ?? "",
            above,
          ));
      const asked = card.review?.verdict === "fix" && delivery.turnId ? delivery.turnId : null;
      const kept = asked ? keptIn((await this.#reply(card.botId, asked))?.text) : [];
      await this.#apply(card, {
        type: "work-finished",
        reviewOn,
        reviewerBotId: reviewOn ? this.#reviewerFor(card) : null,
        ...(kept.length ? { kept } : {}),
      });
      return;
    }
    if (!FAILED.has(delivery.status)) return;
    if (this.#waitForRetry(`work:${card.id}:${delivery.id}`, card.botId)) return;
    await this.#apply(card, {
      type: "work-failed",
      reason: delivery.status === "failed" ? "failed" : "stopped",
    });
  }

  async #followReview(
    card: BoardCardRecord,
    reviewerBotId: string,
    deliveryId: string,
  ): Promise<void> {
    const delivery = this.#delivery(reviewerBotId, deliveryId);
    if (!delivery) {
      await this.#apply(card, { type: "review-failed", reason: "review-failed" });
      return;
    }
    if (delivery.id !== card.reviewDeliveryId) {
      card.reviewDeliveryId = delivery.id;
      card.deliveryIds = [...card.deliveryIds, delivery.id];
      await this.#save(card);
    }
    if (delivery.status === "completed") {
      const reply = delivery.turnId ? await this.#reply(reviewerBotId, delivery.turnId) : null;
      const verdict = parseReviewVerdict(reply?.text);
      if (!verdict) {
        await this.#apply(card, { type: "review-failed", reason: "review-unclear" });
        return;
      }
      this.#options.onReviewed?.();
      await this.#apply(card, { type: "verdict", ...verdict });
      return;
    }
    if (!FAILED.has(delivery.status)) return;
    if (this.#waitForRetry(`review:${card.id}:${delivery.id}`, reviewerBotId)) return;
    await this.#apply(card, { type: "review-failed", reason: "review-failed" });
  }

  /**
   * True while a failed message is given its one look again (the app may send it again within
   * moments). That look happens once per message, after the grace time; never a loop.
   */
  #waitForRetry(key: string, botId: string): boolean {
    const grace = this.#options.retryGraceMs ?? 5_000;
    if (grace <= 0) return false;
    const known = this.#grace.get(key);
    if (known === "over") return false;
    if (known) return true;
    const timer = setTimeout(() => {
      this.#grace.set(key, "over");
      if (this.#listening) void this.#enqueue(() => this.#reconcile(botId));
    }, grace);
    timer.unref?.();
    this.#grace.set(key, timer);
    return true;
  }

  /** Steps the card and does what the step asks for. False when a message could not be sent. */
  async #apply(card: BoardCardRecord, event: BoardCardEvent): Promise<boolean> {
    const { card: next, action } = stepBoardCard(card, event, this.#now().toISOString());
    if (next === card) return true;
    const bots = this.#port.listBots();
    const name = (id: string | null) => bots.find((bot) => bot.id === id)?.name ?? "A coworker";
    if (action === "ask-review" && next.reviewerBotId) {
      const work = await this.#finishedWork(next);
      const sent = await this.#send(
        next.reviewerBotId,
        reviewRequestMessage(next, name(next.botId), work?.text ?? null, work?.files ?? []),
        "system",
      );
      if (!sent) {
        await this.#save({ ...next, stage: "needs-ok", waitReason: "review-failed" });
        return false;
      }
      next.reviewDeliveryId = sent;
      next.deliveryIds = [...next.deliveryIds, sent];
    } else if (action === "send-fix") {
      const sent = await this.#send(
        next.botId,
        fixRequestMessage(
          next,
          name(next.review?.reviewerBotId ?? null),
          next.review?.reason ?? "",
          next.review?.points,
        ),
        "system",
      );
      if (!sent) {
        await this.#save({ ...next, stage: "needs-ok", waitReason: "stopped" });
        return false;
      }
      next.deliveryId = sent;
      next.deliveryIds = [...next.deliveryIds, sent];
    } else if (action === "send-work") {
      const sent = await this.#send(next.botId, workMessage(next), "owner");
      // Could not hand it over: the card stays with the coworker it had.
      if (!sent) return false;
      next.deliveryId = sent;
      next.deliveryIds = [...next.deliveryIds, sent];
    }
    await this.#save(next);
    return true;
  }

  async #send(botId: string, text: string, origin: "owner" | "system"): Promise<string | null> {
    try {
      const receipt = await this.#port.sendMessage({ botId, text, origin });
      return receipt.deliveries.find((item) => item.recipientBotId === botId)?.id ?? null;
    } catch (error) {
      this.#options.log?.("board: a message could not be sent", error);
      return null;
    }
  }

  /** Takes a message off a coworker's desk. False while the coworker is working on it. */
  async #release(delivery: QueueDelivery): Promise<boolean> {
    if (delivery.status === "running" || delivery.status === "starting") return false;
    if (delivery.status === "queued") {
      try {
        await this.#port.cancelQueuedMessage(delivery.recipientBotId, delivery.id);
      } catch {
        return false;
      }
    }
    return true;
  }

  #delivery(botId: string, deliveryId: string | null): QueueDelivery | null {
    if (!deliveryId) return null;
    const all = this.#port.listQueue(botId).deliveries;
    let current = all.find((item) => item.id === deliveryId);
    for (let hop = 0; current?.retriedAs && hop < 20; hop += 1) {
      const retriedAs = current.retriedAs;
      const next = all.find((item) => item.id === retriedAs);
      if (!next) break;
      current = next;
    }
    return current ?? null;
  }

  /** The coworker's last finished answer for this card, and the names of the files it made. */
  async #finishedWork(card: BoardCardRecord): Promise<{ text: string; files: string[] } | null> {
    const delivery = this.#delivery(card.botId, card.deliveryId);
    if (delivery?.status !== "completed" || !delivery.turnId) return null;
    return this.#reply(card.botId, delivery.turnId);
  }

  async #reply(botId: string, turnId: string): Promise<{ text: string; files: string[] } | null> {
    const snapshot = await this.#port.readConversation(botId).catch(() => null);
    const messages = (snapshot?.messages ?? []).filter(
      (message) => message.author === "assistant" && message.turnId === turnId,
    );
    if (messages.length === 0) return null;
    const answer = [...messages]
      .reverse()
      .find((message) => message.itemType !== "commentary" && message.text.trim());
    const files = new Set<string>();
    for (const message of messages) {
      for (const file of message.attachments ?? []) files.add(file.name);
    }
    return { text: answer?.text ?? "", files: [...files].slice(0, 20) };
  }

  #reviewerFor(card: BoardCardRecord): string | null {
    const bots = this.#port.listBots();
    const workspaceId =
      card.workspaceId ?? bots.find((bot) => bot.id === card.botId)?.workspaceId ?? null;
    const lead =
      this.#port.listWorkspaces().workspaces.find((workspace) => workspace.id === workspaceId)
        ?.ceoBotId ?? null;
    return pickReviewer(card, bots, lead);
  }

  async #save(card: BoardCardRecord): Promise<void> {
    const before = this.#store.card(card.id)?.stage;
    await this.#store.saveCard(card);
    this.#changed();
    if (card.stage === "done" && before !== "done" && this.#options.onCardDone) {
      const work = await this.#finishedWork(card).catch(() => null);
      try {
        this.#options.onCardDone({ title: card.title || card.text, result: work?.text ?? "" });
      } catch {
        // A listener must never stop the Board.
      }
    }
  }

  #changed(): void {
    try {
      this.#options.onChanged?.(this.#store.get());
    } catch {
      // A listener must never stop the Board.
    }
  }

  #result(problem?: BoardActionResult["problem"], key?: string): BoardActionResult {
    return { state: this.#store.get(), ...(problem ? { problem } : {}), ...(key ? { key } : {}) };
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  /** One step at a time, so two events for the same card can never cross. */
  #enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.#work.catch(() => undefined).then(job);
    this.#work = run.then(
      () => undefined,
      (error) => this.#options.log?.("board: a step failed", error),
    );
    return run;
  }
}
