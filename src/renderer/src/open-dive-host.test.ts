import { createRoot, createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApprovalRequest, LiveAppCall, LiveCommand, LiveContext } from "../../shared/ipc";
import { registerCommands } from "./commands";
import type { BotMessage, BotProfile } from "./data";
import { createOpenDiveHost, finishedReply } from "./open-dive-host";

const bot = (id: string, name: string) => ({ id, name, role: "Helper" }) as unknown as BotProfile;
const said = (id: string, author: "you" | "bot", body: string, extra = {}) =>
  ({ id, author, body, ...extra }) as unknown as BotMessage;

let command: (command: LiveCommand) => void;
let appCall: (id: string, call: LiveAppCall) => void;
let contexts: LiveContext[];
const appAnswer = vi.fn(async () => undefined);
const run = vi.fn(async () => true);
let dispose: () => void = () => undefined;

beforeEach(() => {
  contexts = [];
  window.sahkarmi = {
    ...window.sahkarmi,
    live: {
      onCommand: (listener: typeof command) => {
        command = listener;
        return () => undefined;
      },
      onAppCall: (listener: typeof appCall) => {
        appCall = listener;
        return () => undefined;
      },
      onHubState: () => () => undefined,
      context: async () => null,
      setContext: async (next: LiveContext) => void contexts.push(next),
      appAnswer,
      command: run,
    },
  } as unknown as typeof window.sahkarmi;
});
afterEach(() => {
  dispose();
  vi.clearAllMocks();
});

function host() {
  const [active, setActive] = createSignal<string | null>("maya");
  const [turns, setTurns] = createSignal<Record<string, string | null>>({});
  const [messages, setMessages] = createSignal<Record<string, BotMessage[]>>({});
  const openChat = vi.fn();
  const api = createRoot((stop) => {
    dispose = stop;
    return createOpenDiveHost({
      bots: () => [bot("maya", "Maya"), bot("ravi", "Ravi")],
      activeBotId: active,
      messages: (id) => messages()[id] ?? [],
      activeTurn: (id) => turns()[id],
      approvals: () => [{ id: "a1", botId: "ravi", status: "pending" } as ApprovalRequest],
      waiting: () => 1,
      secureWaiting: () => false,
      openChat,
    });
  });
  return { api, setActive, setTurns, setMessages, openChat };
}

describe("the main window's side of Open Dive (B0)", () => {
  it("sends nothing while the pop-up is closed, and opens with no coworker chosen", () => {
    const { api } = host();
    expect(contexts).toHaveLength(0);
    api.open();
    expect(run).toHaveBeenCalledWith(expect.not.objectContaining({ botId: expect.anything() }));
    command({ id: "c1", type: "start" });
    expect(contexts.at(-1)).toMatchObject({
      nonce: 1,
      chosen: false,
      bot: { id: "maya" },
      approval: { id: "a1" },
      approvalBot: { id: "ravi" },
    });
  });

  it("keeps the chosen coworker while the person walks through other chats", () => {
    const { setActive } = host();
    command({ id: "c1", type: "start", botId: "ravi" });
    const before = contexts.length;
    for (let round = 0; round < 10; round += 1) setActive(round % 2 ? "maya" : "ravi");
    expect(contexts.at(-1)).toMatchObject({ nonce: 1, chosen: true, bot: { id: "ravi" } });
    // Nothing changed for the pop-up, so nothing was sent and no session began again.
    expect(contexts).toHaveLength(before);
  });

  it("tells the pop-up of the running task and its finished reply", () => {
    const { setTurns, setMessages } = host();
    command({ id: "c1", type: "start", botId: "ravi" });
    setTurns({ ravi: "t1" });
    setMessages({ ravi: [said("m1", "bot", "Working", { turnId: "t1", tool: { name: "open" } })] });
    expect(contexts.at(-1)).toMatchObject({ busy: true, steps: [{ tool: { name: "open" } }] });
    setTurns({ ravi: null });
    setMessages({ ravi: [said("m2", "bot", "Done.")] });
    expect(contexts.at(-1)).toMatchObject({
      busy: false,
      latestReply: { id: "m2", body: "Done." },
      steps: [],
    });
  });

  it("runs an app command once, shows where it went and gives an Undo that works once", async () => {
    host();
    const go = vi.fn();
    const undo = vi.fn();
    const stop = registerCommands("test", () => [
      { id: "go:board", labelKey: "lvTitle", breadcrumbKey: "cmdGroupGoTo", run: go },
      { id: "bot:mute:maya", labelKey: "lvTitle", breadcrumbKey: "cmdGroupGoTo", run: go, undo },
    ]);
    appCall("1", { fn: "run", id: "go:board" });
    await vi.waitFor(() => expect(appAnswer).toHaveBeenCalledTimes(1));
    expect(go).toHaveBeenCalledTimes(1);
    expect(appAnswer).toHaveBeenLastCalledWith("1", expect.objectContaining({ done: true }), true);
    expect(document.documentElement.dataset.voiceOpened).toBe("true");
    appCall("2", { fn: "run", id: "bot:mute:maya" });
    await vi.waitFor(() => expect(appAnswer).toHaveBeenCalledTimes(2));
    const calls = appAnswer.mock.calls as unknown as Array<[string, { undo: string }, boolean]>;
    const token = calls[1]?.[1].undo ?? "";
    expect(calls[1]?.[2]).toBe(false);
    appCall("3", { fn: "undo", token });
    appCall("4", { fn: "undo", token });
    await vi.waitFor(() => expect(appAnswer).toHaveBeenCalledTimes(4));
    expect(undo).toHaveBeenCalledTimes(1);
    stop();
  });

  it("opens the chat the pop-up asks for", () => {
    const { openChat } = host();
    command({ id: "c1", type: "open-chat", botId: "ravi" });
    expect(openChat).toHaveBeenCalledWith("ravi");
  });

  it("has no finished reply while it works or after the person wrote", () => {
    expect(finishedReply([said("1", "bot", "Hi")], "t")).toBeNull();
    expect(finishedReply([said("1", "bot", "Hi"), said("2", "you", "More")], null)).toBeNull();
  });
});
