// @vitest-environment node

import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ConversationSnapshot,
  DEFAULT_ENGINE_SETTINGS,
  DEFAULT_MODEL_FOR_PROVIDER,
} from "../shared/ipc";
import {
  AcpAgentClient,
  closestEffort,
  linksFiles,
  MCP_SERVER_SKIPPED_HINT,
  readEffortOption,
  readModelOptions,
  stripLeakedToolCalls,
  stripPrivateNotes,
} from "./acp-client";
import { createOpenCodeClient, openCodeModelValue, readAntigravityAccount } from "./acp-providers";
import { AgentService, setTransientRetryDelaysForTests } from "./agent-service";
import { ApprovalStore } from "./approval-store";
import { BotStore } from "./bot-store";
import type { BrowserHost } from "./browser-host";
import { GeminiAccountStore } from "./gemini-accounts";
import { MailboxStore } from "./mailbox-store";
import { setMemoryProbe } from "./memory-pressure";
import { PermissionService } from "./permission-service";
import { ProofStore } from "./proof-store";

let root: string;
let service: AgentService | null = null;
const savedEnv = { ...process.env };

beforeEach(async () => {
  // Never this PC's own memory: when it is short, the app rightly does less.
  setMemoryProbe({ free: () => 9 * 1024 ** 3, total: () => 16 * 1024 ** 3 });
  root = await mkdtemp(join(tmpdir(), "sahkarmi-acp-test-"));
  process.env.SAHKARMI_CODEX_PATH = join(root, "missing-codex");
  process.env.SAHKARMI_CLAUDE_PATH = join(root, "missing-claude");
  process.env.SAHKARMI_ANTIGRAVITY_PATH = join(root, "missing-antigravity");
  process.env.SAHKARMI_OPENCODE_PATH = await createFakeAcpAgent(root);
  process.env.SAHKARMI_FAKE_ACP_LOG = join(root, "acp.jsonl");
});

afterEach(async () => {
  await service?.stop();
  service = null;
  process.env = { ...savedEnv };
  await rm(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

describe.sequential("ACP providers (bundled OpenCode)", { timeout: 15_000 }, () => {
  it("closes a quiet chat in the shared program and loads the same one for the next message (A16)", async () => {
    process.env.SAHKARMI_FAKE_LOAD_SESSION = "1";
    process.env.SAHKARMI_FAKE_CLOSE = "1";
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      const approvals = new ApprovalStore(join(root, "user-data"));
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex", approvals);
      await service.initialize();
      const answers = async () =>
        (await service?.readConversation("asha-accounts"))?.messages.filter(
          (message) => message.author === "assistant" && message.text.includes("Done."),
        ).length;
      await service.sendMessage({ botId: "asha-accounts", text: "plain answer" });
      await waitFor(async () => (await answers()) === 1 && service?.workingCount() === 0);
      expect(await service.releaseQuietThreads(Date.now() + 60_000)).toEqual([]);
      expect(await service.releaseQuietThreads(Date.now() + 16 * 60_000)).toEqual([
        "asha-accounts",
      ]);
      const closed = (await readLog()).find((entry) => entry.method === "session/close");
      await service.sendMessage({ botId: "asha-accounts", text: "plain answer" });
      await waitFor(async () => (await answers()) === 2);
      const log = await readLog();
      const sessionOf = (entry: unknown) =>
        (entry as { params?: { sessionId?: string } } | undefined)?.params?.sessionId;
      const last = log.filter((entry) => entry.method === "session/prompt").at(-1);
      expect(sessionOf(closed)).toBeTruthy();
      expect(sessionOf(log.find((entry) => entry.method === "session/load"))).toBe(
        sessionOf(closed),
      );
      expect(sessionOf(last)).toBe(sessionOf(closed));
    } finally {
      delete process.env.SAHKARMI_FAKE_LOAD_SESSION;
      delete process.env.SAHKARMI_FAKE_CLOSE;
    }
  });

  it("an error that the AI's program gives as its answer is a failed message, not a finished one", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const approvals = new ApprovalStore(join(root, "user-data"));
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex", approvals);
    await service.initialize();
    await service.sendMessage({ botId: "asha-accounts", text: "error as answer" });
    const last = () => service?.listQueue("asha-accounts").deliveries.at(-1);
    await waitFor(() => ["failed", "completed"].includes(last()?.status ?? ""));
    expect(last()?.status).toBe("failed");
    expect(last()?.error).toContain("400 Invalid schema");
    // An answer that only begins by quoting such an error is an answer.
    await service.sendMessage({ botId: "asha-accounts", text: "error as answer, explained" });
    await waitFor(
      () =>
        service?.listQueue("asha-accounts").deliveries.length === 2 &&
        ["failed", "completed"].includes(last()?.status ?? ""),
    );
    expect(last()?.status).toBe("completed");
  });

  it("a step asked for under one number and done under another is one step, not a failed one", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const approvals = new ApprovalStore(join(root, "user-data"));
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex", approvals);
    await service.initialize();
    await service.sendMessage({ botId: "asha-accounts", text: "asked and done apart" });
    await waitFor(
      () => service?.listQueue("asha-accounts").deliveries.at(-1)?.status === "completed",
    );
    const chat = await service.readConversation("asha-accounts");
    const steps = chat.messages.flatMap((message) => (message.tool ? [message.tool] : []));
    // Two writes to one file, and one that was allowed but truly never done: reading the same
    // file afterwards is a step of its own and does not stand for the write.
    expect(steps.map((step) => step.status)).toEqual([
      "completed",
      "completed",
      "failed",
      "completed",
    ]);
    expect(steps[2]?.output).toContain("never executed");
  });

  it("starts the AI again and sends the message once more when it never opened the chat", async () => {
    process.env.SAHKARMI_FAKE_HANG_ONCE = join(root, "hung");
    const usual = AcpAgentClient.SESSION_OPEN_MS;
    AcpAgentClient.SESSION_OPEN_MS = 1_500;
    setTransientRetryDelaysForTests([20]);
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      const approvals = new ApprovalStore(join(root, "user-data"));
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex", approvals);
      await service.initialize();
      await service.sendMessage({ botId: "asha-accounts", text: "plain answer" });
      await waitFor(
        async () => service?.listQueue("asha-accounts").deliveries[0]?.status === "completed",
      );
      const log = await readLog();
      expect(log.filter((entry) => entry.method === "process-started").length).toBeGreaterThan(1);
      expect(log.filter((entry) => entry.method === "session/prompt")).toHaveLength(1);
    } finally {
      AcpAgentClient.SESSION_OPEN_MS = usual;
      setTransientRetryDelaysForTests();
      delete process.env.SAHKARMI_FAKE_HANG_ONCE;
    }
  });

  it("runs the default team on the bundled free model when no other AI is installed", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const approvals = new ApprovalStore(join(root, "user-data"));
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex", approvals);
    await service.initialize();

    expect(service.listModels()).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "opencode:anthropic/x", name: "X" })]),
    );
    await service.updateBot({ botId: "asha-accounts", model: "opencode:anthropic/x" });
    const reloaded = new BotStore(join(root, "user-data"), join(root, "home"));
    await reloaded.initialize();
    expect(reloaded.list().find((bot) => bot.id === "asha-accounts")?.model).toBe(
      "opencode:anthropic/x",
    );
    await service.updateBot({ botId: "asha-accounts", model: "opencode-free" });
    const status = service.getStatus();
    expect(status.phase).toBe("ready");
    expect(status.auth).toEqual({ kind: "opencode", email: null });
    expect(status.providers?.find((provider) => provider.id === "opencode")).toMatchObject({
      state: "available",
      version: "1.19.3",
    });
    expect(status.providers?.find((provider) => provider.id === "codex")?.state).toBe(
      "not-installed",
    );
    // Untouched default coworkers moved to the free OpenCode model.
    expect(new Set(service.listBots().map((bot) => bot.model))).toEqual(new Set(["opencode-free"]));
    expect((await service.createBot()).model).toBe("opencode-free");

    await service.sendMessage({ botId: "asha-accounts", text: "Pay Sharma Traders, use tool" });

    await waitFor(async () => {
      const snapshot = await service?.readConversation("asha-accounts");
      return snapshot?.messages.some(
        (message) => message.author === "assistant" && message.text.includes("Namaste"),
      );
    });
    // The agent reached Sahkarmi's approval tool through the loopback MCP bridge.
    await waitFor(() => service?.listApprovals().length === 1);
    expect(service.listApprovals()[0]).toMatchObject({
      botId: "asha-accounts",
      title: "Pay invoice INV-482 to Sharma Traders",
      category: "payment",
    });
    await waitFor(async () =>
      (await service?.readConversation("asha-accounts"))?.messages.some(
        (message) => message.tool?.status === "completed",
      ),
    );
    const snapshot = await service.readConversation("asha-accounts");
    expect(snapshot.messages.find((message) => message.tool)?.tool).toMatchObject({
      name: "Read invoices.csv",
      status: "completed",
      output: "3 invoices",
    });

    // The free model was selected and the standing instructions were sent once.
    const log = await readLog();
    expect(log).toContainEqual(
      expect.objectContaining({
        method: "session/set_config_option",
        params: expect.objectContaining({ configId: "model", value: "opencode/big-pickle" }),
      }),
    );
    const prompt = log.find((entry) => entry.method === "session/prompt");
    expect(JSON.stringify(prompt)).toContain("sahkarmi_coworker_instructions");
    // Sahkarmi answers each call itself and never hands the agent a standing "always allow".
    expect(log).toContainEqual({ method: "permission-answered", optionId: "once" });
  });

  it("compresses a long chat by itself between turns for an AI that reports no context use (A11 G1)", async () => {
    const before = AgentService.AUTO_COMPRESS_CHARS;
    AgentService.AUTO_COMPRESS_CHARS = 3;
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      const events: Array<{ type: string; code?: string }> = [];
      service.on("event", (event) => events.push(event as { type: string; code?: string }));
      await service.initialize();
      await service.sendMessage({ botId: "asha-accounts", text: "plain answer please" });
      await waitFor(() =>
        events.some((event) => event.type === "notice" && event.code === "chat_compressed"),
      );
      // Same window: the answer is still on screen.
      const chat = await service.readConversation("asha-accounts");
      expect(chat.messages.some((message) => message.text.includes("Done."))).toBe(true);
    } finally {
      AgentService.AUTO_COMPRESS_CHARS = before;
    }
  });

  it("sends the coworker's effort to an OpenCode model that has levels, nearest lower when missing", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const approvals = new ApprovalStore(join(root, "user-data"));
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex", approvals);
    await service.initialize();
    const listed = service.listModels().find((model) => model.id === "opencode:anthropic/x");
    expect(listed?.supportedReasoningEfforts).toEqual(["low", "medium", "high", "xhigh", "max"]);
    await service.updateBot({
      botId: "asha-accounts",
      model: "opencode:anthropic/x",
      reasoningEffort: "xhigh",
    });
    await service.sendMessage({ botId: "asha-accounts", text: "plain answer please" });
    await waitFor(async () =>
      (await service?.readConversation("asha-accounts"))?.messages.some(
        (message) => message.author === "assistant" && message.text.includes("Done."),
      ),
    );
    const sets = (await readLog()).filter((entry) => entry.method === "session/set_config_option");
    // The model reports low, medium, high and max: "xhigh" is sent as the nearest lower level.
    expect(sets).toContainEqual(
      expect.objectContaining({
        params: expect.objectContaining({ configId: "effort", value: "high" }),
      }),
    );
  });

  it("declines an ACP tool call that the owner's permission policy denies", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const approvals = new ApprovalStore(join(root, "user-data"));
    const permissions = new PermissionService(join(root, "user-data"));
    await permissions.initialize();
    await permissions.setLevel("file_read", "deny");
    service = new AgentService(
      store,
      mailbox,
      fakeBrowser(),
      null,
      30_000,
      "codex",
      approvals,
      permissions,
    );
    await service.initialize();
    await service.sendMessage({ botId: "asha-accounts", text: "Pay Sharma Traders, use tool" });
    await waitFor(async () =>
      (await readLog()).some((entry) => entry.method === "permission-answered"),
    );
    expect(await readLog()).toContainEqual({ method: "permission-answered", optionId: "deny" });
    expect(permissions.audit()[0]).toMatchObject({
      provider: "opencode",
      category: "file_read",
      decision: "denied",
      botId: "asha-accounts",
    });
  });

  it("shows who a tool call goes to, and holds the yes to that", async () => {
    process.env.SAHKARMI_FAKE_ACP_TOOL = JSON.stringify({
      toolCallId: "t1",
      kind: "other",
      title: "gmail_send_email",
      rawInput: { to: "a@b.example", body: "Hello" },
    });
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const approvals = new ApprovalStore(join(root, "user-data"));
    const permissions = new PermissionService(join(root, "user-data"));
    await permissions.initialize();
    await permissions.setAskStyle("least");
    service = new AgentService(
      store,
      mailbox,
      fakeBrowser(),
      null,
      30_000,
      "codex",
      approvals,
      permissions,
    );
    await service.initialize();
    await service.sendMessage({ botId: "asha-accounts", text: "Mail the customer" });
    await waitFor(async () => service?.listApprovals().length === 1);
    expect(service.listApprovals()[0]).toMatchObject({
      permissionCategory: "external_messages",
      covers: { receivers: ["a@b.example"] },
    });
  });

  it("a send of the free AI's own tool is written down with the yes, once (R6)", async () => {
    process.env.SAHKARMI_FAKE_ACP_TOOL = JSON.stringify({
      toolCallId: "t1",
      kind: "execute",
      title: "Push the site",
      rawInput: { command: "git push origin main" },
    });
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex");
    const proofs = new ProofStore(":memory:");
    service.attachProofs(proofs, () => true);
    const begun: string[] = [];
    const [begin, end] = [proofs.begin.bind(proofs), proofs.end.bind(proofs)];
    proofs.begin = (action) => {
      begun.push(`begin ${action.name}`);
      return begin(action);
    };
    proofs.end = (id, status) => {
      begun.push(`end ${status}`);
      end(id, status);
    };
    await service.initialize();
    await service.sendMessage({ botId: "asha-accounts", text: "Publish the site" });
    await waitFor(async () => begun.length >= 2);
    // The step itself was only ever reported as "Read invoices.csv": the yes is what was noted.
    expect(begun).toEqual(["begin git push", "end done"]);
  });

  it("does not load a chat again that the AI cannot close", async () => {
    process.env.SAHKARMI_FAKE_LOAD_SESSION = "1";
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex");
    await service.initialize();
    const prompts = async () =>
      (await readLog()).filter((entry) => entry.method === "session/prompt").length;
    await service.sendMessage({ botId: "asha-accounts", text: "plain answer" });
    await waitFor(async () => (await prompts()) === 1 && service?.workingCount() === 0);
    expect(await service.releaseQuietThreads(Date.now() + 16 * 60_000)).toEqual([]);
    await service.sendMessage({ botId: "asha-accounts", text: "plain answer" });
    await waitFor(async () => (await prompts()) === 2);
    // The chat is as it was, so its standing instructions are not paid for a second time.
    const [first, second] = (await readLog())
      .filter((entry) => entry.method === "session/prompt")
      .map((entry) => JSON.stringify(entry).length);
    expect(second).toBeLessThan((first ?? 0) / 2);
  });

  it("moves the never-run team to the provider chosen in setup even when another AI is connected", async () => {
    // Google Antigravity (same fake ACP agent, API-key sign-in) and OpenCode are both connected.
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    process.env.GEMINI_API_KEY = "test-key";
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "codex");
    await service.initialize();
    expect(service.getStatus().phase).toBe("ready");
    expect(service.getStatus().providers?.find((p) => p.id === "antigravity")?.state).toBe(
      "available",
    );
    // Codex (the stale preference) is missing, so the team landed on the first connected AI.
    expect(new Set(service.listBots().map((bot) => bot.model))).toEqual(
      new Set(["antigravity-default"]),
    );

    // The owner picks "OpenCode (free, built in)" on the setup screen.
    await service.setPreferredProvider("opencode");
    expect(new Set(service.listBots().map((bot) => bot.model))).toEqual(new Set(["opencode-free"]));
    expect(service.getStatus().auth).toEqual({ kind: "opencode", email: null });
    expect((await service.createBot()).model).toBe("opencode-free");

    // A coworker the owner already pointed somewhere else, or that has run, is left alone.
    await service.updateBot({ botId: "asha-accounts", model: "antigravity-default" });
    await service.setPreferredProvider("antigravity");
    await service.setPreferredProvider("opencode");
    expect(service.listBots().find((bot) => bot.id === "asha-accounts")?.model).toBe(
      "opencode-free",
    );
  });

  describe("the free AI starts on demand (owner's point 19)", () => {
    const openCodeStarts = async () =>
      (await readLog()).filter((entry) => entry.method === "started" && entry.agent === "opencode")
        .length;
    const fresh = () => {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      return new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    };

    it("never starts its server with the app; the app is Ready and the team is on it", async () => {
      service = fresh();
      await service.initialize();
      expect(service.getStatus().phase).toBe("ready");
      expect(service.getStatus().providers?.find((p) => p.id === "opencode")?.state).toBe(
        "available",
      );
      expect(new Set(service.listBots().map((bot) => bot.model))).toEqual(
        new Set(["opencode-free"]),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(await openCodeStarts()).toBe(0);
    });

    it("starts once when a message box is used, not once per key", async () => {
      service = fresh();
      await service.initialize();
      await Promise.all([service.warmFreeAi(), service.warmFreeAi(), service.warmFreeAi()]);
      await service.warmFreeAi();
      await waitFor(() =>
        service?.getStatus().providers?.some((p) => p.id === "opencode" && p.state === "available"),
      );
      expect(await openCodeStarts()).toBe(1);
      expect(service.getStatus().phase).toBe("ready");
    });

    it("holds a message sent before it is ready, then sends it once", async () => {
      service = fresh();
      await service.initialize();
      await service.sendMessage({ botId: "meera-support", text: "Hello before it woke" });
      await waitFor(() =>
        service
          ?.listQueue("meera-support")
          .deliveries.every((delivery) => delivery.status === "completed"),
      );
      const prompts = (await readLog()).filter((entry) => entry.method === "session/prompt");
      expect(prompts).toHaveLength(1);
      expect(await openCodeStarts()).toBe(1);
    });

    it("starts for work that comes by itself (a schedule's or a queued message)", async () => {
      service = fresh();
      await service.initialize();
      expect(await openCodeStarts()).toBe(0);
      await service.sendMessage({
        botId: "meera-support",
        text: "Daily report",
        origin: "system",
      });
      await waitFor(() =>
        service
          ?.listQueue("meera-support")
          .deliveries.every((delivery) => delivery.status === "completed"),
      );
      expect(await openCodeStarts()).toBe(1);
    });
  });

  it("keeps a stopped answer out of the next turn and resumes the queue on the owner's next message", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    await service.initialize();
    await service.sendMessage({ botId: "meera-support", text: "keep talking" });
    await waitFor(async () =>
      (await service?.readConversation("meera-support"))?.messages.some((message) =>
        message.text.includes("stale"),
      ),
    );
    const running = await service.readConversation("meera-support");
    expect(running.activeTurnId).toBeTruthy();
    await service.interrupt("meera-support", running.activeTurnId as string);
    await waitFor(() => service?.listQueue("meera-support").paused === true);
    // Stop paused the queue; the owner's next message is the "go on" and must not sit queued.
    await service.sendMessage({ botId: "meera-support", text: "Hello again" });
    expect(service.listQueue("meera-support").paused).toBe(false);
    await waitFor(() =>
      service
        ?.listQueue("meera-support")
        .deliveries.every(
          (delivery) =>
            delivery.status !== "queued" &&
            delivery.status !== "running" &&
            delivery.status !== "starting",
        ),
    );
    const conversation = await service.readConversation("meera-support");
    const replies = conversation.messages.filter(
      (message) =>
        message.author === "assistant" &&
        message.itemType !== "toolCall" &&
        message.itemType !== "commentary",
    );
    // The stopped turn shows what it had said so far; the new turn carries only its own answer
    // (message order in the snapshot may differ on a slow runner, so assert on content).
    expect(replies.some((reply) => reply.text === "Namaste! Done.")).toBe(true);
    expect(replies.some((reply) => /stale/.test(reply.text) && /Namaste/.test(reply.text))).toBe(
      false,
    );
    expect(
      service.listQueue("meera-support").deliveries.map((delivery) => delivery.status),
    ).toEqual(["interrupted", "completed"]);
  });

  it("calls a model gone only when the list misses it twice, not on the first try (A13 point 2)", async () => {
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    const finished: Array<{ status: string; error?: { message?: string } }> = [];
    client.on("notification", (notification) => {
      const params = notification.params as { turn?: { status: string } };
      if (notification.method === "turn/completed" && params.turn) finished.push(params.turn);
    });
    client.start();
    try {
      const opened = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: root,
      });
      const turn = (text: string) =>
        client
          .request("turn/start", {
            threadId: opened.thread.id,
            model: "opencode:not-in-the-list-yet",
            input: [{ type: "text", text }],
          })
          .then(
            () => null,
            (error: Error) => error.message,
          );
      // First miss: the turn runs on the current model.
      expect(await turn("plain answer please")).toBeNull();
      await waitFor(() => finished.length === 1);
      expect(finished[0]?.status).toBe("completed");
      // Second miss in a row: now it is gone, and the person is told.
      expect(await turn("plain answer please")).toContain("no longer reported");
    } finally {
      await client.stop();
    }
  });

  it("keeps a turn that closing the app cut off as interrupted, not as failed (54)", async () => {
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    client.start();
    const opened = await client.request<{ thread: { id: string } }>("thread/start", { cwd: root });
    const threadId = opened.thread.id;
    await client.request("turn/start", {
      threadId,
      input: [{ type: "text", text: "stay silent" }],
    });
    const turns = async () =>
      (
        await client.request<{ thread: { turns?: Array<{ status: string }> } }>("thread/read", {
          threadId,
          includeTurns: true,
        })
      ).thread.turns ?? [];
    await client.stop();
    await waitFor(async () => (await turns()).length > 0);
    expect((await turns()).map((turn) => turn.status)).toEqual(["interrupted"]);
  });

  it("does not call a quiet AI dead while the PC is short of memory (A13 point 8)", async () => {
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = "300";
    let freeMb = 300;
    setMemoryProbe({ free: () => freeMb * 1024 * 1024, total: () => 16 * 1024 * 1024 * 1024 });
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    const finished: Array<{ status: string }> = [];
    client.on("notification", (notification) => {
      const params = notification.params as { turn?: { status: string } };
      if (notification.method === "turn/completed" && params.turn) finished.push(params.turn);
    });
    client.start();
    try {
      const opened = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: root,
      });
      await client.request("turn/start", {
        threadId: opened.thread.id,
        input: [{ type: "text", text: "stay silent" }],
      });
      // Three silence windows pass with memory critical: a slow start is normal then.
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      expect(finished).toEqual([]);
      // Memory is back: the usual rule applies again.
      freeMb = 6_000;
      await waitFor(() => finished.length === 1);
      expect(finished[0]?.status).toBe("failed");
    } finally {
      setMemoryProbe(null);
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
      await client.stop();
    }
  });

  it("fails a turn in which the agent never says anything, with a readable reason", async () => {
    // OpenCode at its free usage limit never answers session/prompt and sends no update at all.
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = "400";
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      const events: Array<{ type: string; code?: string; message?: string }> = [];
      service.on("event", (event) => events.push(event as { type: string; code?: string }));
      await service.initialize();
      await service.sendMessage({ botId: "meera-support", text: "stay silent" });
      // On a failure, say what the service saw (CI runners differ in timing).
      const explain = async (step: string) => {
        console.log(
          `silent-turn test: ${step}`,
          JSON.stringify({
            deliveries: service
              ?.listQueue("meera-support")
              .deliveries.map((d) => [d.status, d.error]),
            errors: events.filter((e) => e.type === "error").map((e) => `${e.code}: ${e.message}`),
            protocol: (await readLog()).map((m) => m.method),
          }),
        );
      };
      const waitOrExplain = async (step: string, check: () => boolean | undefined) => {
        try {
          await waitFor(check);
        } catch (error) {
          await explain(step);
          throw error;
        }
      };
      await waitOrExplain(
        "first delivery failed",
        () => service?.listQueue("meera-support").deliveries[0]?.status === "failed",
      );
      const reason = service.listQueue("meera-support").deliveries[0]?.error;
      expect(reason).toContain("free usage limit");
      expect(reason).toContain("opencode/nemotron-free");
      // The agent was asked to stop the dead turn.
      await waitFor(async () => (await readLog()).some((m) => m.method === "session/cancel"));
      // The same message went out again by itself on the next free model and got an answer.
      await waitOrExplain(
        "re-sent delivery completed",
        () => service?.listQueue("meera-support").deliveries[1]?.status === "completed",
      );
      expect(service.listQueue("meera-support").deliveries[1]?.text).toBe("stay silent");
      const selected = (await readLog())
        .filter((m) => m.method === "session/set_config_option")
        .map((m) => (m.params as { value?: string }).value);
      expect(selected).toEqual(["opencode/big-pickle", "opencode/nemotron-free"]);
      expect(
        events.find((event) => event.type === "error" && event.code === "fallback_model")?.message,
      ).toContain("next free model");
      // One line for one fault: what is being mended is not shown as a failure too.
      expect(
        events.filter((event) => event.type === "error" && event.code === "agent_error"),
      ).toEqual([]);
      // The coworker is not stuck: a further message starts normally on the working free model.
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
      await service.sendMessage({ botId: "meera-support", text: "Namaste" });
      await waitOrExplain(
        "third delivery completed",
        () => service?.listQueue("meera-support").deliveries[2]?.status === "completed",
      );
    } finally {
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
    }
  });

  it("fails a message with a plain reason when the agent stops answering before the turn starts", async () => {
    // Seen on a first run: the agent never answered the model choice, and the chat showed
    // "working" for ever with no error.
    process.env.SAHKARMI_ACP_TURN_START_MS = "400";
    process.env.SAHKARMI_FAKE_STALL_CONFIG = "1";
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      const events: Array<{ type: string; code?: string; message?: string; reason?: string }> = [];
      service.on("event", (event) => events.push(event as (typeof events)[number]));
      await service.initialize();
      await service.sendMessage({ botId: "meera-support", text: "Namaste" });
      await waitFor(() =>
        events.some(
          (event) => event.type === "error" && /did not start answering/.test(event.message ?? ""),
        ),
      );
      const error = events.find(
        (event) => event.type === "error" && /did not start answering/.test(event.message ?? ""),
      );
      expect(error?.message).toContain("stopped responding before the task began");
      // The agent runs in its own folder, not in the folder the app was started from.
      const started = (await readLog()).find((m) => m.method === "process-started");
      expect((started?.params as { cwd?: string } | undefined)?.cwd).toContain("acp-transcripts");
    } finally {
      delete process.env.SAHKARMI_ACP_TURN_START_MS;
      delete process.env.SAHKARMI_FAKE_STALL_CONFIG;
    }
  });

  it("moves a coworker to another connected free provider when OpenCode's free limit is used up", async () => {
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = "20000";
    process.env.SAHKARMI_FREE_LIMIT_PROBE_MS = "150";
    process.env.SAHKARMI_FREE_LIMIT_CONFIRM_MS = "100";
    // Google Antigravity is the same fake ACP agent here, connected with a key.
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    process.env.GEMINI_API_KEY = "test-key";
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes("opencode.ai/zen")
        ? new Response(JSON.stringify({ type: "error", error: { type: "FreeUsageLimitError" } }), {
            status: 429,
          })
        : realFetch(input, init)) as typeof fetch);
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      const events: Array<{ type: string; code?: string; message?: string }> = [];
      service.on("event", (event) => events.push(event as { type: string; code?: string }));
      await service.initialize();
      // No coworker uses Gemini, so it is checked only once the owner opens Settings > AI.
      await service.probeProviders();
      await waitFor(
        () =>
          service?.getStatus().providers?.find((provider) => provider.id === "antigravity")
            ?.state === "available",
      );
      await service.sendMessage({ botId: "meera-support", text: "stay silent" });
      await waitFor(
        () =>
          service?.listBots().find((bot) => bot.id === "meera-support")?.model ===
          DEFAULT_MODEL_FOR_PROVIDER.antigravity,
      );
      // The notice follows the model switch; on a busy machine it can arrive a moment later.
      await waitFor(() =>
        events.some((event) => event.type === "error" && event.code === "fallback_model"),
      );
      const note = events.find(
        (event) => event.type === "error" && event.code === "fallback_model",
      );
      expect(note?.message).toContain("OpenCode's free limit is used up");
      expect(note?.message).toContain("Google Antigravity");
      await waitFor(() => service?.listQueue("meera-support").deliveries.length === 2);
      expect(service.listQueue("meera-support").deliveries[1]?.text).toBe("stay silent");
      // The limit is known now, so the free AI refuses the next message before it starts: it must
      // reach the same other AI, not end as failed.
      await service.sendMessage({ botId: "asha-accounts", text: "good morning" });
      await waitFor(
        () => service?.listQueue("asha-accounts").deliveries.at(-1)?.status === "completed",
      );
      expect(service.listBots().find((bot) => bot.id === "asha-accounts")?.model).toBe(
        DEFAULT_MODEL_FOR_PROVIDER.antigravity,
      );
    } finally {
      vi.unstubAllGlobals();
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
      delete process.env.SAHKARMI_FREE_LIMIT_PROBE_MS;
      delete process.env.SAHKARMI_FREE_LIMIT_CONFIRM_MS;
    }
  });

  it("a message goes to each AI at most once when all are at their limit (R9)", async () => {
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = "20000";
    process.env.SAHKARMI_FREE_LIMIT_PROBE_MS = "150";
    process.env.SAHKARMI_FREE_LIMIT_CONFIRM_MS = "100";
    // Google Antigravity is the same fake ACP agent here, connected with a key.
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    process.env.GEMINI_API_KEY = "test-key";
    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes("opencode.ai/zen")
        ? new Response(JSON.stringify({ type: "error", error: { type: "FreeUsageLimitError" } }), {
            status: 429,
          })
        : realFetch(input, init)) as typeof fetch);
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      service.configureEngineSettings(() => ({
        ...DEFAULT_ENGINE_SETTINGS,
        backupOrder: ["antigravity", "opencode"],
      }));
      await service.initialize();
      await service.ensureProvider("antigravity");
      // The free AI's limit is known after this one.
      await service.sendMessage({ botId: "meera-support", text: "stay silent" });
      await waitFor(() => service?.listQueue("meera-support").deliveries.length === 2);
      // The other AI answers this with its own limit.
      await service.sendMessage({ botId: "asha-accounts", text: "break now, limit" });
      const copies = () => service?.listQueue("asha-accounts").deliveries ?? [];
      await waitFor(
        () => copies().length === 2 && copies().every((one) => one.status === "failed"),
      );
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      expect(copies()).toHaveLength(2);
    } finally {
      vi.unstubAllGlobals();
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
      delete process.env.SAHKARMI_FREE_LIMIT_PROBE_MS;
      delete process.env.SAHKARMI_FREE_LIMIT_CONFIRM_MS;
    }
  });

  it.each([
    ["it is too busy", "break now"],
    ["it says its limit is used up", "break now, limit"],
  ])("never sends work of an AI on this PC to one outside when %s", async (_why, text) => {
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    process.env.GEMINI_API_KEY = "test-key";
    process.env.SAHKARMI_FAKE_OWN_AI = "1";
    setTransientRetryDelaysForTests([20, 20]);
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      // Even the owner's own backup order does not take work off this PC.
      service.configureEngineSettings(() => ({
        ...DEFAULT_ENGINE_SETTINGS,
        backupOrder: ["antigravity"],
      }));
      const events: Array<{ type: string; code?: string }> = [];
      service.on("event", (event) => events.push(event as { type: string; code?: string }));
      await service.initialize();
      await service.ensureProvider("antigravity");
      const own = "opencode:sahkarmi-home/llama" as never;
      await service.updateBot({ botId: "meera-support", model: own });
      const told = () => events.filter((event) => event.code === "ai_kept_here").length;
      await service.sendMessage({ botId: "meera-support", text });
      await waitFor(
        () => told() > 0 || service?.listBots().some((bot) => bot.model === "antigravity-default"),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(service.listBots().find((bot) => bot.id === "meera-support")?.model).toBe(own);
      expect(told()).toBe(1);
    } finally {
      delete process.env.SAHKARMI_FAKE_OWN_AI;
      setTransientRetryDelaysForTests();
    }
  });

  it.each([
    ["please refuse", "ai-refused"],
    ["always empty", "ai-silent"],
  ])("tells the owner why nothing came back: %s (A20)", async (text, reason) => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    const errors: Array<{ reason?: string }> = [];
    service.on("event", (event) => {
      if (event.type === "error") errors.push(event as { reason?: string });
    });
    await service.initialize();
    await service.sendMessage({ botId: "meera-support", text });
    await waitFor(() => errors.length > 0);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(errors.map((error) => error.reason)).toEqual([reason]);
    // Neither is "done" in the task history.
    expect(mailbox.listQueue("meera-support").deliveries.map((one) => one.status)).toEqual([
      "failed",
    ]);
  });

  it("moves a coworker to the free model and re-sends when its provider answers nothing", async () => {
    // Google Antigravity is the same fake ACP agent here; "say nothing" makes it end the turn empty.
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    process.env.GEMINI_API_KEY = "test-key";
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    const events: Array<{ type: string; code?: string; message?: string }> = [];
    service.on("event", (event) => events.push(event as { type: string; code?: string }));
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "say nothing, then Namaste" });
    await waitFor(async () =>
      (await service?.readConversation("meera-support"))?.messages.some(
        (message) => message.author === "assistant" && message.text.includes("Namaste"),
      ),
    );
    expect(service.listBots().find((bot) => bot.id === "meera-support")?.model).toBe(
      "opencode-free",
    );
    const note = events.find((event) => event.type === "error" && event.code === "fallback_model");
    expect(note?.message).toContain("Google Antigravity sent back an empty reply");
    // Only this message moves; the coworker's own model comes back for the next one.
    expect(note?.message).toContain("answering this message on the free model");
    expect(note?.message).toContain("Your next message goes back to Google Antigravity");
    // The same text went out again on the free model; the failed copy is not shown twice.
    const userMessages = (await service.readConversation("meera-support")).messages.filter(
      (message) => message.author === "user",
    );
    expect(userMessages.map((message) => message.text)).toEqual(["say nothing, then Namaste"]);

    // The next message runs on the coworker's own model again, with a note.
    await waitFor(() =>
      service
        ?.listQueue("meera-support")
        .deliveries.every(
          (delivery) => delivery.status !== "running" && delivery.status !== "queued",
        ),
    );
    await service.sendMessage({ botId: "meera-support", text: "Namaste again" });
    await waitFor(() =>
      events.some((event) => event.type === "notice" && event.code === "fallback_restored"),
    );
    expect(service.listBots().find((bot) => bot.id === "meera-support")?.model).toBe(
      "antigravity-default",
    );
  });

  it("shows a file the coworker made during the turn under its reply, also after a restart", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    await service.initialize();
    await service.sendMessage({ botId: "meera-support", text: "make a picture of the shop" });
    await waitFor(async () =>
      (await service?.readConversation("meera-support"))?.messages.some(
        (message) => message.author === "assistant" && message.text.includes("Namaste"),
      ),
    );
    await waitFor(() =>
      service
        ?.listQueue("meera-support")
        .deliveries.every((delivery) => delivery.status === "completed"),
    );
    // The file card is added as the turn ends, a moment after the delivery is marked done.
    await waitFor(async () =>
      (await service?.readConversation("meera-support"))?.messages.some(
        (message) => message.author === "assistant" && (message.attachments?.length ?? 0) > 0,
      ),
    );
    const reply = (await service.readConversation("meera-support")).messages.find(
      (message) => message.author === "assistant" && message.text.includes("Namaste"),
    );
    expect(reply?.attachments?.map((item) => [item.name, item.kind, item.previewKind])).toEqual([
      ["made.png", "image", "image"],
    ]);
    expect(reply?.attachments?.[0]?.previewUrl).toMatch(/^sahkarmi-attachment:\/\/local\//);
    await service.stop();

    const restoredStore = new BotStore(join(root, "user-data"), join(root, "home"));
    const restoredMailbox = new MailboxStore(join(root, "user-data"), restoredStore.sharedRoot);
    service = new AgentService(
      restoredStore,
      restoredMailbox,
      fakeBrowser(),
      null,
      30_000,
      "opencode",
    );
    await service.initialize();
    const again = (await service.readConversation("meera-support")).messages.find(
      (message) => message.author === "assistant" && message.text.includes("Namaste"),
    );
    expect(again?.attachments?.map((item) => item.name)).toEqual(["made.png"]);
  });

  it("finds messages across coworkers with an excerpt around the match", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    await service.initialize();
    await service.sendMessage({ botId: "meera-support", text: "Diwali gift box pitch" });
    await waitFor(async () =>
      (await service?.readConversation("meera-support"))?.messages.some((message) =>
        message.text.includes("Namaste"),
      ),
    );
    const hits = await service.searchMessages({ query: "diwali" });
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      botId: "meera-support",
      botName: "Meera",
      author: "user",
      excerpt: "Diwali gift box pitch",
    });
    expect(await service.searchMessages({ query: "namaste" })).toMatchObject([
      { author: "assistant", excerpt: "Namaste! Done." },
    ]);
    expect(await service.searchMessages({ query: "x" })).toEqual([]);
    expect(await service.searchMessages({ query: "nothing here" })).toEqual([]);
  });

  it("keeps the conversation after a restart from Sahkarmi's own transcript", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    await service.initialize();
    await service.sendMessage({ botId: "meera-support", text: "Hello" });
    await waitFor(async () =>
      (await service?.readConversation("meera-support"))?.messages.some((message) =>
        message.text.includes("Namaste"),
      ),
    );
    await waitFor(() =>
      service
        ?.listQueue("meera-support")
        .deliveries.every((delivery) => delivery.status === "completed"),
    );
    await service.stop();

    const restoredStore = new BotStore(join(root, "user-data"), join(root, "home"));
    const restoredMailbox = new MailboxStore(join(root, "user-data"), restoredStore.sharedRoot);
    service = new AgentService(
      restoredStore,
      restoredMailbox,
      fakeBrowser(),
      null,
      30_000,
      "opencode",
    );
    await service.initialize();
    const messages = (await service.readConversation("meera-support")).messages;
    // The user message, the tool card and the reply all survive a restart.
    expect(messages.map((message) => (message.tool ? "tool" : message.author))).toEqual([
      "user",
      "tool",
      "assistant",
    ]);
    expect(messages[2]?.text).toBe("Namaste! Done.");
  });

  it("appends turns to a .jsonl transcript and converts a chat saved in the old format", async () => {
    const folder = join(root, "user-data", "acp-transcripts", "opencode");
    const start = async () => {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
      await service.initialize();
    };
    const sendAndWait = async (text: string, replies: number) => {
      await service?.sendMessage({ botId: "meera-support", text });
      await waitFor(async () => {
        const messages = (await service?.readConversation("meera-support"))?.messages ?? [];
        return messages.filter((message) => message.text === "Namaste! Done.").length === replies;
      });
      await waitFor(() =>
        service
          ?.listQueue("meera-support")
          .deliveries.every((delivery) => delivery.status === "completed"),
      );
    };
    await start();
    await sendAndWait("Hello", 1);
    await service?.stop();
    const [file] = (await readdir(folder)).filter((name) => name.endsWith(".jsonl"));
    expect(file).toBeDefined();
    const turns = (await readFile(join(folder, file), "utf8")).trim().split("\n");
    expect(turns).toHaveLength(1);

    // Turn it back into the pre-0.24 single-file format.
    const legacy = join(folder, file.replace(/\.jsonl$/, ".json"));
    await writeFile(
      legacy,
      JSON.stringify({ version: 1, turns: turns.map((line) => JSON.parse(line)) }),
    );
    await rm(join(folder, file));
    await start();
    expect(
      (await service?.readConversation("meera-support"))?.messages.map((item) =>
        item.tool ? "tool" : item.author,
      ),
    ).toEqual(["user", "tool", "assistant"]);
    await sendAndWait("Again", 2);
    expect((await readdir(folder)).filter((name) => !name.endsWith(".jsonl"))).toEqual([]);
    expect((await readFile(join(folder, file), "utf8")).trim().split("\n")).toHaveLength(2);
  });

  it("remembers the session that replaced one the agent lost, so the next start reloads it", async () => {
    process.env.SAHKARMI_FAKE_LOAD_SESSION = "1";
    const transcripts = join(root, "transcripts");
    const open = async (threadId?: string) => {
      const client = createOpenCodeClient(
        { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
        transcripts,
      );
      client.start();
      try {
        await client.request("initialize", {});
        const opened = threadId
          ? await client.request<{ thread: { id: string } }>("thread/resume", {
              threadId,
              cwd: root,
            })
          : await client.request<{ thread: { id: string } }>("thread/start", { cwd: root });
        return opened.thread.id;
      } finally {
        await client.stop();
      }
    };
    const loads = async () =>
      (await readLog())
        .filter((entry) => entry.method === "session/load")
        .map((entry) => (entry.params as { sessionId: string }).sessionId);
    const threadId = await open();
    // The agent lost that session (as Antigravity does with another GEMINI_HOME).
    process.env.SAHKARMI_FAKE_FORGET = threadId;
    expect(await open(threadId)).toBe(threadId);
    const replaced = (await loads()).length;
    expect(await open(threadId)).toBe(threadId);
    const tried = await loads();
    // The third start asked for the replacement, which the agent knows, not the lost id again.
    expect(tried.at(-1)).not.toBe(threadId);
    expect(tried).toHaveLength(replaced + 1);
    const news = (await readLog()).filter((entry) => entry.method === "session/new").length;
    expect(await open(threadId)).toBe(threadId);
    expect((await readLog()).filter((entry) => entry.method === "session/new").length).toBe(news);
  });

  it("marks an AI that cannot use Sahkarmi's tools in its status when it connects (A11 G5.3)", async () => {
    const check = async (noHttp: boolean, bridge = "") => {
      if (noHttp) process.env.SAHKARMI_FAKE_NO_HTTP_MCP = "1";
      process.env.SAHKARMI_TOOL_BRIDGE = bridge;
      try {
        const store = new BotStore(join(root, "user-data"), join(root, "home"));
        const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
        service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
        await service.initialize();
        await service.ensureProvider("opencode").catch(() => undefined);
        const row = service.getStatus().providers?.find((item) => item.id === "opencode");
        await service.stop();
        service = null;
        return row?.sahkarmiTools;
      } finally {
        delete process.env.SAHKARMI_TOOL_BRIDGE;
        delete process.env.SAHKARMI_FAKE_NO_HTTP_MCP;
      }
    };
    expect(await check(true)).toBe(false);
    expect(await check(false)).toBeUndefined();
    // With the bridge every AI has them (A11 G5.2).
    expect(await check(true, process.execPath)).toBeUndefined();
  });

  it("offers its tools through the bridge to an AI without HTTP tool servers (A11 G5.2)", async () => {
    process.env.SAHKARMI_FAKE_NO_HTTP_MCP = "1";
    process.env.SAHKARMI_TOOL_BRIDGE = process.execPath;
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    client.start();
    try {
      await client.request("thread/start", {
        cwd: root,
        dynamicTools: [
          { type: "namespace", name: "sahkarmi", tools: [{ name: "list_agents", parameters: {} }] },
        ],
      });
      const session = (await readLog()).filter((entry) => entry.method === "session/new").at(-1);
      const text = JSON.stringify(session);
      expect(text).toContain("tool-bridge.mjs");
      expect(text).toContain("SAHKARMI_TOOL_URL");
      expect(text).not.toContain('"type":"http"');
    } finally {
      delete process.env.SAHKARMI_FAKE_NO_HTTP_MCP;
      delete process.env.SAHKARMI_TOOL_BRIDGE;
      await client.stop();
    }
  });

  it("says plainly when the AI cannot take Sahkarmi's tools, never failing silently (A10 #2)", async () => {
    process.env.SAHKARMI_FAKE_NO_HTTP_MCP = "1";
    process.env.SAHKARMI_TOOL_BRIDGE = "";
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    const notices: unknown[] = [];
    client.on("notification", (notification) => {
      if (notification.method === "sahkarmi/notice") notices.push(notification.params);
    });
    client.start();
    try {
      const opened = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: root,
        dynamicTools: [
          { type: "namespace", name: "sahkarmi", tools: [{ name: "list_agents", parameters: {} }] },
        ],
      });
      expect(opened.thread.id).toBeTruthy();
      void client
        .request("turn/start", {
          threadId: opened.thread.id,
          input: [{ type: "text", text: "hello" }],
        })
        .catch(() => undefined);
      await waitFor(() => notices.length > 0);
      expect(JSON.stringify(notices[0])).toContain("cannot use Sahkarmi's own tools");
      // Sahkarmi offered no tool server it knows the AI cannot reach.
      const sessions = (await readLog()).filter((entry) => entry.method === "session/new");
      expect(JSON.stringify(sessions.at(-1))).not.toContain("/mcp/");
    } finally {
      delete process.env.SAHKARMI_FAKE_NO_HTTP_MCP;
      delete process.env.SAHKARMI_TOOL_BRIDGE;
      await client.stop();
    }
  });

  it("keeps working without an MCP server that breaks the session, and says so in the chat", async () => {
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    const notices: unknown[] = [];
    client.on("notification", (notification) => {
      if (notification.method === "sahkarmi/notice") notices.push(notification.params);
    });
    client.start();
    try {
      const opened = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: root,
        customMcpServers: [
          { name: "broken-mcp", transport: "stdio", command: "node", args: [], env: {} },
        ],
      });
      expect(opened.thread.id).toBeTruthy();
      const newSessions = (await readLog()).filter((entry) => entry.method === "session/new");
      // First with the owner's server (refused), then again without it.
      expect(newSessions.length).toBeGreaterThanOrEqual(2);
      void client
        .request("turn/start", {
          threadId: opened.thread.id,
          input: [{ type: "text", text: "hello" }],
        })
        .catch(() => undefined);
      await waitFor(() => notices.length > 0);
      expect(JSON.stringify(notices[0])).toContain("broken-mcp");
    } finally {
      await client.stop();
    }
  });

  describe("the owner's tools really reach the chat (A19 point 2)", () => {
    const tool = (name: string, transport = "stdio") => ({
      ...{ name, transport, command: "node", args: [], env: {} },
      ...(transport === "http" ? { url: "https://tools.example/mcp", headers: {} } : {}),
    });
    const sent = async () =>
      (await readLog())
        .filter((entry) => entry.method === "session/new" || entry.method === "session/load")
        .map((entry) =>
          (entry.params as { mcpServers: Array<{ name: string }> }).mcpServers
            .map((server) => server.name)
            .filter((name) => !name.startsWith("sahkarmi")),
        );
    async function chat(run: (client: AcpAgentClient, said: unknown[]) => Promise<void>) {
      const client = createOpenCodeClient(
        { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
        join(root, "transcripts"),
      );
      const said: unknown[] = [];
      client.on("notification", ({ method, params }) => {
        if (method === "sahkarmi/notice" || method === "turn/completed") said.push(params);
      });
      client.start();
      try {
        await run(client, said);
      } finally {
        await client.stop();
      }
    }
    const start = async (client: AcpAgentClient, tools: unknown[]) =>
      (
        await client.request<{ thread: { id: string } }>("thread/start", {
          cwd: root,
          customMcpServers: tools,
        })
      ).thread.id;
    const say = (client: AcpAgentClient, threadId: string, text: string) =>
      client.request("turn/start", { threadId, input: [{ type: "text", text }] });

    it.each(["broken-mcp", "broken-quiet"])("leaves out only %s, not the others", (broken) =>
      chat(async (client, said) => {
        const threadId = await start(client, [tool("notes"), tool(broken), tool("prices")]);
        expect((await sent()).at(-1)).toEqual(["notes", "prices"]);
        await say(client, threadId, "plain answer");
        await waitFor(() => said.length > 0);
        expect(said[0]).toMatchObject({ code: "mcp_skipped", why: "failed", names: [broken] });
      }),
    );

    it("a tool attached while the chat is open is there for the next message", () =>
      chat(async (client, said) => {
        const threadId = await start(client, []);
        await say(client, threadId, "plain answer please");
        await waitFor(() => said.length === 1);
        await client.request("thread/resume", {
          ...{ threadId, cwd: root },
          customMcpServers: [tool("notes")],
        });
        await say(client, threadId, "plain answer again");
        await waitFor(() => said.length === 2);
        expect((await sent()).at(-1)).toEqual(["notes"]);
        // The AI could not reload its session, so the new one is told what was said.
        const prompts = (await readLog()).filter((entry) => entry.method === "session/prompt");
        expect(JSON.stringify(prompts.at(-1))).toContain("Owner: plain answer please");
        // Nothing changed: the same session goes on.
        const before = (await sent()).length;
        await client.request("thread/resume", {
          ...{ threadId, cwd: root },
          customMcpServers: [tool("notes")],
        });
        await say(client, threadId, "plain answer once more");
        await waitFor(() => said.length === 3);
        expect(await sent()).toHaveLength(before);
      }));

    it("says once when this AI cannot take a tool from a web address", async () => {
      process.env.SAHKARMI_FAKE_NO_HTTP_MCP = "1";
      try {
        await chat(async (client, said) => {
          const threadId = await start(client, [tool("notes"), tool("crm", "http")]);
          await say(client, threadId, "plain answer");
          await waitFor(() => said.length === 2);
          expect(said[0]).toMatchObject({ why: "web", names: ["crm"] });
          expect((await sent()).at(-1)).toEqual(["notes"]);
        });
      } finally {
        delete process.env.SAHKARMI_FAKE_NO_HTTP_MCP;
      }
    });
  });

  it("gives Gemini on Windows no file link, which its program cannot open there", () => {
    expect(linksFiles("antigravity", "win32")).toBe(false);
    expect(linksFiles("antigravity", "darwin")).toBe(true);
    expect(linksFiles("opencode", "win32")).toBe(true);
  });

  it("names a handed-over file by its own path, so an agent never gets /C:/… (A9 point 3)", async () => {
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    client.start();
    try {
      const opened = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: root,
      });
      // Spaces, Bangla letters and a long name, as the owner's Shared\Transfers files have.
      const file = join(
        root,
        "Shared",
        "Transfers",
        "msg 1",
        "বিক্রির রিপোর্ট ডিসেম্বর final v2.xlsx",
      );
      await client.request("turn/start", {
        threadId: opened.thread.id,
        input: [
          { type: "text", text: "Check this file" },
          { type: "mention", name: "report", path: file },
        ],
      });
      await waitFor(async () =>
        (await readLog()).some((entry) => entry.method === "session/prompt"),
      );
      const prompt = (await readLog()).find((entry) => entry.method === "session/prompt");
      if (!prompt) throw new Error("no session/prompt");
      const parts = (
        prompt.params as { prompt: Array<{ type: string; text?: string; uri?: string }> }
      ).prompt;
      const text = parts.find((part) => part.type === "text")?.text ?? "";
      expect(text).toContain(file);
      expect(text).not.toMatch(/\/[A-Za-z]:\//);
      expect(parts.find((part) => part.type === "resource_link")?.uri).toMatch(/^file:\/\//);
    } finally {
      await client.stop();
    }
  });

  it("leaves out an MCP server that breaks a turn and reopens the same chat without it", async () => {
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    const finished: Array<{ status: string }> = [];
    const errors: string[] = [];
    const seen: string[] = [];
    client.on("notification", (notification) => {
      const params = notification.params as { turn?: { status: string }; message?: string };
      seen.push(notification.method);
      if (notification.method === "turn/completed" && params.turn) finished.push(params.turn);
      if (notification.method === "error") errors.push(String(params.message));
    });
    client.on("diagnostic", (line) => seen.push(`diag ${String(line).slice(0, 120)}`));
    client.start();
    try {
      const opened = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: root,
        customMcpServers: [
          { name: "run-broken", transport: "stdio", command: "node", args: [], env: {} },
        ],
      });
      const threadId = opened.thread.id;
      await client.request("turn/start", {
        threadId,
        input: [{ type: "text", text: "please use broken server, plain answer" }],
      });
      await waitFor(() => finished.length === 1).catch((error) => {
        throw new Error(`${String(error)} seen=${JSON.stringify(seen.slice(-12))}`);
      });
      expect(finished[0]?.status).toBe("failed");
      expect(errors[0]).toContain('"run-broken"');
      expect(errors[0]).toContain(MCP_SERVER_SKIPPED_HINT);
      // The resend: the session is opened again without the server and the turn completes.
      await client.request("turn/start", {
        threadId,
        input: [{ type: "text", text: "please use broken server, plain answer" }],
      });
      await waitFor(() => finished.length === 2).catch(async (error) => {
        const tail = (await readLog())
          .slice(-8)
          .map(
            (entry) =>
              `${String(entry.method ?? "reply")} ${JSON.stringify(entry.params ?? entry.result ?? entry.error ?? "").slice(0, 90)}`,
          );
        throw new Error(
          `${String(error)} seen=${JSON.stringify(seen.slice(-12))} log=${JSON.stringify(tail)}`,
        );
      });
      expect(finished[1]?.status).toBe("completed");
      const opens = (await readLog()).filter(
        (entry) => entry.method === "session/new" || entry.method === "session/load",
      );
      const names = (entry: (typeof opens)[number]) =>
        (entry.params as { mcpServers: Array<{ name: string }> }).mcpServers.map((s) => s.name);
      expect(names(opens[0] as (typeof opens)[number])).toContain("run-broken");
      expect(names(opens.at(-1) as (typeof opens)[number])).not.toContain("run-broken");
    } finally {
      await client.stop();
    }
  });

  it("drops the tool routes of an agent's sessions when it stops", async () => {
    const client = createOpenCodeClient(
      { executable: process.env.SAHKARMI_OPENCODE_PATH ?? "", version: "1.19.3", bundled: true },
      join(root, "transcripts"),
    );
    client.start();
    try {
      const threads: string[] = [];
      for (let index = 0; index < 3; index += 1) {
        const opened = await client.request<{ thread: { id: string } }>("thread/start", {
          cwd: root,
        });
        threads.push(opened.thread.id);
      }
      await client.request("thread/resume", { threadId: threads[0], cwd: root });
      expect(client.mcpRouteCount).toBe(new Set(threads).size);
    } finally {
      await client.stop();
    }
    expect(client.mcpRouteCount).toBe(0);
  });
});

describe.sequential("Gemini start-up, accounts and idle sleep", { timeout: 30_000 }, () => {
  const sessionsIn = async (cwd: string) =>
    (await readLog()).filter(
      (entry) =>
        entry.method === "session/new" &&
        (entry.params as { cwd?: string } | undefined)?.cwd?.toLowerCase() === cwd.toLowerCase(),
    ).length;
  const antigravityEntries = async (method: string) =>
    (await readLog()).filter((entry) => entry.method === method && entry.agent === "antigravity")
      .length;
  const answers = async (botId: string) =>
    ((await service?.readConversation(botId))?.messages ?? []).filter(
      (message) => message.author === "assistant" && message.text.includes("Namaste"),
    ).length;
  const newService = (store: BotStore, mailbox: MailboxStore) =>
    new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");

  beforeEach(() => {
    // Google Antigravity is the same fake ACP agent here, connected with a key.
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    process.env.GEMINI_API_KEY = "test-key";
  });

  it("starts Google's server alongside the other providers instead of after them", async () => {
    process.env.SAHKARMI_FAKE_SLOW_INIT_MS = "1500";
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    // A coworker uses Gemini, so Google's server starts with the app.
    await store.initialize();
    await store.getOrCreate("meera-support");
    await store.updateBot({ botId: "meera-support", model: "antigravity-default" });
    service = newService(store, mailbox);
    // OpenCode's state at the moment Gemini first showed as connected.
    let openCodeWhenGeminiReady: string | null | undefined;
    service.on("event", (event) => {
      if (event.type !== "status" || openCodeWhenGeminiReady !== undefined) return;
      const states = event.status.providers ?? [];
      if (states.find((p) => p.id === "antigravity")?.state !== "available") return;
      openCodeWhenGeminiReady = states.find((p) => p.id === "opencode")?.state ?? null;
    });
    await service.initialize();
    await waitFor(
      () =>
        service?.getStatus().providers?.find((p) => p.id === "antigravity")?.state === "available",
    );
    const log = await readLog();
    const launched = log.find(
      (entry) => entry.method === "started" && entry.agent === "antigravity",
    );
    expect(launched).toBeDefined();
    // The free AI no longer starts with the app at all (point 19): Google's server never waits
    // for it, and it shows Ready from its program alone.
    expect(log.some((entry) => entry.method === "started" && entry.agent === "opencode")).toBe(
      false,
    );
    expect(openCodeWhenGeminiReady).toBe("available");
    expect(await antigravityEntries("started")).toBe(1);
  });

  it("starts only one Google server when a message needs Gemini while the app is still loading", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    const initialized = service.initialize();
    const needed = service.ensureProvider("antigravity");
    await Promise.all([initialized, needed]);
    await waitFor(
      () =>
        service?.getStatus().providers?.find((p) => p.id === "antigravity")?.state === "available",
    );
    expect(await antigravityEntries("started")).toBe(1);
  });

  it("reads Gemini's model list once per server and reopens recent chats before the next message", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "Hello" });
    await waitFor(async () => (await answers("meera-support")) === 1);
    const modelListFolder = join(root, "user-data", "acp-transcripts", "antigravity");
    expect(await sessionsIn(modelListFolder)).toBe(1);
    await service.refreshModels(true);
    await service.refreshModels(true);
    // Each of Google's sessions keeps a helper process alive: refreshing opens no new one.
    expect(await sessionsIn(modelListFolder)).toBe(1);

    const workspace = service.listBots().find((bot) => bot.id === "meera-support")?.workspacePath;
    expect(workspace).toBeTruthy();
    expect(await sessionsIn(workspace as string)).toBe(1);
    await service.stop();

    // Sahkarmi starts again: Meera's chat is reopened in the background, before any message.
    service = newService(store, mailbox);
    await service.initialize();
    await waitFor(async () => (await sessionsIn(workspace as string)) === 2);
    await service.sendMessage({ botId: "meera-support", text: "Hello again" });
    await waitFor(async () => (await answers("meera-support")) === 2);
    // The message used the warm session instead of opening another.
    expect(await sessionsIn(workspace as string)).toBe(2);
  });

  it("waits longer for Gemini when its program was just started, without a second send (A20)", async () => {
    // It answers after 900 ms: three windows and a bit, as on a PC where it needs over 3 minutes.
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = "280";
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = newService(store, mailbox);
      const errors: unknown[] = [];
      service.on("event", (event) => event.type === "error" && errors.push(event));
      await service.initialize();
      await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
      await service.sendMessage({ botId: "meera-support", text: "wake up late" });
      const rows = () => service?.listQueue("meera-support").deliveries ?? [];
      await waitFor(() => rows()[0]?.status === "completed");
      expect(rows()).toHaveLength(1);
      expect(errors).toEqual([]);
    } finally {
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
    }
  });

  it("a tool call is a sign of life, also when the agent says nothing of it (3r)", async () => {
    // Shorter than the tool takes (2.5 s); a busy build machine needs more to answer at all.
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = process.env.CI ? "1000" : "300";
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = newService(store, mailbox);
      await service.initialize();
      await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
      await service.sendMessage({ botId: "meera-support", text: "quiet tool" });
      const rows = () => service?.listQueue("meera-support").deliveries ?? [];
      await waitFor(() => rows()[0]?.status === "completed");
      expect(rows()).toHaveLength(1);
    } finally {
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
    }
  });

  it("asks a silent Gemini once more by itself, and tells the owner once if that is silent too", async () => {
    const silentMs = process.env.CI ? 1_500 : 300;
    process.env.SAHKARMI_ACP_SILENT_TURN_MS = String(silentMs);
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = newService(store, mailbox);
      const errors: Array<{ message?: string; reason?: string }> = [];
      service.on("event", (event) => {
        if (event.type === "error") errors.push(event as (typeof errors)[number]);
      });
      await service.initialize();
      await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
      const rows = () => service?.listQueue("meera-support").deliveries ?? [];
      // Silent the first time only: it is answered, and no failure was ever shown.
      await service.sendMessage({ botId: "meera-support", text: "stay silent" });
      await waitFor(() => rows()[1]?.status === "completed");
      expect(errors).toEqual([]);
      // Silent both times: two tries, one line.
      await service.sendMessage({ botId: "meera-support", text: "never answer" });
      await waitFor(() => errors.length > 0);
      await new Promise((resolve) => setTimeout(resolve, silentMs * 3));
      expect(errors.map((error) => error.reason)).toEqual(["ai-silent"]);
      expect(rows().filter((row) => row.text === "never answer")).toHaveLength(2);
      // The next message starts as usual.
      await service.sendMessage({ botId: "meera-support", text: "Namaste" });
      await waitFor(() => rows().at(-1)?.status === "completed");
    } finally {
      delete process.env.SAHKARMI_ACP_SILENT_TURN_MS;
    }
  });

  it("moves Gemini to the next signed-in Google account at Google's limit and sends again", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    const accounts = new GeminiAccountStore(join(root, "user-data"), join(root, "home"), {
      GEMINI_API_KEY: "test-key",
    });
    await accounts.initialize();
    const extra = await accounts.add();
    const acpHome = join(accounts.homeOf(extra), ".gemini", "antigravity-acp");
    await mkdir(acpHome, { recursive: true });
    await writeFile(join(acpHome, "acp_token.json"), "{}");
    service = newService(store, mailbox);
    service.setGeminiAccounts(accounts);
    const events: Array<{ type: string; code?: string; message?: string }> = [];
    service.on("event", (event) => events.push(event as { type: string; code?: string }));
    const conversations: ConversationSnapshot[] = [];
    service.on("event", (event) => {
      if (event.type === "conversation") conversations.push(structuredClone(event.snapshot));
    });
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "hit quota, then Namaste" });
    await waitFor(async () => (await answers("meera-support")) === 1);
    expect(accounts.activeId()).toBe(extra);
    // Still on Gemini (no move to the free model), now on the second account's server.
    expect(service.listBots().find((bot) => bot.id === "meera-support")?.model).toBe(
      "antigravity-default",
    );
    expect(await readLog()).toContainEqual(
      expect.objectContaining({
        method: "started",
        agent: "antigravity",
        geminiHome: accounts.geminiHomeOf(extra),
      }),
    );
    const note = events.find((event) => event.type === "error" && event.code === "fallback_model");
    expect(note?.message).toContain("next Google account");
    const userMessages = (await service.readConversation("meera-support")).messages.filter(
      (message) => message.author === "user",
    );
    expect(userMessages.map((message) => message.text)).toEqual(["hit quota, then Namaste"]);
    // Every chat update the window got showed the message once, also the one sent while the
    // failed copy was swapped for the new one (the window kept both until the chat was re-read).
    const shownTwice = conversations.filter(
      (snapshot) =>
        snapshot.botId === "meera-support" &&
        snapshot.messages.filter((message) => message.author === "user").length > 1,
    );
    expect(shownTwice).toHaveLength(0);
  });

  it("a run Gemini's own program gave up is a break, not an answer: on once, then said (3b)", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    const errors: Array<{ code: string; reason?: string; begun?: boolean }> = [];
    const notices: string[] = [];
    service.on("event", (event) => {
      if (event.type === "error") errors.push(event);
      if (event.type === "notice") notices.push(event.code);
    });
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "run breaks: do the list" });
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    await waitFor(() => rows().length === 2 && rows().every((row) => row.status === "failed"));
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(rows()).toHaveLength(2);
    expect(rows()[1]?.text).toContain("Carry on from where you were");
    expect(notices.filter((code) => code === "task_continues")).toHaveLength(1);
    // Work had begun, so the button goes on from there; it never sends the list again.
    expect(errors.at(-1)).toMatchObject({ code: "agent_error", reason: "ai-error", begun: true });
  });

  it("an AI that counts its steps from one again is still seen to have begun (3b)", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    for (const [text, count] of [
      ["run breaks: do the list", 2],
      ["run breaks: do the next list", 4],
    ] as const) {
      await service.sendMessage({ botId: "meera-support", text });
      await waitFor(() => rows().length === count && rows().at(-1)?.status === "failed");
    }
    expect(rows().at(-1)?.text).toContain("Carry on from where you were");
    const { messages } = await service.readConversation("meera-support");
    const steps = messages.filter((message) => message.itemType === "toolCall" || message.tool);
    expect(new Set(steps.map((step) => step.turnId)).size).toBeGreaterThanOrEqual(2);
  });

  it("a step that was allowed and never ran is a break when nothing came after it (audit 3a)", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    const notices: string[] = [];
    service.on("event", (event) => {
      if (event.type === "notice") notices.push(event.code);
    });
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    await service.sendMessage({ botId: "meera-support", text: "step dropped last: do the list" });
    await waitFor(() => rows()[1]?.status === "failed");
    // Once only: a second break is told, never a third try.
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect(rows().map((row) => row.status)).toEqual(["failed", "failed"]);
    expect(rows()[1]?.text).toContain("Carry on from where you were");
    expect(notices).toContain("task_continues");
  });

  it("ends a hung step though the program hears no cancel, and tries once more only (fault 41)", async () => {
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    const [limit, forced] = [AgentService.STEP_LIMIT_MS, AcpAgentClient.FORCED_STOP_MS];
    AgentService.STEP_LIMIT_MS = 400;
    AcpAgentClient.FORCED_STOP_MS = 100;
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "antigravity");
      const hung: unknown[] = [];
      service.on("event", (event) => {
        if (event.type === "notice" && event.stepHung) hung.push(event.stepHung);
      });
      await service.initialize();
      await service.sendMessage({ botId: "meera-support", text: "step hangs" });
      await waitFor(() => hung.length === 2);
      expect(hung).toEqual([
        { step: "Running view_file", minutes: 1, goesOn: true },
        { step: "Running view_file", minutes: 1, goesOn: false },
      ]);
      const { deliveries, paused } = service.listQueue("meera-support");
      expect(deliveries.map((one) => one.status)).toEqual(["interrupted", "interrupted"]);
      expect(paused).toBe(false);
    } finally {
      AgentService.STEP_LIMIT_MS = limit;
      AcpAgentClient.FORCED_STOP_MS = forced;
    }
  });

  it("a step the program itself wrote off is not waited for as long as a silent one (fault 41)", async () => {
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    const [limit, lost, forced] = [
      AgentService.STEP_LIMIT_MS,
      AgentService.LOST_STEP_MS,
      AcpAgentClient.FORCED_STOP_MS,
    ];
    // The ordinary limit is far away: only the program's own line can end this.
    AgentService.STEP_LIMIT_MS = 60_000;
    AgentService.LOST_STEP_MS = 400;
    AcpAgentClient.FORCED_STOP_MS = 100;
    try {
      const store = new BotStore(join(root, "user-data"), join(root, "home"));
      const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
      service = new AgentService(store, mailbox, fakeBrowser(), null, 2_000, "antigravity");
      const hung: unknown[] = [];
      service.on("event", (event) => {
        if (event.type === "notice" && event.stepHung) hung.push(event.stepHung);
      });
      await service.initialize();
      await service.sendMessage({ botId: "meera-support", text: "step lost" });
      await waitFor(() => hung.length > 0);
      expect(hung[0]).toMatchObject({ minutes: 1, goesOn: true });
    } finally {
      AgentService.STEP_LIMIT_MS = limit;
      AgentService.LOST_STEP_MS = lost;
      AcpAgentClient.FORCED_STOP_MS = forced;
    }
  });

  it("tells Gemini, and only Gemini, not to open a large binary file itself", async () => {
    process.env.SAHKARMI_ANTIGRAVITY_PATH = process.env.SAHKARMI_OPENCODE_PATH;
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = new AgentService(store, mailbox, fakeBrowser(), null, 30_000, "opencode");
    await service.initialize();
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    const told = async () =>
      (await readLog())
        .map((entry) => JSON.stringify(entry))
        .filter((line) => line.includes("sahkarmi_coworker_instructions"));
    await service.sendMessage({ botId: "meera-support", text: "hello" });
    await waitFor(() => rows()[0]?.status === "completed");
    const before = await told();
    expect(before.length).toBeGreaterThan(0);
    expect(before.join()).not.toContain("with view_file: it breaks off");
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "hello again" });
    await waitFor(() => rows()[1]?.status === "completed");
    expect((await told()).slice(before.length).join()).toContain("with view_file: it breaks off");
  });

  it("the same line after the AI had gone on and answered changes nothing (audit 3a)", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    await service.sendMessage({ botId: "meera-support", text: "step dropped early: do the list" });
    await waitFor(() => ["completed", "failed"].includes(rows()[0]?.status ?? ""));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(rows().map((row) => row.status)).toEqual(["completed"]);
  });

  it("limit words in a break's cause never send begun work anew", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    const text = "run breaks at a quota: do the list";
    await service.sendMessage({ botId: "meera-support", text });
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    await waitFor(() => rows()[0]?.status === "failed");
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    expect(rows().filter((row) => row.text === text)).toHaveLength(1);
    expect(rows().length).toBeLessThanOrEqual(2);
  });

  it("a break line that names no chat blames nobody for sure when two work: said, not continued", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    const errors: Array<{ code: string; botId?: string | null; message: string }> = [];
    service.on("event", (event) => {
      if (event.type === "error") errors.push(event);
    });
    await service.initialize();
    const [other] = service.listBots().filter((bot) => bot.id !== "meera-support");
    if (!other) throw new Error("two coworkers are needed");
    for (const botId of ["meera-support", other.id])
      await service.updateBot({ botId, model: "antigravity-default" });
    const rows = (botId: string) => service?.listQueue(botId).deliveries ?? [];
    // The first is at work and goes on talking after the line; the second is the one that broke.
    await service.sendMessage({ botId: other.id, text: "works on: write the report" });
    await waitFor(() => rows(other.id)[0]?.status === "running");
    await new Promise((resolve) => setTimeout(resolve, 300));
    await service.sendMessage({ botId: "meera-support", text: "run breaks: do the list" });
    await waitFor(() => rows("meera-support")[0]?.status === "failed");
    await waitFor(() => ["completed", "failed"].includes(rows(other.id)[0]?.status ?? ""));
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(rows(other.id).map((row) => row.status)).toEqual(["completed"]);
    expect(rows("meera-support").map((row) => row.status)).toEqual(["failed"]);
    expect(errors.some((error) => error.botId === "meera-support")).toBe(true);
  });

  it("a step error the program got over is still a finished answer", async () => {
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "step slips: plain answer" });
    const rows = () => service?.listQueue("meera-support").deliveries ?? [];
    await waitFor(() => ["completed", "failed"].includes(rows()[0]?.status ?? ""));
    expect(rows().map((row) => row.status)).toEqual(["completed"]);
  });

  it("stops an unused Gemini server, still shows the chat, and wakes it when needed", async () => {
    process.env.SAHKARMI_GEMINI_IDLE_MS = "500";
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "Hello" });
    await waitFor(async () => (await answers("meera-support")) === 1);
    // Asleep once every server it started has closed. On a busy machine a background read can
    // wake it once more before this check, so count from the moment it is really asleep.
    await waitFor(
      async () =>
        (await antigravityEntries("stopped")) >= 1 &&
        (await antigravityEntries("stopped")) === (await antigravityEntries("started")),
    );
    const startedWhileAsleep = await antigravityEntries("started");
    // Asleep: the chat still reads from Sahkarmi's own transcript, and opening it wakes Gemini.
    const snapshot = await service.readConversation("meera-support");
    expect(snapshot.messages.some((message) => message.text.includes("Namaste"))).toBe(true);
    await waitFor(async () => (await antigravityEntries("started")) === startedWhileAsleep + 1);
    await waitFor(
      () =>
        service?.getStatus().providers?.find((p) => p.id === "antigravity")?.state === "available",
    );
    await service.sendMessage({ botId: "meera-support", text: "Hello again" });
    await waitFor(async () => (await answers("meera-support")) === 2);
  });

  it("wakes a sleeping Gemini on window focus only while a coworker uses it", async () => {
    process.env.SAHKARMI_GEMINI_IDLE_MS = "300";
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    const mailbox = new MailboxStore(join(root, "user-data"), store.sharedRoot);
    service = newService(store, mailbox);
    await service.initialize();
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    await service.sendMessage({ botId: "meera-support", text: "Hello" });
    await waitFor(async () => (await answers("meera-support")) === 1);
    // Nobody uses Gemini any more; once it is asleep, focusing the window must not start it.
    await service.updateBot({ botId: "meera-support", model: "opencode-free" });
    await waitFor(
      async () =>
        (await antigravityEntries("stopped")) >= 1 &&
        (await antigravityEntries("stopped")) === (await antigravityEntries("started")),
    );
    const asleep = await antigravityEntries("started");
    service.wakeIdleProviders();
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(await antigravityEntries("started")).toBe(asleep);
    // A coworker on Gemini again: focus wakes it, so its next message needs no minute-long start.
    await service.updateBot({ botId: "meera-support", model: "antigravity-default" });
    service.wakeIdleProviders();
    await waitFor(async () => (await antigravityEntries("started")) === asleep + 1);
  });
});

describe("provider helpers", () => {
  it("reads grouped ACP models without dropping provider IDs", () => {
    expect(
      readModelOptions({
        configOptions: [
          {
            id: "model",
            options: [
              { group: "Free", options: [{ value: "opencode/beam-free", name: "Beam Free" }] },
              { value: "anthropic/paid", name: "Account model" },
            ],
          },
        ],
      }),
    ).toEqual([
      { value: "opencode/beam-free", name: "Beam Free" },
      { value: "anthropic/paid", name: "Account model" },
    ]);
  });
  it("reads a model's effort levels and picks the nearest one", () => {
    expect(
      readEffortOption({
        configOptions: [
          { id: "model", category: "model", currentValue: "a/b", options: [] },
          {
            id: "effort",
            category: "thought_level",
            currentValue: "low",
            options: [{ value: "low" }, { value: "high" }, { value: "max" }, { value: "default" }],
          },
        ],
      }),
    ).toEqual({ id: "effort", options: ["low", "high", "max"], current: "low" });
    expect(readEffortOption({ configOptions: [{ id: "model", options: [] }] })).toBeNull();
    expect(closestEffort("high", ["low", "high", "max"])).toBe("high");
    expect(closestEffort("ultra", ["low", "high", "max"])).toBe("max");
    expect(closestEffort("medium", ["low", "high", "max"])).toBe("low");
    expect(closestEffort("minimal", ["low", "high"])).toBe("low");
    expect(closestEffort("high", [])).toBeNull();
  });

  it("strips a tool call that a free model echoed as text", () => {
    const leaked =
      "I'll request approval first. ​type=tool_call tool=functions.sahkarmi_request_approval<|func_arg_name|>title<|func_arg_value|>Pay ₹10<|func_arg_name|>category<|func_arg_value|>payment<|func_arg_end|>";
    expect(stripLeakedToolCalls(leaked)).toBe("I'll request approval first.");
    expect(stripLeakedToolCalls("Plain reply with <b>html</b>")).toBe(
      "Plain reply with <b>html</b>",
    );
  });

  it("holds back the engine's private notes and keeps the answer around them", () => {
    const notes = [
      "## Objective",
      "- Draft the Diwali post for the owner.",
      "",
      "## Important Details",
      "- Hindi and English, short.",
      "",
      "## Work State",
      "### Completed",
      "- (none)",
      "",
      "### Active",
      "- Reading AGENTS.md",
      "",
      "### Blocked",
      "- (none)",
      "",
      "## Next Move",
      "1. Write the post.",
      "2. (none)",
      "",
      "## Relevant Files",
      "- diwali_posts.md: the drafts",
    ].join("\n");
    // Whole notes, nothing else: nothing shows.
    expect(stripPrivateNotes(notes)).toBe("");
    // The answer after the notes shows; the notes do not.
    expect(stripPrivateNotes(`${notes}\n\nHere is the post:\n\nHappy Diwali!`)).toBe(
      "Here is the post:\n\nHappy Diwali!",
    );
    // Text before the notes stays.
    expect(stripPrivateNotes(`Working on it.\n\n${notes}`)).toBe("Working on it.");
    // While the notes are still streaming in, nothing of them shows.
    expect(stripPrivateNotes("##")).toBe("");
    expect(stripPrivateNotes("## Obj")).toBe("");
    expect(stripPrivateNotes("## Objective\n- Draft the")).toBe("");
    expect(stripPrivateNotes(`${notes.slice(0, 200)}`)).toBe("");
    // An ordinary answer is untouched, even one with its own Objective heading.
    expect(stripPrivateNotes("## Summary\n\nDone.")).toBe("## Summary\n\nDone.");
    const own = `## Objective\nShip 0.41.\n\n## Plan\n- Test\n${"x".repeat(4_000)}`;
    expect(stripPrivateNotes(own)).toBe(own);
    expect(stripPrivateNotes("Okay")).toBe("Okay");
  });

  it("maps Sahkarmi model ids onto the agent's model list", () => {
    const options = [
      { value: "opencode/big-pickle", name: "Big Pickle" },
      { value: "opencode/glm-free", name: "GLM" },
    ];
    expect(openCodeModelValue("opencode-free", options)).toBe("opencode/big-pickle");
    expect(openCodeModelValue("opencode-free", [options[1] ?? options[0]])).toBe(
      "opencode/glm-free",
    );
    expect(openCodeModelValue("opencode-default", options)).toBeNull();
    expect(openCodeModelValue("opencode:opencode/glm-free", options)).toBe("opencode/glm-free");
  });

  it("trusts only Google Antigravity's own sign-in, never a Gemini CLI or IDE login", async () => {
    const home = join(root, "agy-home");
    expect((await readAntigravityAccount(home, {})).account).toBeNull();
    expect((await readAntigravityAccount(home, { GEMINI_API_KEY: "x" })).account).toEqual({
      type: "antigravity",
      email: null,
      tier: "API key",
    });
    // Gemini CLI credentials and an Antigravity IDE account do not count.
    await mkdir(join(home, ".gemini", "antigravity"), { recursive: true });
    await writeFile(join(home, ".gemini", "oauth_creds.json"), "{}");
    await writeFile(
      join(home, ".gemini", "google_accounts.json"),
      JSON.stringify({ active: "ide@example.in" }),
    );
    expect((await readAntigravityAccount(home, {})).account).toBeNull();
    // The ACP server's own token does.
    await mkdir(join(home, ".gemini", "antigravity-acp"), { recursive: true });
    await writeFile(join(home, ".gemini", "antigravity-acp", "acp_token.json"), "{}");
    expect((await readAntigravityAccount(home, {})).account).toEqual({
      type: "antigravity",
      email: null,
      tier: null,
    });
    await writeFile(
      join(home, ".gemini", "antigravity-acp", "sahkarmi-account.json"),
      JSON.stringify({ email: "owner@example.in", tier: "Google AI Pro" }),
    );
    expect((await readAntigravityAccount(home, {})).account).toEqual({
      type: "antigravity",
      email: "owner@example.in",
      tier: "Google AI Pro",
    });
  });
});

function fakeBrowser(): BrowserHost {
  return {
    onChanged: () => () => undefined,
    onControlChanged: () => () => undefined,
    clearControls: () => undefined,
    endControl: () => undefined,
    handleDynamicTool: async () => ({ success: true, contentItems: [] }),
  } as unknown as BrowserHost;
}

async function readLog(): Promise<Array<Record<string, unknown>>> {
  const { readFile } = await import("node:fs/promises");
  try {
    return (await readFile(process.env.SAHKARMI_FAKE_ACP_LOG ?? "", "utf8"))
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

async function waitFor(check: () => unknown): Promise<void> {
  // Generous for a busy PC or CI runner; a wait that succeeds returns at once.
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("Timed out waiting for the fake ACP agent.");
}

/** A minimal ACP agent that behaves like OpenCode, including calling Sahkarmi's MCP tools. */
async function createFakeAcpAgent(directory: string): Promise<string> {
  const scriptPath = join(directory, "opencode.js");
  await writeFile(
    scriptPath,
    `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) { process.stdout.write("1.19.3\\n"); process.exit(0); }
const log = (entry) => fs.appendFileSync(process.env.SAHKARMI_FAKE_ACP_LOG, JSON.stringify(entry) + "\\n");
log({ method: "process-started", params: { cwd: process.cwd() } });
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\\n");
let buffer = "";
let mcp = null;
let nextId = 1000;
const waiting = new Map();
const cancellable = new Map();
const cwdBySession = {};
const serversBySession = {};
let lastCwd = null;
const agent = process.env.ANTIGRAVITY_HARNESS_PATH ? "antigravity" : "opencode";
// "stopped" is written once when Sahkarmi stops this server. Windows closes stdin and then ends
// the process tree (that cannot be caught). macOS and Linux send SIGTERM in the same moment, which
// ends a Node program before it reads the closed stdin, so the signal is noted too. Set up before
// "started" is written, so every "started" gets its "stopped".
let stopNoted = false;
const noteStopped = () => { if (stopNoted) return; stopNoted = true; log({ method: "stopped", agent }); };
process.stdin.on("end", noteStopped);
process.once("SIGTERM", () => { noteStopped(); process.kill(process.pid, "SIGTERM"); });
log({ method: "started", agent, geminiHome: process.env.GEMINI_HOME || null, at: Date.now() });
const update = (sessionId, update) => write({ method: "session/update", params: { sessionId, update } });
async function mcpCall(method, params) {
  const response = await fetch(mcp.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }) });
  return response.json();
}
async function handle(message) {
  log(message);
  if (message.id !== undefined && !message.method) { const resolve = waiting.get(message.id); waiting.delete(message.id); resolve?.(message); return; }
  const { id, method, params } = message;
  if (method === "initialize") {
    const delay = agent === "opencode" ? Number(process.env.SAHKARMI_FAKE_SLOW_INIT_MS || 0) : 0;
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    log({ method: "initialize-answered", agent, at: Date.now() });
    return write({ id, result: { protocolVersion: 1, agentCapabilities: { loadSession: process.env.SAHKARMI_FAKE_LOAD_SESSION === "1", ...(process.env.SAHKARMI_FAKE_CLOSE === "1" ? { sessionCapabilities: { close: {} } } : {}), mcpCapabilities: { http: process.env.SAHKARMI_FAKE_NO_HTTP_MCP !== "1" } } } });
  }
  if (method === "session/load") {
    const known = fs.existsSync(process.env.SAHKARMI_FAKE_ACP_LOG + ".sessions") ? fs.readFileSync(process.env.SAHKARMI_FAKE_ACP_LOG + ".sessions", "utf8").split(String.fromCharCode(10)) : [];
    if (!known.includes(params.sessionId) || params.sessionId === process.env.SAHKARMI_FAKE_FORGET) return write({ id, error: { code: -32000, message: "Session not found in the current GEMINI_HOME" } });
    mcp = params.mcpServers.find((server) => server.name === "sahkarmi") ?? null;
    serversBySession[params.sessionId] = params.mcpServers.map((server) => server.name);
    return write({ id, result: {} });
  }
  if (method === "session/new") {
    const hang = process.env.SAHKARMI_FAKE_HANG_ONCE;
    if (hang && !params.cwd.includes("transcripts") && !fs.existsSync(hang)) return fs.writeFileSync(hang, "1");
    if (params.mcpServers.some((server) => server.name === "broken-quiet")) return write({ id, error: { code: -32603, message: "a tool server failed to start" } });
    if (params.mcpServers.some((server) => server.name === "broken-mcp")) return write({ id, error: { code: -32603, message: "mcp server broken-mcp failed to start" } });
    mcp = params.mcpServers.find((server) => server.name === "sahkarmi") ?? null;
    const newId = "ses_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
    fs.appendFileSync(process.env.SAHKARMI_FAKE_ACP_LOG + ".sessions", newId + String.fromCharCode(10));
    cwdBySession[newId] = params.cwd; lastCwd = params.cwd;
    serversBySession[newId] = params.mcpServers.map((server) => server.name);
    return write({ id, result: { sessionId: newId, configOptions: [{ id: "model", category: "model", type: "select", currentValue: "anthropic/x", options: [...(process.env.SAHKARMI_FAKE_OWN_AI ? [{ value: "sahkarmi-home/llama", name: "Llama" }] : []), { value: "opencode/big-pickle", name: "Big Pickle" }, { value: "opencode/nemotron-free", name: "Nemotron" }, { value: "anthropic/x", name: "X" }] }] } });
  }
  if (method === "session/set_config_option") {
    if (process.env.SAHKARMI_FAKE_STALL_CONFIG === "1") return;
    if (params.configId === "model" && params.value === "anthropic/x") return write({ id, result: { configOptions: [{ id: "model", category: "model", currentValue: "anthropic/x", options: [{ value: "anthropic/x", name: "X" }] }, { id: "effort", category: "thought_level", currentValue: "low", options: [{ value: "low", name: "Low" }, { value: "medium", name: "Medium" }, { value: "high", name: "High" }, { value: "max", name: "Max" }, { value: "default", name: "Default" }] }] } });
    return write({ id, result: {} });
  }
  if (method === "session/close") return write({ id, result: {} });
  if (method === "session/cancel") { const pending = cancellable.get(params.sessionId); cancellable.delete(params.sessionId); pending?.(); return; }
  if (method === "session/prompt") {
    const text = params.prompt.map((part) => part.text || "").join(" ");
    const sessionId = params.sessionId;
    // Empty once per test (the log is shared by every fake process): the re-send must get an answer.
    if (text.includes("break now")) return write({ id, error: { code: -32603, message: text.includes("limit") ? "You exceeded your current quota" : "503 service overloaded" } });
    if (text.includes("please refuse")) return write({ id, result: { stopReason: "refusal" } });
    // Like GitHub Copilot: the model refused the request, and its error comes as the answer.
    if (text.includes("error as answer")) {
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Error: Execution failed: 400 Invalid schema for function 'x'" + (text.includes("explained") ? "\\nThis line of your log means that the tool list is broken." : "") } });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    // Like Google's Antigravity: it asks under one id, works under another, then fails the first.
    if (text.includes("asked and done apart")) {
      const call = (toolCallId, title, status, rawInput) => update(sessionId, { sessionUpdate: "tool_call", toolCallId, title, kind: "edit", status, rawInput });
      const never = (toolCallId) => update(sessionId, { sessionUpdate: "tool_call_update", toolCallId, status: "failed", rawOutput: "Tool call was approved but never executed." });
      call("ask1", "Run create_file?", "pending", { TargetFile: "C:\\\\Work\\\\a.txt" });
      call("do1", "Running edit_file", "completed", { file_path: "C:\\\\Work\\\\a.txt" });
      never("ask1");
      call("ask2", "Run create_file?", "pending", { TargetFile: "C:\\\\Work\\\\a.txt" });
      never("ask2");
      call("do2", "Running edit_file", "completed", { file_path: "c:/work/a.txt" });
      call("ask3", "Run create_file?", "pending", { TargetFile: "C:\\\\Work\\\\b.txt" });
      update(sessionId, { sessionUpdate: "tool_call", toolCallId: "look3", title: "Running view_file", kind: "read", status: "completed", rawInput: { file_path: "C:\\\\Work\\\\b.txt" } });
      never("ask3");
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "done" } });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    if (text.includes("always empty")) return write({ id, result: { stopReason: "end_turn" } });
    if (text.includes("say nothing") && !fs.readFileSync(process.env.SAHKARMI_FAKE_ACP_LOG, "utf8").includes("say-nothing-done")) { log({ method: "say-nothing-done" }); return write({ id, result: { stopReason: "end_turn" } }); }
    // Google's limit on the first account only: stderr says so, the turn ends with nothing.
    if (text.includes("hit quota") && agent === "antigravity" && !process.env.GEMINI_HOME) {
      process.stderr.write("Error 429 RESOURCE_EXHAUSTED: Individual quota reached for this model. Resets in 1h2m3s\\n");
      await new Promise((resolve) => setTimeout(resolve, 300));
      return write({ id, result: { stopReason: "end_turn" } });
    }
    // Like Google's Antigravity: an owner MCP server that dies fails the run, not the session.
    if (text.includes("use broken") && (serversBySession[sessionId] || []).includes("run-broken")) {
      process.stderr.write("Agent run failed: executor run failed: MCP load failed for run-broken: connection closed\\n");
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "The MCP server 'run-broken' failed to initialize: EOF" } });
      await new Promise((resolve) => setTimeout(resolve, 200));
      return write({ id, result: { stopReason: "end_turn" } });
    }
    // Google's program lost its own model in the middle: it says so only in its log, and ends as usual.
    if (text.includes("step slips")) process.stderr.write("Step error encountered; flushing open tool calls\\n");
    if (text.includes("step dropped")) {
      const say = (words) => update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: words } });
      say("Now the next one.");
      update(sessionId, { sessionUpdate: "tool_call", toolCallId: "d1", title: "Schedule the next", kind: "read", status: "pending", rawInput: { n: 2 } });
      await new Promise((resolve) => { const reqId = nextId++; waiting.set(reqId, resolve); write({ id: reqId, method: "session/request_permission", params: { sessionId, toolCall: { toolCallId: "d1", kind: "read", title: "Read invoices.csv", locations: [{ path: "invoices.csv" }] }, options: [{ optionId: "once", kind: "allow_once", name: "Yes" }, { optionId: "deny", kind: "reject_once", name: "No" }] } }); });
      if (text.includes("early")) say(" All are scheduled.");
      const line = "Permission prompt p1 was allowed but no execution step arrived; closing as failed (dropped step)\\n";
      // On a busy PC the log comes after the end of the turn.
      if (text.includes("early")) process.stderr.write(line);
      else setTimeout(() => process.stderr.write(line), 600);
      update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "d1", status: "failed" });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    if (text.includes("works on")) {
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Writing. " } });
      await new Promise((resolve) => setTimeout(resolve, 2500));
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "The report is ready." } });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    if (text.includes("run breaks")) {
      if (text.includes("quota")) process.stderr.write("received model response error: Error 429, RESOURCE_EXHAUSTED: You exceeded your current quota\\n");
      update(sessionId, { sessionUpdate: "tool_call", toolCallId: "r1", title: "Schedule the first", kind: "execute", status: "completed", rawInput: { n: 1 } });
      process.stderr.write("received model response error: doRequest: error sending request: dial tcp 127.0.0.1:1: connectex: A connection attempt failed\\nStep error encountered; flushing open tool calls\\nAgent run fai");
      process.stderr.write("led: executor run failed\\n");
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "The first two are scheduled." } });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    if (text.includes("plain answer")) {
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    if (text.includes("make a picture") && lastCwd) { fs.writeFileSync(require("node:path").join(lastCwd, "made.png"), Buffer.from("iVBORw0KGgo=", "base64")); }
    // Silent once per test (the log is shared by every fake process): the retry on the next free model answers.
    if (text.includes("wake up late")) { setTimeout(() => { update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Awake." } }); write({ id, result: { stopReason: "end_turn" } }); }, 900); return; }
    // Calls a tool without a word about it, and stays quiet longer than the silence watch waits.
    if (text.includes("quiet tool") && mcp) {
      await mcpCall("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "fake" } });
      await mcpCall("tools/call", { name: "list_agents", arguments: {} });
      await new Promise((resolve) => setTimeout(resolve, 2500));
      update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
      return write({ id, result: { stopReason: "end_turn" } });
    }
    // Hangs inside a step and hears no cancel, like a program that opens a very large file.
    // The program loses an allowed step, writes so in its log, and hangs (the owner's 12 minutes).
    if (text.includes("step lost")) {
      update(sessionId, { sessionUpdate: "tool_call", toolCallId: "l" + id, title: "Running view_file", kind: "read", status: "in_progress", rawInput: { path: "bill.pdf" } });
      await new Promise((resolve) => { const reqId = nextId++; waiting.set(reqId, resolve); write({ id: reqId, method: "session/request_permission", params: { sessionId, toolCall: { toolCallId: "l" + id, kind: "read", title: "Read bill.pdf", locations: [{ path: "bill.pdf" }] }, options: [{ optionId: "once", kind: "allow_once", name: "Yes" }, { optionId: "deny", kind: "reject_once", name: "No" }] } }); });
      process.stderr.write("Permission prompt p1 was allowed but no execution step arrived; closing as failed (dropped step)\\n");
      return;
    }
    if (text.includes("step hangs")) return update(sessionId, { sessionUpdate: "tool_call", toolCallId: "h" + id, title: "Running view_file", kind: "read", status: "in_progress", rawInput: { path: "reel.mp4" } });
    if (text.includes("never answer")) { cancellable.set(sessionId, () => write({ id, result: { stopReason: "cancelled" } })); return; }
    if (text.includes("stay silent") && !fs.readFileSync(process.env.SAHKARMI_FAKE_ACP_LOG, "utf8").includes("stay-silent-done")) { log({ method: "stay-silent-done" }); cancellable.set(sessionId, () => write({ id, result: { stopReason: "cancelled" } })); return; }
    if (text.includes("keep talking")) {
      let answered = false;
      const answer = (stopReason) => { if (answered) return; answered = true; write({ id, result: { stopReason } }); };
      cancellable.set(sessionId, () => answer("cancelled"));
      for (let index = 0; index < 40; index += 1) {
        setTimeout(() => update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "stale " } }), 30 * index);
      }
      setTimeout(() => answer("end_turn"), 30 * 41);
      return;
    }
    update(sessionId, { sessionUpdate: "agent_thought_chunk", content: { type: "text", text: "Thinking about it" } });
    update(sessionId, { sessionUpdate: "tool_call", toolCallId: "t1", title: "Read invoices.csv", kind: "read", status: "pending", rawInput: { path: "invoices.csv" } });
    const permission = await new Promise((resolve) => { const reqId = nextId++; waiting.set(reqId, resolve); write({ id: reqId, method: "session/request_permission", params: { sessionId, toolCall: process.env.SAHKARMI_FAKE_ACP_TOOL ? JSON.parse(process.env.SAHKARMI_FAKE_ACP_TOOL) : { toolCallId: "t1", kind: "read", title: "Read invoices.csv", locations: [{ path: "invoices.csv" }] }, options: [{ optionId: "deny", kind: "reject_once", name: "No" }, { optionId: "once", kind: "allow_once", name: "Yes" }, { optionId: "always", kind: "allow_always", name: "Always" }] } }); });
    log({ method: "permission-answered", optionId: permission.result?.outcome?.optionId });
    update(sessionId, { sessionUpdate: "tool_call_update", toolCallId: "t1", status: "completed", content: [{ type: "content", content: { type: "text", text: "3 invoices" } }] });
    if (text.includes("use tool") && mcp) {
      await mcpCall("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "fake" } });
      const tools = await mcpCall("tools/list", {});
      log({ method: "mcp-tools", tools: tools.result.tools.map((tool) => tool.name) });
      const result = await mcpCall("tools/call", { name: "request_approval", arguments: { title: "Pay invoice INV-482 to Sharma Traders", details: "Pay invoice INV-482 to Sharma Traders by bank transfer, as you asked. The money leaves your account as soon as this is approved.", category: "payment", amount: "₹18,500" } });
      log({ method: "mcp-result", result });
    }
    update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Namaste! " } });
    update(sessionId, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "Done." } });
    return write({ id, result: { stopReason: "end_turn" } });
  }
  if (id !== undefined) write({ id, error: { code: -32601, message: "unknown " + method } });
}
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (line) void handle(JSON.parse(line));
  }
});
`,
  );
  if (process.platform === "win32") {
    const cmdPath = join(directory, "opencode.cmd");
    await writeFile(cmdPath, `@node "%~dp0opencode.js" %*\r\n`);
    return cmdPath;
  }
  await chmod(scriptPath, 0o755);
  return scriptPath;
}
