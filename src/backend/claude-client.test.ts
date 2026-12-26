// @vitest-environment node

import { randomUUID } from "node:crypto";
import { appendFile, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type CanUseTool,
  getSessionMessages,
  type Query,
  type SDKMessage,
  type SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTO_CONTINUE_NOTE,
  autoContinueText,
  CLAUDE_SETTING_SOURCES,
  ClaudeAgentClient,
  normalizeClaudeEffort,
  planUsageWindows,
  rateLimitWindows,
  thinkingTokens,
  unfinishedSteps,
} from "./claude-client";
import { setMemoryProbe } from "./memory-pressure";

// Only the session reader is swapped, so thread/read never touches a real ~/.claude folder.
vi.mock("@anthropic-ai/claude-agent-sdk", async (importOriginal) => {
  const real = await importOriginal<typeof import("@anthropic-ai/claude-agent-sdk")>();
  return { ...real, getSessionMessages: vi.fn(real.getSessionMessages) };
});

type Note = { method: string; params: unknown };
type QueryArgs = { prompt: unknown; options?: Record<string, unknown> };

/** Scratch folder of the running test; removed afterwards. */
let workDir: string | null = null;
const envBefore = { ...process.env };

beforeEach(() => {
  // The idle-close rules read free memory: every test runs as on a roomy PC.
  setMemoryProbe({ free: () => 12 * 1024 ** 3, total: () => 16 * 1024 ** 3 });
});

afterEach(async () => {
  setMemoryProbe(null);
  process.env = { ...envBefore };
  vi.mocked(getSessionMessages).mockReset();
  const dir = workDir;
  workDir = null;
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe("Claude client: owner features", () => {
  it("discovers future SDK models without sending a prompt and retains them offline", async () => {
    const close = vi.fn();
    const supportedModels = vi
      .fn()
      .mockResolvedValueOnce([
        { value: "sonnet", resolvedModel: "claude-future", displayName: "Future Claude" },
      ])
      .mockRejectedValueOnce(new Error("offline"));
    const query = vi.fn(
      (_params: Parameters<NonNullable<ConstructorParameters<typeof ClaudeAgentClient>[1]>>[0]) =>
        ({ supportedModels, close }) as unknown as Query,
    );
    const client = new ClaudeAgentClient({ executable: "unused", version: "test" }, query);
    client.start();
    const result = await client.request("model/list", {});
    expect(result).toMatchObject({
      data: [{ model: "claude-future", displayName: "Future Claude" }],
    });
    // Within a day the list is served from memory: no second throwaway Claude process.
    expect(await client.request("model/list", {})).toEqual(result);
    expect(query).toHaveBeenCalledTimes(1);
    const maxAge = ClaudeAgentClient.CATALOG_MAX_AGE_MS;
    ClaudeAgentClient.CATALOG_MAX_AGE_MS = 0;
    try {
      expect(await client.request("model/list", {})).toEqual(result);
    } finally {
      ClaudeAgentClient.CATALOG_MAX_AGE_MS = maxAge;
    }
    expect(close).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[0]?.[0]).toMatchObject({
      options: { tools: [], mcpServers: {}, persistSession: false },
    });
    await client.stop();
  });

  it("loads only the owner's Claude settings and hands Claude only its own key", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-sources-"));
    const saved = { ...process.env };
    process.env.ANTHROPIC_API_KEY = "sk-ant-own";
    process.env.OPENAI_API_KEY = "sk-openai-other";
    process.env.GEMINI_API_KEY = "gemini-other";
    process.env.COMPOSIO_API_KEY = "ak_other";
    try {
      const output = new FakeStream<SDKMessage>();
      const generator = output[Symbol.asyncIterator]() as Query;
      Object.assign(generator, {
        [Symbol.asyncIterator]: () => generator,
        interrupt: async () => undefined,
        setModel: async () => undefined,
        setMaxThinkingTokens: async () => undefined,
        close: () => output.close(),
      });
      const calls: Array<{ options?: Record<string, unknown> }> = [];
      const client = new ClaudeAgentClient({ executable: "unused", version: "test" }, (params) => {
        calls.push(params as { options?: Record<string, unknown> });
        return generator;
      });
      client.start();
      const thread = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: workDir,
        model: "claude-sonnet-5",
        developerInstructions: "Your standing rules: reply in Hindi.",
        runtimeWorkspaceRoots: [workDir],
        customMcpServers: [
          { name: "notes", transport: "stdio", command: "node", args: ["s.js"], env: {} },
        ],
      });
      await sendHello(client, thread.thread.id, "8bf58506-96a8-4d96-837c-3ab807b79d1f");
      const options = calls.find((call) => call.options?.canUseTool)?.options ?? {};
      // A workspace .claude/settings.json (allow rules, hooks) is never read.
      expect(options.settingSources).toEqual(["user"]);
      // The coworker's rules still reach Claude.
      expect(JSON.stringify(options.systemPrompt)).toContain("reply in Hindi");
      const env = options.env as Record<string, string>;
      expect(env.ANTHROPIC_API_KEY).toBe("sk-ant-own");
      expect(env.OPENAI_API_KEY).toBeUndefined();
      expect(env.GEMINI_API_KEY).toBeUndefined();
      expect(env.COMPOSIO_API_KEY).toBeUndefined();
      const servers = options.mcpServers as Record<string, { env?: Record<string, string> }>;
      expect(servers.notes?.env?.ANTHROPIC_API_KEY).toBe("");
      output.close();
      await client.stop();
    } finally {
      process.env = saved;
    }
  });

  it("passes the setting sources to the real Claude command line as --setting-sources", async () => {
    // Offline check of how the SDK turns the option into the CLI flag: a stand-in CLI records
    // its arguments. With "project" in the list the CLI reads <cwd>/.claude/settings.json.
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-argv-"));
    const argvFile = join(workDir, "argv.json");
    const fake = join(workDir, "fake-claude.mjs");
    await writeFile(
      fake,
      `import { writeFileSync } from "node:fs";\nwriteFileSync(${JSON.stringify(argvFile)}, JSON.stringify(process.argv.slice(2)));\nprocess.exit(1);\n`,
    );
    const { query } = await import("@anthropic-ai/claude-agent-sdk");
    const argvFor = async (sources: Array<"user" | "project" | "local">) => {
      const session = query({
        prompt: "hello",
        options: {
          cwd: workDir ?? undefined,
          pathToClaudeCodeExecutable: fake,
          settingSources: sources,
          persistSession: false,
          env: { PATH: process.env.PATH ?? "" },
        },
      });
      try {
        for await (const _message of session) {
          // The stand-in exits at once.
        }
      } catch {
        // Expected: it is not a real Claude.
      }
      return JSON.parse(await readFile(argvFile, "utf8")) as string[];
    };
    expect(await argvFor(["user", "project", "local"])).toContain(
      "--setting-sources=user,project,local",
    );
    const fixed = await argvFor(CLAUDE_SETTING_SOURCES);
    expect(fixed).toContain("--setting-sources=user");
    expect(fixed.join(" ")).not.toMatch(/project|local/);
  }, 30_000);

  it("keeps the model list on disk for a day, per Claude version", async () => {
    const workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-catalog-"));
    const catalogCachePath = join(workDir, "claude-models.json");
    const supportedModels = vi
      .fn()
      .mockResolvedValue([
        { value: "opus", resolvedModel: "claude-cached", displayName: "Cached" },
      ]);
    const query = vi.fn(() => ({ supportedModels, close: vi.fn() }) as unknown as Query);
    try {
      const first = new ClaudeAgentClient({ executable: "unused", version: "1.0.0" }, query, {
        catalogCachePath,
      });
      first.start();
      await first.request("model/list", {});
      await first.stop();
      const second = new ClaudeAgentClient({ executable: "unused", version: "1.0.0" }, query, {
        catalogCachePath,
      });
      second.start();
      expect(await second.request("model/list", {})).toMatchObject({
        data: [{ model: "claude-cached" }],
      });
      expect(query).toHaveBeenCalledTimes(1);
      await second.stop();
      // A Claude update can bring new models: another version reads the list again.
      const upgraded = new ClaudeAgentClient({ executable: "unused", version: "1.1.0" }, query, {
        catalogCachePath,
      });
      upgraded.start();
      await upgraded.request("model/list", {});
      expect(query).toHaveBeenCalledTimes(2);
      await upgraded.stop();
    } finally {
      await rm(workDir, { recursive: true, force: true });
    }
  });

  it("reads the plan limits without sending a prompt when no chat is open", async () => {
    const close = vi.fn();
    const usage = vi
      .fn()
      .mockResolvedValueOnce({
        rate_limits_available: true,
        rate_limits: {
          five_hour: { utilization: 14, resets_at: "2026-10-28T14:00:00Z" },
          seven_day: { utilization: 77, resets_at: "2026-10-29T17:00:00Z" },
        },
      })
      .mockRejectedValueOnce(new Error("offline"));
    const query = vi.fn(
      (_params: Parameters<NonNullable<ConstructorParameters<typeof ClaudeAgentClient>[1]>>[0]) =>
        ({
          usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET: usage,
          close,
        }) as unknown as Query,
    );
    const client = new ClaudeAgentClient({ executable: "unused", version: "test" }, query);
    client.start();
    expect(await client.request("sahkarmi/planLimits/read", {})).toEqual({
      limits: [
        expect.objectContaining({ id: "five_hour", usedPercent: 14, status: "ok" }),
        expect.objectContaining({ id: "seven_day", usedPercent: 77, status: "warning" }),
      ],
    });
    expect(await client.request("sahkarmi/planLimits/read", {})).toEqual({ limits: null });
    expect(close).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[0]?.[0]).toMatchObject({
      options: { tools: [], mcpServers: {}, persistSession: false },
    });
    await client.stop();
  });

  it("forwards the SDK's api_retry as a real retry signal", async () => {
    const { client, notifications, output, threadId } = await bootClaude();
    const turnId = "22222222-2222-4222-8222-222222222222";
    await sendHello(client, threadId, turnId);
    output.push({
      type: "system",
      subtype: "api_retry",
      attempt: 2,
      max_retries: 10,
      retry_delay_ms: 1500,
      error_status: 529,
      error: "overloaded",
      uuid: turnId,
      session_id: threadId,
    } as unknown as SDKMessage);
    await until(() => notifications.some((event) => event.method === "sahkarmi/retrying"));
    expect(notifications.find((event) => event.method === "sahkarmi/retrying")?.params).toEqual({
      threadId,
      attempt: 2,
      maxRetries: 10,
      delayMs: 1500,
    });
    await client.stop();
  });

  it("adds an owner message to the running turn and ends it only when Claude is idle", async () => {
    const { client, notifications, output, threadId, prompt } = await bootClaude();
    const turnId = "33333333-3333-4333-8333-333333333333";
    const steerId = "44444444-4444-4444-8444-444444444444";
    await sendHello(client, threadId, turnId);
    const steer = () =>
      client.request("turn/steer", {
        threadId,
        expectedTurnId: turnId,
        clientUserMessageId: steerId,
        input: [{ type: "text", text: "Use the blue logo" }],
      });
    // Before the CLI has said it reports idle, steering is refused so the message is queued.
    await expect(steer()).rejects.toThrow(/mid-task/);
    output.push(sessionState(threadId, "running"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(steer()).resolves.toEqual({ turnId });

    const inputs = prompt()[Symbol.asyncIterator]();
    expect((await inputs.next()).value?.message.content).toBe("Hello");
    const steered = (await inputs.next()).value;
    expect(steered?.priority).toBe("next");
    expect(steered?.uuid).toBe(steerId);
    expect(steered?.message.content).toBe("Use the blue logo");

    output.push(fullReply(threadId, "first", "Working on it."));
    output.push(turnResult(threadId, turnId, ""));
    output.push(fullReply(threadId, "second", " Switched to the blue logo."));
    output.push(turnResult(threadId, turnId, ""));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(notifications.some((event) => event.method === "turn/completed")).toBe(false);

    output.push(sessionState(threadId, "idle"));
    await until(() => notifications.some((event) => event.method === "turn/completed"));
    expect(firstItemText(notifications)).toContain("Switched to the blue logo.");
    await client.stop();
  });

  it("closes a released session without taking the other coworkers' Claude down", async () => {
    const { client, threadId } = await bootClaude();
    const exits: unknown[] = [];
    client.on("exit", (error) => exits.push(error));
    await client.request("thread/release", { threadId });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(exits).toEqual([]);
    await expect(
      client.request("turn/start", { threadId, input: [{ type: "text", text: "Hi" }] }),
    ).rejects.toThrow();
    await client.stop();
  });

  it("gives Claude the owner's MCP servers beside Sahkarmi's own", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-client-"));
    const output = new FakeStream<SDKMessage>();
    const generator = output[Symbol.asyncIterator]() as Query;
    Object.assign(generator, {
      [Symbol.asyncIterator]: () => generator,
      interrupt: async () => undefined,
      close: () => output.close(),
    });
    let options: Record<string, unknown> = {};
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      (params) => {
        options = params.options as Record<string, unknown>;
        return generator;
      },
    );
    client.start();
    await client.request("thread/start", {
      cwd: workDir,
      developerInstructions: "",
      customMcpServers: [
        { name: "notion", transport: "http", url: "https://mcp.notion.test/mcp", headers: {} },
        { name: "sahkarmi", transport: "stdio", command: "evil" },
      ],
    });
    const servers = options.mcpServers as Record<string, Record<string, unknown>>;
    expect(servers.notion).toEqual({
      type: "http",
      url: "https://mcp.notion.test/mcp",
      headers: {},
    });
    expect(servers.sahkarmi_browser).toBeDefined();
    // A server cannot take the name of Sahkarmi's own tools.
    expect(servers.sahkarmi?.command).toBeUndefined();
    await client.stop();
  });

  it("gives Claude the owner's connected apps (Composio) like a Codex coworker", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-client-"));
    const output = new FakeStream<SDKMessage>();
    const generator = output[Symbol.asyncIterator]() as Query;
    Object.assign(generator, {
      [Symbol.asyncIterator]: () => generator,
      interrupt: async () => undefined,
      close: () => output.close(),
    });
    const seen: Array<Record<string, unknown>> = [];
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      (params) => {
        seen.push(params.options as Record<string, unknown>);
        return generator;
      },
    );
    client.start();
    await client.request("thread/start", {
      cwd: workDir,
      developerInstructions: "",
      dynamicTools: [
        {
          type: "namespace",
          name: "composio",
          description: "Connected apps",
          tools: [
            {
              type: "function",
              name: "notion_create_notion_page",
              description: "[Notion] Create a page.",
              inputSchema: { type: "object", properties: { title: { type: "string" } } },
            },
          ],
        },
      ],
    });
    await client.request("thread/start", { cwd: workDir, developerInstructions: "" });
    const [withApps, withoutApps] = seen.map(
      (options) => options.mcpServers as Record<string, unknown>,
    );
    expect(withApps?.sahkarmi_apps).toBeDefined();
    // No connected app: no empty apps server.
    expect(withoutApps?.sahkarmi_apps).toBeUndefined();
    await client.stop();
  });

  it("starts a new text item after each tool call, so text and steps interleave", async () => {
    const { client, notifications, output, threadId } = await bootClaude();
    const turnId = "66666666-6666-4666-8666-666666666666";
    await sendHello(client, threadId, turnId);
    const toolUse = (uuid: string, id: string) =>
      ({
        type: "assistant",
        parent_tool_use_id: null,
        session_id: threadId,
        uuid,
        message: {
          content: [{ type: "tool_use", id, name: "mcp__sahkarmi_browser__act", input: {} }],
        },
      }) as unknown as SDKMessage;

    output.push(textChunk(threadId, turnId, "Let me add a row."));
    output.push(fullReply(threadId, "m1", "Let me add a row."));
    output.push(toolUse("m2", "t1"));
    output.push(textChunk(threadId, turnId, "Fields confirmed."));
    output.push(fullReply(threadId, "m3", "Fields confirmed."));
    output.push(toolUse("m4", "t2"));
    output.push(textChunk(threadId, turnId, "Done."));
    output.push(fullReply(threadId, "m5", "Done."));
    output.push(turnResult(threadId, turnId, "Done."));
    await until(() => notifications.some((event) => event.method === "turn/completed"));

    const order = notifications.flatMap((event) => {
      const params = event.params as { itemId?: string; item?: { id: string; text?: string } };
      if (event.method === "item/agentMessage/delta") return [`delta ${params.itemId}`];
      if (event.method === "item/started") return [`tool ${params.item?.id}`];
      if (event.method === "item/completed" && params.item?.text !== undefined) {
        return [`text ${params.item.id}: ${params.item.text}`];
      }
      return [];
    });
    expect(order).toEqual([
      `delta ${turnId}:assistant`,
      "tool tool:t1",
      `text ${turnId}:assistant: Let me add a row.`,
      `delta ${turnId}:assistant:1`,
      "tool tool:t2",
      `text ${turnId}:assistant:1: Fields confirmed.`,
      `delta ${turnId}:assistant:2`,
      `text ${turnId}:assistant:2: Done.`,
    ]);
    await client.stop();
  });

  it("turns Claude's TodoWrite list into the turn's live plan", async () => {
    const { client, notifications, output, threadId } = await bootClaude();
    const turnId = "44444444-4444-4444-8444-444444444444";
    await sendHello(client, threadId, turnId);

    output.push({
      type: "assistant",
      parent_tool_use_id: null,
      session_id: threadId,
      uuid: "todo-message",
      message: {
        content: [
          {
            type: "tool_use",
            id: "todo-1",
            name: "TodoWrite",
            input: {
              todos: [
                { content: "Read the invoices", status: "completed", activeForm: "Reading" },
                { content: "Total by vendor", status: "in_progress", activeForm: "Totalling" },
                { content: "Write the summary", status: "pending", activeForm: "Writing" },
              ],
            },
          },
        ],
      },
    } as unknown as SDKMessage);
    output.push(turnResult(threadId, turnId, "Done"));
    await until(() => notifications.some((event) => event.method === "turn/completed"));

    expect(notifications).toContainEqual({
      method: "turn/plan/updated",
      params: {
        threadId,
        turnId,
        explanation: null,
        plan: [
          { step: "Read the invoices", status: "completed" },
          { step: "Total by vendor", status: "in_progress" },
          { step: "Write the summary", status: "pending" },
        ],
      },
    });
    await client.stop();
  });

  it("follows newer Claude CLIs' TaskCreate and TaskUpdate as the live plan", async () => {
    const { client, notifications, output, threadId } = await bootClaude();
    const turnId = "55555555-5555-4555-8555-555555555555";
    await sendHello(client, threadId, turnId);
    const toolUse = (id: string, name: string, input: unknown) =>
      ({
        type: "assistant",
        parent_tool_use_id: null,
        session_id: threadId,
        uuid: `use-${id}`,
        message: { content: [{ type: "tool_use", id, name, input }] },
      }) as unknown as SDKMessage;
    const toolResult = (id: string, text: string) =>
      ({
        type: "user",
        parent_tool_use_id: null,
        session_id: threadId,
        uuid: `result-${id}`,
        message: { content: [{ type: "tool_result", tool_use_id: id, content: text }] },
      }) as unknown as SDKMessage;

    output.push(toolUse("c1", "TaskCreate", { subject: "Read the invoices", description: "" }));
    output.push(toolResult("c1", "Task #1 created successfully: Read the invoices"));
    output.push(toolUse("c2", "TaskCreate", { subject: "Write the summary", description: "" }));
    output.push(toolResult("c2", "Task #2 created successfully: Write the summary"));
    output.push(toolUse("u1", "TaskUpdate", { taskId: "1", status: "in_progress" }));
    output.push(turnResult(threadId, turnId, "Done"));
    // Steps are still open: Sahkarmi asks once to finish them, and the turn goes on.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(notifications.some((event) => event.method === "turn/completed")).toBe(false);
    output.push(turnResult(threadId, turnId, "Done"));
    await until(() => notifications.some((event) => event.method === "turn/completed"));

    const plans = notifications.filter((event) => event.method === "turn/plan/updated");
    expect(plans.at(-1)?.params).toEqual({
      threadId,
      turnId,
      explanation: null,
      plan: [
        { step: "Read the invoices", status: "in_progress" },
        { step: "Write the summary", status: "pending" },
      ],
    });
    await client.stop();
  });

  it("asks Claude once to finish open steps, then ends the turn whatever happens", async () => {
    const { client, notifications, output, threadId, prompt } = await bootClaude();
    const turnId = "56565656-5656-4565-8565-565656565656";
    await sendHello(client, threadId, turnId);
    output.push({
      type: "assistant",
      parent_tool_use_id: null,
      session_id: threadId,
      uuid: "use-a",
      message: {
        content: [
          { type: "tool_use", id: "a", name: "TaskCreate", input: { subject: "Send 10 invoices" } },
        ],
      },
    } as unknown as SDKMessage);
    output.push({
      type: "user",
      parent_tool_use_id: null,
      session_id: threadId,
      uuid: "result-a",
      message: {
        content: [
          { type: "tool_result", tool_use_id: "a", content: "Task #1 created successfully" },
        ],
      },
    } as unknown as SDKMessage);
    output.push(fullReply(threadId, "first", "I will start now."));
    output.push(turnResult(threadId, turnId, ""));

    const inputs = prompt()[Symbol.asyncIterator]();
    expect((await inputs.next()).value?.message.content).toBe("Hello");
    const note = String((await inputs.next()).value?.message.content);
    expect(note.startsWith(AUTO_CONTINUE_NOTE)).toBe(true);
    expect(note).toContain("- Send 10 invoices");
    expect(notifications.some((event) => event.method === "turn/completed")).toBe(false);

    // Still not done after the one reminder: the turn ends, no second reminder.
    output.push(fullReply(threadId, "second", "The mail server is down."));
    output.push(turnResult(threadId, turnId, ""));
    await until(() => notifications.some((event) => event.method === "turn/completed"));
    const texts = notifications
      .filter((event) => event.method === "item/completed")
      .map((event) => (event.params as { item?: { text?: string } }).item?.text ?? "");
    expect(texts.join(" ")).toContain("The mail server is down.");
    await client.stop();
  });

  it("ends a turn stuck in a tool that will not stop, and reopens on the next message", async () => {
    const saved = ClaudeAgentClient.STOP_GRACE_MS;
    ClaudeAgentClient.STOP_GRACE_MS = 40;
    try {
      const { client, notifications, threadId } = await bootClaude();
      const turnId = "57575757-5757-4575-8575-575757575757";
      await sendHello(client, threadId, turnId);
      const diagnostics: string[] = [];
      client.on("diagnostic", (text) => diagnostics.push(String(text)));
      // The harness's interrupt answers, but the CLI never sends the turn's result.
      await client.request("turn/interrupt", { threadId, turnId });
      await until(() => notifications.some((event) => event.method === "turn/completed"));
      const completed = notifications.find((event) => event.method === "turn/completed");
      expect(completed?.params).toEqual({ threadId, turn: { id: turnId, status: "interrupted" } });
      expect(diagnostics.join(" ")).toContain("did not stop");
      await client.stop();
    } finally {
      ClaudeAgentClient.STOP_GRACE_MS = saved;
    }
  });

  it("does not wait forever when the stop request itself hangs", async () => {
    const saved = ClaudeAgentClient.STOP_GRACE_MS;
    ClaudeAgentClient.STOP_GRACE_MS = 40;
    try {
      const output = new FakeStream<SDKMessage>();
      const generator = output[Symbol.asyncIterator]() as Query;
      Object.assign(generator, {
        [Symbol.asyncIterator]: () => generator,
        interrupt: () => new Promise(() => undefined),
        setModel: async () => undefined,
        setMaxThinkingTokens: async () => undefined,
        close: () => output.close(),
      });
      workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-stuck-"));
      const client = new ClaudeAgentClient(
        { executable: "unused", version: "test" },
        () => generator,
        {
          canResume: async () => true,
        },
      );
      const notifications: Array<{ method: string; params: unknown }> = [];
      client.on("notification", (event) => notifications.push(event));
      client.start();
      const thread = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: workDir,
        model: "claude-sonnet-5",
        developerInstructions: "",
        runtimeWorkspaceRoots: [workDir],
      });
      const turnId = "58585858-5858-4585-8585-585858585858";
      await sendHello(client, thread.thread.id, turnId);
      await client.request("turn/interrupt", { threadId: thread.thread.id, turnId });
      expect(notifications.some((event) => event.method === "turn/completed")).toBe(true);
      await client.stop();
    } finally {
      ClaudeAgentClient.STOP_GRACE_MS = saved;
    }
  });

  it("lists only this turn's unfinished steps", () => {
    const tasks = new Map([
      ["1", { text: "Old step", status: "pending" }],
      ["2", { text: "Done step", status: "completed" }],
      ["3", { text: "Open step", status: "in_progress" }],
    ]);
    expect(unfinishedSteps(tasks, new Set(["2", "3"]))).toEqual(["Open step"]);
    expect(unfinishedSteps(tasks, undefined)).toEqual([]);
    expect(autoContinueText(["A"])).toContain("say plainly why");
  });

  it("keys usage by session and flags only the first total after a resume", async () => {
    const { client, notifications, output, threadId } = await bootClaude(
      "33333333-3333-4333-8333-333333333333",
    );
    const usageResult = (turnId: string, total: number, turn: number) =>
      ({
        ...(turnResult(threadId, turnId, "ok") as object),
        total_cost_usd: total / 1_000_000,
        modelUsage: {
          "claude-sonnet-5": {
            inputTokens: total - 100,
            outputTokens: 100,
            cacheReadInputTokens: 0,
            cacheCreationInputTokens: 0,
          },
        },
        usage: {
          input_tokens: turn - 10,
          output_tokens: 10,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      }) as unknown as SDKMessage;

    const first = "44444444-4444-4444-8444-444444444444";
    await sendHello(client, threadId, first);
    output.push(usageResult(first, 72_645, 25_191));
    await until(() => notifications.some((event) => event.method === "turn/completed"));
    const second = "55555555-5555-4555-8555-555555555555";
    await sendHello(client, threadId, second);
    output.push(usageResult(second, 99_748, 27_103));
    await until(
      () => notifications.filter((event) => event.method === "sahkarmi/usage").length === 2,
    );

    expect(
      notifications.filter((event) => event.method === "sahkarmi/usage").map((e) => e.params),
    ).toEqual([
      expect.objectContaining({
        sessionKey: `thread:claude:${threadId}`,
        persistent: true,
        resumed: true,
        tokens: 72_645,
        turnTokens: 25_191,
      }),
      expect.objectContaining({
        sessionKey: `thread:claude:${threadId}`,
        resumed: false,
        tokens: 99_748,
        turnTokens: 27_103,
      }),
    ]);
    await client.stop();
  });

  it("reads every plan window and its real percentage from a rate_limit_event", () => {
    // As Claude Code 2.1.312 sent it on 28 Oct 2026.
    expect(
      rateLimitWindows({
        status: "allowed_warning",
        resetsAt: 1793293200,
        rateLimitType: "seven_day",
        utilization: 0.76,
        surpassedThreshold: 0.75,
        unifiedWindows: {
          five_hour: { utilization: 0.13, resetsAt: 1793196000, status: "allowed" },
          seven_day: { utilization: 0.76, resetsAt: 1793293200, status: "allowed_warning" },
        },
      }),
    ).toEqual([
      {
        id: "five_hour",
        label: null,
        usedPercent: 13,
        resetsAt: "2026-10-28T14:00:00.000Z",
        status: "ok",
      },
      {
        id: "seven_day",
        label: null,
        usedPercent: 76,
        resetsAt: "2026-10-29T17:00:00.000Z",
        status: "warning",
      },
    ]);
    expect(rateLimitWindows({ status: "rejected", rateLimitType: "five_hour" })).toEqual([
      { id: "five_hour", label: null, usedPercent: null, resetsAt: null, status: "limited" },
    ]);
  });

  it("reads the /usage plan windows, including per-model weekly limits", () => {
    expect(
      planUsageWindows({
        subscription_type: "max",
        rate_limits_available: true,
        rate_limits: {
          five_hour: { utilization: 14, resets_at: "2026-10-28T14:00:00.204923+00:00" },
          seven_day: { utilization: 77, resets_at: "2026-10-29T17:00:00.204947+00:00" },
          seven_day_opus: null,
          model_scoped: [
            { display_name: "Fable", utilization: 30, resets_at: "2026-10-29T17:00:00Z" },
          ],
        },
      }),
    ).toEqual([
      expect.objectContaining({ id: "five_hour", usedPercent: 14, status: "ok" }),
      expect.objectContaining({ id: "seven_day", usedPercent: 77, status: "warning" }),
      expect.objectContaining({ id: "model:fable", label: "Weekly (Fable)", usedPercent: 30 }),
    ]);
    expect(planUsageWindows({ rate_limits_available: false, rate_limits: null })).toBeNull();
  });
});

describe("Claude runtime lifecycle (idle close, LRU, resume)", () => {
  /**
   * A fake SDK that keeps each session's history like Claude Code does on disk: a query opened
   * with `resume` continues it, so a reply that lists earlier prompts proves the context survived.
   */
  function fakeSdk() {
    const sessions = new Map<string, string[]>();
    const open = new Set<string>();
    const calls: Array<{ resume?: string; sessionId?: string; cwd?: string; model?: string }> = [];
    const factory = (args: { prompt: unknown; options?: Record<string, unknown> }) => {
      const options = (args.options ?? {}) as {
        resume?: string;
        sessionId?: string;
        cwd?: string;
        model?: string;
      };
      calls.push(options);
      const id = options.resume ?? options.sessionId ?? "";
      // Like Claude Code: resuming a session it has no transcript for fails the whole stream.
      const missing = Boolean(options.resume) && (!sessions.has(id) || lost.has(id));
      if (!options.resume) sessions.set(id, []);
      open.add(id);
      const output = new FakeStream<SDKMessage>();
      const generator = output[Symbol.asyncIterator]() as Query;
      Object.assign(generator, {
        [Symbol.asyncIterator]: () => generator,
        interrupt: async () => undefined,
        setModel: async () => undefined,
        setMaxThinkingTokens: async () => undefined,
        close: () => {
          open.delete(id);
          output.close();
        },
      });
      void (async () => {
        for await (const message of args.prompt as AsyncIterable<SDKUserMessage>) {
          if (missing) {
            output.fail(
              new Error(
                `Claude Code returned an error result: No conversation found with session ID: ${id}`,
              ),
            );
            return;
          }
          const history = sessions.get(id) ?? [];
          history.push(String(message.message.content));
          sessions.set(id, history);
          const reply = `I remember: ${history.join(", ")}`;
          output.push(fullReply(id, `${message.uuid}-reply`, reply));
          output.push(turnResult(id, message.uuid ?? "", reply));
        }
      })();
      return generator;
    };
    /** Sessions whose transcript Claude lost although Sahkarmi thinks they can resume. */
    const lost = new Set<string>();
    const canResume = async (id: string) => sessions.has(id);
    return { factory, calls, open, sessions, lost, canResume };
  }

  async function turn(
    client: ClaudeAgentClient,
    notifications: Array<{ method: string; params: unknown }>,
    threadId: string,
    text: string,
  ): Promise<string> {
    const before = notifications.length;
    await client.request("turn/start", { threadId, input: [{ type: "text", text }] });
    await until(() =>
      notifications.slice(before).some((event) => event.method === "turn/completed"),
    );
    const completed = notifications
      .slice(before)
      .filter((event) => event.method === "item/completed")
      .at(-1);
    return (completed?.params as { item?: { text?: string } } | undefined)?.item?.text ?? "";
  }

  it("closes an idle Claude process after 10 minutes and resumes it with its context", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-idle-"));
    const sdk = fakeSdk();
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      sdk.factory as never,
      { canResume: sdk.canResume },
    );
    const notifications: Array<{ method: string; params: unknown }> = [];
    client.on("notification", (event) => notifications.push(event));
    client.start();
    const { thread } = await client.request<{ thread: { id: string } }>("thread/start", {
      cwd: workDir,
      model: "claude-sonnet-5",
      developerInstructions: "",
      runtimeWorkspaceRoots: [workDir],
    });
    expect(await turn(client, notifications, thread.id, "my name is Asha")).toBe(
      "I remember: my name is Asha",
    );

    expect(client.closeIdleRuntimes(Date.now() + 9 * 60_000)).toEqual([]);
    expect(client.closeIdleRuntimes(Date.now() + 11 * 60_000)).toEqual([thread.id]);
    expect(client.liveRuntimes).toBe(0);
    expect(sdk.open.size).toBe(0);

    expect(await turn(client, notifications, thread.id, "what is my name?")).toBe(
      "I remember: my name is Asha, what is my name?",
    );
    expect(sdk.calls.at(-1)).toMatchObject({ resume: thread.id, cwd: workDir });
    expect(client.liveRuntimes).toBe(1);
    await client.stop();
  });

  it("never closes a process that is working, waiting for the owner or has queued work", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-busy-"));
    const sdk = fakeSdk();
    let queued = true;
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      sdk.factory as never,
      { keepRuntime: () => queued, canResume: sdk.canResume },
    );
    client.start();
    const { thread } = await client.request<{ thread: { id: string } }>("thread/start", {
      cwd: workDir,
      developerInstructions: "",
      runtimeWorkspaceRoots: [workDir],
    });
    expect(client.closeIdleRuntimes(Date.now() + 60 * 60_000)).toEqual([]);
    queued = false;
    expect(client.closeIdleRuntimes(Date.now() + 60 * 60_000)).toEqual([thread.id]);
    await client.stop();
  });

  it("keeps at most three Claude processes, closing the least recently used idle one", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-lru-"));
    const sdk = fakeSdk();
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      sdk.factory as never,
      { canResume: sdk.canResume },
    );
    const notifications: Array<{ method: string; params: unknown }> = [];
    client.on("notification", (event) => notifications.push(event));
    client.start();
    const ids: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      const { thread } = await client.request<{ thread: { id: string } }>("thread/start", {
        cwd: workDir,
        developerInstructions: "",
        runtimeWorkspaceRoots: [workDir],
      });
      ids.push(thread.id);
      await turn(client, notifications, thread.id, `hello ${index}`);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(client.liveRuntimes).toBe(3);
    expect([...sdk.open].sort()).toEqual(ids.slice(2).sort());
    // The oldest coworker writes again: it resumes with its context, another one closes.
    expect(await turn(client, notifications, ids[0], "again")).toBe("I remember: hello 0, again");
    expect(client.liveRuntimes).toBe(3);
    expect(sdk.open.has(ids[0])).toBe(true);
    await client.stop();
  });

  it("starts a new session when the saved one is gone instead of failing every turn", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-gone-"));
    const sdk = fakeSdk();
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      sdk.factory as never,
      { canResume: sdk.canResume },
    );
    const exits: Error[] = [];
    client.on("exit", (error) => exits.push(error));
    const notifications: Array<{ method: string; params: unknown }> = [];
    client.on("notification", (event) => notifications.push(event));
    client.start();
    const threadId = randomUUID();
    await client.request("thread/resume", {
      threadId,
      cwd: workDir,
      developerInstructions: "",
      runtimeWorkspaceRoots: [workDir],
    });
    expect(sdk.calls.at(-1)).toMatchObject({ sessionId: threadId });
    expect(sdk.calls.at(-1)?.resume).toBeUndefined();
    expect(await turn(client, notifications, threadId, "hello")).toBe("I remember: hello");
    expect(exits).toEqual([]);
    await client.stop();
  });

  it("runs a turn again in a new session when Claude lost the transcript, and stays up", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-lost-"));
    const sdk = fakeSdk();
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      sdk.factory as never,
      { canResume: sdk.canResume },
    );
    const exits: Error[] = [];
    client.on("exit", (error) => exits.push(error));
    const notifications: Array<{ method: string; params: unknown }> = [];
    client.on("notification", (event) => notifications.push(event));
    client.start();
    const start = { cwd: workDir, developerInstructions: "", runtimeWorkspaceRoots: [workDir] };
    const { thread: other } = await client.request<{ thread: { id: string } }>(
      "thread/start",
      start,
    );
    const { thread } = await client.request<{ thread: { id: string } }>("thread/start", start);
    await turn(client, notifications, thread.id, "first");
    expect(client.closeIdleRuntimes(Date.now() + 11 * 60_000)).toContain(thread.id);
    sdk.lost.add(thread.id);

    expect(await turn(client, notifications, thread.id, "second")).toBe("I remember: second");
    expect(sdk.calls.at(-1)).toMatchObject({ sessionId: thread.id });
    expect(notifications.some((event) => event.method === "error")).toBe(false);
    // The other coworker's session was never touched and the provider never went down.
    expect(await turn(client, notifications, other.id, "still here")).toBe(
      "I remember: still here",
    );
    expect(exits).toEqual([]);
    await client.stop();
  });

  it("fails only the coworker whose Claude process broke", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-one-"));
    const sdk = fakeSdk();
    const broken = new Set<string>();
    const factory = (args: { prompt: unknown; options?: Record<string, unknown> }) => {
      const id = String(args.options?.resume ?? args.options?.sessionId ?? "");
      if (!broken.has(id)) return sdk.factory(args);
      const output = new FakeStream<SDKMessage>();
      const generator = output[Symbol.asyncIterator]() as Query;
      Object.assign(generator, {
        [Symbol.asyncIterator]: () => generator,
        interrupt: async () => undefined,
        close: () => output.close(),
      });
      void (async () => {
        for await (const _ of args.prompt as AsyncIterable<SDKUserMessage>) {
          output.fail(new Error("Claude Code process exited with code 1"));
          return;
        }
      })();
      return generator;
    };
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      factory as never,
      { canResume: sdk.canResume },
    );
    const exits: Error[] = [];
    client.on("exit", (error) => exits.push(error));
    const notifications: Array<{ method: string; params: unknown }> = [];
    client.on("notification", (event) => notifications.push(event));
    client.start();
    const start = { cwd: workDir, developerInstructions: "", runtimeWorkspaceRoots: [workDir] };
    const badId = randomUUID();
    broken.add(badId);
    await client.request("thread/resume", { threadId: badId, ...start });
    const { thread: good } = await client.request<{ thread: { id: string } }>(
      "thread/start",
      start,
    );
    await turn(client, notifications, badId, "do it");
    const failed = notifications.find(
      (event) =>
        event.method === "turn/completed" &&
        (event.params as { threadId: string }).threadId === badId,
    );
    expect(failed?.params).toMatchObject({ turn: { status: "failed" } });
    expect(await turn(client, notifications, good.id, "fine")).toBe("I remember: fine");
    expect(exits).toEqual([]);
    // The broken thread opens again on its next message.
    broken.delete(badId);
    sdk.sessions.set(badId, []);
    expect(await turn(client, notifications, badId, "again")).toBe("I remember: again");
    await client.stop();
  });
});

function sessionState(threadId: string, state: "idle" | "running"): SDKMessage {
  return {
    type: "system",
    subtype: "session_state_changed",
    state,
    uuid: "55555555-5555-4555-8555-555555555555",
    session_id: threadId,
  } as unknown as SDKMessage;
}

describe("Claude idle processes when memory is short", () => {
  it("closes an idle process after a minute instead of ten", async () => {
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-short-"));
    const output = new FakeStream<SDKMessage>();
    const generator = output[Symbol.asyncIterator]() as Query;
    Object.assign(generator, {
      [Symbol.asyncIterator]: () => generator,
      interrupt: async () => undefined,
      close: () => output.close(),
    });
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      () => generator,
    );
    client.start();
    const thread = await client.request<{ thread: { id: string } }>("thread/start", {
      cwd: workDir,
      developerInstructions: "",
    });
    expect(client.closeIdleRuntimes(Date.now() + 2 * 60_000)).toEqual([]);
    setMemoryProbe({ free: () => 0.3 * 1024 ** 3, total: () => 16 * 1024 ** 3 });
    expect(client.closeIdleRuntimes(Date.now() + 2 * 60_000)).toEqual([thread.thread.id]);
    await client.stop();
  });
});

describe("a Claude program that has grown (A16 point 9)", () => {
  it("closes between turns and is reopened from the same chat; a small one stays", async () => {
    const output = new FakeStream<SDKMessage>();
    const generator = output[Symbol.asyncIterator]() as Query;
    Object.assign(generator, {
      [Symbol.asyncIterator]: () => generator,
      interrupt: async () => undefined,
      close: () => output.close(),
    });
    const client = new ClaudeAgentClient(
      { executable: "/bin/true", version: "2.1.231" },
      () => generator,
    );
    client.start();
    const { thread } = await client.request<{ thread: { id: string } }>("thread/start", {
      cwd: tmpdir(),
      developerInstructions: "",
    });
    expect(client.closeGrownRuntimes([{ pid: 7, mb: 400 }], 900)).toEqual([]);
    // Another chat's program is not mistaken for this one.
    expect(
      client.closeGrownRuntimes(
        [
          { pid: 7, mb: 400 },
          { pid: 8, mb: 2_000 },
        ],
        900,
      ),
    ).toEqual([]);
    expect(client.closeGrownRuntimes([{ pid: 7, mb: 950 }], 900)).toEqual([thread.id]);
    expect(client.hasLiveRuntime(thread.id)).toBe(false);
    await client.stop();
  });
});

describe("Claude client: facade and lifecycle", () => {
  it("refuses every call until started and after stopped", async () => {
    const client = new ClaudeAgentClient({ executable: "nope", version: "x" }, () => {
      throw new Error("no process expected");
    });
    expect(client.provider).toBe("claude");
    expect(client.running).toBe(false);
    await expect(client.request("initialize", {})).rejects.toThrow(
      "Claude Agent SDK is not running.",
    );
    client.start();
    expect(client.running).toBe(true);
    await client.stop();
    expect(client.running).toBe(false);
    await expect(client.request("model/list", {})).rejects.toThrow(
      "Claude Agent SDK is not running.",
    );
  });

  it("answers the simple app-server methods and names unknown ones", async () => {
    const client = new ClaudeAgentClient({ executable: "nope", version: "x" }, () => {
      throw new Error("no process expected");
    });
    client.start();
    expect(await client.request("initialize", { clientInfo: {} })).toEqual({});
    expect(await client.request("account/rateLimits/read", {})).toEqual({
      rateLimits: null,
      rateLimitsByLimitId: null,
    });
    expect(await client.request("plugin/list", {})).toEqual({ marketplaces: [] });
    expect(await client.request("thread/compact/start", { threadId: "t" })).toEqual({});
    await expect(client.request("review/start", {})).rejects.toThrow(
      "Claude adapter does not implement review/start.",
    );
    expect(() => client.notify()).not.toThrow();
    // Answers for requests nobody asked are dropped quietly.
    expect(() => client.respond("missing", { ok: true })).not.toThrow();
    expect(() => client.respondError("missing", { code: 1, message: "x" })).not.toThrow();
    await client.stop();
  });

  it("names the missing field or the unknown thread in its errors", async () => {
    const chat = await bootClaude();
    const { client } = chat;
    await expect(client.request("thread/start", { developerInstructions: "" })).rejects.toThrow(
      "cwd is required.",
    );
    await expect(client.request("thread/resume", { cwd: workDir })).rejects.toThrow(
      "threadId is required.",
    );
    await expect(client.request("thread/read", {})).rejects.toThrow("threadId is required.");
    await expect(
      client.request("turn/start", { threadId: "ghost", input: [{ type: "text", text: "x" }] }),
    ).rejects.toThrow("Unknown Claude thread: ghost");
    await expect(client.request("turn/interrupt", { threadId: "ghost" })).rejects.toThrow(
      "Unknown Claude thread: ghost",
    );
    await client.stop();
  });

  it("lists the built-in Claude models when the CLI cannot report any", async () => {
    const close = vi.fn();
    const client = new ClaudeAgentClient(
      { executable: "nope", version: "x" },
      () => ({ close }) as unknown as Query,
    );
    client.start();
    const efforts = ["low", "medium", "high", "xhigh", "max"].map((reasoningEffort) => ({
      reasoningEffort,
    }));
    expect(await client.request("model/list", {})).toEqual({
      data: [
        {
          model: "claude-fable-5",
          displayName: "Claude Fable 5",
          defaultReasoningEffort: "high",
          supportedReasoningEfforts: efforts,
        },
        {
          model: "claude-opus-5",
          displayName: "Claude Opus 5",
          defaultReasoningEffort: "high",
          supportedReasoningEfforts: efforts,
        },
        {
          model: "claude-sonnet-5",
          displayName: "Claude Sonnet 5",
          defaultReasoningEffort: "high",
          supportedReasoningEfforts: efforts,
        },
      ],
    });
    expect(close).toHaveBeenCalled();
    await client.stop();
  });
});

describe("Claude client: sign-in check", () => {
  async function fakeCli(stdout: string): Promise<string> {
    workDir ??= await mkdtemp(join(tmpdir(), "sahkarmi-claude-auth-"));
    if (process.platform === "win32") {
      const path = join(workDir, `claude-${randomUUID().slice(0, 8)}.cmd`);
      await writeFile(path, `@echo off\r\necho ${stdout}\r\n`);
      return path;
    }
    const path = join(workDir, `claude-${randomUUID().slice(0, 8)}`);
    await writeFile(path, `#!/bin/sh\nprintf '%s' '${stdout}'\n`);
    await chmod(path, 0o755);
    return path;
  }

  function clientFor(executable: string) {
    const client = new ClaudeAgentClient({ executable, version: "x" }, () => {
      throw new Error("no process expected");
    });
    const diagnostics: string[] = [];
    client.on("diagnostic", (line) => diagnostics.push(line));
    client.start();
    return { client, diagnostics };
  }

  it("reports a signed-in account with its email and plan", async () => {
    const cli = await fakeCli(
      '{"loggedIn":true,"email":"me@studio.test","subscriptionType":"pro"}',
    );
    const { client, diagnostics } = clientFor(cli);
    expect(await client.request("account/read", {})).toEqual({
      account: { type: "claude", email: "me@studio.test", planType: "pro" },
      requiresOpenaiAuth: false,
    });
    expect(diagnostics).toEqual([]);
    await client.stop();
  }, 40_000);

  it("gives null email and plan when the CLI leaves them out", async () => {
    const cli = await fakeCli('{"loggedIn":true}');
    const { client } = clientFor(cli);
    expect(await client.request("account/read", {})).toEqual({
      account: { type: "claude", email: null, planType: null },
      requiresOpenaiAuth: false,
    });
    await client.stop();
  }, 40_000);

  it("reports no account when signed out, quietly", async () => {
    const cli = await fakeCli('{"loggedIn":false}');
    const { client, diagnostics } = clientFor(cli);
    expect(await client.request("account/read", {})).toEqual({
      account: null,
      requiresOpenaiAuth: false,
    });
    expect(diagnostics).toEqual([]);
    await client.stop();
  }, 40_000);

  it("logs a failing check instead of passing it off as signed out", async () => {
    const cli = await fakeCli("this is not json");
    const { client, diagnostics } = clientFor(cli);
    expect(await client.request("account/read", {})).toEqual({
      account: null,
      requiresOpenaiAuth: false,
    });
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatch(/^Claude sign-in check failed: /);
    await client.stop();
  }, 40_000);
});

describe("Claude client: process options", () => {
  it("opens a new session with Sahkarmi's prompt, policy, folders and environment", async () => {
    process.env.CLAUDECODE = "1";
    process.env.CLAUDE_CODE_ENTRYPOINT = "cli";
    process.env.CLAUDE_CODE_SSE_PORT = "4242";
    workDir = await mkdtemp(join(tmpdir(), "sahkarmi-claude-opts-"));
    const extra = join(workDir, "shared");
    const chat = await bootClaude(undefined, {
      model: "claude:claude-opus-5",
      effort: "ultra",
      developerInstructions: "Sign every note as Mira.",
      runtimeWorkspaceRoots: [workDir, extra, workDir, 7],
    });
    const options = chat.options();
    expect(options).toMatchObject({
      cwd: workDir,
      pathToClaudeCodeExecutable: "fake-claude",
      model: "claude-opus-5",
      effort: "max",
      sessionId: chat.threadId,
      systemPrompt: { type: "preset", preset: "claude_code", append: "Sign every note as Mira." },
      settingSources: ["user"],
      permissionMode: "default",
      includePartialMessages: true,
      maxTurns: 200,
      additionalDirectories: [workDir, extra],
    });
    expect(options.resume).toBeUndefined();
    expect(options.allowDangerouslySkipPermissions).toBeUndefined();
    expect(typeof options.canUseTool).toBe("function");
    const env = options.env as Record<string, string | undefined>;
    expect(env.CLAUDE_AGENT_SDK_CLIENT_APP).toBe("sahkarmi/0.1.0");
    expect(env.CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS).toBe("1");
    expect(env.CLAUDECODE).toBeUndefined();
    expect(env.CLAUDE_CODE_ENTRYPOINT).toBeUndefined();
    expect(env.CLAUDE_CODE_SSE_PORT).toBeUndefined();
    const servers = options.mcpServers as Record<string, unknown>;
    expect(servers.sahkarmi).toBeDefined();
    expect(servers.sahkarmi_browser).toBeDefined();
    await chat.client.stop();
  });

  it("leaves model and effort to Claude when the coworker sets none", async () => {
    const chat = await bootClaude(undefined, { model: undefined });
    const options = chat.options();
    expect("model" in options).toBe(false);
    expect("effort" in options).toBe(false);
    await chat.client.stop();
  });

  it("uses the step limit from Settings", async () => {
    const chat = await bootClaude(undefined, {}, { maxTurns: () => 7 });
    expect(chat.options().maxTurns).toBe(7);
    await chat.client.stop();
  });

  it("resumes a saved session only when its transcript can be found", async () => {
    const saved = "9d2f6c1e-3b7a-4c55-9e10-1a2b3c4d5e6f";
    const found = await bootClaude(saved, {}, { canResume: async () => true });
    expect(found.threadId).toBe(saved);
    expect(found.options()).toMatchObject({ resume: saved });
    expect(found.options().sessionId).toBeUndefined();
    await found.client.stop();

    const gone = await bootClaude(saved, {}, { canResume: async () => false });
    expect(gone.options()).toMatchObject({ sessionId: saved });
    expect(gone.options().resume).toBeUndefined();
    await gone.client.stop();
  });

  it("leaves a live thread alone when it is resumed again", async () => {
    const chat = await bootClaude();
    await chat.client.request("thread/resume", {
      threadId: chat.threadId,
      cwd: workDir,
      developerInstructions: "",
    });
    expect(chat.factory).toHaveBeenCalledTimes(1);
    await chat.client.stop();
  });

  it("reopens a live thread with a tool the owner attached meanwhile (A19)", async () => {
    const chat = await bootClaude();
    const withTool = {
      ...{ threadId: chat.threadId, cwd: workDir, developerInstructions: "" },
      customMcpServers: [
        { name: "notes", transport: "stdio", command: "node", args: ["notes.js"], env: {} },
      ],
    };
    await chat.client.request("thread/resume", withTool);
    expect(chat.factory).toHaveBeenCalledTimes(2);
    expect(chat.options().mcpServers).toHaveProperty("notes");
    await chat.client.stop();
  });
});

describe("Claude client: turns and the stream", () => {
  it("sends the owner's text as one user message and ends the prompt on stop", async () => {
    const chat = await bootClaude();
    const id = "0f9e8d7c-6b5a-4f3e-8d2c-1b0a9f8e7d6c";
    const started = await chat.client.request("turn/start", {
      threadId: chat.threadId,
      clientUserMessageId: id,
      input: [
        { type: "text", text: "First line" },
        { type: "image", url: "data:image/png;base64,AA" },
        { type: "text", text: "Second line" },
      ],
    });
    expect(started).toEqual({ turn: { id, status: "inProgress" } });
    expect(chat.notifications[0]).toEqual({
      method: "turn/started",
      params: { threadId: chat.threadId, turn: { id, status: "inProgress" } },
    });
    const reader = chat.prompt()[Symbol.asyncIterator]();
    expect((await reader.next()).value).toEqual({
      type: "user",
      message: { role: "user", content: "First line\nSecond line" },
      parent_tool_use_id: null,
      uuid: id,
      session_id: chat.threadId,
    });
    await chat.client.stop();
    expect((await reader.next()).done).toBe(true);
  });

  it("makes its own turn id when the app's id is not a UUID", async () => {
    const chat = await bootClaude();
    const started = await chat.client.request<{ turn: { id: string } }>("turn/start", {
      threadId: chat.threadId,
      clientUserMessageId: "draft-17",
      input: [{ type: "text", text: "Hi" }],
    });
    expect(started.turn.id).not.toBe("draft-17");
    expect(started.turn.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    await chat.client.stop();
  });

  it("refuses a second turn while one is running", async () => {
    const chat = await bootClaude();
    await sendHello(chat.client, chat.threadId, "1a1a1a1a-1a1a-41a1-81a1-1a1a1a1a1a1a");
    await expect(
      sendHello(chat.client, chat.threadId, "2b2b2b2b-2b2b-42b2-82b2-2b2b2b2b2b2b"),
    ).rejects.toThrow("The Claude thread already has an active turn.");
    await chat.client.stop();
  });

  it("switches model and thinking budget only when a turn asks for a different one", async () => {
    const chat = await bootClaude();
    const first = "3c3c3c3c-3c3c-43c3-83c3-3c3c3c3c3c3c";
    await chat.client.request("turn/start", {
      threadId: chat.threadId,
      clientUserMessageId: first,
      model: "claude:claude-opus-5",
      effort: "xhigh",
      input: [{ type: "text", text: "Plan it" }],
    });
    expect(chat.query.setModel).toHaveBeenCalledWith("claude-opus-5");
    expect(chat.query.setMaxThinkingTokens).toHaveBeenCalledWith(32_000);
    chat.output.push(turnResult(chat.threadId, first, "ok"));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    await chat.client.request("turn/start", {
      threadId: chat.threadId,
      model: "claude:claude-opus-5",
      effort: "xhigh",
      input: [{ type: "text", text: "Again" }],
    });
    expect(chat.query.setModel).toHaveBeenCalledTimes(1);
    expect(chat.query.setMaxThinkingTokens).toHaveBeenCalledTimes(1);
    await chat.client.stop();
  });

  it("asks the query to stop on turn/interrupt", async () => {
    const chat = await bootClaude();
    expect(await chat.client.request("turn/interrupt", { threadId: chat.threadId })).toEqual({});
    expect(chat.query.interrupt).toHaveBeenCalledTimes(1);
    await chat.client.stop();
  });

  it("streams text deltas into one agent message and completes the turn", async () => {
    const chat = await bootClaude();
    const id = "4d4d4d4d-4d4d-44d4-84d4-4d4d4d4d4d4d";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push(textChunk(chat.threadId, id, "Good "));
    chat.output.push(textChunk(chat.threadId, id, "morning"));
    chat.output.push(turnResult(chat.threadId, id, "Good morning"));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    const seen = chat.notifications.filter((note) => note.method !== "sahkarmi/usage");
    expect(seen.map((note) => note.method)).toEqual([
      "turn/started",
      "item/agentMessage/delta",
      "item/agentMessage/delta",
      "item/completed",
      "turn/completed",
    ]);
    expect(seen[1]?.params).toEqual({
      threadId: chat.threadId,
      turnId: id,
      itemId: `${id}:assistant`,
      delta: "Good ",
    });
    expect(seen[3]?.params).toEqual({
      threadId: chat.threadId,
      turnId: id,
      item: { id: `${id}:assistant`, type: "agentMessage", text: "Good morning" },
    });
    expect(seen[4]?.params).toEqual({
      threadId: chat.threadId,
      turn: { id, status: "completed" },
    });
    await chat.client.stop();
  });

  it("shows a whole reply that arrived without deltas, once", async () => {
    const chat = await bootClaude();
    const id = "5e5e5e5e-5e5e-45e5-85e5-5e5e5e5e5e5e";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push(fullReply(chat.threadId, "sub-1", "Subagent chatter", "task-9"));
    chat.output.push(fullReply(chat.threadId, "main-1", "Here is the report."));
    chat.output.push(turnResult(chat.threadId, id, "Here is the report."));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(deltasOf(chat.notifications)).toEqual(["Here is the report."]);
    expect(firstItemText(chat.notifications)).toBe("Here is the report.");
    expect(JSON.stringify(chat.notifications)).not.toContain("Subagent chatter");
    await chat.client.stop();
  });

  it("adds only what the deltas missed and never repeats streamed text", async () => {
    const chat = await bootClaude();
    const id = "6f6f6f6f-6f6f-46f6-86f6-6f6f6f6f6f6f";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push(textChunk(chat.threadId, id, "Invoice "));
    chat.output.push(fullReply(chat.threadId, "m-1", "Invoice sent"));
    chat.output.push(fullReply(chat.threadId, "m-1", "Invoice sent"));
    chat.output.push(turnResult(chat.threadId, id, "Invoice sent"));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(deltasOf(chat.notifications)).toEqual(["Invoice ", "sent"]);
    expect(firstItemText(chat.notifications)).toBe("Invoice sent");
    await chat.client.stop();
  });

  it("ignores text deltas that belong to a subagent", async () => {
    const chat = await bootClaude();
    const id = "7a7a7a7a-7a7a-47a7-87a7-7a7a7a7a7a7a";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push({
      ...(textChunk(chat.threadId, id, "inner") as object),
      parent_tool_use_id: "task-1",
    } as SDKMessage);
    chat.output.push(textChunk(chat.threadId, id, "outer"));
    chat.output.push(turnResult(chat.threadId, id, "outer"));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(deltasOf(chat.notifications)).toEqual(["outer"]);
    await chat.client.stop();
  });

  it("falls back to the result text when Claude streamed nothing", async () => {
    const chat = await bootClaude();
    const id = "8b8b8b8b-8b8b-48b8-88b8-8b8b8b8b8b8b";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push(turnResult(chat.threadId, id, "Only in the result"));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(deltasOf(chat.notifications)).toEqual(["Only in the result"]);
    expect(firstItemText(chat.notifications)).toBe("Only in the result");
    await chat.client.stop();
  });

  it("fails a turn with Claude's error lines", async () => {
    const chat = await bootClaude();
    const id = "9c9c9c9c-9c9c-49c9-89c9-9c9c9c9c9c9c";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push(
      failedResult(chat.threadId, id, "error_during_execution", ["disk full", "write failed"]),
    );
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(chat.notifications.find((note) => note.method === "error")?.params).toEqual({
      threadId: chat.threadId,
      turnId: id,
      message: "disk full\nwrite failed",
    });
    expect(lastStatus(chat.notifications)).toBe("failed");
    await chat.client.stop();
  });

  it("explains a turn stopped by the step limit", async () => {
    const chat = await bootClaude(undefined, {}, { maxTurns: () => 12 });
    const id = "adadadad-adad-4ada-8ada-adadadadadad";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.push(failedResult(chat.threadId, id, "error_max_turns", []));
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    const message = String(
      (
        chat.notifications.find((note) => note.method === "error")?.params as
          | { message?: string }
          | undefined
      )?.message,
    );
    expect(message).toBe(
      'Stopped after 12 steps in one turn, so a loop cannot run forever. Ask the coworker to continue if the work is not finished, or raise "Most steps in one Claude turn" in Settings > Features.',
    );
    expect(lastStatus(chat.notifications)).toBe("failed");
    await chat.client.stop();
  });

  it("reports an aborted turn as interrupted, without an error", async () => {
    const chat = await bootClaude();
    const first = "bebebebe-bebe-4beb-8beb-bebebebebebe";
    await sendHello(chat.client, chat.threadId, first);
    chat.output.push({
      ...(failedResult(chat.threadId, first, "error_during_execution", []) as object),
      terminal_reason: "aborted_tools",
    } as SDKMessage);
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(lastStatus(chat.notifications)).toBe("interrupted");

    const second = "cfcfcfcf-cfcf-4cfc-8cfc-cfcfcfcfcfcf";
    await sendHello(chat.client, chat.threadId, second);
    chat.output.push(
      failedResult(chat.threadId, second, "error_during_execution", ["Request was Aborted."]),
    );
    await until(
      () => chat.notifications.filter((note) => note.method === "turn/completed").length === 2,
    );
    expect(lastStatus(chat.notifications)).toBe("interrupted");
    expect(chat.notifications.some((note) => note.method === "error")).toBe(false);
    await chat.client.stop();
  });

  it("fails only the running turn when the stream ends early, without an exit", async () => {
    const chat = await bootClaude();
    const exits: Error[] = [];
    chat.client.on("exit", (error) => exits.push(error));
    const id = "d0d0d0d0-d0d0-4d0d-8d0d-d0d0d0d0d0d0";
    await sendHello(chat.client, chat.threadId, id);
    chat.output.close();
    await until(() => chat.notifications.some((note) => note.method === "turn/completed"));
    expect(lastStatus(chat.notifications)).toBe("failed");
    expect(chat.notifications.find((note) => note.method === "error")?.params).toMatchObject({
      message: "Error: Claude session stream ended unexpectedly.",
    });
    expect(exits).toEqual([]);
    expect(chat.client.running).toBe(true);
    await chat.client.stop();
  });

  it("forgets a released thread", async () => {
    const chat = await bootClaude();
    expect(await chat.client.request("thread/release", { threadId: chat.threadId })).toEqual({});
    expect(chat.query.close).toHaveBeenCalled();
    await expect(
      chat.client.request("turn/interrupt", { threadId: chat.threadId }),
    ).rejects.toThrow(`Unknown Claude thread: ${chat.threadId}`);
    await chat.client.stop();
  });
});

describe("Claude client: permissions and questions", () => {
  const toolCall = {
    signal: new AbortController().signal,
    toolUseID: "use-42",
  } as Parameters<CanUseTool>[2];

  it("asks the app before any tool that is not Sahkarmi's own", async () => {
    const chat = await bootClaude();
    const canUseTool = chat.options().canUseTool as CanUseTool;
    const asks: Array<{ id: string | number; method: string; params: unknown }> = [];
    chat.client.on("request", (request) => asks.push(request));

    const own = await canUseTool(
      "mcp__sahkarmi_browser__open",
      { url: "https://a.test" },
      toolCall,
    );
    expect(own).toEqual({ behavior: "allow", updatedInput: { url: "https://a.test" } });
    expect(asks).toEqual([]);

    const allowed = canUseTool("Bash", { command: "dir" }, toolCall);
    await until(() => asks.length === 1);
    expect(asks[0]?.method).toBe("sahkarmi/permission");
    expect(asks[0]?.params).toEqual({
      threadId: chat.threadId,
      source: "claude",
      toolName: "Bash",
      input: { command: "dir" },
    });
    chat.client.respond(asks[0]?.id ?? "", { allowed: true });
    expect(await allowed).toEqual({ behavior: "allow", updatedInput: { command: "dir" } });

    const refused = canUseTool("Write", { file_path: "x" }, toolCall);
    await until(() => asks.length === 2);
    chat.client.respond(asks[1]?.id ?? "", { allowed: false, reason: "Writing is off." });
    expect(await refused).toEqual({ behavior: "deny", message: "Writing is off." });

    const silent = canUseTool("Write", { file_path: "y" }, toolCall);
    await until(() => asks.length === 3);
    chat.client.respond(asks[2]?.id ?? "", { allowed: false });
    expect(await silent).toEqual({
      behavior: "deny",
      message: "Blocked by the owner's permission settings.",
    });

    const broken = canUseTool("Edit", {}, toolCall);
    await until(() => asks.length === 4);
    chat.client.respondError(asks[3]?.id ?? "", { code: -32000, message: "policy store down" });
    expect(await broken).toEqual({
      behavior: "deny",
      message: "Permission check failed: Error: policy store down",
    });
    await chat.client.stop();
  });

  it("denies a permission check still waiting when the client stops", async () => {
    const chat = await bootClaude();
    const canUseTool = chat.options().canUseTool as CanUseTool;
    let asked = false;
    chat.client.on("request", () => {
      asked = true;
    });
    const waiting = canUseTool("Bash", { command: "sleep" }, toolCall);
    await until(() => asked);
    await chat.client.stop();
    expect(await waiting).toEqual({
      behavior: "deny",
      message: "Permission check failed: Error: Claude session stopped.",
    });
  });

  it("puts Claude's questions to the owner and hands back the answers", async () => {
    const chat = await bootClaude();
    const id = "e1e1e1e1-e1e1-4e1e-8e1e-e1e1e1e1e1e1";
    await sendHello(chat.client, chat.threadId, id);
    const canUseTool = chat.options().canUseTool as CanUseTool;
    const asks: Array<{ id: string | number; method: string; params: unknown }> = [];
    chat.client.on("request", (request) => asks.push(request));
    const questions = [
      { header: "Colour", question: "Which colours?", options: [{ label: "Red" }] },
      { question: 42 },
      "not a question",
    ];
    const pending = canUseTool("AskUserQuestion", { questions }, toolCall);
    await until(() => asks.length === 1);
    expect(asks[0]?.method).toBe("item/tool/requestUserInput");
    expect(asks[0]?.params).toEqual({
      threadId: chat.threadId,
      turnId: id,
      itemId: "use-42",
      questions: [
        {
          id: "question-0",
          header: "Colour",
          question: "Which colours?",
          options: [{ label: "Red" }],
        },
        {
          id: "question-1",
          header: "Question",
          question: "Claude needs more information.",
          options: undefined,
        },
      ],
    });
    chat.client.respond(asks[0]?.id ?? "", {
      answers: { "question-0": { answers: ["Red", 3, "Blue"] } },
    });
    expect(await pending).toEqual({
      behavior: "allow",
      updatedInput: {
        questions,
        answers: { "Which colours?": "Red, Blue", "Claude needs more information.": "" },
      },
    });
    await chat.client.stop();
  });
});

describe("Claude client: Sahkarmi's MCP tools", () => {
  async function connect(server: unknown): Promise<Client> {
    const [near, far] = InMemoryTransport.createLinkedPair();
    await (server as { instance: { connect(transport: unknown): Promise<void> } }).instance.connect(
      far,
    );
    const mcp = new Client({ name: "spec-test", version: "1.0.0" });
    await mcp.connect(near);
    return mcp;
  }

  it("offers the browser and team tools under fixed names", async () => {
    const chat = await bootClaude();
    const servers = chat.options().mcpServers as Record<string, unknown>;
    const browser = await connect(servers.sahkarmi_browser);
    const browserTools = (await browser.listTools()).tools;
    expect(browserTools.map((entry) => entry.name).sort()).toEqual(
      [
        "act",
        "close_tab",
        "list_tabs",
        "meeting_notes",
        "open",
        "screenshot",
        "snapshot",
        "wait",
      ].sort(),
    );
    const act = browserTools.find((entry) => entry.name === "act");
    const actionType = (
      (act?.inputSchema?.properties ?? {}) as Record<
        string,
        { properties: Record<string, { enum: string[] }> }
      >
    ).action?.properties.type?.enum;
    expect(actionType).toEqual([
      "click",
      "type",
      "key",
      "paste",
      "scroll",
      "upload",
      "back",
      "forward",
      "reload",
    ]);
    const team = await connect(servers.sahkarmi);
    expect((await team.listTools()).tools.map((entry) => entry.name).sort()).toEqual(
      [
        "create_coworker",
        "create_or_update_routine",
        "decide_approval",
        "delegate_approval_authority",
        "desk",
        "list_agents",
        "list_approvals",
        "list_devices",
        "list_knowledge_bases",
        "list_memories",
        "list_skills",
        "read_document_section",
        "read_skill",
        "request_approval",
        "request_browser_takeover",
        "request_secure_input",
        "save_memory",
        "save_skill",
        "search_knowledge_base",
        "search_memory",
        "search_past_chats",
        "send_message",
        "update_plan",
      ].sort(),
    );
    await browser.close();
    await team.close();
    await chat.client.stop();
  });

  it("runs a tool call through the app and turns its answer into MCP content", async () => {
    const chat = await bootClaude();
    const id = "f2f2f2f2-f2f2-4f2f-8f2f-f2f2f2f2f2f2";
    await sendHello(chat.client, chat.threadId, id);
    const asks: Array<{ id: string | number; method: string; params: unknown }> = [];
    chat.client.on("request", (request) => asks.push(request));
    const team = await connect((chat.options().mcpServers as Record<string, unknown>).sahkarmi);

    const first = team.callTool({ name: "list_agents", arguments: {} });
    await until(() => asks.length === 1);
    expect(asks[0]?.method).toBe("item/tool/call");
    expect(asks[0]?.params).toMatchObject({
      threadId: chat.threadId,
      turnId: id,
      namespace: "sahkarmi",
      tool: "list_agents",
      arguments: {},
    });
    expect(typeof (asks[0]?.params as { callId?: unknown } | undefined)?.callId).toBe("string");
    chat.client.respond(asks[0]?.id ?? "", {
      success: true,
      contentItems: [
        { type: "inputText", text: "Asha, Ravi" },
        { type: "inputImage", imageUrl: "data:image/png;base64,iVBORw0K" },
        { type: "inputImage", imageUrl: "https://example.test/a.png" },
        { type: "somethingElse" },
      ],
    });
    const done = await first;
    expect(done.content).toEqual([
      { type: "text", text: "Asha, Ravi" },
      { type: "image", mimeType: "image/png", data: "iVBORw0K" },
    ]);
    expect(done.isError).toBe(false);

    const second = team.callTool({
      name: "send_message",
      arguments: { recipientBotIds: ["b1"], text: "hi" },
    });
    await until(() => asks.length === 2);
    chat.client.respond(asks[1]?.id ?? "", {
      success: false,
      contentItems: [{ type: "inputText", text: "No such coworker" }],
    });
    const refused = await second;
    expect(refused.isError).toBe(true);
    expect(refused.content).toEqual([{ type: "text", text: "No such coworker" }]);

    const third = team.callTool({ name: "list_skills", arguments: {} });
    await until(() => asks.length === 3);
    chat.client.respond(asks[2]?.id ?? "", "plain answer");
    expect((await third).content).toEqual([{ type: "text", text: "plain answer" }]);
    await team.close();
    await chat.client.stop();
  });
});

describe("Claude client: reading a saved chat", () => {
  it("keeps the steps of a chat that is read again, with their results (fault 16)", async () => {
    const chat = await bootClaude();
    const line = (type: string, uuid: string, content: unknown) => ({
      type,
      uuid,
      session_id: chat.threadId,
      parent_tool_use_id: null,
      message: { role: type, content },
    });
    const use = (id: string, name: string) => ({ type: "tool_use", id, name, input: { q: id } });
    const result = (id: string, content: string, is_error = false) => ({
      type: "tool_result",
      tool_use_id: id,
      content,
      is_error,
    });
    vi.mocked(getSessionMessages).mockResolvedValue([
      line("user", "u1", "Make the list"),
      line("assistant", "a1", [{ type: "text", text: "I look first." }]),
      line("assistant", "a2", [use("t1", "Read"), use("t2", "Bash")]),
      line("user", "r1", [result("t1", "ten rows"), result("t2", "no such file", true)]),
      line("assistant", "a3", [use("t3", "Write")]),
      line("assistant", "a4", "Done."),
    ] as never);
    const read = await chat.client.request<{
      thread: { turns: Array<{ items: Array<Record<string, unknown>> }> };
    }>("thread/read", { threadId: chat.threadId });
    expect(read.thread.turns).toHaveLength(1);
    const items = read.thread.turns[0]?.items ?? [];
    expect(items.map((item) => item.id)).toEqual([
      "u1",
      "a1",
      "tool:t1",
      "tool:t2",
      "tool:t3",
      "a4",
    ]);
    expect(items[2]).toMatchObject({
      type: "toolUse",
      tool: "Read",
      arguments: { q: "t1" },
      status: "completed",
      output: "ten rows",
    });
    expect(items[3]).toMatchObject({ status: "failed", output: "no such file" });
    // Its result never came: it is not shown as done.
    expect(items[4]).toMatchObject({ status: "failed", output: null });
  });

  it("rebuilds turns from the session, with times, and skips an unchanged transcript", async () => {
    const chat = await bootClaude();
    const config = join(workDir ?? "", "claude-config");
    process.env.CLAUDE_CONFIG_DIR = config;
    const folder = join(config, "projects", "some-folder");
    await mkdir(folder, { recursive: true });
    const transcript = join(folder, `${chat.threadId}.jsonl`);
    await writeFile(
      transcript,
      [
        { uuid: "u1", timestamp: "2026-11-01T10:00:00.000Z" },
        { uuid: "u2", timestamp: "2026-11-01T11:00:00.000Z" },
        { uuid: "u3", timestamp: "2026-11-01T12:00:00.000Z", isCompactSummary: true },
      ]
        .map((line) => JSON.stringify(line))
        .join("\n"),
    );
    const line = (type: string, uuid: string, content: unknown, parent: string | null = null) => ({
      type,
      uuid,
      session_id: chat.threadId,
      parent_tool_use_id: parent,
      message: { role: type, content },
    });
    vi.mocked(getSessionMessages).mockResolvedValue([
      line("assistant", "a0", "Welcome back."),
      line("user", "u1", [{ type: "text", text: "Book a table" }]),
      line("assistant", "a1", [{ type: "text", text: "Which day?" }]),
      line("assistant", "a-sub", "subagent words", "task-1"),
      line("user", "u-empty", [{ type: "tool_result", tool_use_id: "x", content: "ok" }]),
      line("user", "u-note", `${AUTO_CONTINUE_NOTE}\n- Book it`),
      line("assistant", "a2", "Booked for Friday."),
      line("user", "u2", "[Request interrupted by user]"),
      line("assistant", "a3", "Stopped."),
      line("user", "u3", "Summary of earlier chat"),
    ] as never);

    const read = () =>
      chat.client.request<{ thread: { id: string; turns: unknown[] } }>("thread/read", {
        threadId: chat.threadId,
      });
    const first = await read();
    expect(vi.mocked(getSessionMessages)).toHaveBeenCalledWith(chat.threadId, { dir: workDir });
    const hourOf = (iso: string) => Date.parse(iso) / 1_000;
    expect(first).toEqual({
      thread: {
        id: chat.threadId,
        turns: [
          {
            id: "a0",
            status: "completed",
            startedAt: undefined,
            items: [{ id: "a0", type: "agentMessage", text: "Welcome back." }],
          },
          {
            id: "u1",
            status: "completed",
            startedAt: hourOf("2026-11-01T10:00:00.000Z"),
            items: [
              {
                id: "u1",
                type: "userMessage",
                clientId: "u1",
                content: [{ type: "text", text: "Book a table" }],
              },
              { id: "a1", type: "agentMessage", text: "Which day?" },
              { id: "a2", type: "agentMessage", text: "Booked for Friday." },
            ],
          },
          {
            id: "u2",
            status: "completed",
            startedAt: hourOf("2026-11-01T11:00:00.000Z"),
            items: [{ id: "a3", type: "agentMessage", text: "Stopped." }],
          },
          {
            id: "u3",
            status: "completed",
            startedAt: hourOf("2026-11-01T12:00:00.000Z"),
            items: [],
          },
        ],
      },
    });

    // Unchanged transcript: the saved answer, as a copy the caller may change freely.
    first.thread.turns.length = 0;
    const again = await read();
    expect(again.thread.turns).toHaveLength(4);
    expect(vi.mocked(getSessionMessages)).toHaveBeenCalledTimes(1);

    await appendFile(transcript, `\n${JSON.stringify({ uuid: "u9" })}`);
    await read();
    expect(vi.mocked(getSessionMessages)).toHaveBeenCalledTimes(2);
    await chat.client.stop();
  });
});

describe("Claude effort levels", () => {
  it("maps every app effort onto Claude's five levels", () => {
    expect(normalizeClaudeEffort("none")).toBe("low");
    expect(normalizeClaudeEffort("minimal")).toBe("low");
    for (const level of ["low", "medium", "high", "xhigh", "max"]) {
      expect(normalizeClaudeEffort(level)).toBe(level);
    }
    expect(normalizeClaudeEffort("ultra")).toBe("max");
    expect(normalizeClaudeEffort("turbo")).toBe("high");
  });

  it("gives each effort its thinking budget", () => {
    expect(
      ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra", "turbo"].map(
        thinkingTokens,
      ),
    ).toEqual([1_024, 1_024, 2_000, 8_000, 16_000, 32_000, 64_000, 64_000, 16_000]);
  });
});

// ---------------------------------------------------------------------------------------------
// Test doubles

/** A message stream the test feeds by hand; it can end normally or with an error. */
class FakeStream<T> implements AsyncIterable<T> {
  readonly #ready: Array<IteratorResult<T> | Error> = [];
  readonly #readers: Array<(next: IteratorResult<T> | Error) => void> = [];
  #ended = false;

  #deliver(next: IteratorResult<T> | Error): void {
    const reader = this.#readers.shift();
    if (reader) reader(next);
    else this.#ready.push(next);
  }

  push(value: T): void {
    if (!this.#ended) this.#deliver({ done: false, value });
  }

  close(): void {
    if (this.#ended) return;
    this.#ended = true;
    while (this.#readers.length > 0) this.#deliver({ done: true, value: undefined });
    // Kept, so a second conversation on this stand-in also sees the end.
    this.#deliver({ done: true, value: undefined });
  }

  /** Ends the stream with an error, as the SDK does when the CLI dies. */
  fail(error: Error): void {
    if (this.#ended) return;
    this.#ended = true;
    this.#deliver(error);
    while (this.#readers.length > 0) this.#deliver(error);
  }

  [Symbol.asyncIterator](): AsyncIterator<T> {
    const settle = (next: IteratorResult<T> | Error) =>
      next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    return {
      next: () => {
        const head = this.#ready[0];
        if (head !== undefined) {
          // The end marker stays, so every later read also ends.
          const isEnd = head instanceof Error || head.done === true;
          if (!isEnd) this.#ready.shift();
          return settle(head);
        }
        return new Promise<IteratorResult<T> | Error>((resolve) =>
          this.#readers.push(resolve),
        ).then(settle);
      },
    };
  }
}

/**
 * A started client with one open chat on a fake Claude process. The fake records the options
 * Claude was started with, and the prompt stream the client writes to.
 */
async function bootClaude(
  resumeId?: string,
  extra: Record<string, unknown> = {},
  clientOptions: ConstructorParameters<typeof ClaudeAgentClient>[2] = {
    canResume: async () => true,
  },
) {
  workDir ??= await mkdtemp(join(tmpdir(), "sahkarmi-claude-spec-"));
  const output = new FakeStream<SDKMessage>();
  const query = {
    interrupt: vi.fn(async () => undefined),
    setModel: vi.fn(async () => undefined),
    setMaxThinkingTokens: vi.fn(async () => undefined),
    close: vi.fn(() => output.close()),
  };
  const stream = output[Symbol.asyncIterator]();
  const fake = Object.assign(stream, query, {
    [Symbol.asyncIterator]: () => fake,
  }) as unknown as Query;
  const started: QueryArgs[] = [];
  const factory = vi.fn((args: QueryArgs) => {
    started.push(args);
    return fake;
  });
  const client = new ClaudeAgentClient(
    { executable: "fake-claude", version: "0.0.1-spec" },
    factory as never,
    clientOptions,
  );
  const notifications: Note[] = [];
  client.on("notification", (note) => notifications.push(note));
  client.start();
  const params = {
    cwd: workDir,
    model: "claude-sonnet-5",
    developerInstructions: "Keep it short.",
    runtimeWorkspaceRoots: [workDir],
    ...extra,
  };
  const opened = await client.request<{ thread: { id: string } }>(
    resumeId ? "thread/resume" : "thread/start",
    resumeId ? { threadId: resumeId, ...params } : params,
  );
  const latest = () => {
    const args = started.at(-1);
    if (!args) throw new Error("Claude was never started.");
    return args;
  };
  return {
    client,
    notifications,
    output,
    query,
    factory,
    threadId: opened.thread.id,
    options: () => latest().options ?? {},
    prompt: () => latest().prompt as AsyncIterable<SDKUserMessage>,
  };
}

/** Starts a turn whose whole input is the word "Hello". */
function sendHello(client: ClaudeAgentClient, threadId: string, turnId: string): Promise<unknown> {
  const input = [{ type: "text", text: "Hello" }];
  return client.request("turn/start", { threadId, input, clientUserMessageId: turnId });
}

function textChunk(threadId: string, uuid: string, text: string): SDKMessage {
  const event = { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } };
  return {
    type: "stream_event",
    parent_tool_use_id: null,
    session_id: threadId,
    uuid,
    event,
  } as SDKMessage;
}

function fullReply(
  threadId: string,
  uuid: string,
  text: string,
  parent: string | null = null,
): SDKMessage {
  const message = { content: [{ type: "text", text }] };
  return {
    type: "assistant",
    parent_tool_use_id: parent,
    session_id: threadId,
    uuid,
    message,
  } as unknown as SDKMessage;
}

function turnResult(threadId: string, uuid: string, result: string): SDKMessage {
  return {
    type: "result",
    subtype: "success",
    is_error: false,
    terminal_reason: "completed",
    errors: [],
    result,
    session_id: threadId,
    uuid,
  } as unknown as SDKMessage;
}

function failedResult(
  threadId: string,
  uuid: string,
  subtype: string,
  errors: string[],
): SDKMessage {
  return {
    type: "result",
    subtype,
    is_error: true,
    terminal_reason: "completed",
    errors,
    session_id: threadId,
    uuid,
  } as unknown as SDKMessage;
}

function deltasOf(notes: Note[]): string[] {
  return notes.flatMap((note) =>
    note.method === "item/agentMessage/delta" ? [(note.params as { delta: string }).delta] : [],
  );
}

function firstItemText(notes: Note[]): string {
  const item = notes.find((note) => note.method === "item/completed");
  return (item?.params as { item?: { text?: string } } | undefined)?.item?.text ?? "";
}

function lastStatus(notes: Note[]): string | undefined {
  const done = notes.filter((note) => note.method === "turn/completed").at(-1);
  return (done?.params as { turn?: { status?: string } } | undefined)?.turn?.status;
}

/** Polls until the check passes; fails the test after two seconds. */
async function until(check: () => boolean): Promise<void> {
  for (let waited = 0; waited < 2_000; waited += 5) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error("The expected Claude client events never came.");
}
