import { execFile } from "node:child_process";
import { randomUUID, type UUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { promisify } from "node:util";
import {
  type CanUseTool,
  createSdkMcpServer,
  getSessionMessages,
  type PermissionResult,
  type Query,
  query,
  type SDKMessage,
  type McpServerConfig as SdkMcpServerConfig,
  tool,
} from "@anthropic-ai/claude-agent-sdk";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { type AgentModelId, modelWireId } from "../shared/ipc";
import type { AgentProvider } from "./agent-client";
import { API_TOOL_NAMESPACE } from "./api-integrations/api-service";
import { CALL_API_DESCRIPTION, LIST_APIS_DESCRIPTION } from "./api-integrations/api-tools";
import { AsyncMessageQueue } from "./claude-client/message-queue";
import { sahkarmiCoreServers, type ToolBridge } from "./claude-client/sahkarmi-servers";
import {
  isInterruptMarker,
  isMissingSessionError,
  prepareResume,
  readTranscriptLines,
  transcriptStamp,
} from "./claude-transcript";
import type { ClaudeCliInfo } from "./cli";
import { desktopSdkServers } from "./desktop/desktop-claude-tools";
import { engineStarted } from "./engine-guard";
import { claudeMcpServers, type McpServerWire, readCustomMcpServers } from "./mcp-servers";
import { readMemory } from "./memory-pressure";
import { readCachedCatalog, writeCachedCatalog } from "./model-catalog";
import {
  type AccountReadResult,
  type AppServerNotification,
  type AppServerRequest,
  getString,
  isRecord,
  type RequestId,
  type RpcError,
  type ThreadItem,
  type ThreadResponse,
  type TurnRecord,
  type TurnResponse,
} from "./protocol";
import { envForProvider, hideInheritedKeys } from "./secret-store";

const runFile = promisify(execFile);
const PLAN_USAGE_TIMEOUT_MS = 8_000;
/** Model-and-tool steps one Claude turn may take before the SDK stops it. */
export const CLAUDE_MAX_TURNS = 200;

/** One claude.ai plan window (5-hour, weekly, per model) as Claude reports it. */
export interface ClaudePlanLimit {
  id: string;
  label: string | null;
  /** 0–100, or null when Claude gives a status only. */
  usedPercent: number | null;
  resetsAt: string | null;
  status: "ok" | "warning" | "limited" | "unknown";
}

type ClientEvents = {
  notification: [AppServerNotification];
  request: [AppServerRequest];
  /** Part of the provider contract; a broken Claude process only fails its own thread. */
  exit: [Error];
  diagnostic: [string];
};

/** How one conversation's Claude process is set up (from thread/start or thread/resume). */
interface ThreadConfig {
  cwd: string;
  /** The app's model and effort ids as sent, before they are mapped to Claude's. */
  model?: string;
  effort?: string;
  developerInstructions: string;
  additionalDirectories: string[];
  customMcpServers: McpServerWire[];
  apiToolsDescription: string | null;
  appTools: AppTool[];
}

interface AppTool {
  name: string;
  description: string;
  inputSchema: unknown;
}

type TurnStatus = "completed" | "failed" | "interrupted";

interface ActiveTurn {
  id: string;
  /** All visible text of the turn so far, across every text item. */
  text: string;
  /** The agent-message item now receiving text, and its position among the turn's text items. */
  itemId: string;
  segment: number;
  segmentText: string;
  /** A tool ran since the last text: the next text opens a new item. */
  breakPending: boolean;
  /** Full assistant replies of this turn by message uuid, in arrival order. */
  replies: Map<string, string>;
  toolUses: Map<string, { name: string; input: unknown }>;
  steers: number;
  input?: string;
  touchedTasks?: Set<string>;
  autoContinued?: boolean;
  /** A result held until Claude reports idle (a steered turn may still be working). */
  deferred?: { status: TurnStatus; error: unknown; timer: ReturnType<typeof setTimeout> };
}

interface ThreadRuntime {
  id: string;
  config: ThreadConfig;
  input: AsyncMessageQueue;
  query: Query;
  activeTurn: ActiveTurn | null;
  consume: Promise<void>;
  resumedUsage: boolean;
  tasks?: Map<string, { text: string; status: string }>;
  stateEvents?: boolean;
  lastUsedAt: number;
  /** Its Claude program, once it could be told apart from the others. */
  pid?: number;
  mcpCheckedAt?: number;
}

interface PendingServerRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  threadId: string | null;
}

export interface ClaudeClientOptions {
  /** Where the model list is kept for a day (no throwaway Claude process just to list models). */
  catalogCachePath?: string;
  /** True while the app still needs this thread's process (queued work, an open approval). */
  keepRuntime?: (threadId: string) => boolean;
  /** Settings > Features: close idle Claude processes. */
  idleClose?: () => boolean;
  /** Settings > Features: the most steps one turn may take (default CLAUDE_MAX_TURNS). */
  maxTurns?: () => number;
  /** Whether a saved session can be resumed from `cwd` (default: its transcript is on disk). */
  canResume?: (threadId: string, cwd: string) => Promise<boolean>;
}

/** The owner's MCP servers are checked at most this often, at the start of a turn. */
export const MCP_RECHECK_MS = 60_000;
/** The whole check and reconnect never holds a turn back longer than this. */
export const MCP_RECONNECT_LIMIT_MS = 6_000;

/**
 * Brings back the owner's MCP servers that stopped (a server that crashed overnight, a network
 * drop) before a turn starts, so a routine at 6 AM does not run without its tools. Only servers
 * reported as "failed" are touched; Sahkarmi's own servers and servers that need a sign-in are
 * left alone. Never throws and never waits longer than `limitMs`: the turn starts either way.
 */
export async function reconnectFailedMcpServers(
  claudeQuery: Pick<Query, "mcpServerStatus" | "reconnectMcpServer">,
  ownServers: readonly string[],
  limitMs = MCP_RECONNECT_LIMIT_MS,
): Promise<string[]> {
  const own = new Set(ownServers);
  const revived: string[] = [];
  const work = (async () => {
    const statuses = await claudeQuery.mcpServerStatus();
    const failed = statuses.filter((entry) => entry.status === "failed" && own.has(entry.name));
    await Promise.all(
      failed.map(async (entry) => {
        try {
          await claudeQuery.reconnectMcpServer(entry.name);
          revived.push(entry.name);
        } catch {
          // Still down: Claude works without it, as it would have anyway.
        }
      }),
    );
  })().catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    work,
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, limitMs);
    }),
  ]);
  clearTimeout(timer);
  return [...revived];
}

/** Starts the one note Sahkarmi sends when Claude stops with steps of its own list still open. */
export const AUTO_CONTINUE_NOTE =
  "[Sahkarmi] You stopped, but steps on your task list are not done:";

function noteTouchedTask(turn: ActiveTurn | null, id: string): void {
  if (!turn) return;
  turn.touchedTasks ??= new Set();
  turn.touchedTasks.add(id);
}

/** Steps of this turn's task list that are still pending or in progress. */
export function unfinishedSteps(
  tasks: ReadonlyMap<string, { text: string; status: string }> | undefined,
  touched: ReadonlySet<string> | undefined,
): string[] {
  if (!tasks || !touched) return [];
  return [...touched]
    .map((id) => tasks.get(id))
    .filter((task) => task && (task.status === "pending" || task.status === "in_progress"))
    .map((task) => task?.text ?? "")
    .filter(Boolean);
}

export function autoContinueText(steps: readonly string[]): string {
  const list = steps
    .slice(0, 10)
    .map((step) => `- ${step}`)
    .join("\n");
  return `${AUTO_CONTINUE_NOTE}\n${list}\nCarry on and finish them now. If a step cannot be done, mark it and say plainly why instead of starting it again.`;
}

type QueryFactory = (params: Parameters<typeof query>[0]) => Query;

export class ClaudeAgentClient extends EventEmitter<ClientEvents> {
  /** A Claude process (~450 MB) with no turn for this long closes; the next message reopens it. */
  static IDLE_CLOSE_MS = 10 * 60_000;
  /** Under memory pressure, idle processes close once unused this long. */
  static MEMORY_CLOSE_MIN_IDLE_MS = 60_000;
  /** At most this many Claude processes stay open; the least recently used idle one closes. */
  static MAX_LIVE_RUNTIMES = 3;
  static IDLE_CHECK_MS = 60_000;
  /** After Stop, a turn still running this long (stuck in a tool) is ended anyway. */
  static STOP_GRACE_MS = 20_000;
  static CATALOG_MAX_AGE_MS = 24 * 60 * 60_000;
  readonly provider: AgentProvider = "claude";
  readonly #cli: ClaudeCliInfo;
  readonly #createQuery: QueryFactory;
  readonly #options: ClaudeClientOptions;
  readonly #threads = new Map<string, ThreadRuntime>();
  /** Threads whose process was closed while idle: their settings, to resume them on the next turn. */
  readonly #parked = new Map<string, ThreadConfig>();
  readonly #pendingServerRequests = new Map<RequestId, PendingServerRequest>();
  #running = false;
  #catalog = CLAUDE_MODELS;
  #catalogCheckedAt = 0;
  /** The last chat read per thread with its transcript's stamp: an unchanged file is not parsed again. */
  readonly #threadReads = new Map<string, { stamp: string; response: ThreadResponse }>();
  #idleTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    cli: ClaudeCliInfo,
    createQuery: QueryFactory = query,
    options: ClaudeClientOptions = {},
  ) {
    super();
    this.#cli = cli;
    // The library starts the program itself: the guard finds it by name a moment later.
    this.#createQuery = (options) => {
      const query = createQuery(options);
      engineStarted();
      return query;
    };
    this.#options = options;
  }

  get running(): boolean {
    return this.#running;
  }

  #maxTurns(): number {
    return this.#options.maxTurns?.() ?? CLAUDE_MAX_TURNS;
  }

  /**
   * Memory is short (the PC's, or the owner's limit for Sahkarmi): closes every idle Claude
   * process now instead of after 10 minutes. Sessions stay on disk and resume on the next
   * message. Returns the closed thread ids.
   */
  closeIdleRuntimesNow(now = Date.now()): string[] {
    if (this.#options.idleClose && !this.#options.idleClose()) return [];
    const closed: string[] = [];
    for (const runtime of [...this.#threads.values()]) {
      // A chat used a moment ago is likely to get the next message: closing it would only
      // make that reply slower.
      if (now - runtime.lastUsedAt < ClaudeAgentClient.MEMORY_CLOSE_MIN_IDLE_MS) continue;
      if (!this.#canClose(runtime)) continue;
      this.#park(runtime, "memory is short");
      closed.push(runtime.id);
    }
    return closed;
  }

  /**
   * The owner changed which tools this coworker gets: an idle process closes now so the next
   * message reopens it (same session, full context) with the new tools. A working one is left
   * alone; it picks the change up the next time it closes.
   */
  refreshRuntime(threadId: string): boolean {
    const runtime = this.#threads.get(threadId);
    if (!runtime || !this.#canClose(runtime)) return false;
    this.#park(runtime, "its tools changed");
    return true;
  }

  /** Claude processes open right now (one per open conversation). */
  get liveRuntimes(): number {
    return this.#threads.size;
  }

  /** True while this thread's Claude process is open (a turn on it starts no new process). */
  hasLiveRuntime(threadId: string): boolean {
    return this.#threads.has(threadId);
  }

  start(): void {
    this.#running = true;
    if (this.#idleTimer) return;
    this.#idleTimer = setInterval(() => this.closeIdleRuntimes(), ClaudeAgentClient.IDLE_CHECK_MS);
    this.#idleTimer.unref?.();
  }

  /**
   * Closes the Claude process of every conversation idle for IDLE_CLOSE_MS (no turn, no
   * approval or question waiting, nothing queued). Its session stays on disk, so the next
   * message resumes it with the whole context. Returns the closed thread ids.
   */
  closeIdleRuntimes(now = Date.now()): string[] {
    if (this.#options.idleClose && !this.#options.idleClose()) return [];
    const closed: string[] = [];
    // Short of memory (the PC's, or the owner's limit): an idle process closes after a minute.
    const short = readMemory().pressure !== "ok";
    const idleFor = short
      ? ClaudeAgentClient.MEMORY_CLOSE_MIN_IDLE_MS
      : ClaudeAgentClient.IDLE_CLOSE_MS;
    for (const runtime of [...this.#threads.values()]) {
      if (now - runtime.lastUsedAt < idleFor) continue;
      if (!this.#canClose(runtime)) continue;
      this.#park(runtime, short ? "memory is short" : "idle for 10 minutes");
      closed.push(runtime.id);
    }
    return closed;
  }

  /**
   * A long chat makes its program grow. Between two turns such a program closes; the next
   * message reopens the same chat (A16 point 9). `programs` are Sahkarmi's Claude programs with
   * the memory each one uses with its helpers. Never in the middle of a turn.
   */
  closeGrownRuntimes(programs: { pid: number; mb: number }[], limitMb: number): string[] {
    if (this.#options.idleClose && !this.#options.idleClose()) return [];
    const runtimes = [...this.#threads.values()];
    for (const runtime of runtimes) {
      if (runtime.pid !== undefined && !programs.some((program) => program.pid === runtime.pid)) {
        delete runtime.pid;
      }
    }
    // A program whose chat is not known yet belongs to the one chat without a known program.
    const unknown = runtimes.filter((runtime) => runtime.pid === undefined);
    const free = programs.filter(
      (program) => !runtimes.some((runtime) => runtime.pid === program.pid),
    );
    const [only] = unknown;
    if (only && free[0] && unknown.length === 1 && free.length === 1) only.pid = free[0].pid;
    const closed: string[] = [];
    for (const runtime of runtimes) {
      const mb = programs.find((program) => program.pid === runtime.pid)?.mb ?? 0;
      if (mb <= limitMb || !this.#canClose(runtime)) continue;
      this.#park(runtime, `it had grown to ${Math.round(mb)} MB`);
      closed.push(runtime.id);
    }
    return closed;
  }

  #canClose(runtime: ThreadRuntime): boolean {
    if (runtime.activeTurn) return false;
    for (const pending of this.#pendingServerRequests.values()) {
      if (pending.threadId === runtime.id) return false;
    }
    return !this.#options.keepRuntime?.(runtime.id);
  }

  /** Over the cap: close the least recently used idle conversations' processes. */
  #enforceRuntimeCap(keep: string): void {
    if (this.#options.idleClose && !this.#options.idleClose()) return;
    const excess = this.#threads.size - ClaudeAgentClient.MAX_LIVE_RUNTIMES;
    if (excess <= 0) return;
    const candidates = [...this.#threads.values()]
      .filter((runtime) => runtime.id !== keep && this.#canClose(runtime))
      .sort((left, right) => left.lastUsedAt - right.lastUsedAt)
      .slice(0, excess);
    for (const runtime of candidates) this.#park(runtime, "more than 3 Claude chats open");
  }

  /**
   * After Stop, a turn stuck in a tool that will not end (a hung MCP server, a shell waiting on
   * input) is ended after STOP_GRACE_MS: the turn shows as stopped and only this coworker's
   * Claude process closes; the next message reopens it from the saved chat.
   */
  #endIfStillRunning(runtime: ThreadRuntime, turnId: string): { ended: Promise<void> } {
    let done: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => {
      done = resolve;
    });
    const timer = setTimeout(() => {
      done();
      if (!this.#running || this.#threads.get(runtime.id) !== runtime) return;
      if (runtime.activeTurn?.id !== turnId) return;
      this.emit(
        "diagnostic",
        `A Claude turn did not stop within ${Math.round(ClaudeAgentClient.STOP_GRACE_MS / 1000)} s of Stop (a tool kept running); it was ended.`,
      );
      this.#completeTurn(runtime, "interrupted", null);
      this.#park(runtime, "a tool did not stop");
    }, ClaudeAgentClient.STOP_GRACE_MS);
    timer.unref?.();
    return { ended };
  }

  #park(runtime: ThreadRuntime, reason: string): void {
    this.#threads.delete(runtime.id);
    this.#parked.set(runtime.id, runtime.config);
    runtime.input.close();
    runtime.query.close();
    this.emit(
      "diagnostic",
      `Closed an idle Claude process (${reason}); it resumes on the next message.`,
    );
  }

  /** The thread's runtime, reopened from its saved session when it was closed while idle. */
  async #liveThread(threadId: string): Promise<ThreadRuntime> {
    const live = this.#threads.get(threadId);
    if (live) return live;
    const parked = this.#parked.get(threadId);
    if (!parked) return this.#requireThread(threadId);
    await this.#startThread(threadId, parked, true);
    return this.#requireThread(threadId);
  }

  async stop(): Promise<void> {
    this.#running = false;
    if (this.#idleTimer) clearInterval(this.#idleTimer);
    this.#idleTimer = null;
    this.#parked.clear();
    const open = [...this.#threads.values()];
    for (const runtime of open) {
      runtime.input.close();
      runtime.query.close();
    }
    await Promise.allSettled(open.map((runtime) => runtime.consume));
    this.#threads.clear();
    const waiting = [...this.#pendingServerRequests.values()];
    this.#pendingServerRequests.clear();
    for (const pending of waiting) pending.reject(new Error("Claude session stopped."));
  }

  async request<T>(method: string, params: unknown, _timeoutMs?: number): Promise<T> {
    if (!this.#running) throw new Error("Claude Agent SDK is not running.");
    return (await this.#answer(method, params)) as T;
  }

  async #answer(method: string, params: unknown): Promise<unknown> {
    switch (method) {
      case "initialize":
        return {};
      case "account/read":
        return this.#readAccount();
      case "account/rateLimits/read":
        return { rateLimits: null, rateLimitsByLimitId: null };
      case "sahkarmi/planLimits/read":
        return { limits: await this.#readPlanLimits() };
      case "model/list":
        return { data: await this.#readModelCatalog() };
      case "plugin/list":
        return { marketplaces: [] };
      case "thread/start": {
        const config = readThreadConfig(params);
        const id = randomUUID();
        await this.#startThread(id, config, false);
        return { thread: { id } };
      }
      case "thread/resume": {
        const id = requiredString(params, "threadId");
        const live = this.#threads.get(id);
        const config = readThreadConfig(params);
        // It was at work when the owner attached or took away a tool: now it reopens with it.
        const tools = (one: ThreadConfig) =>
          JSON.stringify([one.customMcpServers, one.apiToolsDescription, one.appTools]);
        if (live && this.#canClose(live) && tools(live.config) !== tools(config)) {
          this.#park(live, "its tools changed");
        }
        if (!this.#threads.has(id)) {
          this.#parked.delete(id);
          await this.#startThread(id, config, true);
        }
        return { thread: { id } };
      }
      case "thread/read":
        return this.#readThread(requiredString(params, "threadId"));
      case "turn/start":
        return this.#startTurn(params);
      case "thread/release": {
        const id = requiredString(params, "threadId");
        this.#parked.delete(id);
        const runtime = this.#threads.get(id);
        if (runtime) {
          this.#threads.delete(id);
          runtime.input.close();
          runtime.query.close();
        }
        return {};
      }
      case "turn/steer":
        return this.#steerTurn(params);
      case "turn/interrupt":
        return this.#interruptTurn(params);
      case "thread/compact/start":
        // Claude Code compacts its own context.
        return {};
      default:
        throw new Error(`Claude adapter does not implement ${method}.`);
    }
  }

  async #interruptTurn(params: unknown): Promise<Record<string, never>> {
    const threadId = requiredString(params, "threadId");
    // A closed (parked) process has nothing running.
    if (!this.#threads.has(threadId) && this.#parked.has(threadId)) return {};
    const runtime = this.#requireThread(threadId);
    const turn = runtime.activeTurn;
    if (turn) {
      // A stop request that never answers cannot hold the caller past the grace time.
      const { ended } = this.#endIfStillRunning(runtime, turn.id);
      await Promise.race([runtime.query.interrupt(), ended]);
    } else {
      await runtime.query.interrupt();
    }
    if (runtime.activeTurn?.deferred) this.#completeTurn(runtime, "interrupted", null);
    return {};
  }

  notify(_method?: string, _params?: unknown): void {
    // Claude has no initialize notification: nothing to send.
  }

  respond(id: RequestId, result: unknown): void {
    const pending = this.#pendingServerRequests.get(id);
    if (!pending) return;
    this.#pendingServerRequests.delete(id);
    pending.resolve(result);
  }

  respondError(id: RequestId, error: RpcError): void {
    const pending = this.#pendingServerRequests.get(id);
    if (!pending) return;
    this.#pendingServerRequests.delete(id);
    pending.reject(new Error(error.message));
  }

  async #readAccount(): Promise<AccountReadResult> {
    const signedOut: AccountReadResult = { account: null, requiresOpenaiAuth: false };
    const executable = this.#cli.executable;
    // Windows runs .cmd/.bat scripts only through a shell.
    const viaShell = process.platform === "win32" && /\.(cmd|bat)$/i.test(executable);
    const settings = { timeout: 15_000, maxBuffer: 64 * 1024, windowsHide: true };
    const check = () =>
      viaShell
        ? runFile(`"${executable}" auth status --json`, [], { ...settings, shell: true })
        : runFile(executable, ["auth", "status", "--json"], settings);
    try {
      const { stdout } = await check().catch(() => check());
      const status: unknown = JSON.parse(String(stdout));
      if (!isRecord(status) || status.loggedIn !== true) return signedOut;
      return {
        account: {
          type: "claude",
          email: getString(status, "email"),
          planType: getString(status, "subscriptionType"),
        },
        requiresOpenaiAuth: false,
      };
    } catch (error) {
      this.emit("diagnostic", `Claude sign-in check failed: ${messageOfError(error)}`);
      return signedOut;
    }
  }

  async #readModelCatalog(): Promise<typeof CLAUDE_MODELS> {
    // The list changes with Claude Code releases, not by the minute: a day-old copy is fine, and
    // reading it otherwise started a throwaway Claude process on every 15-minute refresh.
    const fresh = Date.now() - this.#catalogCheckedAt < ClaudeAgentClient.CATALOG_MAX_AGE_MS;
    if (fresh) return this.#catalog;
    const cachePath = this.#options.catalogCachePath;
    if (cachePath) {
      const cached = await readCachedCatalog<typeof CLAUDE_MODELS>(
        cachePath,
        this.#cli.version,
        ClaudeAgentClient.CATALOG_MAX_AGE_MS,
      );
      if (cached?.length) {
        this.#catalog = cached;
        this.#catalogCheckedAt = Date.now();
        return this.#catalog;
      }
    }
    const runtime = this.#threads.values().next().value as ThreadRuntime | undefined;
    let owned: Query | null = null;
    const input = new AsyncMessageQueue();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      let session = runtime?.query;
      if (!session) {
        owned = this.#createQuery({
          prompt: input,
          options: {
            cwd: process.cwd(),
            pathToClaudeCodeExecutable: this.#cli.executable,
            permissionMode: "dontAsk",
            tools: [],
            mcpServers: {},
            settingSources: [],
            persistSession: false,
            env: cleanClaudeEnvironment(process.env),
          },
        });
        session = owned;
      }
      if (typeof session.supportedModels !== "function") return this.#catalog;
      const models = await Promise.race([
        session.supportedModels(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Model discovery timed out")), 6_000);
        }),
      ]);
      if (models.length) this.#catalogCheckedAt = Date.now();
      if (models.length)
        this.#catalog = models.map((model) => {
          const id = model.resolvedModel ?? model.value;
          // The CLI lists models, not efforts: a Claude model keeps every level it supports.
          const known = CLAUDE_MODELS.find((candidate) => candidate.model === id);
          return {
            model: id,
            displayName: model.displayName,
            defaultReasoningEffort: known?.defaultReasoningEffort ?? "high",
            supportedReasoningEfforts:
              known?.supportedReasoningEfforts ??
              CLAUDE_EFFORTS.map((reasoningEffort) => ({ reasoningEffort })),
          };
        });
      if (models.length && cachePath) {
        await writeCachedCatalog(cachePath, this.#cli.version, this.#catalog).catch(
          () => undefined,
        );
      }
    } catch {
      /* Retain the last catalog when an older/offline CLI cannot report models. */
    } finally {
      if (timer) clearTimeout(timer);
      if (owned) {
        input.close();
        owned.close();
      }
    }
    return this.#catalog;
  }

  async #startThread(threadId: string, config: ThreadConfig, resume: boolean): Promise<void> {
    let resuming = resume;
    if (resume) {
      const canResume =
        this.#options.canResume ?? ((id: string, cwd: string) => prepareResume(id, cwd));
      resuming = await canResume(threadId, config.cwd).catch(() => true);
    }
    const canUseTool: CanUseTool = async (toolName, toolInput, context) => {
      if (toolName === "AskUserQuestion") {
        return this.#requestUserInput(threadId, toolInput, context.toolUseID || randomUUID());
      }
      // Sahkarmi's own tools check themselves where they run.
      if (toolName.startsWith("mcp__sahkarmi")) {
        return { behavior: "allow", updatedInput: toolInput };
      }
      return this.#authorizeTool(threadId, toolName, toolInput);
    };
    const mcpServers: Record<string, SdkMcpServerConfig> = {
      ...(withoutClaudeKey(claudeMcpServers(config.customMcpServers)) as Record<
        string,
        SdkMcpServerConfig
      >),
      // Sahkarmi's servers win over an owner server with the same name.
      ...this.#createSahkarmiServers(threadId, config.apiToolsDescription, config.appTools),
    };
    const input = new AsyncMessageQueue();
    const session = this.#createQuery({
      prompt: input,
      options: {
        cwd: config.cwd,
        pathToClaudeCodeExecutable: this.#cli.executable,
        ...(config.model ? { model: normalizeClaudeModel(config.model) } : {}),
        ...(config.effort ? { effort: normalizeClaudeEffort(config.effort) } : {}),
        ...(resuming ? { resume: threadId } : { sessionId: threadId }),
        systemPrompt: {
          type: "preset",
          preset: "claude_code",
          append: config.developerInstructions,
        },
        settingSources: CLAUDE_SETTING_SOURCES,
        permissionMode: "default",
        includePartialMessages: true,
        maxTurns: this.#maxTurns(),
        additionalDirectories: config.additionalDirectories,
        canUseTool,
        mcpServers,
        env: {
          ...cleanClaudeEnvironment(process.env),
          CLAUDE_AGENT_SDK_CLIENT_APP: "sahkarmi/0.1.0",
          CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS: "1",
        },
      },
    });
    const now = Date.now();
    const runtime: ThreadRuntime = {
      id: threadId,
      config,
      input,
      query: session,
      activeTurn: null,
      consume: Promise.resolve(),
      resumedUsage: resuming,
      lastUsedAt: now,
      mcpCheckedAt: now,
    };
    this.#threads.set(threadId, runtime);
    this.#parked.delete(threadId);
    runtime.consume = this.#consume(runtime);
    this.#enforceRuntimeCap(threadId);
  }

  async #startTurn(params: unknown): Promise<TurnResponse> {
    const threadId = requiredString(params, "threadId");
    const runtime = await this.#liveThread(threadId);
    const busy = () => {
      if (runtime.activeTurn) throw new Error("The Claude thread already has an active turn.");
    };
    busy();
    runtime.lastUsedAt = Date.now();
    const model = getString(params, "model");
    if (model && model !== runtime.config.model) {
      await runtime.query.setModel(normalizeClaudeModel(model));
      runtime.config.model = model;
    }
    const effort = getString(params, "effort");
    if (effort && effort !== runtime.config.effort) {
      await runtime.query.setMaxThinkingTokens(thinkingTokens(effort));
      runtime.config.effort = effort;
    }
    const ownServers = runtime.config.customMcpServers;
    if (ownServers.length > 0 && Date.now() - (runtime.mcpCheckedAt ?? 0) >= MCP_RECHECK_MS) {
      runtime.mcpCheckedAt = Date.now();
      await reconnectFailedMcpServers(
        runtime.query,
        ownServers.map((server) => server.name),
      );
    }
    busy();
    const clientId = getString(params, "clientUserMessageId");
    const turnId = clientId && isUuid(clientId) ? clientId : randomUUID();
    const text = readInputText(params);
    runtime.activeTurn = {
      id: turnId,
      text: "",
      itemId: `${turnId}:assistant`,
      segment: 0,
      segmentText: "",
      breakPending: false,
      replies: new Map(),
      toolUses: new Map(),
      steers: 0,
      input: text,
    };
    this.emit("notification", {
      method: "turn/started",
      params: { threadId, turn: { id: turnId, status: "inProgress" } },
    });
    runtime.input.push({
      type: "user",
      message: { role: "user", content: text },
      parent_tool_use_id: null,
      uuid: turnId as UUID,
      session_id: threadId,
    });
    return { turn: { id: turnId, status: "inProgress" } };
  }

  /**
   * An owner message typed while Claude works joins the running turn, as in Claude Code: Claude
   * reads it at its next step instead of the work being stopped or the message waiting.
   */
  #steerTurn(params: unknown): { turnId: string } {
    const runtime = this.#requireThread(requiredString(params, "threadId"));
    const turn = runtime.activeTurn;
    if (!turn || turn.deferred || turn.id !== getString(params, "expectedTurnId")) {
      throw new Error("The Claude turn to steer is no longer running.");
    }
    // Without idle reports the turn could end before Claude reads the message; queue it instead.
    if (!runtime.stateEvents) throw new Error("This Claude version cannot take messages mid-task.");
    const text = readInputText(params);
    if (!text) throw new Error("A steering message needs text.");
    const clientId = getString(params, "clientUserMessageId");
    turn.steers += 1;
    runtime.lastUsedAt = Date.now();
    runtime.input.push({
      type: "user",
      message: { role: "user", content: text },
      parent_tool_use_id: null,
      priority: "next",
      ...(clientId && isUuid(clientId) ? { uuid: clientId as UUID } : {}),
      session_id: runtime.id,
    });
    return { turnId: turn.id };
  }

  async #consume(runtime: ThreadRuntime): Promise<void> {
    let failure: unknown;
    try {
      for await (const message of runtime.query) {
        try {
          this.#handleMessage(runtime, message);
        } catch (error) {
          this.emit("diagnostic", `A Claude message could not be handled: ${String(error)}`);
        }
      }
      failure = new Error("Claude session stream ended unexpectedly.");
    } catch (error) {
      failure = error;
    }
    // Stopped, released, parked or replaced: nobody waits for this stream any more.
    if (!this.#running || this.#threads.get(runtime.id) !== runtime) return;
    await this.#recoverThread(runtime, failure);
  }

  /**
   * Each coworker has its own Claude process, so one that fails affects only that coworker.
   * (It used to stop the whole Claude provider: every other coworker's running turn was
   * dropped as "process exited", and three such failures blocked Claude until a restart.)
   * A turn whose saved session is gone runs again at once in a new session; anything else
   * fails the turn, and the next message opens the thread again.
   */
  async #recoverThread(runtime: ThreadRuntime, failure: unknown): Promise<void> {
    this.#threads.delete(runtime.id);
    runtime.input.close();
    runtime.query.close();
    const turn = runtime.activeTurn;
    const replay =
      isMissingSessionError(failure) && turn && !turn.text && !turn.toolUses.size && turn.input;
    if (replay) {
      try {
        await this.#startThread(runtime.id, runtime.config, false);
        const fresh = this.#requireThread(runtime.id);
        fresh.activeTurn = turn;
        fresh.input.push({
          type: "user",
          message: { role: "user", content: turn.input ?? "" },
          parent_tool_use_id: null,
          uuid: turn.id as UUID,
          session_id: runtime.id,
        });
        return;
      } catch (error) {
        failure = error;
        this.#threads.delete(runtime.id);
      }
    }
    if (turn) this.#completeTurn(runtime, "failed", failure);
    // The next message reopens it (resumed if its transcript is there, otherwise new).
    this.#parked.set(runtime.id, runtime.config);
  }

  /**
   * Usage as the SDK reports it: rate-limit windows (verified, claude.ai subscriptions) and the
   * running per-session token/cost totals from result.modelUsage (cost is an SDK estimate).
   * A resumed session's totals start from where the saved session left off, so the counter is
   * keyed by the session id and kept across restarts, like Codex thread totals.
   */
  #emitUsage(runtime: ThreadRuntime, message: SDKMessage): void {
    if (message.type === "rate_limit_event") {
      this.emit("notification", {
        method: "sahkarmi/usage",
        params: { threadId: runtime.id, limits: rateLimitWindows(message.rate_limit_info) },
      });
      return;
    }
    if (message.type !== "result") return;
    let tokens = 0;
    for (const usage of Object.values(message.modelUsage ?? {})) {
      tokens +=
        (usage.inputTokens ?? 0) +
        (usage.outputTokens ?? 0) +
        (usage.cacheReadInputTokens ?? 0) +
        (usage.cacheCreationInputTokens ?? 0);
    }
    const turn = message.usage;
    const resumed = runtime.resumedUsage;
    runtime.resumedUsage = false;
    this.emit("notification", {
      method: "sahkarmi/usage",
      params: {
        threadId: runtime.id,
        sessionKey: `thread:claude:${runtime.id}`,
        persistent: true,
        resumed,
        tokens,
        // This turn's main-loop calls only: used when a resumed total cannot be split.
        turnTokens: turn
          ? (turn.input_tokens ?? 0) +
            (turn.output_tokens ?? 0) +
            (turn.cache_read_input_tokens ?? 0) +
            (turn.cache_creation_input_tokens ?? 0)
          : null,
        costUsd: typeof message.total_cost_usd === "number" ? message.total_cost_usd : null,
      },
    });
  }

  /**
   * The claude.ai plan windows behind /usage, read without sending a prompt. The SDK marks this
   * call experimental, so any failure just means "no fresh reading" (null).
   */
  async #readPlanLimits(): Promise<ClaudePlanLimit[] | null> {
    const runtime = this.#threads.values().next().value as ThreadRuntime | undefined;
    let owned: Query | null = null;
    const input = new AsyncMessageQueue();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      let session = runtime?.query;
      if (!session) {
        // No chat is open yet: a short-lived session reads the plan without sending a prompt.
        owned = this.#createQuery({
          prompt: input,
          options: {
            cwd: process.cwd(),
            pathToClaudeCodeExecutable: this.#cli.executable,
            permissionMode: "dontAsk",
            tools: [],
            mcpServers: {},
            settingSources: [],
            persistSession: false,
            env: cleanClaudeEnvironment(process.env),
          },
        });
        session = owned;
      }
      const read = session.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET;
      if (typeof read !== "function") return null;
      const usage = await Promise.race([
        read.call(session),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), PLAN_USAGE_TIMEOUT_MS);
        }),
      ]);
      return usage ? planUsageWindows(usage) : null;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
      if (owned) {
        input.close();
        owned.close();
      }
    }
  }

  #handleMessage(runtime: ThreadRuntime, message: SDKMessage): void {
    if (message.type === "rate_limit_event" || message.type === "result") {
      this.#emitUsage(runtime, message);
    }
    const raw = message as unknown as Record<string, unknown>;
    const turn = runtime.activeTurn;
    const fromSubagent = raw.parent_tool_use_id !== null && raw.parent_tool_use_id !== undefined;

    if (raw.type === "system") {
      if (raw.subtype === "session_state_changed") {
        runtime.stateEvents = true;
        if (raw.state === "idle" && turn?.deferred) {
          this.#completeTurn(runtime, turn.deferred.status, turn.deferred.error);
        }
      } else if (raw.subtype === "api_retry") {
        this.emit("notification", {
          method: "sahkarmi/retrying",
          params: {
            threadId: runtime.id,
            attempt: raw.attempt,
            maxRetries: raw.max_retries,
            delayMs: raw.retry_delay_ms,
          },
        });
      }
      return;
    }

    if (raw.type === "stream_event") {
      if (fromSubagent) return;
      const event = raw.event;
      const delta = isRecord(event) && event.type === "content_block_delta" ? event.delta : null;
      if (isRecord(delta) && delta.type === "text_delta" && typeof delta.text === "string") {
        this.#appendDelta(runtime, delta.text);
      }
      return;
    }

    if (raw.type === "user") {
      if (fromSubagent || !turn) return;
      for (const result of toolResultBlocks(raw.message)) {
        const use = turn.toolUses.get(result.toolUseId);
        if (!use) continue;
        this.#emitToolItem(runtime, turn.id, result.toolUseId, use, true, {
          text: result.text,
          isError: result.isError,
        });
      }
      return;
    }

    if (raw.type === "assistant") {
      if (fromSubagent || !turn) return;
      for (const block of toolUseBlocks(raw.message)) {
        if (turn.toolUses.has(block.id)) continue;
        const use = { name: block.name, input: block.input };
        turn.toolUses.set(block.id, use);
        turn.breakPending = true;
        this.#emitToolItem(runtime, turn.id, block.id, use, false, null);
      }
      const text = messageText(raw.message);
      if (text) {
        turn.replies.set(typeof raw.uuid === "string" ? raw.uuid : randomUUID(), text);
        this.#catchUpReplies(runtime, turn);
      }
      return;
    }

    if (raw.type !== "result" || !turn) return;

    if (!this.#catchUpReplies(runtime, turn)) {
      const replies = [...turn.replies.values()].join("");
      if (replies && turn.segment === 0) {
        // The streamed text and the replies disagree: the replies are what Claude said.
        turn.text = replies;
        turn.segmentText = replies;
      } else if (
        !turn.text &&
        raw.subtype === "success" &&
        typeof raw.result === "string" &&
        raw.result
      ) {
        this.#appendDelta(runtime, raw.result);
      }
    }

    const errors = Array.isArray(raw.errors) ? raw.errors.map((entry) => String(entry)) : [];
    const aborted =
      raw.terminal_reason === "aborted_streaming" ||
      raw.terminal_reason === "aborted_tools" ||
      errors.some((entry) => /interrupt|abort/i.test(entry));
    const status: TurnStatus = aborted
      ? "interrupted"
      : raw.subtype === "success"
        ? "completed"
        : "failed";
    const error =
      raw.subtype === "error_max_turns"
        ? `Stopped after ${this.#maxTurns()} steps in one turn, so a loop cannot run forever. Ask the coworker to continue if the work is not finished, or raise "Most steps in one Claude turn" in Settings > Features.`
        : errors.length > 0
          ? errors.join("\n")
          : null;

    if (status === "completed" && !turn.autoContinued && turn.steers === 0) {
      const open = unfinishedSteps(runtime.tasks, turn.touchedTasks);
      if (open.length > 0) {
        turn.autoContinued = true;
        turn.breakPending = true;
        runtime.lastUsedAt = Date.now();
        runtime.input.push({
          type: "user",
          message: { role: "user", content: autoContinueText(open) },
          parent_tool_use_id: null,
          uuid: randomUUID(),
          session_id: runtime.id,
        });
        return;
      }
    }

    if (turn.steers > 0 && runtime.stateEvents && status !== "interrupted") {
      if (turn.deferred) clearTimeout(turn.deferred.timer);
      const timer = setTimeout(() => {
        const held = turn.deferred;
        if (runtime.activeTurn === turn && held)
          this.#completeTurn(runtime, held.status, held.error);
      }, STEER_IDLE_WAIT_MS);
      timer.unref?.();
      turn.deferred = { status, error, timer };
      return;
    }

    this.#completeTurn(runtime, status, error);
  }

  /**
   * Appends whatever the full assistant replies hold beyond the text streamed so far. False when
   * the replies do not continue the streamed text (or there are none).
   */
  #catchUpReplies(runtime: ThreadRuntime, turn: ActiveTurn): boolean {
    const replies = [...turn.replies.values()].join("");
    if (replies.length === 0 || !replies.startsWith(turn.text)) return false;
    this.#appendDelta(runtime, replies.slice(turn.text.length));
    return true;
  }

  #emitToolItem(
    runtime: ThreadRuntime,
    turnId: string,
    id: string,
    use: { name: string; input: unknown },
    completed: boolean,
    result: { text: string; isError: boolean } | null,
  ): void {
    // Claude keeps its task list in TodoWrite (older CLIs) or TaskCreate / TaskUpdate (newer
    // ones): either is shown as the turn's live plan, like Codex's.
    const todos = use.name === "TodoWrite" && isRecord(use.input) ? use.input.todos : null;
    if (!completed && Array.isArray(todos)) {
      this.#emitPlan(
        runtime,
        turnId,
        todos.filter(isRecord).map((todo) => ({
          step: typeof todo.content === "string" ? todo.content : "",
          status: typeof todo.status === "string" ? todo.status : "pending",
        })),
      );
    } else if (this.#trackTask(runtime, use, completed, result)) {
      this.#emitPlan(
        runtime,
        turnId,
        [...(runtime.tasks?.values() ?? [])].map((task) => ({
          step: task.text,
          status: task.status,
        })),
      );
    }
    this.emit("notification", {
      method: completed ? "item/completed" : "item/started",
      params: {
        threadId: runtime.id,
        turnId,
        item: {
          id: `tool:${id}`,
          type: "toolUse",
          tool: use.name,
          arguments: use.input,
          status: completed ? (result?.isError ? "failed" : "completed") : "inProgress",
          output: result?.text ?? null,
        },
      },
    });
  }

  /** Updates the thread's TaskCreate / TaskUpdate list; true when it changed. */
  #trackTask(
    runtime: ThreadRuntime,
    use: { name: string; input: unknown },
    completed: boolean,
    result: { text: string; isError: boolean } | null,
  ): boolean {
    const input = isRecord(use.input) ? use.input : {};
    if (use.name === "TaskCreate" && completed && result && !result.isError) {
      // The id only arrives in the result: "Task #3 created successfully: …".
      const id = /#(\d+)/.exec(result.text)?.[1];
      const text = typeof input.subject === "string" ? input.subject.trim() : "";
      if (!id || !text) return false;
      runtime.tasks ??= new Map();
      runtime.tasks.set(id, { text, status: "pending" });
      noteTouchedTask(runtime.activeTurn, id);
      return true;
    }
    if (use.name === "TaskUpdate" && !completed) {
      const id = typeof input.taskId === "string" ? input.taskId.replace(/^#/, "") : null;
      const task = id ? runtime.tasks?.get(id) : undefined;
      if (!id || !task) return false;
      noteTouchedTask(runtime.activeTurn, id);
      if (input.status === "deleted") runtime.tasks?.delete(id);
      else {
        if (typeof input.status === "string") task.status = input.status;
        if (typeof input.subject === "string" && input.subject.trim()) {
          task.text = input.subject.trim();
        }
      }
      return true;
    }
    return false;
  }

  #emitPlan(
    runtime: ThreadRuntime,
    turnId: string,
    plan: Array<{ step: string; status: string }>,
  ): void {
    this.emit("notification", {
      method: "turn/plan/updated",
      params: { threadId: runtime.id, turnId, explanation: null, plan },
    });
  }

  #appendDelta(runtime: ThreadRuntime, delta: string): void {
    const turn = runtime.activeTurn;
    if (!turn || !delta) return;
    if (turn.breakPending && turn.segmentText) {
      this.#completeTextItem(runtime, turn);
      turn.segment += 1;
      turn.itemId = `${turn.id}:assistant:${turn.segment}`;
      turn.segmentText = "";
    }
    turn.breakPending = false;
    turn.text += delta;
    turn.segmentText += delta;
    this.emit("notification", {
      method: "item/agentMessage/delta",
      params: { threadId: runtime.id, turnId: turn.id, itemId: turn.itemId, delta },
    });
  }

  #completeTextItem(runtime: ThreadRuntime, turn: ActiveTurn): void {
    this.emit("notification", {
      method: "item/completed",
      params: {
        threadId: runtime.id,
        turnId: turn.id,
        item: { id: turn.itemId, type: "agentMessage", text: turn.segmentText },
      },
    });
  }

  #completeTurn(runtime: ThreadRuntime, status: TurnStatus, error: unknown): void {
    const turn = runtime.activeTurn;
    if (!turn) return;
    if (turn.deferred) clearTimeout(turn.deferred.timer);
    this.#completeTextItem(runtime, turn);
    if (status === "failed" && error) {
      this.emit("notification", {
        method: "error",
        params: { threadId: runtime.id, turnId: turn.id, message: String(error) },
      });
    }
    this.emit("notification", {
      method: "turn/completed",
      params: { threadId: runtime.id, turn: { id: turn.id, status } },
    });
    runtime.activeTurn = null;
    runtime.lastUsedAt = Date.now();
  }

  async #readThread(threadId: string): Promise<ThreadResponse> {
    // A running turn changes the transcript all the time: always read it fresh.
    if (this.#threads.get(threadId)?.activeTurn) return this.#parseThread(threadId);
    const stamp = await transcriptStamp(threadId).catch(() => null);
    const cached = this.#threadReads.get(threadId);
    if (stamp && cached?.stamp === stamp) return structuredClone(cached.response);
    const response = await this.#parseThread(threadId);
    if (stamp) {
      this.#threadReads.delete(threadId);
      this.#threadReads.set(threadId, { stamp, response: structuredClone(response) });
      for (const key of this.#threadReads.keys()) {
        if (this.#threadReads.size <= THREAD_READ_CACHE_SIZE) break;
        this.#threadReads.delete(key);
      }
    }
    return response;
  }

  async #parseThread(threadId: string): Promise<ThreadResponse> {
    const dir = this.#threads.get(threadId)?.config.cwd ?? this.#parked.get(threadId)?.cwd;
    const [messages, lines] = await Promise.all([
      getSessionMessages(threadId, dir ? { dir } : {}),
      readTranscriptLines(threadId),
    ]);
    const turns: TurnRecord[] = [];
    // A step whose result never came was cut off: it stays "failed".
    const steps = new Map<string, ThreadItem>();
    for (const entry of messages) {
      if (entry.parent_tool_use_id) continue;
      for (const result of toolResultBlocks(entry.message)) {
        const step = steps.get(result.toolUseId);
        if (!step) continue;
        step.status = result.isError ? "failed" : "completed";
        step.output = result.text || null;
      }
      const text = messageText(entry.message);
      // The steps are part of the chat too: without them a chat read again shows only words.
      const used = entry.type === "assistant" ? toolUseBlocks(entry.message) : [];
      if (!text && !used.length) continue;
      const line = lines.get(entry.uuid);
      const last = turns.at(-1);
      const startedAt = typeof line?.time === "number" ? line.time / 1_000 : last?.startedAt;
      if (entry.type === "user") {
        const reminder = text.startsWith(AUTO_CONTINUE_NOTE);
        // Sahkarmi's own reminder: Claude's replies stay in the turn it continues.
        if (reminder && last) continue;
        const notOwner = reminder || line?.internal === true || isInterruptMarker(text);
        const items: ThreadItem[] = notOwner
          ? []
          : [
              {
                id: entry.uuid,
                type: "userMessage",
                clientId: entry.uuid,
                content: [{ type: "text", text }],
              },
            ];
        turns.push({ id: entry.uuid, status: "completed", startedAt, items });
      } else if (entry.type === "assistant") {
        const items: ThreadItem[] = text ? [{ id: entry.uuid, type: "agentMessage", text }] : [];
        for (const use of used) {
          // The same id as while it ran, so a step shown live is not shown twice.
          const step: ThreadItem = {
            id: `tool:${use.id}`,
            type: "toolUse",
            tool: use.name,
            arguments: use.input,
            status: "failed",
            output: null,
          };
          steps.set(use.id, step);
          items.push(step);
        }
        if (last) last.items?.push(...items);
        else turns.push({ id: entry.uuid, status: "completed", startedAt, items });
      }
    }
    return { thread: { id: threadId, turns } };
  }

  #createSahkarmiServers(
    threadId: string,
    apiToolsDescription: string | null = null,
    appTools: AppTool[] = [],
  ): Record<string, SdkMcpServerConfig> {
    const bridge: ToolBridge = (namespace, name, args) =>
      this.#callDynamicTool(threadId, namespace, name, args);
    return {
      ...sahkarmiCoreServers(bridge),
      ...desktopSdkServers(bridge),
      ...(apiToolsDescription ? apiSdkServer(bridge, apiToolsDescription) : {}),
      ...(appTools.length > 0 ? appsSdkServer(bridge, appTools) : {}),
    };
  }

  async #callDynamicTool(
    threadId: string,
    namespace: string,
    name: string,
    args: unknown,
  ): Promise<CallToolResult> {
    const runtime = this.#requireThread(threadId);
    const answer = await this.#callServerRequest("item/tool/call", {
      threadId,
      turnId: runtime.activeTurn?.id ?? randomUUID(),
      callId: randomUUID(),
      namespace,
      tool: name,
      arguments: args,
    });
    if (!isRecord(answer)) return { content: [{ type: "text", text: String(answer) }] };
    const items = Array.isArray(answer.contentItems) ? answer.contentItems : [];
    return { content: items.flatMap(dynamicContent), isError: answer.success === false };
  }

  async #requestUserInput(
    threadId: string,
    toolInput: Record<string, unknown>,
    toolUseId: string,
  ): Promise<PermissionResult> {
    const runtime = this.#requireThread(threadId);
    const asked = Array.isArray(toolInput.questions) ? toolInput.questions.filter(isRecord) : [];
    const questions = asked.map((entry, index) => ({
      id: `question-${index}`,
      header: typeof entry.header === "string" ? entry.header : "Question",
      question:
        typeof entry.question === "string" ? entry.question : "Claude needs more information.",
      options: Array.isArray(entry.options) ? entry.options : undefined,
    }));
    const reply = await this.#callServerRequest("item/tool/requestUserInput", {
      threadId,
      turnId: runtime.activeTurn?.id ?? randomUUID(),
      itemId: toolUseId,
      questions,
    });
    const given = isRecord(reply) && isRecord(reply.answers) ? reply.answers : {};
    const answers: Record<string, string> = {};
    for (const question of questions) {
      const entry = given[question.id];
      const picked = isRecord(entry) && Array.isArray(entry.answers) ? entry.answers : [];
      answers[question.question] = picked
        .filter((value): value is string => typeof value === "string")
        .join(", ");
    }
    return { behavior: "allow", updatedInput: { questions: toolInput.questions, answers } };
  }

  async #authorizeTool(
    threadId: string,
    toolName: string,
    toolInput: Record<string, unknown>,
  ): Promise<PermissionResult> {
    try {
      const verdict = await this.#callServerRequest("sahkarmi/permission", {
        threadId,
        source: "claude",
        toolName,
        input: toolInput,
      });
      if (isRecord(verdict) && verdict.allowed === true) {
        return { behavior: "allow", updatedInput: toolInput };
      }
      const reason = isRecord(verdict) && typeof verdict.reason === "string" ? verdict.reason : "";
      return { behavior: "deny", message: reason || "Blocked by the owner's permission settings." };
    } catch (error) {
      return { behavior: "deny", message: `Permission check failed: ${String(error)}` };
    }
  }

  #callServerRequest(method: string, params: unknown): Promise<unknown> {
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      this.#pendingServerRequests.set(id, {
        resolve,
        reject,
        threadId: getString(params, "threadId"),
      });
      this.emit("request", { id, method, params });
    });
  }

  #requireThread(threadId: string): ThreadRuntime {
    const runtime = this.#threads.get(threadId);
    if (!runtime) throw new Error(`Unknown Claude thread: ${threadId}`);
    return runtime;
  }
}

const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"];

interface ClaudeModelEntry {
  model: string;
  displayName: string;
  defaultReasoningEffort: string;
  supportedReasoningEfforts: Array<{ reasoningEffort: string }>;
}

/** The models offered when the CLI cannot list its own. */
const CLAUDE_MODELS: ClaudeModelEntry[] = [
  ["claude-fable-5", "Claude Fable 5"],
  ["claude-opus-5", "Claude Opus 5"],
  ["claude-sonnet-5", "Claude Sonnet 5"],
].map(([model = "", displayName = ""]) => ({
  model,
  displayName,
  defaultReasoningEffort: "high",
  supportedReasoningEfforts: CLAUDE_EFFORTS.map((reasoningEffort) => ({ reasoningEffort })),
}));

/** How many saved-chat reads are kept for unchanged transcripts. */
const THREAD_READ_CACHE_SIZE = 20;

/**
 * Windows from a rate_limit_event. Claude sends utilization as a fraction (0.76 = 76 %) and,
 * besides the window that triggered the event, every window in `unifiedWindows`.
 */
export function rateLimitWindows(info: unknown): ClaudePlanLimit[] {
  if (!isRecord(info)) return [];
  const windows = new Map<string, ClaudePlanLimit>();
  const add = (id: string, value: unknown) => {
    if (!isRecord(value)) return;
    const utilization = typeof value.utilization === "number" ? value.utilization : null;
    windows.set(id, {
      id,
      label: null,
      usedPercent: utilization === null ? null : Math.round(utilization * 1_000) / 10,
      resetsAt:
        typeof value.resetsAt === "number" ? new Date(value.resetsAt * 1_000).toISOString() : null,
      status: limitStatus(value.status),
    });
  };
  if (isRecord(info.unifiedWindows)) {
    for (const [id, window] of Object.entries(info.unifiedWindows)) add(id, window);
  }
  add(typeof info.rateLimitType === "string" ? info.rateLimitType : "current", info);
  return [...windows.values()];
}

/** Windows from the SDK's /usage data (utilization already 0–100). */
export function planUsageWindows(usage: unknown): ClaudePlanLimit[] | null {
  const limits = isRecord(usage) && isRecord(usage.rate_limits) ? usage.rate_limits : null;
  if (!limits) return null;
  const windows: ClaudePlanLimit[] = [];
  const add = (id: string, label: string | null, value: unknown) => {
    if (!isRecord(value) || typeof value.utilization !== "number") return;
    const percent = value.utilization;
    windows.push({
      id,
      label,
      usedPercent: percent,
      resetsAt: typeof value.resets_at === "string" ? value.resets_at : null,
      // Claude itself warns from 75 % of a window (surpassedThreshold 0.75).
      status: percent >= 100 ? "limited" : percent >= 75 ? "warning" : "ok",
    });
  };
  for (const id of ["five_hour", "seven_day", "seven_day_opus", "seven_day_sonnet"])
    add(id, null, limits[id]);
  if (Array.isArray(limits.model_scoped)) {
    for (const scoped of limits.model_scoped) {
      const name = isRecord(scoped) ? getString(scoped, "display_name") : null;
      if (name) add(`model:${name.toLowerCase()}`, `Weekly (${name})`, scoped);
    }
  }
  return windows;
}

function limitStatus(status: unknown): ClaudePlanLimit["status"] {
  return status === "rejected"
    ? "limited"
    : status === "allowed_warning"
      ? "warning"
      : status === "allowed"
        ? "ok"
        : "unknown";
}

function readThreadConfig(params: unknown): ThreadConfig {
  const cwd = requiredString(params, "cwd");
  const roots =
    isRecord(params) && Array.isArray(params.runtimeWorkspaceRoots)
      ? params.runtimeWorkspaceRoots.filter((root): root is string => typeof root === "string")
      : [];
  const model = getString(params, "model");
  const effort = getString(params, "effort");
  return {
    cwd,
    ...(model !== null ? { model } : {}),
    ...(effort !== null ? { effort } : {}),
    developerInstructions: getString(params, "developerInstructions") ?? "",
    additionalDirectories: [...new Set([cwd, ...roots])],
    customMcpServers: readCustomMcpServers(params),
    apiToolsDescription: readApiToolsDescription(params),
    appTools: readAppTools(params),
  };
}

/** The Composio namespace of the chat's dynamic tools (the same list a Codex coworker gets). */
function readAppTools(params: unknown): AppTool[] {
  const tools = isRecord(params) && Array.isArray(params.dynamicTools) ? params.dynamicTools : [];
  const entry = tools.find(
    (tool) => isRecord(tool) && tool.type === "namespace" && tool.name === "composio",
  );
  if (!isRecord(entry) || !Array.isArray(entry.tools)) return [];
  return entry.tools.filter(isRecord).flatMap((tool) =>
    typeof tool.name === "string"
      ? [
          {
            name: tool.name,
            description: typeof tool.description === "string" ? tool.description : "",
            inputSchema: tool.inputSchema ?? { type: "object" },
          },
        ]
      : [],
  );
}

function readApiToolsDescription(params: unknown): string | null {
  const tools = isRecord(params) && Array.isArray(params.dynamicTools) ? params.dynamicTools : [];
  const entry = tools.find(
    (tool) => isRecord(tool) && tool.type === "namespace" && tool.name === API_TOOL_NAMESPACE,
  );
  return isRecord(entry) && typeof entry.description === "string" ? entry.description : null;
}

function requiredString(params: unknown, key: string): string {
  const value = getString(params, key);
  if (!value) throw new Error(`${key} is required.`);
  return value;
}

function readInputText(params: unknown): string {
  const input = isRecord(params) && Array.isArray(params.input) ? params.input : [];
  return textOfBlocks(input);
}

/** The `text` of every text block, one per line. */
function textOfBlocks(blocks: unknown[]): string {
  return blocks
    .filter(isRecord)
    .flatMap((block) =>
      block.type === "text" && typeof block.text === "string" ? [block.text] : [],
    )
    .join("\n");
}

function messageText(message: unknown): string {
  if (!isRecord(message)) return "";
  if (typeof message.content === "string") return message.content;
  return Array.isArray(message.content) ? textOfBlocks(message.content) : "";
}

function toolUseBlocks(message: unknown): Array<{ id: string; name: string; input: unknown }> {
  if (!isRecord(message) || !Array.isArray(message.content)) return [];
  return message.content
    .filter(isRecord)
    .filter(
      (block) =>
        (block.type === "tool_use" || block.type === "server_tool_use") &&
        typeof block.id === "string" &&
        typeof block.name === "string",
    )
    .map((block) => ({ id: block.id as string, name: block.name as string, input: block.input }));
}

function toolResultBlocks(
  message: unknown,
): Array<{ toolUseId: string; text: string; isError: boolean }> {
  if (!isRecord(message) || !Array.isArray(message.content)) return [];
  return message.content
    .filter(isRecord)
    .filter((block) => block.type === "tool_result" && typeof block.tool_use_id === "string")
    .map((block) => ({
      toolUseId: block.tool_use_id as string,
      text:
        typeof block.content === "string"
          ? block.content
          : Array.isArray(block.content)
            ? block.content
                .filter(isRecord)
                .map((part) => (typeof part.text === "string" ? part.text : ""))
                .filter(Boolean)
                .join("\n")
            : "",
      isError: block.is_error === true,
    }));
}

function dynamicContent(item: unknown): CallToolResult["content"] {
  if (!isRecord(item)) return [];
  if (item.type === "inputText" && typeof item.text === "string") {
    return [{ type: "text", text: item.text }];
  }
  if (item.type === "inputImage" && typeof item.imageUrl === "string") {
    const parts = /^data:([^;,]+);base64,(.*)$/s.exec(item.imageUrl);
    if (parts?.[1] && parts[2] !== undefined) {
      return [{ type: "image", mimeType: parts[1], data: parts[2] }];
    }
  }
  return [];
}

function normalizeClaudeModel(model: string): string {
  return modelWireId(model as AgentModelId);
}

type ClaudeEffort = "low" | "medium" | "high" | "xhigh" | "max";

export function normalizeClaudeEffort(effort: string): ClaudeEffort {
  switch (effort) {
    case "none":
    case "minimal":
      return "low";
    case "ultra":
      return "max";
    case "low":
    case "medium":
    case "high":
    case "xhigh":
    case "max":
      return effort;
    default:
      return "high";
  }
}

const THINKING_BUDGETS = new Map<string, number>([
  ["none", 1_024],
  ["minimal", 1_024],
  ["low", 2_000],
  ["medium", 8_000],
  ["high", 16_000],
  ["xhigh", 32_000],
  ["max", 64_000],
  ["ultra", 64_000],
]);

/** Thinking-token budget for an app effort level (16,000 when the level is unknown). */
export function thinkingTokens(effort: string): number {
  return THINKING_BUDGETS.get(effort) ?? 16_000;
}

/** Filesystem settings a coworker's Claude loads: the user's only, never the workspace's. */
export const CLAUDE_SETTING_SOURCES: Array<"user" | "project" | "local"> = ["user"];

/** How long a steered turn waits for Claude's idle report before it is closed anyway. */
const STEER_IDLE_WAIT_MS = 90_000;

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string): boolean {
  return UUID_SHAPE.test(value);
}

/**
 * Sahkarmi started from inside a Claude Code session inherits that session's variables, which
 * make a coworker's Claude think it is nested in it. Its own login settings are kept.
 */
export function cleanClaudeEnvironment(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  // Claude gets its own key only: the other providers' keys stay out of its shell and tools.
  return Object.fromEntries(
    Object.entries(envForProvider("claude", env)).filter(
      ([name]) =>
        name !== "CLAUDECODE" &&
        name !== "CLAUDE_CODE_ENTRYPOINT" &&
        !name.startsWith("CLAUDE_CODE_SSE"),
    ),
  );
}

/** The owner's stdio MCP servers would inherit Claude's key from its environment; hide it. */
function withoutClaudeKey(
  servers: Record<string, Record<string, unknown>>,
): Record<string, Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(servers).map(([name, server]) => [
      name,
      server.type === "stdio"
        ? {
            ...server,
            env: hideInheritedKeys((server.env ?? {}) as Record<string, string>, "claude"),
          }
        : server,
    ]),
  );
}

function messageOfError(error: unknown): string {
  const detail = error as { message?: unknown; stderr?: unknown; code?: unknown; killed?: unknown };
  const stderr = typeof detail?.stderr === "string" ? detail.stderr.trim().slice(-400) : "";
  const base = typeof detail?.message === "string" ? detail.message : String(error);
  return [base.split("\n")[0], detail?.killed ? "(timed out)" : "", stderr]
    .filter(Boolean)
    .join(" ");
}

/**
 * The owner's connected apps for a Claude coworker. Composio gives hundreds of tools with their
 * own JSON schemas, so Claude gets two: find the right tool, then run it. Every run goes through
 * the same Composio safety check and approval as a Codex coworker's call.
 */
function appsSdkServer(
  call: (namespace: string, name: string, args: unknown) => Promise<CallToolResult>,
  appTools: AppTool[],
) {
  const known = new Map(appTools.map((tool) => [tool.name.toLowerCase(), tool]));
  const apps = [
    ...new Set(appTools.map((tool) => /^\[([^\]]+)\]/.exec(tool.description)?.[1] ?? "")),
  ].filter(Boolean);
  const text = (value: string): CallToolResult => ({ content: [{ type: "text", text: value }] });
  return {
    sahkarmi_apps: createSdkMcpServer({
      name: "sahkarmi_apps",
      version: "0.1.0",
      instructions: `The owner's connected apps: ${apps.join(", ")}. Find a tool with list_app_tools, then call run_app_tool.`,
      tools: [
        tool(
          "list_app_tools",
          `Search the tools of the owner's connected apps (${apps.join(", ")}) and get each tool's name and input schema. Reading is immediate; anything that sends, creates, changes or deletes pauses for the owner's approval.`,
          { search: z.string().max(200).optional() },
          (args) => {
            const words = (args.search ?? "").toLowerCase().split(/\s+/).filter(Boolean);
            const found = appTools
              .filter((tool) => {
                const hay = `${tool.name} ${tool.description}`.toLowerCase();
                return words.every((word) => hay.includes(word));
              })
              .slice(0, 25);
            if (found.length === 0) {
              return Promise.resolve(
                text(`No app tool matches. Connected apps: ${apps.join(", ") || "none"}.`),
              );
            }
            return Promise.resolve(
              text(
                JSON.stringify(
                  found.map((tool) => ({
                    name: tool.name,
                    description: tool.description,
                    inputSchema: tool.inputSchema,
                  })),
                ),
              ),
            );
          },
        ),
        tool(
          "run_app_tool",
          "Run one tool of the owner's connected apps by its name from list_app_tools. When it pauses for approval, the owner's approval arrives as a message; then call it again with the same arguments and the approval_id.",
          {
            tool: z.string().min(1).max(200),
            arguments: z.record(z.string(), z.unknown()).optional(),
            approval_id: z.string().max(120).optional(),
          },
          (args) => {
            if (!known.has(args.tool.toLowerCase())) {
              return Promise.resolve({
                ...text(
                  `Unknown app tool "${args.tool}". Find the exact name with list_app_tools.`,
                ),
                isError: true,
              });
            }
            return call("composio", args.tool.toLowerCase(), {
              ...(args.arguments ?? {}),
              ...(args.approval_id ? { approval_id: args.approval_id } : {}),
            });
          },
        ),
      ],
    }),
  };
}

/** The owner's connected web APIs, for a Claude coworker that may use at least one. */
function apiSdkServer(
  call: (namespace: string, name: string, args: unknown) => Promise<CallToolResult>,
  description: string,
) {
  return {
    [API_TOOL_NAMESPACE]: createSdkMcpServer({
      name: API_TOOL_NAMESPACE,
      version: "0.1.0",
      instructions: description,
      tools: [
        tool(
          "list_apis",
          `${LIST_APIS_DESCRIPTION} ${description}`,
          { search: z.string().max(200).optional() },
          (args) => call(API_TOOL_NAMESPACE, "list_apis", args),
        ),
        tool(
          "call_api",
          CALL_API_DESCRIPTION,
          {
            api: z.string().min(1).max(120),
            operation: z.string().max(120).optional(),
            method: z.enum(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]).optional(),
            path: z.string().max(2_000).optional(),
            params: z.record(z.string(), z.unknown()).optional(),
            body: z.unknown().optional(),
            approval_id: z.string().max(120).optional(),
          },
          (args) => call(API_TOOL_NAMESPACE, "call_api", args),
        ),
      ],
    }),
  };
}
