// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { AgentInitializationGate } from "./agent-initialization";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe("AgentInitializationGate", () => {
  it("does not initialize on construction", () => {
    const init = vi.fn(async () => {});
    new AgentInitializationGate(init);
    expect(init).not.toHaveBeenCalled();
  });

  it("shares one running attempt between concurrent starts", async () => {
    const step = deferred();
    const init = vi.fn(() => step.promise);
    const gate = new AgentInitializationGate(init);
    const a = gate.start();
    const b = gate.start();
    expect(a).toBe(b);
    expect(init).toHaveBeenCalledTimes(1);
    step.resolve();
    await expect(a).resolves.toBeUndefined();
  });

  it("never initializes again after a success", async () => {
    const init = vi.fn(async () => {});
    const gate = new AgentInitializationGate(init);
    const first = gate.start();
    await first;
    const again = gate.start();
    expect(again).toBe(first);
    await again;
    expect(init).toHaveBeenCalledTimes(1);
  });

  it("rejects every caller of a failed attempt and retries on the next start", async () => {
    const failure = new Error("provider missing");
    const init = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(undefined);
    const gate = new AgentInitializationGate(init);
    const a = gate.start();
    const b = gate.start();
    await expect(a).rejects.toBe(failure);
    await expect(b).rejects.toBe(failure);
    await expect(gate.start()).resolves.toBeUndefined();
    expect(init).toHaveBeenCalledTimes(2);
  });

  it("runs ready callbacks once, in order, on the first success", async () => {
    const gate = new AgentInitializationGate(async () => {});
    const calls: string[] = [];
    gate.onReady(() => calls.push("schedules"));
    gate.onReady(() => calls.push("telegram"));
    expect(calls).toEqual([]);
    await gate.start();
    expect(calls).toEqual(["schedules", "telegram"]);
    await gate.start();
    expect(calls).toEqual(["schedules", "telegram"]);
  });

  it("runs callbacks before awaiting callers continue", async () => {
    const gate = new AgentInitializationGate(async () => {});
    let ready = false;
    gate.onReady(() => {
      ready = true;
    });
    await gate.start();
    expect(ready).toBe(true);
  });

  it("keeps callbacks across a failed attempt and runs them on the retry", async () => {
    const init = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("first"))
      .mockResolvedValueOnce(undefined);
    const gate = new AgentInitializationGate(init);
    const callback = vi.fn();
    gate.onReady(callback);
    await gate.start().catch(() => {});
    expect(callback).not.toHaveBeenCalled();
    await gate.start();
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("runs a callback immediately when already ready", async () => {
    const gate = new AgentInitializationGate(async () => {});
    await gate.start();
    const callback = vi.fn();
    gate.onReady(callback);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("never runs callbacks when initialization keeps failing", async () => {
    const gate = new AgentInitializationGate(async () => {
      throw new Error("nope");
    });
    const callback = vi.fn();
    gate.onReady(callback);
    await expect(gate.start()).rejects.toThrow("nope");
    await expect(gate.start()).rejects.toThrow("nope");
    expect(callback).not.toHaveBeenCalled();
  });
});
