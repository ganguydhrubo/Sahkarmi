import { describe, expect, it } from "vitest";
import { continuationNote } from "../../backend/turn-continuation";
import type { BotMessage } from "./data";
import { isSystemNote, systemNoteText } from "./message-display";

const fromApp = (body: string) => ({ author: "you", body }) as BotMessage;

describe("the app's own continue note (A13 point 34)", () => {
  it("is shown as the app's note in plain words, never as the owner's message with a tool name", () => {
    const plan = continuationNote({ kind: "plan", openSteps: "Write the summary\nSend it" }, 1);
    const next = continuationNote({ kind: "next-step" } as never, 1);
    for (const body of [plan, next]) {
      expect(isSystemNote(fromApp(body))).toBe(true);
      const line = systemNoteText(body) ?? "";
      expect(line).not.toBe("");
      expect(line).not.toContain("request_approval");
      expect(line).not.toContain("[Continue]");
    }
  });
});
