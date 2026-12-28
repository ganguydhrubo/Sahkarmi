import type {
  ApprovalRequest,
  OrchestratorDeliverable,
  OrchestratorRun,
  OrchestratorTask,
  QueueDelivery,
  QueueSnapshot,
} from "./ipc";
import {
  allSettledForWork,
  findingsIn,
  KEEP_LINES,
  pointLines,
  REVIEW_LINES,
  type ReviewFindings,
  type ReviewPoint,
} from "./review";

/**
 * The Board: one page that shows the work that already exists (messages in the coworkers'
 * queues, team-run tasks, approvals) as cards in five columns. It is a view: nothing here is a
 * second task system. The only things the Board keeps for itself are in `BoardState`: cards the
 * owner made on the Board, who reviewed them and what was said, and where the owner moved a card
 * by hand.
 */
export const BOARD_COLUMNS = ["todo", "doing", "needs-ok", "review", "done"] as const;
export type BoardColumnId = (typeof BOARD_COLUMNS)[number];

export function isBoardColumn(value: unknown): value is BoardColumnId {
  return typeof value === "string" && (BOARD_COLUMNS as readonly string[]).includes(value);
}

/** After this many "fix it" rounds a card stops going back and waits for the owner. */
export const MAX_FIX_ROUNDS = 2;

/** Why a card waits for the owner (fixed words; the page turns them into a sentence). */
export const BOARD_WAIT_REASONS = [
  "failed",
  "stopped",
  "no-reviewer",
  "review-unclear",
  "review-failed",
  "fix-limit",
  "disagree",
] as const;
export type BoardWaitReason = (typeof BOARD_WAIT_REASONS)[number];

export interface BoardReview extends ReviewFindings {
  verdict: "pass" | "fix";
  reason: string;
  reviewerBotId: string;
  at: string;
  /** Faults of earlier checks that this one no longer finds. */
  corrected?: string[];
  /** Points the coworker looked at again and stands by (F9). */
  kept?: string[];
}

/** A card the owner made on the Board. Every field beyond the first five may be absent on disk. */
export interface BoardCardRecord {
  id: string;
  title: string;
  /** The owner's own words: what to do. */
  text: string;
  botId: string;
  createdAt: string;
  updatedAt: string;
  workspaceId: string | null;
  acceptanceCriteria: string[];
  stage: BoardColumnId;
  /** The message the coworker is working on now (the normal queue holds it). */
  deliveryId: string | null;
  /** Every message this card sent to a coworker: work, fix requests and review requests. */
  deliveryIds: string[];
  reviewerBotId: string | null;
  reviewDeliveryId: string | null;
  review: BoardReview | null;
  fixRounds: number;
  waitReason: BoardWaitReason | null;
  /** How the card got to Done: a PASS, the owner's own move, or review switched off. */
  doneBy: "review" | "owner" | "no-review" | null;
  movedByOwner: boolean;
  finishedAt: string | null;
}

/** Where the owner put a card that is not Board-made; it holds until the work itself moves on. */
export interface BoardMove {
  key: string;
  column: BoardColumnId;
  /** The column the work itself was in at the time of the move. */
  basis: BoardColumnId;
  at: string;
}

export interface BoardState {
  version: 1;
  cards: BoardCardRecord[];
  moves: BoardMove[];
  /** Queue messages that became a Board card (given to another coworker): shown once, as the card. */
  hidden: string[];
  /** "Coworker review": a finished card is checked by another coworker before Done. */
  coworkerReview: boolean;
}

export function emptyBoardState(): BoardState {
  return { version: 1, cards: [], moves: [], hidden: [], coworkerReview: true };
}

export type BoardCardKind = "card" | "delivery" | "task" | "approval";

/** One card as the page draws it. */
export interface BoardCard {
  /** "card:<id>", "delivery:<id>", "task:<runId>:<taskId>" or "approval:<id>". */
  key: string;
  kind: BoardCardKind;
  title: string;
  text: string;
  botId: string;
  column: BoardColumnId;
  /** The column the work itself is in, before the owner's own move. */
  derivedColumn: BoardColumnId;
  movedByOwner: boolean;
  createdAt: string;
  finishedAt: string | null;
  running: boolean;
  /** Titles of the tasks this one waits for. */
  blockedBy: string[];
  /** The owner has to do something: an approval, or a card that could not finish by itself. */
  waiting: boolean;
  waitReason: BoardWaitReason | "approval" | null;
  approvalId: string | null;
  acceptanceCriteria: string[];
  review: BoardReview | null;
  reviewerBotId: string | null;
  fixRounds: number;
  doneBy: BoardCardRecord["doneBy"];
  error: string | null;
  /** Turns whose replies and files belong to this card. */
  turns: { botId: string; turnId: string }[];
  deliverables: OrchestratorDeliverable[];
  /** Team-run notes: what was checked and how it went. */
  notes: string[];
  runId: string | null;
  /** 0 to 1: how far along the card is. */
  progress: number;
  canMove: boolean;
  canReassign: boolean;
}

export interface BoardSummary {
  finishedYesterday: number;
  waiting: number;
}

export type BoardProblem = "busy" | "not-found" | "send-failed" | "no-coworker";

export interface BoardActionResult {
  state: BoardState;
  /** Set when nothing was done; the page says why in plain words. */
  problem?: BoardProblem;
  /** The card that was made or changed. */
  key?: string;
}

export interface CreateBoardCardInput {
  botId: string;
  text: string;
  title?: string;
  acceptanceCriteria?: string[];
}

export interface MoveBoardCardInput {
  key: string;
  column: BoardColumnId;
  /** The column the work itself is in (for cards that are not Board-made). */
  basis: BoardColumnId;
}

export interface ReassignBoardCardInput {
  key: string;
  botId: string;
  /** The coworker that has the card now. */
  fromBotId: string;
}

export interface BoardDesktopApi {
  get: () => Promise<BoardState>;
  summary: () => Promise<BoardSummary>;
  createCard: (input: CreateBoardCardInput) => Promise<BoardActionResult>;
  move: (input: MoveBoardCardInput) => Promise<BoardActionResult>;
  reassign: (input: ReassignBoardCardInput) => Promise<BoardActionResult>;
  setCoworkerReview: (enabled: boolean) => Promise<BoardState>;
}

/* ------------------------------------------------------------------------------------------ */
/* Status → column                                                                             */
/* ------------------------------------------------------------------------------------------ */

/** A message in a coworker's queue. Cancelled work is not shown (null). */
export function columnForDelivery(
  status: QueueDelivery["status"],
  waitingApproval = false,
): BoardColumnId | null {
  switch (status) {
    case "queued":
      return "todo";
    case "starting":
    case "running":
      return waitingApproval ? "needs-ok" : "doing";
    case "completed":
      return "done";
    // Failed work is not an approval (owner, 18 Dec): it goes back to To do, marked
    // "could not finish", and "Needs your OK" holds only real approvals.
    case "failed":
    case "interrupted":
      return "todo";
    case "cancelled":
      return null;
    default:
      return null;
  }
}

/** A task of a team run. */
export function columnForTask(
  status: OrchestratorTask["status"],
  waitingApproval = false,
): BoardColumnId {
  if (waitingApproval) return "needs-ok";
  switch (status) {
    case "pending":
    case "blocked":
      return "todo";
    case "running":
    case "repairing":
      return "doing";
    case "completed":
      return "done";
    case "failed":
      return "todo";
    default:
      return "todo";
  }
}

const PROGRESS: Record<BoardColumnId, number> = {
  todo: 0.05,
  doing: 0.45,
  "needs-ok": 0.6,
  review: 0.8,
  done: 1,
};

/** Finished or stopped work older than this is left off the Board (it stays in the chats). */
export const BOARD_HISTORY_DAYS = 14;
const DAY_MS = 24 * 60 * 60_000;

export interface BoardInputs {
  /** Coworkers of the open workspace; cards of other coworkers are left out. */
  botIds: string[];
  queues: Record<string, QueueSnapshot | undefined>;
  runs: OrchestratorRun[];
  approvals: ApprovalRequest[];
  /** Sign-ins, take-overs and questions that wait for the owner; they are not approvals. */
  asks?: ReadonlyArray<{ id: string; botId: string; title: string; createdAt: string }>;
  state: BoardState;
  now: number;
}

export function firstLine(text: string, max = 90): string {
  const line =
    text
      .split(/\r?\n/)
      .map((part) => part.trim())
      .find(Boolean) ?? "";
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/** A task's title from the owner's words: the first line without Markdown marks. */
export function taskTitle(text: string): string {
  const known = titles.get(text);
  if (known !== undefined) return known;
  const title = titleFrom(text);
  // The Board asks for the same few hundred titles at every step of every coworker.
  if (titles.size >= 5_000) titles.clear();
  titles.set(text, title);
  return title;
}
const titles = new Map<string, string>();

function titleFrom(text: string): string {
  const cleaned = text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+[.)]\s+)+/, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`~]{1,3}(\S(?:.*?\S)?)[*_`~]{1,3}/g, "$1")
        .trim(),
    )
    .find((line) => /[\p{L}\p{N}]/u.test(line));
  return firstLine(cleaned ?? text);
}

const FILLER = "(?:(?:ok(?:ay)?|yes|no|please|hmm|and)[\\s,.!]+)*";
/** Words that only continue something. */
const CONTINUES = new RegExp(
  `^${FILLER}(?:continue|carry on|keep going|go on|go ahead|proceed|fix (?:it|this|that)|try again|retry|redo|make it|change it|do it|instead|stop|thanks?|thank you|ok(?:ay)?|yes|no|theek|thik|haan|ঠিক|হ্যাঁ|না|চালিয়ে|আবার|ठीक|हाँ|नहीं|जारी|फिर से)(?=$|[\\s,.!?।])`,
  "iu",
);
/** Words that can also begin a new task: they count in a very short message only. */
const MAY_CONTINUE = new RegExp(
  `^${FILLER}(?:next(?! (?:week|month|year|day))|now|also|then|again|finish|done|same|more|aur|phir|ab|abar|ekhon|tarpor|এখন|এবার|তারপর|আরও|फिर|अब|और)(?=$|[\\s,.!?।])`,
  "iu",
);
/** A follow-up comes within this long of the message before it. */
const FOLLOW_UP_MS = 2 * 60 * 60_000;

/**
 * "fix it", "keep going, only the last ten": words that make no sense without the message before
 * them (A13 point 23). Anything longer, later or not sure is a task of its own.
 */
export function isFollowUp(
  delivery: Pick<QueueDelivery, "text" | "createdAt" | "replyToMessageId">,
  previousAt: string,
): boolean {
  const gap = Date.parse(delivery.createdAt) - Date.parse(previousAt);
  if (!(gap >= 0 && gap <= FOLLOW_UP_MS)) return false;
  const text = delivery.text.replace(/\s+/g, " ").trim();
  if (text.length > 120) return false;
  return (
    Boolean(delivery.replyToMessageId) ||
    CONTINUES.test(text) ||
    (text.split(" ").length <= 6 && MAY_CONTINUE.test(text))
  );
}

function recent(iso: string | null | undefined, now: number): boolean {
  const time = Date.parse(iso ?? "");
  return !Number.isFinite(time) || now - time <= BOARD_HISTORY_DAYS * DAY_MS;
}

/** The copy a message was sent again as, followed to the end. */
export function latestDelivery(
  deliveries: Map<string, QueueDelivery>,
  id: string | null,
): QueueDelivery | null {
  let current = id ? deliveries.get(id) : undefined;
  for (let hop = 0; current?.retriedAs && hop < 20; hop += 1) {
    const next = deliveries.get(current.retriedAs);
    if (!next) break;
    current = next;
  }
  return current ?? null;
}

/**
 * Every card for the Board, newest first inside each column. Pure: the same inputs always give
 * the same cards, so the page and the main process agree.
 */
export function buildBoardCards(inputs: BoardInputs): BoardCard[] {
  const { state, now } = inputs;
  const bots = new Set(inputs.botIds);
  const deliveries = new Map<string, QueueDelivery>();
  for (const queue of Object.values(inputs.queues)) {
    for (const delivery of queue?.deliveries ?? []) deliveries.set(delivery.id, delivery);
  }
  const pending = inputs.approvals.filter((approval) => approval.status === "pending");
  const approvalByTurn = new Map<string, ApprovalRequest>();
  for (const approval of pending) {
    if (approval.taskId) approvalByTurn.set(`${approval.botId}:${approval.taskId}`, approval);
  }
  const usedApprovals = new Set<string>();
  const ownedByCard = new Set<string>(state.hidden);
  const cards: BoardCard[] = [];
  const moves = new Map(state.moves.map((move) => [move.key, move]));

  const withMove = (key: string, derived: BoardColumnId): [BoardColumnId, boolean] => {
    const move = moves.get(key);
    return move && move.basis === derived ? [move.column, true] : [derived, false];
  };

  // 1. Cards the owner made on the Board.
  for (const record of state.cards) {
    for (const id of record.deliveryIds) ownedByCard.add(id);
    if (!bots.has(record.botId)) continue;
    const delivery = latestDelivery(deliveries, record.deliveryId);
    if (delivery) ownedByCard.add(delivery.id);
    const approval = delivery?.turnId
      ? approvalByTurn.get(`${delivery.recipientBotId}:${delivery.turnId}`)
      : undefined;
    let column: BoardColumnId = record.stage;
    // "In progress" follows the queue: not started yet is still To do; an approval is yours.
    if (record.stage === "doing" && delivery && !record.movedByOwner) {
      if (delivery.status === "queued") column = "todo";
      else if (approval) column = "needs-ok";
    }
    const failedHere =
      !approval && (record.waitReason === "failed" || record.waitReason === "stopped");
    if (column === "needs-ok" && failedHere) column = "todo";
    if (approval && column === "needs-ok") usedApprovals.add(approval.id);
    const turns: BoardCard["turns"] = [];
    for (const id of record.deliveryIds) {
      const sent = deliveries.get(id);
      if (sent?.turnId) turns.push({ botId: sent.recipientBotId, turnId: sent.turnId });
    }
    const waitingForApproval = Boolean(approval) && column === "needs-ok";
    cards.push({
      key: `card:${record.id}`,
      kind: "card",
      title: record.title || taskTitle(record.text),
      text: record.text,
      botId: record.botId,
      column,
      derivedColumn: column,
      movedByOwner: record.movedByOwner,
      createdAt: record.createdAt,
      finishedAt: record.finishedAt,
      running: delivery?.status === "running" || delivery?.status === "starting",
      blockedBy: [],
      waiting: column === "needs-ok" || (failedHere && column === "todo"),
      waitReason: waitingForApproval
        ? "approval"
        : column === "needs-ok" || (failedHere && column === "todo")
          ? record.waitReason
          : null,
      approvalId: waitingForApproval ? (approval?.id ?? null) : null,
      acceptanceCriteria: record.acceptanceCriteria,
      review: record.review,
      reviewerBotId: record.reviewerBotId,
      fixRounds: record.fixRounds,
      doneBy: record.doneBy,
      error: delivery?.status === "failed" ? delivery.error : null,
      turns,
      deliverables: [],
      notes: [],
      runId: null,
      progress: PROGRESS[column],
      canMove: true,
      canReassign: true,
    });
  }

  // 2. Tasks of team runs.
  for (const run of inputs.runs) {
    const runOver = run.status === "completed" || run.status === "failed";
    const titles = new Map(run.tasks.map((task) => [task.id, task.title]));
    const done = new Set(
      run.tasks.filter((task) => task.status === "completed").map((task) => task.id),
    );
    for (const task of run.tasks) {
      if (!bots.has(task.assignedBotId)) continue;
      const finished = task.status === "completed" || task.status === "failed";
      // Work that never started in a run that is over is not on anyone's desk any more.
      if (runOver && !finished) continue;
      if (finished && !recent(task.updatedAt, now)) continue;
      const waitingApproval =
        run.waitingOn?.taskId === task.id &&
        pending.some((approval) => approval.id === run.waitingOn?.approvalId);
      if (waitingApproval && run.waitingOn) usedApprovals.add(run.waitingOn.approvalId);
      const derived = columnForTask(task.status, waitingApproval);
      const key = `task:${run.id}:${task.id}`;
      const [column, moved] = withMove(key, derived);
      const reviewed = [...task.evidence].reverse().find((item) => item.type === "review");
      cards.push({
        key,
        kind: "task",
        title: task.title || firstLine(task.description),
        text: task.description,
        botId: task.assignedBotId,
        column,
        derivedColumn: derived,
        movedByOwner: moved,
        createdAt: task.createdAt,
        finishedAt: finished ? task.updatedAt : null,
        running: task.status === "running" || task.status === "repairing",
        blockedBy:
          derived === "todo"
            ? task.dependencies
                .filter((id) => !done.has(id))
                .map((id) => titles.get(id) ?? id)
                .filter(Boolean)
            : [],
        waiting: derived === "needs-ok" || task.status === "failed",
        waitReason: waitingApproval ? "approval" : task.status === "failed" ? "failed" : null,
        approvalId: waitingApproval ? (run.waitingOn?.approvalId ?? null) : null,
        acceptanceCriteria: task.acceptanceCriteria ?? [],
        review: reviewed
          ? {
              verdict: (reviewed.verdict ? reviewed.verdict === "passed" : reviewed.passed)
                ? "pass"
                : "fix",
              reason: reviewed.summary,
              reviewerBotId: run.leadBotId ?? "",
              at: reviewed.timestamp,
            }
          : null,
        reviewerBotId: null,
        fixRounds: Math.max(0, (task.attemptCount ?? 1) - 1),
        doneBy: null,
        error: task.error,
        turns: [],
        deliverables: task.deliverables ?? [],
        notes: (task.evidence ?? []).map((item) => item.summary).filter(Boolean),
        runId: run.id,
        progress: PROGRESS[derived],
        canMove: true,
        canReassign: false,
      });
    }
  }

  // 3. Work the owner handed over in a chat, on Home or in Tasks (and scheduled work).
  // "fix it" and "keep going" join the task they continue: the card says how that one stands.
  const jobs = new Map<string, QueueDelivery[]>();
  const latestJob = new Map<string, QueueDelivery[]>();
  const handedOver = [...deliveries.values()]
    .filter(
      (delivery) =>
        !ownedByCard.has(delivery.id) &&
        !delivery.retriedAs &&
        bots.has(delivery.recipientBotId) &&
        delivery.sender.kind === "user" &&
        delivery.origin !== "system" &&
        delivery.origin !== "team-run" &&
        delivery.status !== "cancelled" &&
        delivery.text.trim(),
    )
    .sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt));
  for (const delivery of handedOver) {
    const job = latestJob.get(delivery.recipientBotId);
    if (job && isFollowUp(delivery, job.at(-1)?.createdAt ?? "")) {
      job.push(delivery);
      continue;
    }
    const started = [delivery];
    jobs.set(delivery.id, started);
    latestJob.set(delivery.recipientBotId, started);
  }
  for (const parts of jobs.values()) {
    const first = parts[0] as QueueDelivery;
    const isRunning = (part: QueueDelivery) =>
      part.status === "running" || part.status === "starting";
    // How the whole job stands: what runs now, else its newest part.
    const delivery = parts.find(isRunning) ?? (parts.at(-1) as QueueDelivery);
    const approval = parts
      .map((part) =>
        part.turnId ? approvalByTurn.get(`${part.recipientBotId}:${part.turnId}`) : undefined,
      )
      .find(Boolean);
    const derived = columnForDelivery(delivery.status, Boolean(approval));
    if (!derived) continue;
    const broke = delivery.status === "failed" || delivery.status === "interrupted";
    const finished = derived === "done" || (broke && !approval);
    if (finished && !recent(delivery.createdAt, now)) continue;
    if (approval) usedApprovals.add(approval.id);
    const key = `delivery:${first.id}`;
    const [column, moved] = withMove(key, derived);
    const running = isRunning(delivery);
    cards.push({
      key,
      kind: "delivery",
      title: taskTitle(first.text),
      text: first.text,
      botId: delivery.recipientBotId,
      column,
      derivedColumn: derived,
      movedByOwner: moved,
      createdAt: first.createdAt,
      finishedAt: delivery.status === "completed" ? delivery.createdAt : null,
      running,
      blockedBy: [],
      waiting: derived === "needs-ok" || broke,
      waitReason: approval
        ? "approval"
        : delivery.status === "failed"
          ? "failed"
          : delivery.status === "interrupted"
            ? "stopped"
            : null,
      approvalId: approval?.id ?? null,
      acceptanceCriteria: [],
      review: null,
      reviewerBotId: null,
      fixRounds: 0,
      doneBy: null,
      error: delivery.status === "failed" ? delivery.error : null,
      turns: parts.flatMap((part) =>
        part.turnId ? [{ botId: part.recipientBotId, turnId: part.turnId }] : [],
      ),
      deliverables: [],
      notes: [],
      runId: null,
      progress: PROGRESS[derived],
      canMove: true,
      canReassign: !running && parts.length === 1,
    });
  }

  // 4. Approvals that belong to no card above get a card of their own.
  const alone = [
    ...pending
      .filter((approval) => !usedApprovals.has(approval.id))
      .map((approval) => ({ ...approval, text: approval.details, approvalId: approval.id })),
    ...(inputs.asks ?? []).map((ask) => ({
      ...ask,
      createdAt: ask.createdAt || new Date(now).toISOString(),
      text: ask.title,
      approvalId: null,
    })),
  ];
  for (const approval of alone) {
    if (!bots.has(approval.botId)) continue;
    cards.push({
      key: `approval:${approval.id}`,
      kind: "approval",
      title: approval.title,
      text: approval.text,
      botId: approval.botId,
      column: "needs-ok",
      derivedColumn: "needs-ok",
      movedByOwner: false,
      createdAt: approval.createdAt,
      finishedAt: null,
      running: false,
      blockedBy: [],
      waiting: true,
      waitReason: approval.approvalId ? "approval" : null,
      approvalId: approval.approvalId,
      acceptanceCriteria: [],
      review: null,
      reviewerBotId: null,
      fixRounds: 0,
      doneBy: null,
      error: null,
      turns: [],
      deliverables: [],
      notes: [],
      runId: null,
      progress: PROGRESS["needs-ok"],
      canMove: false,
      canReassign: false,
    });
  }

  return cards.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}

/**
 * The new list with every unchanged card as the same object as before, so the page draws again
 * only what changed (and an open menu or the keyboard focus on a card stays where it is).
 */
export function keepUnchangedCards(before: readonly BoardCard[], after: BoardCard[]): BoardCard[] {
  const known = new Map(before.map((card) => [card.key, card]));
  return after.map((card) => {
    const old = known.get(card.key);
    return old && JSON.stringify(old) === JSON.stringify(card) ? old : card;
  });
}

/** "Yesterday your team finished N tasks, M wait for your OK" (the owner's own calendar day). */
export function summarizeBoard(cards: BoardCard[], now: number): BoardSummary {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const end = today.getTime();
  const start = new Date(end);
  start.setDate(start.getDate() - 1);
  let finishedYesterday = 0;
  let waiting = 0;
  for (const card of cards) {
    // A failed or stopped task needs the owner too, but no approval: the Board marks it.
    const broke = card.waitReason === "failed" || card.waitReason === "stopped";
    if (card.waiting && !broke) waiting += 1;
    if (card.column !== "done") continue;
    const at = Date.parse(card.finishedAt ?? "");
    if (Number.isFinite(at) && at >= start.getTime() && at < end) finishedYesterday += 1;
  }
  return { finishedYesterday, waiting };
}

/* ------------------------------------------------------------------------------------------ */
/* Review: a small state machine                                                               */
/* ------------------------------------------------------------------------------------------ */

export type BoardCardEvent =
  /** The coworker's turn ended well. `reviewerBotId` is null when nobody else can review. */
  | {
      type: "work-finished";
      reviewOn: boolean;
      reviewerBotId: string | null;
      kept?: string[];
    }
  | { type: "work-failed"; reason: "failed" | "stopped" }
  | ({ type: "verdict"; verdict: "pass" | "fix"; reason: string } & ReviewFindings)
  | { type: "review-failed"; reason: "review-unclear" | "review-failed" }
  /** The owner's own move; `reviewerBotId` is set when a review can start now. */
  | { type: "owner-move"; column: BoardColumnId; reviewerBotId?: string | null }
  | { type: "reassigned"; botId: string };

/** What the app has to do after a step (the state machine itself sends nothing). */
export type BoardCardAction = "none" | "ask-review" | "send-fix" | "send-work";

export function stepBoardCard(
  card: BoardCardRecord,
  event: BoardCardEvent,
  at: string,
): { card: BoardCardRecord; action: BoardCardAction } {
  const next: BoardCardRecord = { ...card, updatedAt: at };
  const waitFor = (reason: BoardWaitReason): { card: BoardCardRecord; action: BoardCardAction } => {
    next.stage = "needs-ok";
    next.waitReason = reason;
    next.reviewDeliveryId = null;
    return { card: next, action: "none" };
  };
  const finish = (by: NonNullable<BoardCardRecord["doneBy"]>) => {
    next.stage = "done";
    next.doneBy = by;
    next.waitReason = null;
    next.finishedAt = at;
    next.reviewDeliveryId = null;
  };

  switch (event.type) {
    case "work-finished": {
      // Only work that is on someone's desk can finish; a card the owner parked stays put.
      if (card.stage !== "doing" && card.stage !== "todo") return { card, action: "none" };
      next.movedByOwner = false;
      // The coworker went back to the source and stands by it: another round settles nothing.
      if (event.kept?.length && next.review?.verdict === "fix") {
        next.review = { ...next.review, kept: event.kept };
        return waitFor("disagree");
      }
      if (!event.reviewOn) {
        finish("no-review");
        return { card: next, action: "none" };
      }
      if (!event.reviewerBotId || event.reviewerBotId === card.botId) return waitFor("no-reviewer");
      next.stage = "review";
      next.reviewerBotId = event.reviewerBotId;
      next.waitReason = null;
      return { card: next, action: "ask-review" };
    }
    case "work-failed":
      if (card.stage !== "doing" && card.stage !== "todo") return { card, action: "none" };
      next.movedByOwner = false;
      return waitFor(event.reason);
    case "verdict": {
      if (card.stage !== "review" || !card.reviewerBotId) return { card, action: "none" };
      const corrected = correctedSince(card.review, event);
      next.review = {
        verdict: event.verdict,
        reason: event.reason,
        reviewerBotId: card.reviewerBotId,
        at,
        ...(event.checks ? { checks: event.checks } : {}),
        ...(event.points ? { points: event.points } : {}),
        ...(event.unsure ? { unsure: event.unsure } : {}),
        ...(corrected.length ? { corrected } : {}),
      };
      next.reviewDeliveryId = null;
      next.movedByOwner = false;
      // A sum the app worked out itself decides over what an AI reads.
      if (event.verdict === "pass" || allSettledForWork(event.points)) {
        finish("review");
        return { card: next, action: "none" };
      }
      // At most MAX_FIX_ROUNDS trips back; after that the owner decides.
      if (card.fixRounds >= MAX_FIX_ROUNDS) return waitFor("fix-limit");
      next.fixRounds = card.fixRounds + 1;
      next.stage = "doing";
      next.waitReason = null;
      return { card: next, action: "send-fix" };
    }
    case "review-failed":
      if (card.stage !== "review") return { card, action: "none" };
      return waitFor(event.reason);
    case "owner-move": {
      next.movedByOwner = true;
      next.waitReason = null;
      next.reviewDeliveryId = null;
      if (event.column === "done") {
        finish("owner");
        // The work message is no longer followed: Done by the owner is final.
        next.deliveryId = null;
        return { card: next, action: "none" };
      }
      next.doneBy = null;
      next.finishedAt = null;
      next.stage = event.column;
      if (event.column === "review" && event.reviewerBotId && event.reviewerBotId !== card.botId) {
        // The owner asked for a check himself: the fix count starts again.
        next.reviewerBotId = event.reviewerBotId;
        next.fixRounds = 0;
        return { card: next, action: "ask-review" };
      }
      return { card: next, action: "none" };
    }
    case "reassigned":
      next.botId = event.botId;
      next.stage = "doing";
      next.movedByOwner = false;
      next.waitReason = null;
      next.review = null;
      next.reviewerBotId = null;
      next.reviewDeliveryId = null;
      next.fixRounds = 0;
      next.doneBy = null;
      next.finishedAt = null;
      next.deliveryId = null;
      return { card: next, action: "send-work" };
    default:
      return { card, action: "none" };
  }
}

function correctedSince(before: BoardReview | null, now: ReviewFindings): string[] {
  if (!before) return [];
  const open = new Set((now.points ?? []).map((one) => one.point));
  const faults = before.verdict === "fix" ? (before.points ?? []) : [];
  const gone = faults.filter((one) => one.settled !== "written" && !open.has(one.point));
  return [...new Set([...(before.corrected ?? []), ...gone.map((one) => one.point)])].slice(-12);
}

/** The reviewer must end with these two lines; anything else counts as "not clear". */
export function parseReviewVerdict(
  reply: string | null | undefined,
): ({ verdict: "pass" | "fix"; reason: string } & ReviewFindings) | null {
  if (!reply) return null;
  const lines = reply.split(/\r?\n/);
  let verdict: "pass" | "fix" | null = null;
  let reason = "";
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const match = /^[\s>*_#`-]*VERDICT[\s*_`]*[:：=-][\s*_`]*(PASS|FIX)\b/i.exec(
      lines[index] ?? "",
    );
    if (!match) continue;
    // A line that names both words is the question echoed back, not an answer.
    const own = lines[index] ?? "";
    if (/\bPASS\b/.test(own) && /\bFIX\b/.test(own)) continue;
    verdict = (match[1] as string).toUpperCase() === "PASS" ? "pass" : "fix";
    for (const line of lines.slice(index + 1)) {
      const why = /^[\s>*_#`-]*REASON[\s*_`]*[:：=-][\s*_`]*(.+)$/i.exec(line);
      if (why) {
        reason = (why[1] as string).replace(/[*_`]+$/g, "").trim();
        break;
      }
    }
    break;
  }
  if (!verdict) return null;
  return { verdict, reason: reason.slice(0, 600), ...findingsIn(reply) };
}

interface ReviewerCandidate {
  id: string;
  workspaceId?: string | null;
  name: string;
  role: string;
  description?: string;
}

const SMALL_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "team",
  "this",
  "that",
  "from",
  "your",
  "you",
  "are",
  "all",
  "make",
  "please",
]);

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 4 && !SMALL_WORDS.has(word))
      .map((word) => word.replace(/(ing|ant|ants|s)$/u, "")),
  );
}

/**
 * Who checks a card: never the coworker that did the work. A coworker whose role matches the
 * task (accounts work goes to the accountant) is preferred, then the team lead, then anyone else.
 */
export function pickReviewer(
  card: Pick<BoardCardRecord, "botId" | "text" | "title" | "workspaceId">,
  bots: ReviewerCandidate[],
  leadBotId: string | null,
): string | null {
  const worker = bots.find((bot) => bot.id === card.botId);
  const workspaceId = card.workspaceId ?? worker?.workspaceId ?? null;
  const others = bots.filter(
    (bot) =>
      bot.id !== card.botId &&
      (!workspaceId || !bot.workspaceId || bot.workspaceId === workspaceId),
  );
  if (others.length === 0) return null;
  const task = words(`${card.title} ${card.text}`);
  let best: { id: string; score: number } | null = null;
  for (const bot of others) {
    let score = 0;
    for (const word of words(`${bot.role} ${bot.description ?? ""}`))
      if (task.has(word)) score += 1;
    if (score > 0 && (!best || score > best.score)) best = { id: bot.id, score };
  }
  if (best) return best.id;
  if (leadBotId && others.some((bot) => bot.id === leadBotId)) return leadBotId;
  return others[0]?.id ?? null;
}

/** The message the working coworker gets: the owner's words, then what "done" means. */
export function workMessage(card: Pick<BoardCardRecord, "text" | "acceptanceCriteria">): string {
  const criteria = card.acceptanceCriteria.filter((line) => line.trim());
  if (criteria.length === 0) return card.text;
  return `${card.text}\n\nDone when:\n${criteria.map((line) => `- ${line}`).join("\n")}`;
}

export const REVIEW_NOTE_PREFIX = "[Board review]";
export const FIX_NOTE_PREFIX = "[Board review: please fix]";
const REPLY_CHARS = 6_000;

export function reviewRequestMessage(
  card: Pick<BoardCardRecord, "title" | "text" | "acceptanceCriteria">,
  workerName: string,
  reply: string | null,
  files: string[],
): string {
  const criteria = card.acceptanceCriteria.filter((line) => line.trim());
  const answer = (reply ?? "").trim();
  return [
    `${REVIEW_NOTE_PREFIX} Please check a colleague's finished work. Do not redo it and do not change any file.`,
    "",
    `Task given to ${workerName}:`,
    card.text,
    "",
    criteria.length > 0
      ? `It is done when:\n${criteria.map((line) => `- ${line}`).join("\n")}`
      : "It is done when the task above is fully and correctly answered.",
    "",
    `${workerName}'s result:`,
    answer
      ? answer.length > REPLY_CHARS
        ? `${answer.slice(0, REPLY_CHARS)}\n[cut short]`
        : answer
      : "(no written reply)",
    ...(files.length > 0 ? ["", `Files made: ${files.join(", ")}`] : []),
    "",
    "Check the result against the task.",
    ...REVIEW_LINES,
    "Then end your reply with exactly these two lines:",
    "VERDICT: PASS   (or VERDICT: FIX)",
    "REASON: one short sentence the owner can read",
  ].join("\n");
}

export function fixRequestMessage(
  card: Pick<BoardCardRecord, "title" | "text">,
  reviewerName: string,
  reason: string,
  points?: readonly ReviewPoint[],
): string {
  return [
    `${FIX_NOTE_PREFIX} ${reviewerName} checked your work on this task and asks for a change.`,
    "",
    `Task: ${card.text}`,
    "",
    `What to fix: ${reason || "The result does not fully meet the task yet."}`,
    ...pointLines(points),
    "",
    ...KEEP_LINES,
    "Then reply with the finished result.",
  ].join("\n");
}
