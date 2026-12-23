// @vitest-environment node

import { expect, it, vi } from "vitest";
import { Desk } from "../backend/desk";
import type { LiveAppCall } from "../shared/ipc";
import { appDesk } from "./app-desk";

const COMMANDS = [
  { id: "go:board", title: "Go to Board", risk: 0, args: [] },
  { id: "feature:off:x", title: "Turn off X", risk: 1, args: [] },
];

function setup(over: { session?: string | null; outside?: boolean } = {}) {
  const state = { session: "s1" as string | null, outside: false, ...over };
  const call = vi.fn(
    async (asked: LiveAppCall): Promise<unknown> =>
      asked.fn === "find" ? COMMANDS : { done: true, line: "Board" },
  );
  const desk = new Desk();
  desk.add(appDesk({ session: () => state.session, call, readOutside: () => state.outside }));
  const from = { botId: "maya", workspaceId: "w", turnId: "t1" };
  const run = (action: string, input: object, turnId = "t1") =>
    desk.call({ ...from, turnId }, action, input).then((answer) => answer.text);
  return { state, call, desk, from, run };
}

it("lets the coworker's AI pick one action from the app's list, and runs it once (B0)", async () => {
  const { call, run } = setup();
  expect(JSON.parse(await run("app.find", { query: "the task wall" }))[0].id).toBe("go:board");
  expect(await run("app.run", { id: "go:board" })).toBe("Done: Board");
  expect(call).toHaveBeenLastCalledWith({ fn: "run", id: "go:board", args: {}, sessionId: "s1" });
  expect(await run("app.run", { id: "go:board" })).toMatch(/not run twice/);
  expect(call).toHaveBeenCalledTimes(2);
  // The same words in a later task are a new request.
  expect(await run("app.run", { id: "go:board" }, "t2")).toBe("Done: Board");
});

it("runs nothing the list did not give", async () => {
  const { call, run } = setup();
  await expect(run("app.run", { id: "bot:delete:maya" })).rejects.toThrow(/app.find gave you/);
  expect(call).not.toHaveBeenCalled();
});

it("only opens screens once the coworker read a page in this task", async () => {
  const { run } = setup({ outside: true });
  await run("app.find", { query: "x" });
  await expect(run("app.run", { id: "feature:off:x" })).rejects.toThrow(/only the owner/);
  expect(await run("app.run", { id: "go:board" })).toBe("Done: Board");
});

it("is not there without an Open Dive session of this coworker", async () => {
  const { state, desk, from, run } = setup();
  expect(desk.hints(from, "open the board").join(" ")).toContain("app.find");
  await run("app.find", { query: "x" });
  state.session = null;
  expect(desk.hints(from, "open the board")).toEqual([]);
  await expect(run("app.run", { id: "go:board" })).rejects.toThrow(/no action/);
});
