// The Board for the website preview: a few sample cards kept in memory. Nothing is saved or sent.
import type {
  BoardActionResult,
  BoardCardRecord,
  BoardColumnId,
  BoardState,
  CreateBoardCardInput,
  MoveBoardCardInput,
  ReassignBoardCardInput,
} from "../../../shared/board";
import type { AgentEvent } from "../../../shared/ipc";

const WORKSPACE = "my-business";
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function card(
  id: string,
  botId: string,
  stage: BoardColumnId,
  title: string,
  text: string,
  minutes: number,
  extra: Partial<BoardCardRecord> = {},
): BoardCardRecord {
  return {
    id,
    title,
    text,
    botId,
    createdAt: minutesAgo(minutes),
    updatedAt: minutesAgo(Math.max(1, minutes - 20)),
    workspaceId: WORKSPACE,
    acceptanceCriteria: [],
    stage,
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
    ...extra,
  };
}

export function createFakeBoard(emit: (event: AgentEvent) => void) {
  const state: BoardState = {
    version: 1,
    hidden: [],
    moves: [],
    coworkerReview: true,
    cards: [
      card(
        "gst-check",
        "asha-accounts",
        "todo",
        "Match November purchase bills with supplier statements",
        "Match November purchase bills with the supplier statement and list the ones that do not match.",
        40,
        {
          acceptanceCriteria: [
            "Every bill is matched or listed",
            "Totals shown in the shop's currency",
          ],
        },
      ),
      card(
        "follow-ups",
        "vikram-sales",
        "doing",
        "Follow up on 7 open quotations",
        "Write a short, polite follow-up for each quotation sent last week.",
        90,
      ),
      card(
        "price-list",
        "arjun-research",
        "review",
        "Compare supplier price lists",
        "Compare the three supplier price lists and show which items went up.",
        180,
        { reviewerBotId: "mitra-lead" },
      ),
      card(
        "festive-post",
        "kavya-content",
        "done",
        "Festive offer post for Instagram",
        "Write a short festive offer post with three hashtags.",
        1500,
        {
          finishedAt: minutesAgo(1300),
          doneBy: "review",
          reviewerBotId: "mitra-lead",
          review: {
            verdict: "pass",
            reason: "Short, clear and the offer dates are right.",
            reviewerBotId: "mitra-lead",
            at: minutesAgo(1300),
          },
        },
      ),
      card(
        "replies",
        "meera-support",
        "done",
        "Draft replies to 12 customer messages",
        "Draft replies to the customer messages from the website form.",
        2000,
        { finishedAt: minutesAgo(1700), doneBy: "no-review" },
      ),
    ],
  };

  const snapshot = (): BoardState => structuredClone(state);
  const changed = (): BoardActionResult => {
    const next = snapshot();
    emit({ type: "board-changed", state: next } as AgentEvent);
    return { state: next };
  };
  const recordOf = (key: string) => state.cards.find((item) => `card:${item.id}` === key);
  let counter = 0;

  return {
    get: async () => snapshot(),
    summary: async () => ({ finishedYesterday: 2, waiting: 2 }),
    createCard: async (input: CreateBoardCardInput): Promise<BoardActionResult> => {
      const text = String(input?.text ?? "").trim();
      if (!text || !input?.botId) return { state: snapshot(), problem: "no-coworker" };
      const id = `new-${++counter}`;
      state.cards.push(
        card(id, input.botId, "todo", input.title?.trim() || text.slice(0, 80), text, 0, {
          acceptanceCriteria: input.acceptanceCriteria ?? [],
        }),
      );
      return { ...changed(), key: `card:${id}` };
    },
    move: async (input: MoveBoardCardInput): Promise<BoardActionResult> => {
      const record = recordOf(input?.key);
      if (record) {
        record.stage = input.column;
        record.movedByOwner = true;
        record.finishedAt = input.column === "done" ? new Date().toISOString() : null;
        record.doneBy = input.column === "done" ? "owner" : null;
      } else if (input?.key) {
        state.moves = state.moves.filter((move) => move.key !== input.key);
        state.moves.push({
          key: input.key,
          column: input.column,
          basis: input.basis,
          at: new Date().toISOString(),
        });
      }
      return changed();
    },
    reassign: async (input: ReassignBoardCardInput): Promise<BoardActionResult> => {
      const record = recordOf(input?.key);
      if (!record) return { state: snapshot(), problem: "not-found" };
      record.botId = input.botId;
      return changed();
    },
    setCoworkerReview: async (enabled: boolean): Promise<BoardState> => {
      state.coworkerReview = Boolean(enabled);
      return changed().state;
    },
  };
}
