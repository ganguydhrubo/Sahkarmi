// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHECKIN_NOTHING } from "../shared/checkin";
import { CheckInService } from "./checkin-service";

let dir = "";
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

describe("check-in service (C3)", () => {
  it("counts what its own turn used, not the work before it", async () => {
    dir = mkdtempSync(join(tmpdir(), "sahkarmi-checkin-"));
    let tokens = 500;
    const options = {
      userDataPath: dir,
      send: async () => ({ messageId: "m1", deliveries: [] }),
      now: () => new Date(2026, 11, 22, 10, 5),
      tokensOf: () => tokens,
      settleMs: 0,
    };
    const service = new CheckInService(options);
    service.setLevel("asha", "quiet");
    await service.tick();
    const end = (turnId: string) =>
      service.handleEvent({
        type: "turn-completed",
        botId: "asha",
        threadId: "t",
        turnId,
        status: "completed",
      });
    // The owner's own task was running first.
    tokens = 9_000;
    end("other");
    service.handleEvent({
      type: "queue-changed",
      snapshot: { botId: "asha", deliveries: [{ messageId: "m1", turnId: "mine" }] },
    } as never);
    tokens = 9_700;
    end("mine");
    await vi.waitFor(() => expect(service.use("asha")).toEqual({ count: 1, tokens: 700 }));
    expect(new CheckInService(options).use("asha")).toEqual({ count: 1, tokens: 700 });
    expect(service.use("amit")).toEqual({ count: 0, tokens: null });
  });

  it("is off until switched on, then writes to the coworker once per slot, and remembers it", async () => {
    dir = mkdtempSync(join(tmpdir(), "sahkarmi-checkin-"));
    let now = new Date(2026, 11, 22, 10, 5);
    const send = vi.fn(async (_botId: string, _text: string) => undefined);
    const service = new CheckInService({ userDataPath: dir, send, now: () => now });
    expect(service.level("asha")).toBe("off");
    expect(await service.tick()).toEqual([]);

    expect(service.setLevel("asha", "normal")).toBe("normal");
    expect(service.setLevel("amit", "loud")).toBe("off");
    expect(await service.tick()).toEqual(["asha"]);
    expect(send.mock.calls[0]?.[1]).toContain(CHECKIN_NOTHING);
    expect(await service.tick()).toEqual([]);

    // A new start reads the same file: the 10 o'clock slot is not run again.
    const again = new CheckInService({ userDataPath: dir, send, now: () => now });
    expect(again.level("asha")).toBe("normal");
    expect(await again.tick()).toEqual([]);
    now = new Date(2026, 11, 22, 16, 1);
    expect(await again.tick()).toEqual(["asha"]);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
