import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isQuotaError } from "./agent-service";
import { AiAccountStore, type LiveSignInFiles } from "./ai-accounts";
import {
  assertSafeMuseArgs,
  findMuse,
  MUSE_SHIM_ONLY,
  museChildEnv,
  museCredentialPath,
  museServeArgs,
  resolveMuseCli,
  scrubMuseText,
  shimTarget,
} from "./muse-cli";
import {
  MUSE_LIMIT_SOURCE,
  MuseClient,
  musePermissionAsk,
  museQuotaLimit,
  museTurnTokens,
} from "./muse-client";
import { writeFakeMuse } from "./muse-fake";
import { MuseSignIn } from "./muse-signin";
import type { AppServerNotification } from "./protocol";
import { ProviderSetup } from "./provider-setup";

/** Meta Muse route 2 against a stand-in for Meta's `muse serve` (muse-fake.ts). */

let root: string;
let script: string;
let wireLog: string;
let env: NodeJS.ProcessEnv;
const clients: MuseClient[] = [];

async function wire(): Promise<Array<Record<string, unknown>>> {
  const text = await readFile(wireLog, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

async function received(method: string): Promise<Array<Record<string, unknown>>> {
  return (await wire())
    .map((entry) => entry.in as Record<string, unknown> | undefined)
    .filter((message): message is Record<string, unknown> => message?.method === method);
}

async function eventually(check: () => boolean | Promise<boolean>, ms = 8_000): Promise<void> {
  const until = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > until) throw new Error("Timed out waiting.");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/** The namespaces AgentService sends with thread/start (the shape of #buildDynamicTools). */
const DYNAMIC_TOOLS = [
  {
    type: "namespace",
    name: "sahkarmi_browser",
    description: "The coworker's browser.",
    tools: [
      {
        name: "open_tab",
        description: "Open a page.",
        inputSchema: { type: "object", properties: { url: { type: "string" } } },
      },
    ],
  },
  {
    type: "namespace",
    name: "sahkarmi",
    description: "Memory and messages to other coworkers.",
    tools: [{ name: "remember", description: "Save a note.", inputSchema: { type: "object" } }],
  },
];

/** A started client with Sahkarmi's gate answering `verdict` and every event kept. */
async function startClient(verdict: boolean | (() => boolean)) {
  const client = new MuseClient({
    executable: script,
    transcriptDir: join(root, "transcripts"),
    env,
    writesNeedApproval: () => false,
  });
  clients.push(client);
  const notifications: AppServerNotification[] = [];
  const diagnostics: string[] = [];
  const asked: unknown[] = [];
  const toolCalls: Array<Record<string, unknown>> = [];
  client.on("notification", (notification) => notifications.push(notification));
  client.on("diagnostic", (line) => diagnostics.push(line));
  client.on("request", (request) => {
    if (request.method === "item/tool/call") {
      // What AgentService's #answerToolCall gets from every AI: answered as a tool result.
      toolCalls.push(request.params as Record<string, unknown>);
      client.respond(request.id, {
        contentItems: [{ type: "inputText", text: "tab opened" }],
        success: true,
      });
      return;
    }
    asked.push(request.params);
    const allowed = typeof verdict === "function" ? verdict() : verdict;
    client.respond(request.id, { allowed, reason: allowed ? "ok" : "denied by owner" });
  });
  client.start();
  await client.request("initialize", {});
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const thread = await client.request<{ thread: { id: string } }>("thread/start", {
    cwd: workspace,
    runtimeWorkspaceRoots: [workspace, join(root, "shared")],
    model: "default",
    developerInstructions: "Be brief.",
    dynamicTools: DYNAMIC_TOOLS,
  });
  return {
    client,
    notifications,
    diagnostics,
    asked,
    toolCalls,
    workspace,
    threadId: thread.thread.id,
  };
}

async function runTurn(
  started: Awaited<ReturnType<typeof startClient>>,
  text: string,
): Promise<{ status: string; error: string | null }> {
  const before = started.notifications.length;
  const turn = await started.client.request<{ turn: { id: string } }>("turn/start", {
    threadId: started.threadId,
    input: [{ type: "text", text }],
  });
  let done: AppServerNotification | undefined;
  await eventually(() => {
    done = started.notifications
      .slice(before)
      .find(
        (n) =>
          n.method === "turn/completed" &&
          (n.params as { turn: { id: string } }).turn.id === turn.turn.id,
      );
    return Boolean(done);
  });
  const error = started.notifications.slice(before).find((n) => n.method === "error") as
    | { params: { message: string } }
    | undefined;
  return {
    status: ((done as AppServerNotification).params as { turn: { status: string } }).turn.status,
    error: error?.params.message ?? null,
  };
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sk-muse-"));
  script = await writeFakeMuse(root);
  wireLog = join(root, "wire.jsonl");
  env = {
    ...process.env,
    HOME: join(root, "home"),
    XDG_CONFIG_HOME: join(root, "config"),
    MUSE_FAKE_LOG: wireLog,
    META_API_KEY: "LLM_9999_should_never_reach_muse",
  };
});

afterEach(async () => {
  for (const client of clients.splice(0)) await client.stop().catch(() => undefined);
  await rm(root, { recursive: true, force: true });
});

async function signInFake(label: string): Promise<void> {
  const file = museCredentialPath(env);
  await mkdir(join(file, ".."), { recursive: true });
  await writeFile(file, JSON.stringify({ token: `tok_SECRET_${label}`, label }));
}

describe("Meta Muse route 2: Sahkarmi's gate decides every step Muse asks about", () => {
  it("a denied step does not run: Muse gets a deny and nothing is executed or written", async () => {
    await signInFake("first@example.com");
    const started = await startClient(false);
    const result = await runTurn(started, "RUN the clean-up");

    expect(result.status).toBe("completed");
    expect(started.asked).toHaveLength(1);
    expect(started.asked[0]).toMatchObject({
      source: "acp",
      kind: "execute",
      rawInput: { command: "echo hi > out.txt" },
    });
    const decisions = await received("approval/decide");
    expect(decisions).toHaveLength(1);
    expect(decisions[0]?.params).toMatchObject({ choiceId: "reject", approvalId: "appr-1" });
    // The request itself got only an empty receipt.
    const receipts = (await wire())
      .map((entry) => entry.in as Record<string, unknown> | undefined)
      .filter((message) => message && message.method === undefined && "result" in message);
    expect(receipts).toEqual([{ jsonrpc: "2.0", id: 1, result: {} }]);
    // Nothing ran: no tool item reached the chat, and no file was written.
    expect(
      started.notifications.some(
        (n) => (n.params as { item?: { type?: string } }).item?.type === "toolUse",
      ),
    ).toBe(false);
    expect(existsSync(join(started.workspace, "out.txt"))).toBe(false);
  });

  it("an allowed step runs once, with Muse's one-time choice (never a saved rule)", async () => {
    await signInFake("first@example.com");
    const started = await startClient(true);
    const result = await runTurn(started, "RUN the clean-up");

    expect(result.status).toBe("completed");
    expect(started.asked).toHaveLength(1);
    const decisions = await received("approval/decide");
    expect(decisions.map((d) => (d.params as { choiceId: string }).choiceId)).toEqual([
      "allow_once",
    ]);
    expect(await readFile(join(started.workspace, "out.txt"), "utf8")).toBe("hi\n");
    const tools = started.notifications.filter(
      (n) =>
        n.method === "item/completed" &&
        (n.params as { item: { type: string } }).item.type === "toolUse",
    );
    expect(tools).toHaveLength(1);
    // Sessions start in Meta's "Ask me" profile (no automated judge) and ask on unmatched steps.
    const [start] = await received("session/start");
    expect(start?.params).toMatchObject({
      permissionProfile: "ask-me",
      approvalMode: "promptUnmatched",
    });
  });

  it("refuses to start when Muse offers no profile where a person decides", async () => {
    env.MUSE_FAKE_NO_ASK_ME = "1";
    const client = new MuseClient({ executable: script, transcriptDir: join(root, "t"), env });
    clients.push(client);
    client.start();
    await expect(client.request("initialize", {})).rejects.toThrow(/Ask me/);
  });

  it("asks about an approval kind it does not know, and never allows it by itself", () => {
    const ask = musePermissionAsk({
      toolName: "teleport",
      rawArgs: "{}",
      subject: { kind: "somethingNew", toolName: "teleport" },
    });
    expect(ask.kind).toBeNull();
    expect(ask.title).toContain("teleport");
  });
});

describe("Meta Muse route 2: Sahkarmi's own tools (sessionMcp)", () => {
  it("granted: the session gets Sahkarmi's tools, and Muse's call comes back as item/tool/call", async () => {
    await signInFake("first@example.com");
    env.MUSE_FAKE_TOOL = "sahkarmi_browser/open_tab";
    env.MUSE_FAKE_TOOL_ARGS = JSON.stringify({ url: "https://example.com" });
    const started = await startClient(true);
    const [init] = await received("initialize");
    expect(init?.params).toMatchObject({
      capabilities: { requestedCapabilities: ["sessionMcp"] },
    });
    const [start] = await received("session/start");
    const servers = ((start?.params ?? {}) as { config?: { mcpServers?: Record<string, unknown> } })
      .config?.mcpServers;
    expect(Object.keys(servers ?? {})).toEqual(["sahkarmi_browser", "sahkarmi"]);
    for (const server of Object.values(servers ?? {})) {
      expect(server).toMatchObject({ transport: "streamableHttp", mode: "optional" });
      expect((server as { url: string }).url).toMatch(
        /^http:\/\/127\.0\.0\.1:\d+\/mcp\/[0-9a-f]{48}\//,
      );
    }

    const result = await runTurn(started, "TOOL open the shop page");
    expect(result.status).toBe("completed");
    // The call reached the same request AgentService gates for every other AI.
    expect(started.toolCalls).toHaveLength(1);
    expect(started.toolCalls[0]).toMatchObject({
      threadId: started.threadId,
      namespace: "sahkarmi_browser",
      tool: "open_tab",
      arguments: { url: "https://example.com" },
    });
    expect(typeof started.toolCalls[0]?.turnId).toBe("string");
    expect(typeof started.toolCalls[0]?.callId).toBe("string");
    const answered = started.notifications
      .filter((n) => n.method === "item/agentMessage/delta")
      .map((n) => (n.params as { delta: string }).delta)
      .join("");
    expect(answered).toContain("Tool said: tab opened");
    const call = (await wire()).find((entry) => entry.mcpCall) as
      | { mcpCall: { result: { isError: boolean } } }
      | undefined;
    expect(call?.mcpCall.result.isError).toBe(false);
  });

  it("a refused tool reaches Muse as a failed call, not a crash", async () => {
    await signInFake("first@example.com");
    const started = await startClient(true);
    started.client.removeAllListeners("request");
    started.client.on("request", (request) => {
      if (request.method === "item/tool/call") {
        started.toolCalls.push(request.params as Record<string, unknown>);
        started.client.respond(request.id, {
          contentItems: [{ type: "inputText", text: "The owner said no." }],
          success: false,
        });
      }
    });
    const result = await runTurn(started, "TOOL open the shop page");
    expect(result.status).toBe("completed");
    expect(started.toolCalls).toHaveLength(1);
    const call = (await wire()).find((entry) => entry.mcpCall) as
      | { mcpCall: { result: { isError: boolean; content: Array<{ text: string }> } } }
      | undefined;
    expect(call?.mcpCall.result).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "The owner said no." }],
    });
  });

  it("not granted: no tool servers are sent and Muse keeps only its own tools", async () => {
    await signInFake("first@example.com");
    env.MUSE_FAKE_NO_SESSION_MCP = "1";
    const started = await startClient(true);
    const [start] = await received("session/start");
    expect(((start?.params ?? {}) as Record<string, unknown>).config).toBeUndefined();
    const result = await runTurn(started, "TOOL open the shop page");
    expect(result.status).toBe("completed");
    expect(started.toolCalls).toHaveLength(0);
    // Nothing new is said in the chat about it.
    expect(started.notifications.some((n) => n.method === "sahkarmi/notice")).toBe(false);
    expect(result.error).toBeNull();
  });

  it("stopping closes the tool server", async () => {
    await signInFake("first@example.com");
    const started = await startClient(true);
    const [start] = await received("session/start");
    const servers = (
      (start?.params ?? {}) as { config: { mcpServers: Record<string, { url: string }> } }
    ).config.mcpServers;
    const url = servers.sahkarmi?.url as string;
    await started.client.stop();
    await expect(
      fetch(url, {
        method: "POST",
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
      }),
    ).rejects.toThrow();
  });
});

describe("Meta Muse route 2: Usage page", () => {
  it("each turn reports Meta's token numbers; a quota failure reports the limit, with no account", async () => {
    await signInFake("first@example.com");
    let started = await startClient(true);
    await runTurn(started, "Write the price list");
    const usage = started.notifications.filter((n) => n.method === "sahkarmi/usage");
    expect(usage.map((n) => n.params)).toEqual([
      { threadId: started.threadId, turnUsage: { total: 150, input: 120, output: 30 } },
    ]);
    await started.client.stop();

    env.MUSE_FAKE_LIMITED_LABEL = "first@example.com";
    started = await startClient(true);
    const limited = await runTurn(started, "Write the price list");
    expect(limited.status).toBe("failed");
    const reports = started.notifications
      .filter((n) => n.method === "sahkarmi/usage")
      .map((n) => n.params as Record<string, unknown>);
    expect(reports).toContainEqual({
      threadId: started.threadId,
      limits: [
        {
          id: "muse:tierLimit",
          label: "Plan limit",
          usedPercent: 100,
          resetsAt: "2030-01-01T05:00:00.000Z",
          status: "limited",
        },
      ],
      limitsSource: MUSE_LIMIT_SOURCE,
    });
    expect(JSON.stringify(reports)).not.toMatch(/tok_SECRET|LLM_|@shop\.in|429/);
  });

  it("reads only numbers Meta sent", () => {
    expect(
      museTurnTokens({ usage: { inputTokens: 10, outputTokens: 5, cachedTokens: 3 } }),
    ).toEqual({ total: 15, input: 10, output: 5 });
    expect(museTurnTokens({ usage: { inputTokens: "10" } })).toBeNull();
    expect(museTurnTokens({})).toBeNull();
    expect(museQuotaLimit(undefined)).toBeNull();
    expect(museQuotaLimit({ limitKind: "weekly window!", resetsAtMs: -1 })).toMatchObject({
      id: "muse:weeklywindow",
      resetsAt: null,
      status: "limited",
    });
  });
});

describe("Meta Muse route 2: sign-in", () => {
  it("signed out: shows Meta's link and code, then signs in when the person finishes", async () => {
    const codes: Array<[string, string]> = [];
    const signIn = new MuseSignIn({
      executable: script,
      cwd: join(root, "sign-in"),
      env: { ...env, MUSE_FAKE_LOGIN_LABEL: "first@example.com" },
      onCode: (url, code) => codes.push([url, code]),
    });
    expect(signIn.args).toEqual(["serve", "--disable-shell", "--disable-write"]);
    const outcome = await signIn.run();
    expect(codes).toEqual([["https://dev.meta.ai/device", "MUSE-1234"]]);
    expect(outcome).toEqual({ kind: "signed-in", label: "first@example.com" });
    expect(await received("account/loginStart")).toHaveLength(1);
  });

  it("cancel abandons the device code", async () => {
    const signIn = new MuseSignIn({
      executable: script,
      cwd: join(root, "sign-in"),
      env: { ...env, MUSE_FAKE_LOGIN_HOLD: "1" },
      onCode: () => {
        void signIn.cancel();
      },
    });
    const outcome = await signIn.run();
    expect(outcome).toEqual({ kind: "ended", outcome: "cancelled" });
    await eventually(async () => (await received("account/loginCancel")).length === 1);
  });

  it("Connect shows the link and code on the Muse row, then connects", async () => {
    const saved = { ...process.env };
    Object.assign(process.env, {
      HOME: env.HOME,
      XDG_CONFIG_HOME: env.XDG_CONFIG_HOME,
      MUSE_FAKE_LOG: wireLog,
    });
    try {
      let checks = 0;
      const opened: string[] = [];
      const setup = new ProviderSetup({
        toolsDirectory: join(root, "tools"),
        recheck: async () => {
          checks += 1;
          if (!existsSync(museCredentialPath(env))) throw new Error("Not signed in.");
        },
        openUrl: (url) => opened.push(url),
        museLookup: { env: { SAHKARMI_MUSE_PATH: script } },
      });
      const states: Array<{ phase: string; url: string | null; userCode?: string | null }> = [];
      setup.on("state", (state) => {
        if (state.provider === "muse") states.push(state);
      });
      const final = await setup.connect("muse");
      expect(final.message).toBeNull();
      expect(final.phase).toBe("connected");
      expect(states.find((state) => state.phase === "waiting")).toMatchObject({
        url: "https://dev.meta.ai/device",
        userCode: "MUSE-1234",
      });
      expect(opened).toEqual(["https://dev.meta.ai/device"]);
      expect(checks).toBe(2);
    } finally {
      process.env = saved;
    }
  });
});

describe("Meta Muse route 2: several accounts", () => {
  it("a limit on the first account moves the next turn to the second", async () => {
    const credentials = museCredentialPath(env);
    const live: LiveSignInFiles = {
      credentials: (provider) => (provider === "muse" ? credentials : join(root, "other")),
      claudeProfile: () => join(root, "claude.json"),
    };
    const accounts = new AiAccountStore(join(root, "userData"), {
      live,
      seal: { seal: (value) => `sealed:${value}`, open: (value) => value.slice(7) },
    });
    await accounts.initialize();
    await signInFake("first@example.com");
    await accounts.capture("muse", "first@example.com");
    await accounts.beginAdd("muse");
    expect(existsSync(credentials)).toBe(false);
    await signInFake("second@example.com");
    await accounts.capture("muse", "second@example.com");
    const [first, second] = accounts.list().providers.muse.accounts;
    expect([first?.email, second?.email]).toEqual(["first@example.com", "second@example.com"]);
    // The saved copies are sealed, never plain.
    const copy = await readFile(
      join(root, "userData", "ai-accounts", "muse", `${first?.id}.sign-in`),
      "utf8",
    );
    expect(copy.startsWith("sealed:")).toBe(true);
    await accounts.activate("muse", first?.id as string);

    env.MUSE_FAKE_LIMITED_LABEL = "first@example.com";
    let started = await startClient(true);
    const limited = await runTurn(started, "Write the price list");
    expect(limited.status).toBe("failed");
    expect(isQuotaError(limited.error ?? "")).toBe(true);

    // What AgentService does at a limit (#rotateAiAccount): rest it, put the next one in place
    // while the AI is stopped, start it again and send the message there.
    const tried = new Set([accounts.activeId("muse") as string]);
    const next = accounts.nextAccount("muse", tried);
    expect(next).toBe(second?.id);
    await accounts.markLimited("muse");
    await started.client.stop();
    await accounts.activate("muse", next as string);
    started = await startClient(true);
    const answered = await runTurn(started, "Write the price list");
    expect(answered.status).toBe("completed");
    const text = started.notifications
      .filter((n) => n.method === "item/agentMessage/delta")
      .map((n) => (n.params as { delta: string }).delta)
      .join("");
    expect(text).toContain("second@example.com");
    expect(accounts.list().providers.muse.accounts[0]?.restingUntil).not.toBeNull();
  });
});

describe("Meta Muse route 2: what never leaks and never starts", () => {
  it("logs from sign-in and a turn carry no token, key or account name", async () => {
    const lines: string[] = [];
    const signIn = new MuseSignIn({
      executable: script,
      cwd: join(root, "sign-in"),
      env,
      onCode: () => undefined,
      onDiagnostic: (line) => lines.push(line),
    });
    await signIn.run();
    const started = await startClient(true);
    await runTurn(started, "RUN it");
    lines.push(...started.diagnostics);
    expect(lines.length).toBeGreaterThan(1);
    const all = lines.join("\n");
    expect(all).not.toMatch(/tok_SECRET|LLM_|@shop\.in|abc\.def|MUSE-1234/);
    expect(scrubMuseText("key=LLM_1_x token: abc owner@x.in")).toBe(
      "key=[hidden] token: [hidden] [account]",
    );
  });

  it("the child has MUSE_NO_AUTO_UPDATE=1 and no META_API_KEY; never --yolo or --disable-sandbox", async () => {
    await signInFake("first@example.com");
    await startClient(true);
    const signIn = new MuseSignIn({
      executable: script,
      cwd: join(root, "s"),
      env,
      onCode: () => {},
    });
    await signIn.run();
    const spawns = (await wire())
      .map((entry) => entry.spawn as { argv: string[]; noAutoUpdate: string; hasMetaKey: boolean })
      .filter(Boolean);
    expect(spawns).toHaveLength(2);
    for (const spawned of spawns) {
      expect(spawned.noAutoUpdate).toBe("1");
      expect(spawned.hasMetaKey).toBe(false);
      expect(spawned.argv).not.toContain("--yolo");
      expect(spawned.argv).not.toContain("--disable-sandbox");
      expect(spawned.argv).not.toContain("--disable-approval");
    }
    expect(spawns[0]?.argv).toEqual(["serve"]);
    expect(spawns[1]?.argv).toEqual(["serve", "--disable-shell", "--disable-write"]);
    expect(museServeArgs({ writesNeedApproval: true })).toEqual(["serve", "--disable-write"]);
    expect(() => assertSafeMuseArgs(["serve", "--yolo"])).toThrow();
    expect(() => assertSafeMuseArgs(["serve", "--disable-sandbox"])).toThrow();
    const childEnv = museChildEnv({ PATH: "x", meta_api_key: "LLM_1", OPENAI_API_KEY: "sk-x" });
    expect(childEnv).toEqual({ PATH: "x", MUSE_NO_AUTO_UPDATE: "1" });
  });

  it("Windows: a .cmd-only install gives the plain message, not a start", async () => {
    const files = new Map<string, string>([
      [
        "C:\\Users\\o\\AppData\\Roaming\\npm\\muse.cmd",
        '@node "%~dp0\\node_modules\\muse\\cli.js" %*',
      ],
    ]);
    const lookup = {
      platform: "win32" as const,
      env: { PATH: "C:\\Users\\o\\AppData\\Roaming\\npm" },
      home: "C:\\Users\\o",
      exists: async (path: string) => files.has(path),
      readText: async (path: string) => files.get(path) ?? null,
    };
    expect(await findMuse(lookup)).toEqual({
      kind: "shim-only",
      shim: "C:\\Users\\o\\AppData\\Roaming\\npm\\muse.cmd",
    });
    await expect(resolveMuseCli(lookup)).rejects.toThrow(MUSE_SHIM_ONLY);

    let spawned = false;
    const setup = new ProviderSetup({
      toolsDirectory: join(root, "tools"),
      recheck: async () => undefined,
      museLookup: lookup,
      spawnImpl: (() => {
        spawned = true;
        throw new Error("must not start");
      }) as never,
    });
    const state = await setup.connect("muse");
    expect(state.phase).toBe("failed");
    expect(state.message).toBe(MUSE_SHIM_ONLY);
    expect(spawned).toBe(false);

    // A shim that names the real program is followed to it.
    expect(shimTarget('"%~dp0\\muse\\bin\\muse.exe" %*', "C:\\tools")).toMatch(
      /C:[\\/]tools[\\/]muse[\\/]bin[\\/]muse\.exe$/,
    );
  });
});
