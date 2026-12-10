// @vitest-environment node
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { BoardCardRecord } from "../shared/board";
import { BoardStore, MAX_BOARD_CARDS, sanitizeBoardState, sanitizeCard } from "./board-store";
import { clearCorruptFileRecoveries } from "./json-file";

const dirs: string[] = [];
async function folder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "sahkarmi-board-"));
  dirs.push(dir);
  return dir;
}
afterEach(async () => {
  clearCorruptFileRecoveries();
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function card(id: string, extra: Partial<BoardCardRecord> = {}): BoardCardRecord {
  return {
    id,
    title: `Card ${id}`,
    text: `Do ${id}`,
    botId: "asha",
    createdAt: "2026-12-04T10:00:00.000Z",
    updatedAt: "2026-12-04T10:00:00.000Z",
    workspaceId: "ws",
    acceptanceCriteria: [],
    stage: "doing",
    deliveryId: `d-${id}`,
    deliveryIds: [`d-${id}`],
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

describe("BoardStore", () => {
  it("starts empty with coworker review on when there is no file (an update from 0.38)", async () => {
    const store = new BoardStore(await folder());
    await store.initialize();
    expect(store.get()).toEqual({
      version: 1,
      cards: [],
      moves: [],
      hidden: [],
      coworkerReview: true,
    });
  });

  it("keeps cards, moves, hidden messages and the switch across a restart", async () => {
    const dir = await folder();
    const store = new BoardStore(dir);
    await store.initialize();
    await store.saveCard(
      card("a", {
        stage: "done",
        doneBy: "review",
        reviewerBotId: "mitra",
        review: {
          verdict: "pass",
          reason: "Good",
          reviewerBotId: "mitra",
          at: "2026-12-04T11:00:00.000Z",
        },
        fixRounds: 1,
        finishedAt: "2026-12-04T11:00:00.000Z",
      }),
    );
    await store.setMove({
      key: "delivery:x",
      column: "done",
      basis: "todo",
      at: "2026-12-04T10:00:00.000Z",
    });
    await store.hide("d-old");
    await store.setCoworkerReview(false);

    const again = new BoardStore(dir);
    await again.initialize();
    const state = again.get();
    expect(state.cards).toHaveLength(1);
    expect(state.cards[0]).toMatchObject({
      id: "a",
      stage: "done",
      doneBy: "review",
      fixRounds: 1,
      review: { verdict: "pass", reason: "Good", reviewerBotId: "mitra" },
    });
    expect(state.moves).toEqual([
      { key: "delivery:x", column: "done", basis: "todo", at: "2026-12-04T10:00:00.000Z" },
    ]);
    expect(state.hidden).toEqual(["d-old"]);
    expect(state.coworkerReview).toBe(false);
    expect(again.follows("asha")).toBe(false);
  });

  it("reads a file that has none of the newer fields", async () => {
    const dir = await folder();
    await writeFile(
      join(dir, "board.json"),
      JSON.stringify({
        cards: [{ id: "old", botId: "asha", text: "Old words\nmore" }, { id: "bad" }],
      }),
    );
    const store = new BoardStore(dir);
    await store.initialize();
    const state = store.get();
    expect(state.coworkerReview).toBe(true);
    expect(state.moves).toEqual([]);
    expect(state.hidden).toEqual([]);
    expect(state.cards).toEqual([
      {
        id: "old",
        title: "Old words",
        text: "Old words\nmore",
        botId: "asha",
        createdAt: "1970-01-01T00:00:00.000Z",
        updatedAt: "1970-01-01T00:00:00.000Z",
        workspaceId: null,
        acceptanceCriteria: [],
        stage: "todo",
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
      },
    ]);
  });

  it("moves a corrupt file aside and starts empty, without failing", async () => {
    const dir = await folder();
    await writeFile(join(dir, "board.json"), "{ this is not json");
    const store = new BoardStore(dir);
    await store.initialize();
    expect(store.get().cards).toEqual([]);
    const names = await readdir(dir);
    expect(names.some((name) => name.startsWith("board.json.corrupt-"))).toBe(true);
    // The Board works again at once, and the unreadable copy is still there to look at.
    await store.saveCard(card("new"));
    expect(JSON.parse(await readFile(join(dir, "board.json"), "utf8")).cards).toHaveLength(1);
  });

  it("moves aside a file of another shape (a list, a newer version)", async () => {
    for (const content of ["[1,2,3]", JSON.stringify({ version: 2, cards: [] })]) {
      const dir = await folder();
      await writeFile(join(dir, "board.json"), content);
      const store = new BoardStore(dir);
      await store.initialize();
      expect(store.get()).toMatchObject({ cards: [], coworkerReview: true });
      expect((await readdir(dir)).some((name) => name.includes(".corrupt-"))).toBe(true);
    }
  });

  it("drops broken parts and keeps the good ones", () => {
    const state = sanitizeBoardState({
      version: 1,
      cards: [
        card("ok"),
        card("ok"),
        {
          ...card("odd"),
          stage: "nowhere",
          fixRounds: -3,
          waitReason: "because",
          review: { verdict: "meh" },
          doneBy: "magic",
        },
        "text",
        null,
      ],
      moves: [
        { key: "delivery:1", column: "done", basis: "todo", at: "2026-12-04T10:00:00.000Z" },
        { key: "delivery:2", column: "somewhere", basis: "todo" },
        { column: "done", basis: "todo" },
      ],
      hidden: ["a", 5, ""],
      coworkerReview: "yes",
    });
    expect(state.cards.map((item) => item.id)).toEqual(["ok", "odd"]);
    expect(state.cards[1]).toMatchObject({
      stage: "todo",
      fixRounds: 0,
      waitReason: null,
      review: null,
      doneBy: null,
    });
    expect(state.moves.map((move) => move.key)).toEqual(["delivery:1"]);
    expect(state.hidden).toEqual(["a"]);
    expect(state.coworkerReview).toBe(true);
    expect(sanitizeCard({ id: "x", botId: "asha", text: "   " })).toBeNull();
  });

  it("forgets a move that puts the card back where the work is, and knows whose queue it follows", async () => {
    const store = new BoardStore(await folder());
    await store.initialize();
    await store.setMove({
      key: "delivery:1",
      column: "done",
      basis: "todo",
      at: "2026-12-04T10:00:00.000Z",
    });
    await store.setMove({
      key: "delivery:1",
      column: "todo",
      basis: "todo",
      at: "2026-12-04T10:01:00.000Z",
    });
    expect(store.get().moves).toEqual([]);
    await store.saveCard(card("a", { reviewerBotId: "mitra", reviewDeliveryId: "r1" }));
    expect(store.follows("asha")).toBe(true);
    expect(store.follows("mitra")).toBe(true);
    expect(store.follows("vikram")).toBe(false);
    // A copy: changing what get() returned never changes the store.
    store.get().cards.length = 0;
    expect(store.get().cards).toHaveLength(1);
  });

  it("lets the oldest finished cards go when there are too many", async () => {
    const store = new BoardStore(await folder());
    await store.initialize();
    for (let index = 0; index < MAX_BOARD_CARDS; index += 1) {
      await store.saveCard(
        card(`c${index}`, {
          stage: index < 5 ? "done" : "doing",
          updatedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
        }),
      );
    }
    await store.saveCard(card("newest"));
    const ids = store.get().cards.map((item) => item.id);
    expect(ids).toHaveLength(MAX_BOARD_CARDS);
    expect(ids).not.toContain("c0");
    expect(ids).toContain("c1");
    expect(ids).toContain("newest");
  });
});
