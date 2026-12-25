import { expect, it } from "vitest";
import type { BotMessage } from "./data";
import { withNotes } from "./receipt";

const said = (id: string, turnId?: string) =>
  ({ id, turnId, author: "bot", body: id }) as BotMessage;
const receipt = (turnId: string) =>
  ({ id: `receipt-${turnId}`, author: "bot", body: "Done", receipt: true }) as BotMessage;

it("a finished task's line stands after that task, not under the newest answer", () => {
  const chat = [said("a", "t1"), said("b", "t1"), said("c", "t2"), said("d", "t3")];
  const notes = [receipt("t1"), { ...said("info-1"), author: "bot" } as BotMessage, receipt("t2")];
  expect(withNotes(chat, notes).map((one) => one.id)).toEqual([
    "a",
    "b",
    "receipt-t1",
    "c",
    "receipt-t2",
    "d",
    "info-1",
  ]);
});

it("a line whose task is not on the page stays at the end", () => {
  const chat = [said("d", "t3")];
  expect(withNotes(chat, [receipt("t1")]).map((one) => one.id)).toEqual(["d", "receipt-t1"]);
  expect(withNotes(chat, [])).toEqual(chat);
});
