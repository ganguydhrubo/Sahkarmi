import { describe, expect, it } from "vitest";
import { aiKind, aiState, mayMove, taskWeight } from "./ai-fit";

const outside = new Set(["sahkarmi-cloud"]);
const kind = (model: string) => aiKind(model, outside);
const local = kind("opencode:sahkarmi-home/llama");
const free = kind("opencode-free");
const plan = kind("gpt-5.6-terra");
const keyed = kind("opencode:sahkarmi-cloud/big");

describe("what the app may do by itself", () => {
  it("never takes work off this PC, whatever the backup order says", () => {
    for (const to of [free, plan, keyed]) {
      expect(mayMove(local, to)).toBe(false);
      expect(mayMove(local, to, true)).toBe(false);
    }
  });
  it("never goes from free to charged unless the owner put that AI in the order", () => {
    expect(mayMove(free, plan)).toBe(false);
    expect(mayMove(free, keyed)).toBe(false);
    expect(mayMove(free, plan, true)).toBe(true);
    expect(mayMove(plan, free)).toBe(true);
    expect(mayMove(plan, keyed)).toBe(true);
    expect(mayMove(free, local)).toBe(true);
  });
  it("treats an own AI it knows nothing about as one on this PC", () => {
    expect(aiKind("opencode:sahkarmi-new/x", new Set()).here).toBe(true);
  });
});

it("gives every AI one plain state", () => {
  const status = (state: string, more = {}) => ({ state, message: null, ...more }) as never;
  const later = "2099-01-01T00:00:00Z";
  expect(aiState(status("available"))).toBe("ready");
  expect(aiState(status("available", { limitedUntil: later }))).toBe("limit");
  expect(aiState(status("available"), { online: false })).toBe("no-network");
  expect(aiState(status("available"), { online: false, here: true })).toBe("ready");
  expect(aiState(status("checking"), { online: true, here: true })).toBe("loading");
  expect(aiState(status("error"))).toBe("no-answer");
  expect(aiState(status("error", { message: "Not enough memory" }))).toBe("no-memory");
  expect(aiState(status("sign-in-required"), { online: false })).toBe("sign-in");
});

it("weighs a task from its words and length", () => {
  expect(taskWeight("Sort this list by name")).toBe("light");
  expect(taskWeight("Compare the two contracts and list the risks")).toBe("strong");
  expect(taskWeight("Write to the supplier")).toBe("normal");
  expect(taskWeight("a".repeat(7_000))).toBe("strong");
});
