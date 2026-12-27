import { type ChildProcessWithoutNullStreams, execFile, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync } from "node:fs";
import { appendFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { basename, dirname, extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { type AgentModelId, isReasoningEffort, modelWireId } from "../shared/ipc";
import { acpTurnTokens } from "./acp-turn-usage";
import type { AgentProvider } from "./agent-client";
import { inlineImage } from "./attachment-text";
import { engineStarted } from "./engine-guard";
import { refreshFreshPathSoon, withFreshPath } from "./mcp/windows-env";
import { acpMcpServers, readCustomMcpServers } from "./mcp-servers";
import { readMemory } from "./memory-pressure";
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
} from "./protocol";
import { envForProvider, hideInheritedKeys } from "./secret-store";
import { bridgedToolServer, toolBridgeProgram } from "./tool-bridge";

/**
 * Agent Client Protocol (https://agentclientprotocol.com) adapter.
 *
 * Drives any ACP agent — OpenCode (`opencode acp`) and Google Antigravity (`agy_acp_server`) — and
 * translates it into the App Server notifications AgentService already understands, exactly like
 * the Claude adapter does. Sahkarmi's own tools (browser, approvals, coworker messages) reach the
 * agent through a loopback-only MCP server with an unguessable per-session URL.
 */

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string];
}

export interface AcpModelOption {
  value: string;
  name: string;
}

export interface AcpAgentConfig {
  provider: Exclude<AgentProvider, "codex" | "claude">;
  label: string;
  executable: string;
  args: string[];
  /** Folder for Sahkarmi's own per-session transcripts (ACP has no history read API). */
  transcriptDir: string;
  models: Array<{ model: AgentModelId; displayName: string }>;
  /** How the agent says who is signed in; see accountFromSession for agents with no such call. */
  readAccount?: () => Promise<AccountReadResult>;
  /**
   * The agent has no account call: it counts as signed in when it agrees to open a session
   * (agents answer "authentication required" otherwise).
   */
  accountFromSession?: boolean;
  /** Optional authentication hook (e.g. for Antigravity ACP server when session/new requires auth). */
  authenticate?: () => Promise<void>;
  /**
   * Maps a Sahkarmi model id to one of the agent's model values, or null to keep its default.
   * `exhausted` lists values whose free usage limit was hit recently (see #failSilentTurn).
   */
  modelValue: (
    model: AgentModelId,
    options: AcpModelOption[],
    exhausted: ReadonlySet<string>,
  ) => string | null;
  /** The agent's free models in preference order; a used-up one is skipped for an hour. */
  freeModels?: (options: AcpModelOption[]) => string[];
  /**
   * Asks the provider's server directly whether its free allowance is used up. Run when a free
   * model has been quiet for FREE_LIMIT_PROBE_MS, so the owner hears why in seconds instead of
   * waiting out the silence watch once per free model.
   */
  probeFreeLimit?: (modelValue: string) => Promise<boolean>;
  /** Extra environment for the agent process (merged over the app's environment). */
  env?: Record<string, string>;
  /** How long model discovery (a throwaway session/new) may take; Google's server needs longer. */
  modelListTimeoutMs?: number;
  /**
   * Read the model list once per server process (or from a session already open) instead of
   * opening a throwaway session on every refresh. For agents whose sessions are expensive and
   * cannot be closed (Google's server keeps a helper process per session until it stops).
   */
  reuseModelCatalog?: boolean;
}

interface ActiveTurn {
  /** The model echoed its tool call as text; deltas are held back and the final text cleaned. */
  leakedToolCall?: boolean;
  /** How much of the shown text (stripPrivateNotes(text)) has gone to the chat so far. */
  shownLength?: number;
  /** A tool ran since the last text; the next text starts a new paragraph, not mid-sentence. */
  textBreakPending?: boolean;
  /** Fires when the agent has sent nothing at all for SILENT_TURN_MS (see #armSilenceWatch). */
  silenceTimer?: ReturnType<typeof setTimeout>;
  /** The program wrote that it gave this run up: when, and why. */
  givenUp?: { at: number; cause: string; dropped: boolean; unsure?: boolean };
  /** The last fault the AI's service named while only this turn was at work. */
  runCause?: string;
  /** The last allowed step of which nothing was heard since: no result, no word after it. */
  allowedStep?: string;
  /** Silence windows waited out because memory was low (A13 point 8). */
  memoryWaits?: number;
  /** Fires FREE_LIMIT_PROBE_MS into a quiet free-model turn (see probeFreeLimit). */
  probeTimer?: ReturnType<typeof setTimeout>;
  /** Sahkarmi cancelled this turn itself; the agent may still stream a late answer. */
  cancelledBySahkarmi?: boolean;
  /** An owner MCP server of this session failed to load during the turn (its name). */
  mcpFailed?: string;
  id: string;
  itemId: string;
  text: string;
  thought: string;
  userText: string;
  tools: Map<string, ThreadItem>;
  /** A step done under another number than it was asked for: its number, and the asked one. */
  askedAs?: Map<string, string>;
}

/** Tools of the owner a chat works without: they failed, or this AI cannot take that kind. */
interface ToolsLeft {
  why: "failed" | "web";
  names: string[];
}

interface AcpSession {
  threadId: string;
  acpSessionId: string;
  /** Said once in the coworker's chat at its next turn (e.g. an MCP server that was left out). */
  pendingNotice?: string | null;
  /** Tools of the owner this chat works without, still to be said in it. */
  toolsLeft?: ToolsLeft[];
  /** The owner's servers as they were given, to see a change. */
  ownerKey?: string;
  /** What was said lately, for a new session that takes over this chat. */
  carry?: string | null;
  /** Sahkarmi's own tool server and the owner's servers this session was opened with. */
  ownServers?: unknown[];
  ownerServers?: unknown[];
  /** An owner server broke a turn: reload the session without it before the next one. */
  reloadWithoutBroken?: boolean;
  /** Closed in the agent to give its memory back; loaded again before the next turn. */
  asleep?: boolean;
  cwd: string;
  instructions: string;
  instructionsSent: boolean;
  model: string | null;
  /** The agent-side value the current model resolved to (a free model may rotate). */
  modelValue: string | null;
  modelOptions: AcpModelOption[];
  /** The model's effort setting ("thought_level"), when the current model has levels. */
  effortConfigId?: string | null;
  effortOptions?: string[];
  effortValue?: string | null;
  activeTurn: ActiveTurn | null;
  mcpToken: string;
  /**
   * Set when a turn was cancelled: OpenCode answers session/prompt with "cancelled" at once but
   * keeps streaming the old answer, and those chunks would land in the next turn's bubble. The
   * next turn waits until the session has been quiet for a moment.
   */
  drainingSince: number | null;
  lastStaleUpdateAt: number;
}

/** How long a cancelled session must stay silent before the next turn starts, and the cap. */
const STALE_QUIET_MS = 1_500;
const STALE_DRAIN_MAX_MS = 120_000;

/**
 * A turn in which the agent sends nothing at all (no text, thought, tool call or permission
 * request) for this long after the prompt is failed with a readable reason. OpenCode's ACP
 * server swallows a "Free usage limit reached" stream error and never answers session/prompt,
 * which left the coworker "working" for ever. The watchdog is disarmed by the first sign of
 * life, so a long tool run or an approval the owner takes minutes to answer is never cut
 * short. Tests shorten it through SAHKARMI_ACP_SILENT_TURN_MS.
 */
const SILENT_TURN_MS = 60_000;
/** Extra silence windows a turn may wait while the PC is short of memory. */
const MAX_MEMORY_WAITS = 4;
/** How long a free model that stopped answering is skipped before Sahkarmi tries it again. */
const EXHAUSTED_FREE_MODEL_MS = 60 * 60 * 1_000;
/** Marker in a silent-turn error that tells AgentService another free model is ready to try. */
export const NEXT_FREE_MODEL_HINT = "Sahkarmi will try the next free model";
/**
 * Gemini's program opens a linked file itself and, on Windows, turns file:///C:/x into an address
 * that Windows refuses: it failed every time. There the message names the file by its own path.
 */
export function linksFiles(
  provider: AgentProvider,
  platform: NodeJS.Platform = process.platform,
): boolean {
  return !(provider === "antigravity" && platform === "win32");
}

/** Marker in the error when the provider says its free allowance is used up for every model. */
export const FREE_LIMIT_REACHED_HINT = "free limit is used up on this internet connection";
/** GitHub Copilot ends a turn as finished when the model refused it, with this as the whole answer. */
const ERROR_AS_ANSWER = /^\s*Error: Execution failed: [^\n]*\s*$/;

/** The AI ended the turn with a refusal and no words of its own. */
/** Marker in the error when the log named no chat and several were at work. */
export const UNSURE_BREAK_HINT = "its program did not say which of several coworkers it meant";
/** What Gemini's program writes when a run is over for good, not only one step of it. */
const RUN_GIVEN_UP = /Agent run failed\b|SDK error processing prompt for session\b/;
/** A step the owner (or the app) allowed, and the program then never ran. */
const STEP_DROPPED = /was allowed but no execution step arrived/;
/** A turn that ends this soon after that line was ended by it; one that works on got over it. */
const GIVEN_UP_MS = 5_000;
const LOG_BEHIND_MS = 100;
/** Signs that a turn is alive; an update of a tool may also be its open calls being closed. */
const WORKS_ON = new Set(["agent_message_chunk", "agent_thought_chunk", "tool_call"]);
export const AI_REFUSED_HINT = "refused this request";
/** How long a free-model turn may stay quiet before Sahkarmi asks the server about its limit. */
const FREE_LIMIT_PROBE_MS = 8_000;
const freeLimitProbeMs = (): number =>
  Number(process.env.SAHKARMI_FREE_LIMIT_PROBE_MS) || FREE_LIMIT_PROBE_MS;
/** How much longer the turn must stay quiet after the server said "limit reached". */
const FREE_LIMIT_CONFIRM_MS = 17_000;
const freeLimitConfirmMs = (): number =>
  Number(process.env.SAHKARMI_FREE_LIMIT_CONFIRM_MS) || FREE_LIMIT_CONFIRM_MS;
const silentTurnMs = (): number =>
  Number(process.env.SAHKARMI_ACP_SILENT_TURN_MS) || SILENT_TURN_MS;
/**
 * The steps before a turn starts (waiting out an old answer, choosing the model and effort) must
 * not hold a message for ever: an agent that stops answering there left the chat "working" with
 * no error at all, so new users closed the app before their first task ended.
 */
const TURN_START_MS = 90_000;
const turnStartMs = (): number => Number(process.env.SAHKARMI_ACP_TURN_START_MS) || TURN_START_MS;

interface DynamicNamespace {
  name: string;
  tools: Array<{ name: string; description: string; inputSchema: unknown }>;
}

interface McpRoute {
  threadId: string | null;
  namespaces: Map<string, DynamicNamespace>;
}

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

const MAX_MCP_BODY_BYTES = 5 * 1024 * 1024;
/** Tool routes kept for open sessions; older ones with no session are dropped past this. */
const MAX_MCP_ROUTES = 64;
/** A transcript larger than this is trimmed to its last 500 turns after an append. */
const TRANSCRIPT_COMPACT_BYTES = 4 * 1024 * 1024;

export class AcpAgentClient extends EventEmitter<ClientEvents> {
  /** A session open that carries the owner's MCP servers gives up after this long. */
  static SESSION_OPEN_MS = 120_000;
  /** How long a program may take to hear a forced stop. */
  static FORCED_STOP_MS = 5_000;
  /**
   * The first try is shorter: a chat opens in a second or two, and one that does not after 45 s
   * is a program that hangs. It is started again and then gets the whole time, for a slow PC.
   */
  static FIRST_OPEN_MS = 45_000;
  static readonly #openedSlowly = new Set<string>();
  /** How long an owner MCP server that broke a turn is left out of new sessions. */
  static BROKEN_SERVER_MS = 10 * 60_000;
  /** One server by itself, to find which of several stops a chat from opening. */
  static SERVER_TRIAL_MS = 30_000;
  /** Owner MCP servers that failed to load in this agent, by name, with the time. */
  readonly #brokenServers = new Map<string, number>();
  /** What was said once in a chat about tools this AI cannot take. */
  readonly #toldTools = new Set<string>();
  readonly provider: AgentProvider;
  readonly #config: AcpAgentConfig;
  readonly #pending = new Map<number, Pending>();
  readonly #serverRequests = new Map<RequestId, Pending>();
  readonly #sessions = new Map<string, AcpSession>();
  /** Free model value -> time until which it is skipped (its usage limit was hit). */
  readonly #exhaustedUntil = new Map<string, number>();
  /** Until when the provider's whole free allowance is known to be used up (0 = not known). */
  #freeLimitUntil = 0;
  readonly #mcpRoutes = new Map<string, McpRoute>();
  #child: ChildProcessWithoutNullStreams | null = null;
  #buffer = "";
  #nextId = 1;
  #running = false;
  /** Sahkarmi ended the program itself; it did not break. */
  #ended = false;
  /** The unfinished last line of the program's log, and the last cause it named. */
  #runLogRest = "";
  /**
   * Until when a program that has just started may stay silent (A20): 0 = its extra window is not
   * used yet, null = it has answered. Once per start, so the second try fails in the usual time.
   */
  #startGraceUntil: number | null = 0;
  #catalogOptions: AcpModelOption[] = [];
  /** Effort levels each model reported when it was selected (model value -> levels). */
  readonly #modelEfforts = new Map<string, string[]>();
  #agentCapabilities: Record<string, unknown> = {};
  #acceptsImages = false;
  #mcpServer: Server | null = null;
  #mcpPort: number | null = null;
  /** Sessions being opened right now (a model list can wait for one instead of opening its own). */
  readonly #sessionOpens = new Set<Promise<unknown>>();
  /**
   * The agent's own session id for a Sahkarmi thread whose first session could not be reloaded
   * and was replaced. Kept on disk: without it every start asked the agent for the old, gone
   * session, failed, and opened yet another empty one, so the coworker forgot every chat.
   */
  #sessionAliases: Map<string, string> | null = null;
  readonly #instanceId = randomUUID();

  constructor(config: AcpAgentConfig) {
    super();
    this.#config = config;
    this.provider = config.provider;
  }

  get pid(): number | undefined {
    return this.#child?.pid;
  }

  get running(): boolean {
    return this.#running;
  }

  start(): void {
    if (this.#child) return;
    sweepOrphanedRuntimeProcesses(this.#config.executable);
    const isWindowsBatch =
      process.platform === "win32" &&
      [".cmd", ".bat"].includes(extname(this.#config.executable).toLowerCase());
    const launchExecutable = isWindowsBatch
      ? process.env.ComSpec || "cmd.exe"
      : this.#config.executable;
    const launchArgs = isWindowsBatch
      ? [
          "/d",
          "/s",
          "/c",
          `""${this.#config.executable.replaceAll("%", "%%")}" ${this.#config.args.map((arg) => `"${arg}"`).join(" ")}"`,
        ]
      : this.#config.args;
    // The agent runs in its own small folder, never in the folder Sahkarmi was started from: in
    // a large git folder OpenCode stopped answering (its file scan there took minutes and GBs).
    try {
      mkdirSync(this.#config.transcriptDir, { recursive: true });
    } catch {
      // Spawn then fails with a plain error below, as before.
    }
    const child = spawn(launchExecutable, launchArgs, {
      cwd: this.#config.transcriptDir,
      stdio: ["pipe", "pipe", "pipe"],
      // Each agent gets its own key only, not the other providers' keys. PATH is Windows' current
      // one, so a tool installed after Sahkarmi started (uv, Node, Python) is found by the agent.
      env: withFreshPath({
        ...envForProvider(this.#config.provider, process.env),
        ...this.#config.env,
      }),
      windowsVerbatimArguments: isWindowsBatch,
      windowsHide: true,
    });
    this.#child = child;
    engineStarted(child.pid);
    this.#startGraceUntil = 0;
    this.#running = true;
    this.#ended = false;
    // Keeps the cached PATH current for the next start (registry read, off the start path).
    if (process.platform === "win32") refreshFreshPathSoon();
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => this.#onStdout(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8").trim();
      if (text) this.emit("diagnostic", `${this.#config.label}: ${text.slice(0, 2_000)}`);
      for (const name of failedMcpServers(text)) this.#markServerBroken(name);
      this.#readRunLog(chunk.toString("utf8"));
    });
    child.once("error", (error) => this.#fail(error));
    child.once("exit", (code, signal) =>
      this.#fail(new Error(`${this.#config.label} exited with ${signal ?? `code ${code}`}.`)),
    );
  }

  async stop(): Promise<void> {
    this.#running = false;
    this.#ended = true;
    const child = this.#child;
    this.#child = null;
    for (const pending of [...this.#pending.values(), ...this.#serverRequests.values()]) {
      pending.reject(new Error(`${this.#config.label} stopped.`));
    }
    this.#pending.clear();
    this.#serverRequests.clear();
    await new Promise<void>((resolve) => {
      if (!this.#mcpServer) return resolve();
      this.#mcpServer.close(() => resolve());
      this.#mcpServer.closeAllConnections?.();
    });
    this.#mcpServer = null;
    this.#mcpPort = null;
    // The agent's sessions and their tool routes end with its process.
    this.#mcpRoutes.clear();
    this.#sessions.clear();
    if (!child || child.exitCode !== null) return;
    child.stdin.end();
    await new Promise<void>((resolve) => {
      const forceKill = setTimeout(() => child.kill("SIGKILL"), 2_000);
      child.once("exit", () => {
        clearTimeout(forceKill);
        resolve();
      });
      // Windows: SIGTERM ends only the helper; its own workers (localharness) would live on.
      if (process.platform === "win32" && child.pid) killProcessTree(child.pid);
      else child.kill("SIGTERM");
    });
  }

  async request<T>(method: string, params: unknown): Promise<T> {
    // Sahkarmi keeps its own transcript, so a chat can be read while the agent is stopped.
    if (!this.#running && method !== "thread/read") {
      throw new Error(`${this.#config.label} is not running.`);
    }
    switch (method) {
      case "initialize": {
        const result = await this.#call<Record<string, unknown>>("initialize", {
          protocolVersion: 1,
          clientCapabilities: {
            fs: { readTextFile: false, writeTextFile: false },
            terminal: false,
          },
          clientInfo: { name: "sahkarmi", title: "Sahkarmi", version: "0.2.2" },
        });
        this.#agentCapabilities = isRecord(result.agentCapabilities)
          ? result.agentCapabilities
          : {};
        const promptCapabilities = isRecord(this.#agentCapabilities.promptCapabilities)
          ? this.#agentCapabilities.promptCapabilities
          : {};
        this.#acceptsImages = promptCapabilities.image === true;
        return {} as T;
      }
      case "account/read":
        if (this.#config.readAccount) return (await this.#config.readAccount()) as T;
        return (await this.#accountFromSession()) as T;
      case "account/rateLimits/read":
        return { rateLimits: null, rateLimitsByLimitId: null } as T;
      case "model/list": {
        const stale = await this.#discoverModels();
        return {
          stale,
          data: [
            ...this.#config.models.map((model) => ({
              model: model.model,
              displayName: model.displayName,
            })),
            ...this.#catalogOptions.map((model) => {
              const levels = this.#effortLevelsFor(model.value);
              return {
                model: model.value,
                displayName: model.name,
                ...(levels.length
                  ? {
                      defaultReasoningEffort: levels.includes("medium") ? "medium" : levels[0],
                      supportedReasoningEfforts: levels.map((reasoningEffort) => ({
                        reasoningEffort,
                      })),
                    }
                  : {}),
              };
            }),
          ],
        } as T;
      }
      case "plugin/list":
        return { marketplaces: [] } as T;
      case "thread/start":
        return {
          thread: { id: (await this.#trackOpen(this.#openSession(params, null))).threadId },
        } as T;
      case "thread/resume": {
        const threadId = requiredString(params, "threadId");
        const existing = this.#sessions.get(threadId);
        if (existing) {
          // Profile changes re-resume the thread; resend the standing instructions next turn.
          existing.instructions =
            getString(params, "developerInstructions") ?? existing.instructions;
          existing.instructionsSent = false;
          this.#takeNewServers(existing, params);
        } else {
          await this.#trackOpen(this.#openSession(params, threadId));
        }
        return { thread: { id: threadId } } as T;
      }
      case "thread/read":
        return (await this.#readTranscript(requiredString(params, "threadId"))) as T;
      case "thread/unsubscribe":
        return (await this.#releaseThread(requiredString(params, "threadId"))) as T;
      case "turn/start":
        return (await this.#startTurn(params)) as T;
      case "turn/interrupt": {
        const session = this.#requireSession(requiredString(params, "threadId"));
        this.#write({
          jsonrpc: "2.0",
          method: "session/cancel",
          params: { sessionId: session.acpSessionId },
        });
        // A program that hangs inside a step may not hear the cancel: the turn ends all the same.
        const turn = session.activeTurn;
        if (turn && isRecord(params) && params.force === true) {
          setTimeout(() => {
            if (session.activeTurn !== turn) return;
            turn.cancelledBySahkarmi = true;
            this.#finishTurn(session, turn, "interrupted", null);
          }, AcpAgentClient.FORCED_STOP_MS).unref?.();
        }
        return {} as T;
      }
      case "thread/compact/start":
        // ACP agents manage their own context windows.
        return {} as T;
      default:
        throw new Error(`${this.#config.label} adapter does not implement ${method}.`);
    }
  }

  #trackOpen<T>(open: Promise<T>): Promise<T> {
    this.#sessionOpens.add(open);
    const done = () => this.#sessionOpens.delete(open);
    open.then(done, done);
    return open;
  }

  /** Fills the model catalog; true when the list could not be read (the last one is kept). */
  async #discoverModels(): Promise<boolean> {
    if (this.#config.reuseModelCatalog) {
      if (!this.#catalogOptions.length && this.#sessionOpens.size) {
        await Promise.allSettled([...this.#sessionOpens]);
      }
      if (!this.#catalogOptions.length) {
        const open = [...this.#sessions.values()].find((session) => session.modelOptions.length);
        if (open) this.#catalogOptions = open.modelOptions;
      }
      // Already read from this server: no new session (see AcpAgentConfig.reuseModelCatalog).
      if (this.#catalogOptions.length) return false;
    }
    try {
      await mkdir(this.#config.transcriptDir, { recursive: true });
      // Metadata only: no prompt, tools, browser actions or model inference.
      const result = await this.#call<Record<string, unknown>>(
        "session/new",
        { cwd: this.#config.transcriptDir, mcpServers: [] },
        this.#config.modelListTimeoutMs ?? 5_000,
      );
      const options = readModelOptions(result);
      if (!options.length) return true;
      this.#catalogOptions = options;
      return false;
    } catch {
      /* Preserve the last list during provider/network failures. */
      return true;
    }
  }

  notify(): void {
    // ACP has no "initialized" notification.
  }

  respond(id: RequestId, result: unknown): void {
    const pending = this.#serverRequests.get(id);
    if (!pending) return;
    this.#serverRequests.delete(id);
    pending.resolve(result);
  }

  respondError(id: RequestId, error: RpcError): void {
    const pending = this.#serverRequests.get(id);
    if (!pending) return;
    this.#serverRequests.delete(id);
    pending.reject(new Error(error.message));
  }

  // ---------------------------------------------------------------------------
  // Sign-in (ACP `authenticate`): used by the Connect button, never during a coworker's task.

  /**
   * True when the agent can open a session right now, false when it first needs `signIn`.
   * Opens a throwaway session in the transcript folder: no prompt, tools or model inference.
   */
  async needsSignIn(timeoutMs = 90_000): Promise<boolean> {
    await mkdir(this.#config.transcriptDir, { recursive: true });
    try {
      await this.#call(
        "session/new",
        { cwd: this.#config.transcriptDir, mcpServers: [] },
        timeoutMs,
      );
      return false;
    } catch (error) {
      if (error instanceof Error && /authentication required/i.test(error.message)) return true;
      throw error;
    }
  }

  /**
   * Runs the agent's own sign-in. Google's Antigravity server opens the Google sign-in page in the
   * browser itself and returns once the owner has finished there (the token stays with the server).
   */
  async signIn(methodId: string, timeoutMs: number): Promise<Record<string, unknown>> {
    const result = await this.#call<unknown>("authenticate", { methodId }, timeoutMs);
    return isRecord(result) ? result : {};
  }

  // ---------------------------------------------------------------------------
  // Sessions and turns

  async #openSession(params: unknown, existingThreadId: string | null): Promise<AcpSession> {
    const cwd = requiredString(params, "cwd");
    const mcpToken = randomBytes(24).toString("hex");
    const route: McpRoute = { threadId: existingThreadId, namespaces: readNamespaces(params) };
    this.#addMcpRoute(mcpToken, route);
    try {
      return await this.#openSessionWithRoute(params, existingThreadId, cwd, mcpToken, route);
    } catch (error) {
      const opened = [...this.#sessions.values()].some((item) => item.mcpToken === mcpToken);
      if (!opened) this.#mcpRoutes.delete(mcpToken);
      throw error;
    }
  }

  /**
   * Each opened session has one tool route. A route is dropped when its session is replaced or
   * the agent stops, and past MAX_MCP_ROUTES the oldest routes no open session uses go first.
   */
  #addMcpRoute(token: string, route: McpRoute): void {
    this.#mcpRoutes.set(token, route);
    if (this.#mcpRoutes.size <= MAX_MCP_ROUTES) return;
    const inUse = new Set([...this.#sessions.values()].map((session) => session.mcpToken));
    for (const candidate of this.#mcpRoutes.keys()) {
      if (this.#mcpRoutes.size <= MAX_MCP_ROUTES) break;
      if (candidate !== token && !inUse.has(candidate)) this.#mcpRoutes.delete(candidate);
    }
  }

  #sessionAliasPath(): string {
    return join(this.#config.transcriptDir, "session-aliases.json");
  }

  async #readSessionAliases(): Promise<Map<string, string>> {
    if (this.#sessionAliases) return this.#sessionAliases;
    const aliases = new Map<string, string>();
    try {
      const parsed: unknown = JSON.parse(await readFile(this.#sessionAliasPath(), "utf8"));
      if (isRecord(parsed)) {
        for (const [thread, session] of Object.entries(parsed)) {
          if (typeof session === "string" && session) aliases.set(thread, session);
        }
      }
    } catch {
      /* None saved yet, or unreadable: each thread then tries its own id first. */
    }
    this.#sessionAliases = aliases;
    return aliases;
  }

  async #saveSessionAlias(threadId: string, acpSessionId: string): Promise<void> {
    const aliases = await this.#readSessionAliases();
    if (threadId === acpSessionId) aliases.delete(threadId);
    else aliases.set(threadId, acpSessionId);
    try {
      await mkdir(this.#config.transcriptDir, { recursive: true });
      const file = this.#sessionAliasPath();
      await writeFile(`${file}.tmp`, JSON.stringify(Object.fromEntries(aliases)));
      await rename(`${file}.tmp`, file);
    } catch {
      /* Best effort: the next start opens a new session again, as before. */
    }
  }

  /** Tool routes held now (for tests). */
  /**
   * Whether this AI takes Sahkarmi's own tools (browser, team, desktop) as tool servers over
   * local HTTP or through the small bridge; null until it has started (A11 G5.2, G5.3).
   */
  get acceptsToolServers(): boolean | null {
    if (!isRecord(this.#agentCapabilities) || Object.keys(this.#agentCapabilities).length === 0) {
      return null;
    }
    return (
      (isRecord(this.#agentCapabilities.mcpCapabilities) &&
        this.#agentCapabilities.mcpCapabilities.http === true) ||
      toolBridgeProgram() !== null
    );
  }

  get mcpRouteCount(): number {
    return this.#mcpRoutes.size;
  }

  async #openSessionWithRoute(
    params: unknown,
    existingThreadId: string | null,
    cwd: string,
    mcpToken: string,
    route: McpRoute,
  ): Promise<AcpSession> {
    const ownServers = await this.#mcpServersFor(mcpToken, route);
    let { ownerServers, webOnly } = this.#ownerServersOf(params);
    const ownerKey = JSON.stringify([ownerServers, webOnly]);
    const { usable, left } = this.#withoutBrokenServers(ownerServers);
    let mcpServers = [...ownServers, ...usable];
    let skippedNotice: string | null = left.length ? this.#skippedNotice(left) : null;
    const toolsLeft: ToolsLeft[] = [];
    if (left.length) toolsLeft.push({ why: "failed", names: left });
    if (webOnly.length) toolsLeft.push({ why: "web", names: webOnly });
    if (!skippedNotice && route.namespaces.size > 0 && ownServers.length === 0) {
      // This AI takes no tool servers of the kind Sahkarmi offers: say so once in the chat,
      // or the coworker just seems unable to browse, open files or message the team.
      skippedNotice = `${this.#config.label} cannot use Sahkarmi's own tools (the browser, files, messages to other coworkers) in this chat. It can still talk and do its own work. For jobs that need those tools, choose another AI for this coworker in its settings.`;
    }
    // With the owner's MCP servers a session open gets a time limit: a server that never starts
    // must not leave the coworker "starting" for ever.
    // Every session open has a time limit: one that never answers must not leave the coworker
    // "starting" for ever (with the owner's MCP servers, or an agent stuck on its own).
    // The owner's tool servers may need their time, so with them there is no short first try.
    const openTimeout =
      ownerServers.length > 0 || AcpAgentClient.#openedSlowly.has(this.#config.provider)
        ? AcpAgentClient.SESSION_OPEN_MS
        : Math.min(AcpAgentClient.FIRST_OPEN_MS, AcpAgentClient.SESSION_OPEN_MS);

    let result: Record<string, unknown> | null = null;
    const aliases =
      existingThreadId && this.#agentCapabilities.loadSession === true
        ? await this.#readSessionAliases()
        : null;
    let acpSessionId = (existingThreadId && aliases?.get(existingThreadId)) || existingThreadId;
    if (acpSessionId && this.#agentCapabilities.loadSession === true) {
      try {
        result = await this.#call(
          "session/load",
          { sessionId: acpSessionId, cwd, mcpServers },
          openTimeout,
        );
      } catch (error) {
        this.emit(
          "diagnostic",
          `${this.#config.label}: could not reload session (${String(error)})`,
        );
      }
    }
    if (!result) {
      try {
        result = await this.#call<Record<string, unknown>>(
          "session/new",
          { cwd, mcpServers },
          openTimeout,
        );
      } catch (error) {
        if (
          ownerServers.length > 0 &&
          !(error instanceof Error && /authentication required/i.test(error.message))
        ) {
          // One of the owner's MCP servers broke the session: only that one is left out, the
          // others and Sahkarmi's own tools stay, and the chat says which and why (A19).
          const before = usable.length;
          const { opened, good } = await this.#openWithoutFailing(cwd, ownServers, usable, error);
          const failed = serverNames(usable).filter((name) => !serverNames(good).includes(name));
          this.emit(
            "diagnostic",
            `${this.#config.label}: session failed with ${before} MCP servers; left out ${failed.join(", ") || "none"} (${String(error)})`,
          );
          result = opened;
          ownerServers = [...good];
          mcpServers = [...ownServers, ...good];
          if (failed.length) {
            skippedNotice = this.#skippedNotice(failed);
            toolsLeft.push({ why: "failed", names: failed });
          }
        } else if (
          error instanceof Error &&
          error.message.includes("Authentication required") &&
          this.#config.authenticate
        ) {
          await this.#config.authenticate();
          result = await this.#call<Record<string, unknown>>("session/new", { cwd, mcpServers });
        } else if (error instanceof Error && /authentication required/i.test(error.message)) {
          throw new Error(
            `${this.#config.label} needs a sign-in. Open Settings and click Connect next to it.`,
          );
        } else {
          if (/ in time\.$/.test(String(error))) {
            AcpAgentClient.#openedSlowly.add(this.#config.provider);
          }
          throw error;
        }
      }
      acpSessionId = requiredString(result, "sessionId");
      if (existingThreadId && this.#agentCapabilities.loadSession === true) {
        await this.#saveSessionAlias(existingThreadId, acpSessionId);
      }
    }
    const threadId = existingThreadId ?? (acpSessionId as string);
    route.threadId = threadId;
    const session: AcpSession = {
      threadId,
      acpSessionId: acpSessionId as string,
      pendingNotice: skippedNotice,
      toolsLeft,
      ownServers,
      ownerServers,
      ownerKey,
      cwd,
      instructions: getString(params, "developerInstructions") ?? "",
      instructionsSent: false,
      model: null,
      modelValue: null,
      modelOptions: readModelOptions(result),
      activeTurn: null,
      mcpToken,
      drainingSince: null,
      lastStaleUpdateAt: 0,
    };
    const replaced = this.#sessions.get(threadId);
    if (replaced && replaced.mcpToken !== mcpToken) this.#mcpRoutes.delete(replaced.mcpToken);
    this.#sessions.set(threadId, session);
    this.#noteEffort(session, result);
    await this.#beforeTurnStarts(
      (async () => {
        await this.#applyModel(session, getString(params, "model"));
        await this.#applyEffort(session, getString(params, "effort"));
      })(),
    );
    return session;
  }

  /**
   * Effort levels to offer for a model: the ones it reported once selected; before that, the
   * usual levels when this runtime has effort settings (OpenCode does; others once seen).
   */
  #effortLevelsFor(modelValue: string): string[] {
    const known = this.#modelEfforts.get(modelValue);
    if (known) return known;
    const hasEffort =
      this.#config.provider === "opencode" ||
      [...this.#modelEfforts.values()].some((levels) => levels.length > 0);
    if (!hasEffort || /free|big-pickle/i.test(modelValue)) return [];
    return ["low", "medium", "high", "xhigh", "max"];
  }

  /** Remembers the effort setting a session/new, load or model change reported. */
  #noteEffort(session: AcpSession, result: unknown): void {
    if (!isRecord(result) || !Array.isArray(result.configOptions)) return;
    const option = readEffortOption(result);
    session.effortConfigId = option?.id ?? null;
    session.effortOptions = option?.options ?? [];
    session.effortValue = option?.current ?? null;
    const modelValue = readCurrentModel(result) ?? session.modelValue;
    if (modelValue) {
      const levels = (option?.options ?? []).filter((level) => isReasoningEffort(level));
      this.#modelEfforts.set(modelValue, levels);
    }
  }

  /** Sets the coworker's effort when the current model has levels; otherwise it is skipped. */
  async #applyEffort(session: AcpSession, effort: string | null): Promise<void> {
    if (!effort || !session.effortConfigId || !session.effortOptions?.length) return;
    const value = closestEffort(effort, session.effortOptions);
    if (!value || value === session.effortValue) return;
    try {
      const result = await this.#call("session/set_config_option", {
        sessionId: session.acpSessionId,
        configId: session.effortConfigId,
        value,
      });
      if (isRecord(result) && Array.isArray(result.configOptions))
        this.#noteEffort(session, result);
      session.effortValue = value;
    } catch (error) {
      // The turn still runs at the model's normal level.
      this.emit(
        "diagnostic",
        `${this.#config.label}: could not set effort ${value} (${String(error)})`,
      );
    }
  }

  /** How many loaded model lists in a row did not have a chosen model (A13 point 2). */
  readonly #modelMisses = new Map<string, number>();

  async #applyModel(session: AcpSession, model: string | null): Promise<void> {
    if (!model) return;
    // Sessions get the wire id ("default"), the catalog lists the full one ("copilot:default").
    const explicit = !this.#config.models.some(
      (option) => option.model === model || modelWireId(option.model as AgentModelId) === model,
    );
    const value = this.#config.modelValue(
      model as AgentModelId,
      session.modelOptions,
      this.#exhaustedFreeModels(),
    );
    if (model === session.model && value === session.modelValue) return;
    if (!value) {
      if (explicit) {
        // A list not loaded yet, or one fresh list without it, is not proof (A13 point 2: a
        // working Gemini model was called gone six times). Gone only when a loaded list misses
        // it twice in a row; until then the turn runs on the AI's current model.
        const misses =
          session.modelOptions.length > 0 ? (this.#modelMisses.get(model) ?? 0) + 1 : 0;
        this.#modelMisses.set(model, misses);
        if (misses >= 2) {
          throw new Error(
            `The selected model ${model} is no longer reported by ${this.#config.label}. Choose another model.`,
          );
        }
        this.emit(
          "diagnostic",
          `${this.#config.label}: ${model} not in the model list yet; using the current model this time`,
        );
        return;
      }
      session.model = model;
      return;
    }
    this.#modelMisses.delete(model);
    try {
      const changed = await this.#call("session/set_config_option", {
        sessionId: session.acpSessionId,
        configId: "model",
        value,
      });
      session.modelValue = value;
      this.#noteEffort(session, changed);
    } catch {
      try {
        await this.#call("session/set_model", { sessionId: session.acpSessionId, modelId: value });
      } catch (error) {
        this.emit(
          "diagnostic",
          `${this.#config.label}: could not select ${value} (${String(error)})`,
        );
        throw error;
      }
    }
    session.model = model;
    session.modelValue = value;
  }

  /** Opens a throwaway session: no prompt is sent. Also fills the model list on success. */
  async #accountFromSession(): Promise<AccountReadResult> {
    try {
      await mkdir(this.#config.transcriptDir, { recursive: true });
      const result = await this.#call<Record<string, unknown>>(
        "session/new",
        { cwd: this.#config.transcriptDir, mcpServers: [] },
        this.#config.modelListTimeoutMs ?? 20_000,
      );
      const options = readModelOptions(result);
      if (options.length) this.#catalogOptions = options;
      return {
        account: { type: this.#config.provider, email: null, planType: null },
        requiresOpenaiAuth: false,
      };
    } catch (error) {
      if (/auth|log ?in|sign ?in|credential|api key|token/i.test(String(error))) {
        return { account: null, requiresOpenaiAuth: false };
      }
      throw error;
    }
  }

  /** Free model values that hit their limit less than an hour ago. */
  #exhaustedFreeModels(): ReadonlySet<string> {
    const now = Date.now();
    for (const [value, until] of this.#exhaustedUntil)
      if (until <= now) this.#exhaustedUntil.delete(value);
    return new Set(this.#exhaustedUntil.keys());
  }

  /** Fails the message with a plain reason when the agent never gets ready to answer it. */
  async #beforeTurnStarts(steps: Promise<void>): Promise<void> {
    const limit = turnStartMs();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(
          new Error(
            `${this.#config.label} did not start answering within ${Math.round(limit / 1000)} seconds: it stopped responding before the task began. Send the message again; if it happens again, restart Sahkarmi.`,
          ),
        );
      }, limit);
      timer.unref?.();
    });
    try {
      await Promise.race([steps, late]);
    } finally {
      if (timer) clearTimeout(timer);
      steps.catch(() => undefined);
    }
  }

  async #startTurn(params: unknown): Promise<unknown> {
    const session = this.#requireSession(requiredString(params, "threadId"));
    if (session.activeTurn)
      throw new Error(`The ${this.#config.label} session already has an active turn.`);
    const say = (message: string, left?: ToolsLeft) =>
      this.emit("notification", {
        method: "sahkarmi/notice",
        params: { threadId: session.threadId, code: "mcp_skipped", message, ...(left ?? {}) },
      });
    const waiting = (session.toolsLeft ?? []).splice(0);
    for (const left of waiting) {
      const told = `${session.threadId}:${left.why}:${left.names.join()}`;
      if (left.why === "web" && this.#toldTools.has(told)) continue;
      this.#toldTools.add(told);
      say(
        left.why === "failed"
          ? this.#skippedNotice(left.names)
          : `${this.#config.label} takes no tools from a web address, so it works without ${left.names.join(", ")}.`,
        left,
      );
    }
    if (session.pendingNotice && !waiting.some((left) => left.why === "failed")) {
      say(session.pendingNotice);
    }
    session.pendingNotice = null;
    await this.#beforeTurnStarts(
      (async () => {
        await this.#awaitStaleStream(session);
        if (session.reloadWithoutBroken || session.asleep) await this.#reloadWithoutBroken(session);
        await this.#applyModel(session, getString(params, "model"));
        await this.#applyEffort(session, getString(params, "effort"));
      })(),
    );
    if (
      this.#freeLimitUntil > Date.now() &&
      session.modelValue &&
      this.#isFreeModel(session, session.modelValue)
    ) {
      throw new Error(freeLimitMessage(this.#config));
    }

    const clientId = getString(params, "clientUserMessageId");
    const turnId = clientId && isUuid(clientId) ? clientId : randomUUID();
    const { text, links } = readInput(params);
    // Read before the turn starts, without blocking the app on a large picture.
    const images = this.#acceptsImages
      ? await Promise.all(links.map((path) => inlineImage(path)))
      : [];
    const turn: ActiveTurn = {
      id: turnId,
      itemId: `${turnId}:assistant`,
      text: "",
      thought: "",
      userText: text,
      tools: new Map(),
    };
    session.activeTurn = turn;
    this.#armSilenceWatch(session, turn);

    const prompt: Array<Record<string, unknown>> = [];
    const instructions =
      !session.instructionsSent && session.instructions
        ? `<sahkarmi_coworker_instructions>\n${session.instructions}\n</sahkarmi_coworker_instructions>\n\n`
        : "";
    const carried = session.carry ? `${session.carry}\n\n` : "";
    session.carry = null;
    session.instructionsSent = true;
    // The file links below are file:// addresses. Some agents turn file:///C:/x into \C:\x,
    // which Windows refuses (19 times with Gemini in one owner's log), so each file is also
    // named by its own path, which every agent can open.
    const files = links.length
      ? `\n\n${ATTACHED_FILES_LINE}\n${links.map((path) => `- ${path}`).join("\n")}`
      : "";
    prompt.push({ type: "text", text: `${instructions}${carried}${text}${files}` });
    for (const [index, path] of links.entries()) {
      if (linksFiles(this.#config.provider)) {
        prompt.push({ type: "resource_link", uri: pathToFileURL(path).href, name: basename(path) });
      }
      // An attached picture goes in as image input where the agent accepts it (ACP prompt
      // capability "image"), so a vision model sees it rather than a file name.
      const image = images[index];
      if (image) prompt.push(image);
    }

    this.emit("notification", {
      method: "turn/started",
      params: { threadId: session.threadId, turn: { id: turnId, status: "inProgress" } },
    });
    void this.#call<Record<string, unknown>>("session/prompt", {
      sessionId: session.acpSessionId,
      prompt,
    }).then(
      async (result) => {
        const tokens = acpTurnTokens(result);
        if (tokens) {
          this.emit("notification", {
            method: "sahkarmi/usage",
            params: { threadId: session.threadId, turnUsage: tokens },
          });
        }
        const stopReason = getString(result, "stopReason");
        const refused =
          stopReason === "refusal" ? new Error(`${this.#config.label} ${AI_REFUSED_HINT}.`) : null;
        // The log comes through another pipe than the answer, so it may be a moment behind.
        if (this.#config.provider === "antigravity" && stopStatus(stopReason) === "completed") {
          // Ended on a step and not on words: more likely a break, so its line gets more time.
          const patience = turn.allowedStep || turn.textBreakPending ? 15 : 2;
          for (let look = 0; look < patience && !turn.givenUp; look += 1) {
            await new Promise((resolve) => setTimeout(resolve, LOG_BEHIND_MS));
          }
          const givenUp = turn.cancelledBySahkarmi ? null : this.#givenUpError(turn);
          if (givenUp) return this.#finishTurn(session, turn, "failed", givenUp);
        }
        if (ERROR_AS_ANSWER.test(turn.text)) {
          const words = turn.text.trim().slice(0, 400);
          turn.text = "";
          return this.#finishTurn(session, turn, "failed", new Error(words));
        }
        this.#finishTurn(session, turn, stopStatus(stopReason), refused);
      },
      (error) => this.#finishTurn(session, turn, "failed", error),
    );
    return { turn: { id: turnId, status: "inProgress" } };
  }

  /** Starts the silence watchdog for a fresh turn; the first sign of life disarms it for good. */
  #armSilenceWatch(session: AcpSession, turn: ActiveTurn): void {
    this.#clearSilenceWatch(turn);
    turn.silenceTimer = setTimeout(() => this.#failSilentTurn(session, turn), silentTurnMs());
    turn.silenceTimer.unref?.();
    const probe = this.#config.probeFreeLimit;
    const modelValue = session.modelValue;
    if (!probe || !modelValue || !this.#isFreeModel(session, modelValue)) return;
    // Only worth asking when the answer arrives before the silence watch fires anyway.
    if (freeLimitProbeMs() + freeLimitConfirmMs() >= silentTurnMs()) return;
    turn.probeTimer = setTimeout(() => {
      void probe(modelValue).then(
        (limited) => {
          if (!limited || session.activeTurn !== turn || !turn.silenceTimer) return;
          // The server's "limit reached" is not proof: it also says so to direct calls while
          // OpenCode itself still gets answers, and that stopped good turns that were only slow
          // to start. So the turn fails as "limit used up" only if it stays silent a while
          // longer; any sign of life clears this timer with the silence watch.
          turn.probeTimer = setTimeout(() => {
            if (session.activeTurn === turn && turn.silenceTimer) {
              this.#failFreeLimitTurn(session, turn);
            }
          }, freeLimitConfirmMs());
          turn.probeTimer.unref?.();
        },
        () => undefined,
      );
    }, freeLimitProbeMs());
    turn.probeTimer.unref?.();
  }

  #isFreeModel(session: AcpSession, value: string): boolean {
    return (this.#config.freeModels?.(session.modelOptions) ?? []).includes(value);
  }

  /** The provider's free allowance covers every free model, so all of them are skipped at once. */
  #markAllFreeModelsUsedUp(session: AcpSession): void {
    const until = Date.now() + EXHAUSTED_FREE_MODEL_MS;
    for (const value of this.#config.freeModels?.(session.modelOptions) ?? []) {
      this.#exhaustedUntil.set(value, until);
    }
    this.#freeLimitUntil = until;
  }

  #failFreeLimitTurn(session: AcpSession, turn: ActiveTurn): void {
    if (session.activeTurn !== turn) return;
    turn.cancelledBySahkarmi = true;
    this.#markAllFreeModelsUsedUp(session);
    if (this.#child?.stdin.writable) {
      this.#write({
        jsonrpc: "2.0",
        method: "session/cancel",
        params: { sessionId: session.acpSessionId },
      });
    }
    this.#finishTurn(session, turn, "failed", new Error(freeLimitMessage(this.#config)));
  }

  #clearSilenceWatch(turn: ActiveTurn): void {
    if (turn.silenceTimer) clearTimeout(turn.silenceTimer);
    if (turn.probeTimer) clearTimeout(turn.probeTimer);
    turn.silenceTimer = undefined;
    turn.probeTimer = undefined;
  }

  #failSilentTurn(session: AcpSession, turn: ActiveTurn): void {
    if (session.activeTurn !== turn) return;
    // A PC short of memory starts an AI slowly: silence is not failure then. The clock waits,
    // up to five silence windows, before the usual rule applies (A13 point 8).
    if (readMemory().pressure !== "ok" && (turn.memoryWaits ?? 0) < MAX_MEMORY_WAITS) {
      turn.memoryWaits = (turn.memoryWaits ?? 0) + 1;
      turn.silenceTimer = setTimeout(() => this.#failSilentTurn(session, turn), silentTurnMs());
      turn.silenceTimer.unref?.();
      return;
    }
    const free = this.#config.freeModels?.(session.modelOptions) ?? [];
    const onFreeModel = Boolean(session.modelValue && free.includes(session.modelValue));
    // Its program was just started and may still be unpacking: it gets more time. A silent free
    // model is at its limit instead, and the next one is tried at once.
    if (this.#startGraceUntil === 0) {
      // Gemini's own program needs over a minute on one launch in three: it gets three more.
      const windows = this.#config.provider === "antigravity" ? 3 : 1;
      this.#startGraceUntil = Date.now() + windows * silentTurnMs();
    }
    if (!onFreeModel && Date.now() < (this.#startGraceUntil ?? 0)) {
      turn.silenceTimer = setTimeout(() => this.#failSilentTurn(session, turn), silentTurnMs());
      turn.silenceTimer.unref?.();
      return;
    }
    turn.cancelledBySahkarmi = true;
    // A free model that goes silent has most likely hit its own usage limit: skip it for a
    // while so the next try (automatic, or the owner's "Send again") lands on another one.
    let nextFree: string | null = null;
    if (session.modelValue && onFreeModel) {
      this.#exhaustedUntil.set(session.modelValue, Date.now() + EXHAUSTED_FREE_MODEL_MS);
      const exhausted = this.#exhaustedFreeModels();
      nextFree = free.find((value) => !exhausted.has(value)) ?? null;
    }
    if (this.#child?.stdin.writable) {
      this.#write({
        jsonrpc: "2.0",
        method: "session/cancel",
        params: { sessionId: session.acpSessionId },
      });
    }
    this.#finishTurn(
      session,
      turn,
      "failed",
      new Error(silentTurnMessage(this.#config, session.modelValue, nextFree)),
    );
  }

  /** Waits for a cancelled answer to stop streaming (see AcpSession.drainingSince). */
  async #awaitStaleStream(session: AcpSession): Promise<void> {
    while (session.drainingSince !== null) {
      const now = Date.now();
      if (
        now - session.lastStaleUpdateAt >= STALE_QUIET_MS ||
        now - session.drainingSince >= STALE_DRAIN_MAX_MS
      ) {
        session.drainingSince = null;
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  /** The owner's servers this AI can take, and the names of those it cannot (web address only). */
  #ownerServersOf(params: unknown): { ownerServers: unknown[]; webOnly: string[] } {
    const http = this.acceptsToolServers === true;
    const all = readCustomMcpServers(params);
    const ownerServers = acpMcpServers(
      // A stdio server would inherit this agent's key from its environment; hide it.
      all.map((server) =>
        server.transport === "stdio"
          ? { ...server, env: hideInheritedKeys(server.env, this.#config.provider) }
          : server,
      ),
      http,
    );
    const taken = new Set(serverNames(ownerServers));
    return {
      ownerServers,
      webOnly: all.map((server) => server.name).filter((name) => !taken.has(name)),
    };
  }

  /** The owner attached, changed or removed a tool while this chat was open (A19 point 2). */
  #takeNewServers(session: AcpSession, params: unknown): void {
    const { ownerServers, webOnly } = this.#ownerServersOf(params);
    const key = JSON.stringify([ownerServers, webOnly]);
    if (key === session.ownerKey) return;
    const before = new Map(
      (session.ownerServers ?? []).map((one) => [serverNames([one])[0], JSON.stringify(one)]),
    );
    for (const server of ownerServers) {
      // Changed by the owner, so it gets a new chance at once.
      const [name = ""] = serverNames([server]);
      if (before.get(name) !== JSON.stringify(server)) this.#brokenServers.delete(name);
    }
    session.ownerKey = key;
    session.ownerServers = ownerServers;
    session.reloadWithoutBroken = true;
    if (webOnly.length) session.toolsLeft = [{ why: "web", names: webOnly }];
  }

  /**
   * A new session with every server that works: the one the error names goes first; when it
   * names none, each is tried by itself. Failing ones are left out for a while.
   */
  async #openWithoutFailing(
    cwd: string,
    own: unknown[],
    servers: unknown[],
    error: unknown,
  ): Promise<{ opened: Record<string, unknown>; good: unknown[] }> {
    const open = (some: unknown[], limit?: number) =>
      this.#call<Record<string, unknown>>(
        "session/new",
        { cwd, mcpServers: [...own, ...some] },
        limit,
      );
    const nameOf = (server: unknown) => serverNames([server])[0] ?? "";
    let good = servers;
    let reason = error;
    for (let round = 0; round < servers.length && good.length > 0; round += 1) {
      const text = errorMessage(reason);
      const named = good.filter((server) => nameOf(server) && text.includes(nameOf(server)));
      // Naming all of them says nothing about which one it was.
      if (named.length === 0 || (named.length === good.length && good.length > 1)) break;
      for (const server of named) this.#markServerBroken(nameOf(server));
      good = good.filter((server) => !named.includes(server));
      try {
        return { opened: await open(good), good };
      } catch (next) {
        reason = next;
      }
    }
    const working: unknown[] = [];
    for (const server of good.length > 1 ? good : []) {
      try {
        const trial = await open([server], AcpAgentClient.SERVER_TRIAL_MS);
        working.push(server);
        const sessionId = getString(trial, "sessionId");
        const closes = isRecord(this.#agentCapabilities.sessionCapabilities);
        if (sessionId && closes) void this.#call("session/close", { sessionId }).catch(() => {});
      } catch {
        this.#markServerBroken(nameOf(server));
      }
    }
    if (good.length === 1) this.#markServerBroken(nameOf(good[0]));
    try {
      return { opened: await open(working), good: working };
    } catch (last) {
      if (working.length === 0) throw last;
      return { opened: await open([]), good: [] };
    }
  }

  #markServerBroken(name: string): void {
    this.#brokenServers.set(name, Date.now());
    for (const session of this.#sessions.values()) {
      const turn = session.activeTurn;
      if (turn && !turn.mcpFailed && serverNames(session.ownerServers ?? []).includes(name)) {
        turn.mcpFailed = name;
      }
    }
  }

  /**
   * Gemini's program says only in its log that a run was given up; the turn itself then ends like
   * a finished answer. "Step error encountered" alone is not the end: it often gets over that.
   */
  #readRunLog(chunk: string): void {
    const lines = (this.#runLogRest + chunk).split(/\r?\n/);
    this.#runLogRest = (lines.pop() ?? "").slice(-4_000);
    // The last line may come without its line end.
    if (RUN_GIVEN_UP.test(this.#runLogRest) || STEP_DROPPED.test(this.#runLogRest)) {
      lines.push(this.#runLogRest);
      this.#runLogRest = "";
    }
    for (const line of lines) {
      const working = [...this.#sessions.values()].flatMap(({ activeTurn }) => activeTurn ?? []);
      // With several at work it is not known whose fault it was, so it is nobody's.
      if (/model response error/i.test(line) && working.length === 1 && working[0])
        working[0].runCause = line.trim().slice(0, 400);
      const dropped = STEP_DROPPED.test(line);
      if (!dropped && !RUN_GIVEN_UP.test(line)) continue;
      // The line about a lost step also comes for one the AI went on without: that is no break.
      const active = [...this.#sessions.values()].filter(
        ({ activeTurn }) => activeTurn && (!dropped || activeTurn.allowedStep),
      );
      const named = active.filter((session) => line.includes(session.acpSessionId));
      const meant = named.length ? named : active;
      for (const { activeTurn } of meant) {
        if (!activeTurn) continue;
        activeTurn.givenUp = {
          at: Date.now(),
          cause: (!dropped && activeTurn.runCause) || line.trim().slice(0, 400),
          dropped,
          ...(meant.length > 1 && !named.length ? { unsure: true } : {}),
        };
      }
    }
  }

  /**
   * The program wrote that it lost the allowed step, and nothing came after it: that step will
   * never answer, so there is nothing to wait for (the owner's 12 minutes, fault 41).
   */
  lostStep(threadId: string): boolean {
    const turn = this.#sessions.get(threadId)?.activeTurn;
    return Boolean(turn?.givenUp?.dropped && turn.allowedStep && !turn.givenUp.unsure);
  }

  /** The error of a turn whose run the program gave up a moment ago, after work had begun. */
  #givenUpError(turn: ActiveTurn): Error | null {
    const { givenUp } = turn;
    if (!givenUp || Date.now() - givenUp.at > GIVEN_UP_MS) return null;
    if (turn.tools.size === 0 && !turn.text.trim()) return null;
    // The AI spoke or worked on after it.
    if (givenUp.dropped && !turn.allowedStep) return null;
    if (givenUp.unsure) {
      return new Error(
        `${this.#config.label} may have broken off in the middle of the work: ${UNSURE_BREAK_HINT}. Look at what is done before you go on.`,
      );
    }
    return new Error(`${this.#config.label} broke off in the middle of the work. ${givenUp.cause}`);
  }

  #withoutBrokenServers(servers: unknown[]): { usable: unknown[]; left: string[] } {
    const now = Date.now();
    const usable: unknown[] = [];
    const left: string[] = [];
    for (const server of servers) {
      const name = serverNames([server])[0] ?? "";
      const brokenAt = this.#brokenServers.get(name);
      if (brokenAt !== undefined && now - brokenAt < AcpAgentClient.BROKEN_SERVER_MS)
        left.push(name);
      else usable.push(server);
    }
    return { usable, left };
  }

  #skippedNotice(names: string[]): string {
    return `${this.#config.label} works without the tool server${names.length > 1 ? "s" : ""} ${names.map((name) => `"${name}"`).join(", ")} for now, because it could not start. Check it with "Test server" in Settings > MCP Servers.`;
  }

  /** Same chat, minus the owner servers that broke; a new session if the agent cannot reload. */
  async #reloadWithoutBroken(session: AcpSession): Promise<void> {
    session.reloadWithoutBroken = false;
    session.asleep = false;
    const { usable } = this.#withoutBrokenServers(session.ownerServers ?? []);
    const mcpServers = [...(session.ownServers ?? []), ...usable];
    session.ownerServers = usable;
    if (this.#agentCapabilities.loadSession === true) {
      try {
        await this.#call(
          "session/load",
          { sessionId: session.acpSessionId, cwd: session.cwd, mcpServers },
          AcpAgentClient.SESSION_OPEN_MS,
        );
        return;
      } catch (error) {
        this.emit(
          "diagnostic",
          `${this.#config.label}: reload without a broken server failed (${String(error)})`,
        );
      }
    }
    const result = await this.#call<Record<string, unknown>>("session/new", {
      cwd: session.cwd,
      mcpServers,
    });
    session.acpSessionId = requiredString(result, "sessionId");
    session.instructionsSent = false;
    session.carry = lastWords((await this.#readTranscript(session.threadId)).thread.turns ?? []);
    session.modelValue = null;
    await this.#saveSessionAlias(session.threadId, session.acpSessionId).catch(() => undefined);
  }

  #finishTurn(session: AcpSession, turn: ActiveTurn, status: string, error: unknown): void {
    if (session.activeTurn !== turn) return;
    // Antigravity may only say so in its answer ("The MCP server 'x' failed to initialize").
    for (const name of failedMcpServers(turn.text)) this.#markServerBroken(name);
    if (turn.mcpFailed) {
      // The answer is only that error; the turn fails with a plain reason and Sahkarmi sends the
      // message again once, in the same chat reloaded without that server.
      status = "failed";
      error = new Error(
        `The tool server "${turn.mcpFailed}" could not start in ${this.#config.label}. ${MCP_SERVER_SKIPPED_HINT}. Fix it with "Test server" in Settings > MCP Servers.`,
      );
      turn.text = "";
      turn.thought = "";
      session.reloadWithoutBroken = true;
    }
    session.activeTurn = null;
    this.#clearSilenceWatch(turn);
    if (status === "interrupted" || turn.cancelledBySahkarmi) {
      session.drainingSince = Date.now();
      session.lastStaleUpdateAt = Date.now();
    }
    const threadId = session.threadId;
    for (const tool of turn.tools.values()) {
      if (tool.status === "inProgress") {
        tool.status = status === "completed" ? "completed" : "failed";
        this.#emitItem(threadId, turn.id, tool, true);
      }
    }
    if (turn.thought.trim()) {
      this.#emitItem(
        threadId,
        turn.id,
        {
          id: `${turn.id}:thought`,
          type: "agentMessage",
          text: turn.thought.trim(),
          phase: "commentary",
        },
        true,
      );
    }
    const finalText = cleanAgentText(turn.text);
    // A turn with nothing said leaves no empty bubble behind (the owner gets a note instead).
    if (finalText.trim()) {
      this.#emitItem(
        threadId,
        turn.id,
        { id: turn.itemId, type: "agentMessage", text: finalText },
        true,
      );
    }
    if (status === "failed" && error) {
      this.emit("notification", {
        method: "error",
        params: { threadId, turnId: turn.id, message: errorMessage(error) },
      });
    }
    // Save the turn to Sahkarmi's transcript before announcing it as finished: a thread read
    // right after completion (the renderer refreshes then) must already contain this answer.
    const announce = () =>
      this.emit("notification", {
        method: "turn/completed",
        params: { threadId, turn: { id: turn.id, status } },
      });
    // Closed with the app: cut off, not failed. The next start reads this and goes on (fault 54).
    const kept = this.#ended && status === "failed" ? "interrupted" : status;
    void this.#appendTranscript(session, turn, kept).then(announce, (cause) => {
      this.emit("diagnostic", `${this.#config.label}: transcript not saved (${String(cause)})`);
      announce();
    });
  }

  #handleSessionUpdate(params: unknown): void {
    const sessionId = getString(params, "sessionId");
    const update = isRecord(params) && isRecord(params.update) ? params.update : null;
    if (!sessionId || !update) return;
    const session = [...this.#sessions.values()].find((item) => item.acpSessionId === sessionId);
    if (session && update.sessionUpdate === "usage_update") {
      this.#emitUsage(session.threadId, update);
      return;
    }
    const turn = session?.activeTurn;
    if (session && !turn && session.drainingSince !== null) {
      // The cancelled answer is still streaming; note it so the next turn keeps waiting.
      session.lastStaleUpdateAt = Date.now();
      return;
    }
    // Updates outside a turn are history replays from session/load; Sahkarmi keeps its own.
    if (!session || !turn) return;
    this.#clearSilenceWatch(turn);
    this.#startGraceUntil = null;
    // It speaks or works on, so the line about a lost run meant another coworker. Its last words
    // may come just after the line, through the other pipe: those do not count.
    if (
      turn.givenUp?.unsure &&
      Date.now() - turn.givenUp.at > 5 * LOG_BEHIND_MS &&
      WORKS_ON.has(getString(update, "sessionUpdate") ?? "")
    ) {
      turn.givenUp = undefined;
    }

    switch (update.sessionUpdate) {
      case "agent_message_chunk": {
        let delta = contentText(update.content);
        if (!delta) return;
        if (turn.textBreakPending && turn.text && !/\s$/.test(turn.text) && !/^\s/.test(delta)) {
          delta = `\n\n${delta}`;
        }
        turn.textBreakPending = false;
        turn.allowedStep = undefined;
        turn.text += delta;
        const checkWindow =
          turn.text.length <= 160 ? turn.text : turn.text.slice(-Math.max(delta.length + 80, 160));
        if (turn.leakedToolCall || LEAKED_TOOL_CALL_HINT.test(checkWindow)) {
          turn.leakedToolCall = true;
          return;
        }
        // The engine's private notes (its chat summary) are held back; only the answer streams.
        const shown = stripPrivateNotes(turn.text);
        const shownBefore = turn.shownLength ?? 0;
        if (shown.length <= shownBefore) return;
        turn.shownLength = shown.length;
        this.emit("notification", {
          method: "item/agentMessage/delta",
          params: {
            threadId: session.threadId,
            turnId: turn.id,
            itemId: turn.itemId,
            delta: shown.slice(shownBefore),
          },
        });
        return;
      }
      case "agent_thought_chunk":
        turn.thought += contentText(update.content);
        return;
      case "plan": {
        // ACP agents send their whole task list each time it changes.
        const entries = Array.isArray(update.entries) ? update.entries : [];
        this.emit("notification", {
          method: "turn/plan/updated",
          params: {
            threadId: session.threadId,
            turnId: turn.id,
            explanation: null,
            plan: entries.map((entry) => ({
              step: getString(entry, "content") ?? "",
              status: getString(entry, "status") ?? "pending",
            })),
          },
        });
        return;
      }
      case "tool_call":
      case "tool_call_update": {
        const toolCallId = getString(update, "toolCallId");
        if (!toolCallId) return;
        if (update.sessionUpdate === "tool_call") turn.textBreakPending = true;
        const output = toolOutput(update);
        const shownAs = shownStep(turn, toolCallId, update);
        // The work itself was seen: only the question about it is closed here.
        const answered =
          output?.trim() === NEVER_EXECUTED &&
          [...(turn.askedAs?.values() ?? [])].includes(toolCallId);
        if (answered) return;
        const previous = turn.tools.get(shownAs);
        const status = toolStatus(getString(update, "status")) ?? previous?.status ?? "inProgress";
        const item: ThreadItem = {
          id: `tool:${turn.id}:${shownAs}`,
          type: "toolUse",
          tool: getString(update, "title") ?? previous?.tool ?? getString(update, "kind") ?? "tool",
          arguments: update.rawInput ?? previous?.arguments ?? null,
          output: output ?? (previous?.output === NEVER_EXECUTED ? null : previous?.output) ?? null,
          status,
        };
        turn.tools.set(shownAs, item);
        if (status === "completed" || (turn.allowedStep && turn.allowedStep !== toolCallId)) {
          turn.allowedStep = undefined;
        }
        this.#emitItem(session.threadId, turn.id, item, status !== "inProgress");
        return;
      }
      default:
        return;
    }
  }

  #emitItem(threadId: string, turnId: string, item: ThreadItem, completed: boolean): void {
    this.emit("notification", {
      method: completed ? "item/completed" : "item/started",
      params: { threadId, turnId, item },
    });
  }

  /**
   * Closes a quiet chat inside the shared program (A16 point 8), only where the agent can both
   * close a session and load it again: the chat is saved there and nothing is lost.
   */
  async #releaseThread(threadId: string): Promise<{ released: boolean; stillOpen: boolean }> {
    const released = await this.#closeQuietSession(threadId);
    // Never asked to close: it is as open as before and need not be loaded again.
    const session = this.#sessions.get(threadId);
    return { released, stillOpen: session !== undefined && !session.asleep };
  }

  async #closeQuietSession(threadId: string): Promise<boolean> {
    const session = this.#sessions.get(threadId);
    const sessions = this.#agentCapabilities.sessionCapabilities;
    const canClose = isRecord(sessions) && Boolean(sessions.close);
    if (!session || session.activeTurn || session.asleep) return false;
    if (!canClose || this.#agentCapabilities.loadSession !== true) return false;
    session.asleep = true;
    try {
      await this.#call("session/close", { sessionId: session.acpSessionId }, 10_000);
      return true;
    } catch (error) {
      // It may be half closed: loading it again before the next turn is right either way.
      this.emit("diagnostic", `${this.#config.label}: session/close failed (${String(error)})`);
      return false;
    }
  }

  #requireSession(threadId: string): AcpSession {
    const session = this.#sessions.get(threadId);
    if (!session) throw new Error(`Unknown ${this.#config.label} session: ${threadId}`);
    return session;
  }

  // ---------------------------------------------------------------------------
  // Transcripts (ACP has no "read thread" call, so Sahkarmi keeps its own history)

  /** One turn per line (`.jsonl`); chats saved before 0.24 used one `.json` file per thread. */
  #transcriptPath(threadId: string, legacy = false): string {
    const name = threadId.replace(/[^A-Za-z0-9_-]/g, "_");
    return join(this.#config.transcriptDir, `${name}.${legacy ? "json" : "jsonl"}`);
  }

  async #readTranscript(threadId: string): Promise<ThreadResponse> {
    const lines = await readFile(this.#transcriptPath(threadId), "utf8").catch(() => null);
    const turns =
      lines === null ? await this.#readLegacyTranscript(threadId) : parseTurnLines(lines);
    // A chat saved before the notes filter existed may still hold the engine's private notes.
    for (const turn of turns) {
      if (!Array.isArray(turn.items)) continue;
      for (const item of turn.items) {
        if (isRecord(item) && item.type === "agentMessage" && typeof item.text === "string") {
          item.text = cleanAgentText(item.text);
        }
      }
    }
    return { thread: { id: threadId, turns } };
  }

  async #readLegacyTranscript(threadId: string): Promise<TurnRecord[]> {
    try {
      const parsed: unknown = JSON.parse(
        await readFile(this.#transcriptPath(threadId, true), "utf8"),
      );
      return isRecord(parsed) && Array.isArray(parsed.turns) ? (parsed.turns as TurnRecord[]) : [];
    } catch {
      return [];
    }
  }

  /**
   * Writes `turns` as the whole `.jsonl` file (atomic rename), then removes an old `.json` copy.
   * Used once to convert a chat saved in the old format, and to trim a very long one.
   */
  async #rewriteTranscript(threadId: string, turns: TurnRecord[]): Promise<void> {
    const path = this.#transcriptPath(threadId);
    const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
    const body = turns.map((item) => `${JSON.stringify(item)}\n`).join("");
    await writeFile(temporary, body, { mode: 0o600 });
    await rename(temporary, path);
    await rm(this.#transcriptPath(threadId, true), { force: true });
  }

  async #appendTranscript(session: AcpSession, turn: ActiveTurn, status: string): Promise<void> {
    await mkdir(this.#config.transcriptDir, { recursive: true, mode: 0o700 });
    const path = this.#transcriptPath(session.threadId);
    const existing = await stat(path).catch(() => null);
    if (!existing) {
      const legacy = await this.#readLegacyTranscript(session.threadId);
      if (legacy.length) await this.#rewriteTranscript(session.threadId, legacy.slice(-500));
    }
    const record: TurnRecord = {
      id: turn.id,
      status,
      startedAt: Math.floor(Date.now() / 1_000),
      items: [
        {
          id: turn.id,
          type: "userMessage",
          clientId: turn.id,
          content: [{ type: "text", text: turn.userText }],
        },
        ...turn.tools.values(),
        ...(cleanAgentText(turn.text)
          ? [{ id: turn.itemId, type: "agentMessage", text: cleanAgentText(turn.text) }]
          : []),
      ],
    };
    // Each turn adds one line instead of rewriting the whole chat.
    await appendFile(path, `${JSON.stringify(record)}\n`, { mode: 0o600 });
    // A very long chat is trimmed to its last 500 turns now and then (as the old format was).
    if ((existing?.size ?? 0) > TRANSCRIPT_COMPACT_BYTES) {
      const turns = parseTurnLines(await readFile(path, "utf8"));
      if (turns.length > 500) await this.#rewriteTranscript(session.threadId, turns.slice(-500));
    }
  }

  // ---------------------------------------------------------------------------
  // Loopback MCP bridge for Sahkarmi's dynamic tools

  async #mcpServersFor(token: string, route: McpRoute): Promise<unknown[]> {
    const capabilities = isRecord(this.#agentCapabilities.mcpCapabilities)
      ? this.#agentCapabilities.mcpCapabilities
      : {};
    if (route.namespaces.size === 0) return [];
    if (capabilities.http !== true && !toolBridgeProgram()) {
      this.emit(
        "diagnostic",
        `${this.#config.label} does not accept HTTP MCP servers; Sahkarmi tools are unavailable to it.`,
      );
      return [];
    }
    const port = await this.#ensureMcpServer();
    return [...route.namespaces.keys()].flatMap((namespace) => {
      const url = `http://127.0.0.1:${port}/mcp/${token}/${encodeURIComponent(namespace)}`;
      if (capabilities.http === true) return [{ type: "http", name: namespace, url, headers: [] }];
      return bridgedToolServer(this.#config.transcriptDir, namespace, url) ?? [];
    });
  }

  async #ensureMcpServer(): Promise<number> {
    if (this.#mcpPort !== null) return this.#mcpPort;
    const server = createServer((request, response) => void this.#handleMcpHttp(request, response));
    // The agent's HTTP client reuses connections longer than Node's 5 s default: a socket Node
    // closed while the agent reused it failed a tool call ("forcibly closed by the remote host").
    server.keepAliveTimeout = 120_000;
    server.headersTimeout = 125_000;
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    this.#mcpServer = server;
    this.#mcpPort = (server.address() as AddressInfo).port;
    return this.#mcpPort;
  }

  async #handleMcpHttp(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const [, prefix, token, rawNamespace] = (request.url ?? "").split("/");
    const route = prefix === "mcp" && token ? this.#mcpRoutes.get(token) : undefined;
    const namespace = route?.namespaces.get(decodeURIComponent(rawNamespace ?? ""));
    if (!route || !namespace) {
      response.writeHead(404).end();
      return;
    }
    if (request.method !== "POST") {
      response.writeHead(request.method === "DELETE" ? 200 : 405).end();
      return;
    }
    let body: unknown;
    try {
      body = JSON.parse(await readBody(request));
    } catch {
      sendJson(response, 400, {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      });
      return;
    }
    const messages = Array.isArray(body) ? body : [body];
    const replies: unknown[] = [];
    for (const message of messages) {
      const reply = await this.#handleMcpMessage(route, namespace, message);
      if (reply) replies.push(reply);
    }
    if (replies.length === 0) {
      response.writeHead(202).end();
      return;
    }
    sendJson(response, 200, Array.isArray(body) ? replies : replies[0]);
  }

  async #handleMcpMessage(
    route: McpRoute,
    namespace: DynamicNamespace,
    message: unknown,
  ): Promise<unknown> {
    if (!isRecord(message) || typeof message.method !== "string") return null;
    const id = message.id;
    if (id === undefined || id === null) return null; // notification
    const reply = (result: unknown) => ({ jsonrpc: "2.0", id, result });
    const fail = (code: number, text: string) => ({
      jsonrpc: "2.0",
      id,
      error: { code, message: text },
    });
    switch (message.method) {
      case "initialize":
        return reply({
          protocolVersion: getString(message.params, "protocolVersion") ?? "2025-03-26",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: namespace.name, version: "0.2.2" },
        });
      case "ping":
        return reply({});
      case "tools/list":
        return reply({ tools: namespace.tools });
      case "tools/call": {
        const name = getString(message.params, "name");
        if (!name || !route.threadId) return fail(-32602, "Unknown tool or session.");
        const session = this.#sessions.get(route.threadId);
        // A tool it calls is a sign of life, also when the agent says nothing of it: a long wait
        // for a page (3r) is not a silent AI.
        if (session?.activeTurn) this.#clearSilenceWatch(session.activeTurn);
        try {
          const result = await this.#callServerRequest("item/tool/call", {
            threadId: route.threadId,
            turnId: session?.activeTurn?.id ?? randomUUID(),
            callId: randomUUID(),
            namespace: namespace.name,
            tool: name,
            arguments: isRecord(message.params) ? (message.params.arguments ?? {}) : {},
          });
          return reply(toMcpResult(result));
        } catch (error) {
          return reply({ content: [{ type: "text", text: errorMessage(error) }], isError: true });
        }
      }
      default:
        return fail(-32601, `Method not found: ${message.method}`);
    }
  }

  #callServerRequest(method: string, params: unknown): Promise<unknown> {
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      this.#serverRequests.set(id, { resolve, reject });
      this.emit("request", { id, method, params });
    });
  }

  // ---------------------------------------------------------------------------
  // JSON-RPC over stdio

  #call<T>(method: string, params: unknown, timeoutMs?: number): Promise<T> {
    const id = this.#nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer =
        timeoutMs === undefined
          ? null
          : setTimeout(() => {
              this.#pending.delete(id);
              reject(new Error(`${this.#config.label} did not answer \`${method}\` in time.`));
            }, timeoutMs);
      const clear = () => {
        if (timer) clearTimeout(timer);
      };
      this.#pending.set(id, {
        resolve: (value) => {
          clear();
          resolve(value as T);
        },
        reject: (error) => {
          clear();
          reject(error);
        },
      });
      try {
        this.#write({ jsonrpc: "2.0", id, method, params });
      } catch (error) {
        clear();
        this.#pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  #write(message: unknown): void {
    if (!this.#child?.stdin.writable) throw new Error(`${this.#config.label} is not running.`);
    this.#child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  #onStdout(chunk: string): void {
    this.#buffer += chunk;
    let start = 0;
    let newline = this.#buffer.indexOf("\n", start);
    while (newline >= 0) {
      const line = this.#buffer.slice(start, newline).trim();
      start = newline + 1;
      newline = this.#buffer.indexOf("\n", start);
      if (!line) continue;
      let message: unknown;
      try {
        message = JSON.parse(line);
      } catch {
        this.emit("diagnostic", `${this.#config.label}: ${line.slice(0, 500)}`);
        continue;
      }
      this.#onMessage(message);
    }
    if (start > 0) {
      this.#buffer = this.#buffer.slice(start);
    }
  }

  #onMessage(message: unknown): void {
    if (!isRecord(message)) return;
    const method = typeof message.method === "string" ? message.method : null;
    const id = message.id as RequestId | undefined;
    if (!method && typeof id === "number") {
      const pending = this.#pending.get(id);
      if (!pending) return;
      this.#pending.delete(id);
      if (isRecord(message.error)) {
        pending.reject(new Error(getString(message.error, "message") ?? "ACP request failed."));
      } else {
        pending.resolve(message.result ?? {});
      }
      return;
    }
    if (!method) return;
    if (id === undefined) {
      if (method === "session/update") this.#handleSessionUpdate(message.params);
      return;
    }
    if (method === "session/request_permission") {
      const sessionId = getString(message.params, "sessionId");
      const session = [...this.#sessions.values()].find((item) => item.acpSessionId === sessionId);
      if (session?.activeTurn) this.#clearSilenceWatch(session.activeTurn);
      void this.#answerPermission(id, message.params).then((answer) => {
        if (session?.activeTurn && allowedAnswer(message.params, answer)) {
          const call = isRecord(message.params)
            ? getString(message.params.toolCall, "toolCallId")
            : "";
          session.activeTurn.allowedStep = call || "step";
        }
        if (this.#child?.stdin.writable) this.#write(answer);
      });
      return;
    }
    this.#write({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Sahkarmi does not implement ${method}.` },
    });
  }

  /** ACP usage_update: context tokens in use and the session's running cost (an estimate). */
  #emitUsage(threadId: string, update: Record<string, unknown>): void {
    const used = typeof update.used === "number" ? update.used : null;
    const size = typeof update.size === "number" ? update.size : null;
    const cost = isRecord(update.cost) ? update.cost : null;
    const amount =
      cost && typeof cost.amount === "number" && (cost.currency ?? "USD") === "USD"
        ? cost.amount
        : null;
    this.emit("notification", {
      method: "sahkarmi/usage",
      params: {
        threadId,
        context: used !== null && size !== null ? { used, size } : null,
        sessionKey: `${this.#instanceId}:${threadId}`,
        tokens: null,
        costUsd: amount,
      },
    });
  }

  /**
   * The agent asks before a tool call. Sahkarmi's permission policy decides (through the
   * `sahkarmi/permission` server request, which may wait for the owner); the agent's own
   * "always allow" options are never chosen, so every call comes back here.
   */
  async #answerPermission(id: RequestId, params: unknown): Promise<unknown> {
    const options =
      isRecord(params) && Array.isArray(params.options) ? params.options.filter(isRecord) : [];
    const toolCall = isRecord(params) && isRecord(params.toolCall) ? params.toolCall : {};
    const acpSessionId = isRecord(params) ? getString(params, "sessionId") : null;
    const session = [...this.#sessions.values()].find(
      (candidate) => candidate.acpSessionId === acpSessionId,
    );
    const locations = Array.isArray(toolCall.locations) ? toolCall.locations.filter(isRecord) : [];
    let allowed = false;
    try {
      const verdict = await this.#callServerRequest("sahkarmi/permission", {
        threadId: session?.threadId ?? null,
        source: "acp",
        // The number its step is shown and noted under.
        itemId:
          session?.activeTurn && getString(toolCall, "toolCallId")
            ? `tool:${session.activeTurn.id}:${getString(toolCall, "toolCallId")}`
            : null,
        kind: getString(toolCall, "kind"),
        title: getString(toolCall, "title") ?? "Tool call",
        rawInput: toolCall.rawInput ?? null,
        paths: locations
          .map((location) => getString(location, "path"))
          .filter((path): path is string => Boolean(path)),
      });
      allowed = isRecord(verdict) && verdict.allowed === true;
    } catch {
      allowed = false;
    }
    const choice = allowed
      ? options.find((option) => option.kind === "allow_once")
      : (options.find((option) => option.kind === "reject_once") ??
        options.find((option) => option.kind === "reject_always"));
    return choice
      ? {
          jsonrpc: "2.0",
          id,
          result: { outcome: { outcome: "selected", optionId: choice.optionId } },
        }
      : { jsonrpc: "2.0", id, result: { outcome: { outcome: "cancelled" } } };
  }

  #fail(error: Error): void {
    if (!this.#running) return;
    this.#running = false;
    this.#child = null;
    for (const pending of this.#pending.values()) pending.reject(error);
    this.#pending.clear();
    this.emit("exit", error);
  }
}

// -----------------------------------------------------------------------------
// Helpers

function readNamespaces(params: unknown): Map<string, DynamicNamespace> {
  const namespaces = new Map<string, DynamicNamespace>();
  const dynamicTools =
    isRecord(params) && Array.isArray(params.dynamicTools) ? params.dynamicTools : [];
  for (const entry of dynamicTools) {
    if (!isRecord(entry) || entry.type !== "namespace" || typeof entry.name !== "string") continue;
    const tools = Array.isArray(entry.tools)
      ? entry.tools.filter(isRecord).map((tool) => ({
          name: String(tool.name),
          description: typeof tool.description === "string" ? tool.description : "",
          inputSchema: tool.inputSchema ?? tool.parameters ?? { type: "object", properties: {} },
        }))
      : [];
    namespaces.set(entry.name, { name: entry.name, tools });
  }
  return namespaces;
}

/** The effort ("thought_level") setting a session reports, without its "default" entry. */
export function readEffortOption(
  result: unknown,
): { id: string; options: string[]; current: string | null } | null {
  if (!isRecord(result) || !Array.isArray(result.configOptions)) return null;
  const option = result.configOptions
    .filter(isRecord)
    .find((item) => item.category === "thought_level" || item.id === "effort");
  if (!option || typeof option.id !== "string" || !Array.isArray(option.options)) return null;
  const options = option.options
    .filter(isRecord)
    .map((item) => item.value)
    .filter((value): value is string => typeof value === "string" && value !== "default");
  if (!options.length) return null;
  return {
    id: option.id,
    options,
    current: typeof option.currentValue === "string" ? option.currentValue : null,
  };
}

function readCurrentModel(result: unknown): string | null {
  if (!isRecord(result) || !Array.isArray(result.configOptions)) return null;
  const model = result.configOptions
    .filter(isRecord)
    .find((item) => item.id === "model" || item.category === "model");
  return model && typeof model.currentValue === "string" ? model.currentValue : null;
}

const EFFORT_ORDER = ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"];

/**
 * The level to send for the coworker's effort: the same one when the model has it, otherwise
 * the nearest lower one (the nearest at all when nothing is lower). "ultra" becomes "max".
 */
export function closestEffort(wanted: string, available: string[]): string | null {
  if (!available.length) return null;
  if (available.includes(wanted)) return wanted;
  const target = EFFORT_ORDER.indexOf(wanted === "ultra" ? "max" : wanted);
  if (available.includes(EFFORT_ORDER[target] ?? "")) return EFFORT_ORDER[target] ?? null;
  const ranked = available
    .map((value) => ({ value, rank: EFFORT_ORDER.indexOf(value) }))
    .filter((item) => item.rank >= 0);
  if (!ranked.length) return null;
  const lower = ranked.filter((item) => item.rank <= target).sort((a, b) => b.rank - a.rank)[0];
  return (lower ?? ranked.sort((a, b) => a.rank - b.rank)[0])?.value ?? null;
}

export function readModelOptions(result: unknown): AcpModelOption[] {
  if (!isRecord(result)) return [];
  const configOptions = Array.isArray(result.configOptions)
    ? result.configOptions.filter(isRecord)
    : [];
  const modelConfig = configOptions.find(
    (option) => option.id === "model" || option.category === "model",
  );
  if (modelConfig && Array.isArray(modelConfig.options)) {
    return modelConfig.options
      .flatMap((option) =>
        isRecord(option) && Array.isArray(option.options) ? option.options : [option],
      )
      .filter(isRecord)
      .filter((option) => typeof option.value === "string")
      .map((option) => ({
        value: option.value as string,
        name: String(option.name ?? option.value),
      }));
  }
  // Older ACP agents expose models as { availableModels: [{ modelId, name }] }.
  const models =
    isRecord(result.models) && Array.isArray(result.models.availableModels)
      ? result.models.availableModels.filter(isRecord)
      : [];
  return models
    .filter((model) => typeof model.modelId === "string")
    .map((model) => ({
      value: model.modelId as string,
      name: String(model.name ?? model.modelId),
    }));
}

/** Heads the list of attached files in the prompt; the agent opens them by these paths. */
const ATTACHED_FILES_LINE = "Attached files (open them by these exact paths):";

function readInput(params: unknown): { text: string; links: string[] } {
  const items =
    isRecord(params) && Array.isArray(params.input) ? params.input.filter(isRecord) : [];
  const text = items
    .filter((item) => item.type === "text" && typeof item.text === "string")
    .map((item) => item.text as string)
    .join("\n");
  const links = items
    .filter(
      (item) =>
        (item.type === "mention" || item.type === "localImage") && typeof item.path === "string",
    )
    .map((item) => item.path as string);
  return { text, links };
}

function contentText(content: unknown): string {
  if (isRecord(content) && content.type === "text" && typeof content.text === "string")
    return content.text;
  return "";
}

function toolStatus(status: string | null): string | null {
  if (status === "completed") return "completed";
  if (status === "failed") return "failed";
  if (status === "pending" || status === "in_progress") return "inProgress";
  return null;
}

/** Google's program closes its own question so, also when the step was done under a new number. */
const NEVER_EXECUTED = "Tool call was approved but never executed.";

function stepFile(input: unknown, key: "TargetFile" | "file_path"): string | null {
  const path = getString(input, key);
  return path ? path.replaceAll("\\", "/").toLowerCase() : null;
}

/**
 * The number a step is shown under. Google's program asks about a file under one number and
 * writes it under another: the write takes the row of the oldest open question about that file.
 */
function shownStep(turn: ActiveTurn, toolCallId: string, update: Record<string, unknown>): string {
  const known = turn.askedAs?.get(toolCallId);
  if (known) return known;
  // Only a step that writes: reading the file later says nothing about the write.
  const writes =
    getString(update, "kind") === "edit" || /\bedit_file\b/.test(getString(update, "title") ?? "");
  const file =
    writes && !turn.tools.has(toolCallId) ? stepFile(update.rawInput, "file_path") : null;
  if (!file) return toolCallId;
  const taken = new Set(turn.askedAs?.values());
  for (const [asked, item] of turn.tools) {
    if (taken.has(asked) || stepFile(item.arguments, "TargetFile") !== file) continue;
    // A refused question, or one that failed for a reason of its own, keeps its row.
    if (item.status === "completed") continue;
    if (item.status === "failed" && item.output !== NEVER_EXECUTED) continue;
    turn.askedAs ??= new Map();
    turn.askedAs.set(toolCallId, asked);
    return asked;
  }
  return toolCallId;
}

function toolOutput(update: Record<string, unknown>): string | null {
  const parts: string[] = [];
  if (Array.isArray(update.content)) {
    for (const block of update.content.filter(isRecord)) {
      if (block.type === "content") parts.push(contentText(block.content));
      else if (block.type === "diff" && typeof block.path === "string")
        parts.push(`Edited ${block.path}`);
    }
  }
  const text = parts.filter(Boolean).join("\n");
  if (text) return text;
  if (update.rawOutput === undefined || update.rawOutput === null) return null;
  return typeof update.rawOutput === "string" ? update.rawOutput : JSON.stringify(update.rawOutput);
}

function freeLimitMessage(config: AcpAgentConfig): string {
  return (
    `${config.label}'s ${FREE_LIMIT_REACHED_HINT}: its server answered "Free usage limit ` +
    'reached" for every free model. It resets on its own later. To keep working now, sign in ' +
    "with Google under Settings → AI and models (Gemini is free with a Google account), or " +
    "connect ChatGPT or Claude."
  );
}

function silentTurnMessage(
  config: AcpAgentConfig,
  modelValue: string | null,
  nextFree: string | null,
): string {
  const seconds = Math.round(silentTurnMs() / 1000);
  if (config.provider === "opencode" && nextFree) {
    return (
      `${config.label}'s free model ${modelValue ?? ""} did not start answering within ${seconds} ` +
      `seconds, which usually means its free usage limit is used up for now. ${NEXT_FREE_MODEL_HINT} ` +
      `(${nextFree}).`
    );
  }
  if (config.provider === "opencode") {
    return (
      `${config.label} did not start answering within ${seconds} seconds. On the free model this ` +
      "usually means OpenCode's free usage limit is used up for now (its own log says \"Free " +
      'usage limit reached"): try again later, or connect Claude, ChatGPT or Google Antigravity ' +
      "under Settings \u2192 AI and models."
    );
  }
  return `${config.label} did not start answering within ${seconds} seconds. Try again, or switch this coworker to another model.`;
}

/** The answer picks an option the program itself calls "allow". */
function allowedAnswer(params: unknown, answer: unknown): boolean {
  const result = isRecord(answer) ? answer.result : null;
  const outcome = isRecord(result) ? result.outcome : null;
  const chosen = getString(outcome, "optionId");
  const options = isRecord(params) && Array.isArray(params.options) ? params.options : [];
  return options.some(
    (option) =>
      getString(option, "optionId") === chosen &&
      Boolean(getString(option, "kind")?.startsWith("allow")),
  );
}

function stopStatus(stopReason: string | null): string {
  if (stopReason === "cancelled") return "interrupted";
  if (stopReason === "refusal") return "failed";
  return "completed";
}

function toMcpResult(result: unknown): { content: unknown[]; isError: boolean } {
  const content: unknown[] = [];
  if (isRecord(result) && Array.isArray(result.contentItems)) {
    for (const item of result.contentItems.filter(isRecord)) {
      if (item.type === "inputText" && typeof item.text === "string") {
        content.push({ type: "text", text: item.text });
      } else if (item.type === "inputImage" && typeof item.imageUrl === "string") {
        const match = item.imageUrl.match(/^data:([^;]+);base64,(.+)$/s);
        if (match) content.push({ type: "image", mimeType: match[1], data: match[2] });
      }
    }
  }
  return { content, isError: isRecord(result) && result.success === false };
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_MCP_BODY_BYTES) {
        reject(new Error("MCP request too large."));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

function requiredString(value: unknown, key: string): string {
  const result = getString(value, key);
  if (!result) throw new Error(`${key} is required.`);
  return result;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

/** Some free models print their tool call as text ("type=tool_call tool=… <|func_arg_name|>…"). */
const LEAKED_TOOL_CALL_HINT = /type=tool_call\s+tool=|<\|func_arg_(?:name|value)\|>/;

export function stripLeakedToolCalls(text: string): string {
  if (!LEAKED_TOOL_CALL_HINT.test(text)) return text;
  return text
    .replace(/\u200b?type=tool_call\s+tool=[^\s<]+(?:<\|func_arg_(?:name|value)\|>[^<]*)*/g, "")
    .replace(/<\|[a-z_]+\|>/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/**
 * OpenCode shortens a long chat with a summary written for itself, in a fixed Markdown shape
 * ("## Objective … ## Work State … ## Next Move … ## Relevant Files"). Through ACP that summary
 * streams like an answer, so it is cut out here: it is the engine's private notes, not a reply.
 */
const PRIVATE_NOTES_START = /(^|\n)[ \t]*#{1,3}[ \t]*Objective[ \t]*(?=\n|$)/;
const PRIVATE_NOTES_HEADINGS = ["Work State", "Next Move", "Relevant Files"];
const PRIVATE_NOTES_LAST = /\n[ \t]*#{1,3}[ \t]*Relevant Files[ \t]*\n/;

/** Text that may still turn out to be the start of the notes is held back until it is clear. */
function mayBecomePrivateNotes(text: string): boolean {
  const head = text.trim();
  return (
    head.length < 16 &&
    /^#{0,3}[ \t]*(?:O(?:b(?:j(?:e(?:c(?:t(?:i(?:ve?)?)?)?)?)?)?)?)?$/.test(head)
  );
}

export function stripPrivateNotes(text: string): string {
  if (!text) return text;
  const start = PRIVATE_NOTES_START.exec(text);
  if (!start) return mayBecomePrivateNotes(text) ? "" : text;
  const from = start.index + start[1].length;
  const before = text.slice(0, from);
  const notes = text.slice(from);
  // Not the engine's shape (an answer may have an "Objective" heading of its own): keep it.
  const headings = PRIVATE_NOTES_HEADINGS.filter((heading) =>
    new RegExp(`\\n[ \\t]*#{1,3}[ \\t]*${heading}\\b`).test(notes),
  ).length;
  const partial = notes.length < 4_000 && headings < PRIVATE_NOTES_HEADINGS.length;
  if (!partial && headings < 2) return text;
  const last = PRIVATE_NOTES_LAST.exec(notes);
  if (!last) return before.trimEnd();
  // The notes end with the "Relevant Files" bullets; the first paragraph after them that is not a
  // bullet or heading is the answer again.
  const rest = notes.slice(last.index + last[0].length);
  const answer = /\n[ \t]*\n(?![ \t]*(?:[-*]|\d+\.|#))/.exec(rest);
  if (!answer) return before.trimEnd();
  const after = rest.slice(answer.index).trimStart();
  return [before.trimEnd(), after].filter(Boolean).join("\n\n");
}

/** The agent's text as the chat shows it: no echoed tool calls, no private notes. */
export function cleanAgentText(text: string): string {
  return stripLeakedToolCalls(stripPrivateNotes(text));
}

/** Turns from a `.jsonl` transcript; a torn last line from a crash is skipped. */
function parseTurnLines(text: string): TurnRecord[] {
  const turns: TurnRecord[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const parsed: unknown = JSON.parse(line);
      if (isRecord(parsed) && typeof parsed.id === "string")
        turns.push(parsed as unknown as TurnRecord);
    } catch {
      // Skip a partial line.
    }
  }
  return turns;
}

function killProcessTree(pid: number): void {
  execFile("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, () => undefined);
}

/**
 * A force-closed app leaves the Antigravity helper and its workers running from the app's own
 * runtime folder. Before starting a new helper, end those whose parent process is gone. Only
 * processes launched from that folder are touched, never another install's copy.
 */
function sweepOrphanedRuntimeProcesses(executable: string): void {
  if (process.platform !== "win32" || !/[\\/]runtime[\\/]/i.test(executable)) return;
  const folder = dirname(executable).replaceAll("'", "''");
  const script = [
    `$dir = '${folder}\\'`,
    "Get-CimInstance Win32_Process | Where-Object {",
    "  $_.ExecutablePath -and $_.ExecutablePath.StartsWith($dir, [StringComparison]::OrdinalIgnoreCase) -and",
    "  -not (Get-Process -Id $_.ParentProcessId -ErrorAction SilentlyContinue)",
    "} | ForEach-Object { taskkill /PID $_.ProcessId /T /F | Out-Null }",
  ].join("\n");
  execFile(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true, timeout: 15_000 },
    () => undefined,
  );
}

/** Said in a turn's error when an owner MCP server was left out; AgentService resends once. */
export const MCP_SERVER_SKIPPED_HINT = "Sahkarmi now works without it and sends your message again";

/** Names of MCP servers an agent reported as failing to load. */
export function failedMcpServers(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(
    /MCP load failed for ([^\s:"'\\]+)|MCP server '([^']+)' failed to initialize/g,
  )) {
    const name = match[1] ?? match[2];
    if (name) names.add(name);
  }
  return [...names];
}

/** The last messages of a chat, for the session that carries it on. */
function lastWords(turns: Array<{ items?: unknown }>): string | null {
  const lines = turns.slice(-8).flatMap((turn) =>
    (Array.isArray(turn.items) ? turn.items : []).flatMap((item) => {
      if (!isRecord(item)) return [];
      if (item.type === "agentMessage" && typeof item.text === "string") {
        return item.text.trim() ? [`You: ${item.text.trim().slice(0, 600)}`] : [];
      }
      if (item.type !== "userMessage") return [];
      const said = readInput({ input: item.content }).text.trim();
      return said ? [`Owner: ${said.slice(0, 600)}`] : [];
    }),
  );
  if (lines.length === 0) return null;
  return `<earlier_in_this_chat>\n${lines.join("\n").slice(-6_000)}\n</earlier_in_this_chat>`;
}

function serverNames(servers: unknown[]): string[] {
  return servers
    .map((server) => (isRecord(server) && typeof server.name === "string" ? server.name : ""))
    .filter(Boolean);
}
