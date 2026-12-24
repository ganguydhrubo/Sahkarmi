import { expect, it } from "vitest";
import { type ChatChange, chatChangesFor } from "./chat-changes";

const change = (botId: string, revision: number, whole = false): ChatChange => ({
  ...{ botId, revision, whole },
  apply: () => undefined,
});
const names = (list: ChatChange[]) => list.map((one) => `${one.botId}${one.revision}`);

it("takes one whole chat per frame when many coworkers start at once, in order (A7)", () => {
  let waiting = [
    ...[change("a", 1, true), change("a", 2), change("b", 1, true), change("b", 2)],
    ...[change("c", 5), change("d", 1, true)],
  ];
  const frames: string[][] = [];
  while (waiting.length > 0) {
    const { now, later } = chatChangesFor(waiting, "z");
    frames.push(names(now));
    waiting = later;
  }
  // Words for b come only after b's own chat; c has no whole chat waiting and never waits.
  expect(frames).toEqual([["a1", "a2", "c5"], ["b1", "b2"], ["d1"]]);
});

it("never lets the open chat wait", () => {
  const waiting = [change("a", 1, true), change("open", 1, true), change("open", 2)];
  const { now, later } = chatChangesFor(waiting, "open");
  expect(names(now)).toEqual(["open1", "open2"]);
  expect(names(later)).toEqual(["a1"]);
});
