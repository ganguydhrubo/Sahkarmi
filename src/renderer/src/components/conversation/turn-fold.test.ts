import { describe, expect, it } from "vitest";
import type { BotMessage } from "../../data";
import { foldFinishedTurns } from "./turn-fold";

const you = (id: string): BotMessage => ({ id, author: "you", body: "do it", time: "" });
const text = (id: string): BotMessage => ({ id, author: "bot", body: "ok", time: "" });
const step = (
  id: string,
  status: "running" | "completed" | "failed" = "completed",
): BotMessage => ({
  id,
  author: "bot",
  body: "",
  time: "",
  kind: "tool",
  tool: { name: "read", kind: "file", status, input: null, output: null },
});

describe("folding a finished turn's steps", () => {
  it("folds every step of a finished turn into its first step row, keeping the text between", () => {
    const messages = [
      you("u1"),
      step("s1"),
      step("s2"),
      text("t1"),
      step("s3"),
      { ...text("r1"), receipt: true, workedMs: 42_000 },
    ];
    const fold = foldFinishedTurns(messages, false);
    expect(fold.starts.get(1)).toHaveLength(3);
    expect([...fold.hidden]).toEqual([2, 4]);
    expect(fold.workedMs.get(1)).toBe(42_000);
  });

  it("leaves the newest turn live while the coworker works, and any turn with a running step", () => {
    const messages = [you("u1"), step("s1"), you("u2"), step("s2", "running")];
    expect(foldFinishedTurns(messages, true).starts.has(3)).toBe(false);
    expect(foldFinishedTurns(messages, true).starts.has(1)).toBe(true);
    expect(foldFinishedTurns(messages, false).starts.has(3)).toBe(false);
  });
});
