import { join } from "node:path";
import {
  BOARD_WAIT_REASONS,
  type BoardCardRecord,
  type BoardMove,
  type BoardReview,
  type BoardState,
  type BoardWaitReason,
  emptyBoardState,
  firstLine,
  isBoardColumn,
} from "../shared/board";
import type { ReviewPoint } from "../shared/review";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/** Cards kept; the oldest finished ones go first when a new card would pass this. */
export const MAX_BOARD_CARDS = 400;
const MAX_MOVES = 400;
const MAX_HIDDEN = 600;
const MAX_TEXT = 20_000;
const MAX_CRITERIA = 12;

/**
 * What the Board keeps for itself (board.json in the app's data folder): cards the owner made on
 * the Board, who reviewed them and what was said, and where the owner moved a card by hand.
 * Everything else on the Board is read live from the queues, team runs and approvals.
 *
 * Reading is forgiving: every field may be missing (a file written by an older build), and a
 * file that cannot be read at all is moved aside and the Board starts empty.
 */
export class BoardStore {
  readonly #file: JsonFile<unknown>;
  #state: BoardState = emptyBoardState();

  constructor(userDataPath: string) {
    this.#file = new JsonFile<unknown>(join(userDataPath, "board.json"), { recoverCorrupt: true });
  }

  async initialize(): Promise<void> {
    const raw = await this.#file.read(
      () => emptyBoardState(),
      (value): value is unknown =>
        isRecord(value) && (value.version === undefined || value.version === 1),
    );
    this.#state = sanitizeBoardState(raw);
  }

  /** A copy: callers never change the stored state in place. */
  get(): BoardState {
    return structuredClone(this.#state);
  }

  card(id: string): BoardCardRecord | null {
    const found = this.#state.cards.find((card) => card.id === id);
    return found ? structuredClone(found) : null;
  }

  async saveCard(card: BoardCardRecord): Promise<void> {
    const clean = sanitizeCard(card);
    if (!clean) throw new Error("This card cannot be saved.");
    const at = this.#state.cards.findIndex((candidate) => candidate.id === clean.id);
    if (at >= 0) this.#state.cards[at] = clean;
    else this.#state.cards.push(clean);
    this.#trim();
    await this.#file.write(this.#state);
  }

  async setMove(move: BoardMove): Promise<void> {
    this.#state.moves = this.#state.moves.filter((candidate) => candidate.key !== move.key);
    // Putting a card back where the work itself is needs no note.
    if (move.column !== move.basis) this.#state.moves.push(move);
    this.#state.moves = this.#state.moves.slice(-MAX_MOVES);
    await this.#file.write(this.#state);
  }

  /** True when a card waits on this coworker's queue (its work, or its review of a card). */
  follows(botId: string): boolean {
    return this.#state.cards.some(
      (card) =>
        card.stage !== "done" &&
        card.stage !== "needs-ok" &&
        ((card.deliveryId !== null && card.botId === botId) ||
          (card.reviewDeliveryId !== null && card.reviewerBotId === botId)),
    );
  }

  /** A queue message that became a Board card is shown once, as the card. */
  async hide(deliveryId: string): Promise<void> {
    if (this.#state.hidden.includes(deliveryId)) return;
    this.#state.hidden = [...this.#state.hidden, deliveryId].slice(-MAX_HIDDEN);
    await this.#file.write(this.#state);
  }

  async setCoworkerReview(enabled: boolean): Promise<void> {
    this.#state.coworkerReview = enabled;
    await this.#file.write(this.#state);
  }

  #trim(): void {
    const extra = this.#state.cards.length - MAX_BOARD_CARDS;
    if (extra <= 0) return;
    const oldestDone = this.#state.cards
      .filter((card) => card.stage === "done")
      .sort((left, right) => left.updatedAt.localeCompare(right.updatedAt))
      .slice(0, extra)
      .map((card) => card.id);
    const drop = new Set(oldestDone);
    this.#state.cards = this.#state.cards.filter((card) => !drop.has(card.id));
  }
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function textOrNull(value: unknown, max = 200): string | null {
  return typeof value === "string" && value ? value.slice(0, max) : null;
}

function isoOr(value: unknown, fallback: string): string {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : fallback;
}

const some = <K extends string, T>(key: K, list: T[]) =>
  (list.length ? { [key]: list.slice(0, 12) } : {}) as { [P in K]?: T[] };
const records = (value: unknown) => (Array.isArray(value) ? value.filter(isRecord) : []);
const texts = <K extends string>(key: K, value: unknown) =>
  some(key, (Array.isArray(value) ? value : []).map((one) => text(one, 300)).filter(Boolean));

function sanitizeReview(value: unknown): BoardReview | null {
  if (!isRecord(value)) return null;
  if (value.verdict !== "pass" && value.verdict !== "fix") return null;
  return {
    verdict: value.verdict,
    reason: text(value.reason, 600),
    reviewerBotId: text(value.reviewerBotId, 200),
    at: isoOr(value.at, new Date(0).toISOString()),
    ...texts("unsure", value.unsure),
    ...texts("corrected", value.corrected),
    ...texts("kept", value.kept),
    ...some(
      "checks",
      records(value.checks).map((one) => ({ what: text(one.what, 300), ok: one.ok === true })),
    ),
    ...some(
      "points",
      records(value.points).map(
        (one): ReviewPoint => ({
          point: text(one.point, 300),
          written: text(one.written, 300),
          found: text(one.found, 300),
          source: text(one.source, 300),
          ...(typeof one.sum === "string" ? { sum: text(one.sum, 300) } : {}),
          ...(one.settled === "written" || one.settled === "found" ? { settled: one.settled } : {}),
        }),
      ),
    ),
  };
}

/** One stored card made safe to use; null when it has no id, coworker or words. */
export function sanitizeCard(value: unknown): BoardCardRecord | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 120);
  const botId = text(value.botId, 200);
  const body = text(value.text, MAX_TEXT);
  if (!id || !botId || !body.trim()) return null;
  const createdAt = isoOr(value.createdAt, new Date(0).toISOString());
  const stage = isBoardColumn(value.stage) ? value.stage : "todo";
  const deliveryId = textOrNull(value.deliveryId);
  const ids = Array.isArray(value.deliveryIds)
    ? value.deliveryIds.filter((item): item is string => typeof item === "string" && item !== "")
    : [];
  if (deliveryId && !ids.includes(deliveryId)) ids.push(deliveryId);
  const rounds = typeof value.fixRounds === "number" && value.fixRounds > 0 ? value.fixRounds : 0;
  const doneBy =
    value.doneBy === "review" || value.doneBy === "owner" || value.doneBy === "no-review"
      ? value.doneBy
      : null;
  return {
    id,
    title: text(value.title, 200) || firstLine(body),
    text: body,
    botId,
    createdAt,
    updatedAt: isoOr(value.updatedAt, createdAt),
    workspaceId: textOrNull(value.workspaceId),
    acceptanceCriteria: Array.isArray(value.acceptanceCriteria)
      ? value.acceptanceCriteria
          .filter((item): item is string => typeof item === "string" && item.trim() !== "")
          .slice(0, MAX_CRITERIA)
          .map((item) => item.slice(0, 500))
      : [],
    stage,
    deliveryId,
    deliveryIds: ids.slice(-40),
    reviewerBotId: textOrNull(value.reviewerBotId),
    reviewDeliveryId: textOrNull(value.reviewDeliveryId),
    review: sanitizeReview(value.review),
    fixRounds: Math.min(Math.floor(rounds), 99),
    waitReason: (BOARD_WAIT_REASONS as readonly unknown[]).includes(value.waitReason)
      ? (value.waitReason as BoardWaitReason)
      : null,
    doneBy: stage === "done" ? doneBy : null,
    movedByOwner: value.movedByOwner === true,
    finishedAt: typeof value.finishedAt === "string" ? isoOr(value.finishedAt, createdAt) : null,
  };
}

/** Whatever was on disk, as a state the Board can use. Unknown or broken parts are dropped. */
export function sanitizeBoardState(value: unknown): BoardState {
  const state = emptyBoardState();
  if (!isRecord(value)) return state;
  const seen = new Set<string>();
  for (const item of Array.isArray(value.cards) ? value.cards : []) {
    const card = sanitizeCard(item);
    if (!card || seen.has(card.id)) continue;
    seen.add(card.id);
    state.cards.push(card);
  }
  for (const item of Array.isArray(value.moves) ? value.moves : []) {
    if (!isRecord(item) || typeof item.key !== "string" || !item.key) continue;
    if (!isBoardColumn(item.column) || !isBoardColumn(item.basis)) continue;
    state.moves.push({
      key: item.key.slice(0, 300),
      column: item.column,
      basis: item.basis,
      at: isoOr(item.at, new Date(0).toISOString()),
    });
  }
  state.moves = state.moves.slice(-MAX_MOVES);
  state.hidden = (Array.isArray(value.hidden) ? value.hidden : [])
    .filter((item): item is string => typeof item === "string" && item !== "")
    .slice(-MAX_HIDDEN);
  // On unless the owner switched it off.
  state.coworkerReview = value.coworkerReview !== false;
  return state;
}
