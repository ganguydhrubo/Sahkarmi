import { describe, expect, it } from "vitest";
import { chatsToShorten, FULL_CHATS, noteOpened } from "./chat-keep";

describe("chats kept in full (A16 point 11)", () => {
  it("keeps the open chat and the few before it", () => {
    let recent: string[] = [];
    for (const id of ["a", "b", "c", "d", "e", "b"]) recent = noteOpened(recent, id);
    expect(recent).toEqual(["b", "e", "d", "c"]);
    expect(recent).toHaveLength(FULL_CHATS);
  });

  it("shortens only long chats that are neither recent nor at work", () => {
    const lengths = { open: 80, old: 80, busy: 80, short: 5 };
    expect(chatsToShorten(lengths, ["open"], (id) => id === "busy")).toEqual(["old"]);
  });
});
