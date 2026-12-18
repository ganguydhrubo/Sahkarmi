import { describe, expect, it } from "vitest";
import { foldRetries } from "./retries";

const you = (id: string, body: string, status?: string) => ({ id, author: "you", body, status });
const bot = (id: string, body: string) => ({ id, author: "bot", body });

describe("folding a request sent again after it failed", () => {
  it("keeps the last try and counts the attempts", () => {
    const { hidden, attempts } = foldRetries([
      you("a", "What app is open?", "Failed"),
      bot("x", "Sorry, that did not work."),
      you("b", "What app is open?", "Failed"),
      you("c", "What app is open?"),
    ]);
    expect([...hidden]).toEqual(["a", "b"]);
    expect(attempts.get("c")).toBe(3);
    expect(attempts.has("b")).toBe(false);
  });

  it("does not fold a question that was answered and asked again", () => {
    const { hidden } = foldRetries([
      you("a", "What app is open?"),
      bot("x", "Excel."),
      you("b", "What app is open?"),
    ]);
    expect(hidden.size).toBe(0);
  });

  it("does not fold different words or an empty message", () => {
    const { hidden } = foldRetries([
      you("a", "Hello", "Failed"),
      you("b", "Hello there"),
      you("c", "", "Failed"),
      you("d", ""),
    ]);
    expect(hidden.size).toBe(0);
  });
});
