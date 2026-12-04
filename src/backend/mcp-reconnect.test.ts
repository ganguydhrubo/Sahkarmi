import { describe, expect, it, vi } from "vitest";
import { reconnectFailedMcpServers } from "./claude-client";

type Status = {
  name: string;
  status: "connected" | "failed" | "needs-auth" | "pending" | "disabled";
};

function fakeQuery(statuses: Status[], reconnect: (name: string) => Promise<void>) {
  return {
    mcpServerStatus: vi.fn(async () => statuses as never),
    reconnectMcpServer: vi.fn(reconnect),
  };
}

describe("reconnectFailedMcpServers", () => {
  it("reconnects only the owner's servers that failed", async () => {
    const query = fakeQuery(
      [
        { name: "notes", status: "failed" },
        { name: "sheets", status: "connected" },
        { name: "drive", status: "needs-auth" },
        { name: "sahkarmi", status: "failed" },
      ],
      async () => undefined,
    );
    const revived = await reconnectFailedMcpServers(query, ["notes", "sheets", "drive"]);
    expect(revived).toEqual(["notes"]);
    expect(query.reconnectMcpServer.mock.calls).toEqual([["notes"]]);
  });

  it("never throws when a server stays down or the check fails", async () => {
    const down = fakeQuery([{ name: "notes", status: "failed" }], async () => {
      throw new Error("still down");
    });
    await expect(reconnectFailedMcpServers(down, ["notes"])).resolves.toEqual([]);
    const broken = {
      mcpServerStatus: async () => {
        throw new Error("no control channel");
      },
      reconnectMcpServer: async () => undefined,
    };
    await expect(reconnectFailedMcpServers(broken as never, ["notes"])).resolves.toEqual([]);
  });

  it("does not hold the turn back past the time limit", async () => {
    const slow = fakeQuery(
      [{ name: "notes", status: "failed" }],
      () => new Promise(() => undefined),
    );
    const started = Date.now();
    await expect(reconnectFailedMcpServers(slow, ["notes"], 50)).resolves.toEqual([]);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});
