import type { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { AgentProvider } from "./agent-client";
import { readCustomMcpServers } from "./mcp-servers";
import { type MuseServeOptions, scrubMuseText } from "./muse-cli";
import { MuseConnection, uuidv7 } from "./muse-connection";
import { MuseToolBridge, type MuseToolServers, readToolNamespaces } from "./muse-tools";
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

/**
 * Meta Muse route 2: Sahkarmi drives Meta's own `muse serve` over Meta's Muse Session Protocol
 * (MSP) and turns it into the App Server notifications AgentService already understands, as the
 * ACP and Claude adapters do.
 *
 * Why its own client and not one more ACP agent: `muse acp` exists, but Meta marks it
 * experimental, signs in only through an editor link (no device code to show here, no sign-out,
 * no account read), and an ACP permission answer cannot tell whether Muse ran a step by its own
 * rule. MSP has typed account calls (account/read, account/loginStart with a device code,
 * account/loginCompleted, account/logout), a typed quota failure, and an approval record flow
 * whose `approval/resolved` names who decided (user, policy or llmJudge) and whether the action
 * may run. (meta-models.github.io/muse-code-sdk/1.5, guides/msp-concepts/approvals.)
 *
 * Sahkarmi's gate decides every step Muse asks about:
 * - Sessions start in Meta's "Ask me" profile (reviewer authority `human`), so Meta's automated
 *   judge never decides; with no such profile the start is refused (fail closed).
 * - Mode `promptUnmatched` (ask before any action no rule covers).
 * - `approval/request` is answered with an empty presentation receipt; the decision goes as
 *   `approval/decide` with the server's own "once" choice. Sahkarmi never picks a session-wide or
 *   saved choice, so it never creates a rule that would skip it later. Denied, nothing runs
 *   (Meta: "If you reject the held stage, nothing runs").
 * Known limit (Meta's words): "File reads and in-workspace write_file and edit_file writes still
 * pass in any mode." Sahkarmi's own default also lets reads and writes inside the coworker's own
 * folder through; when the owner asks for writes to be asked about, the host starts with
 * `--disable-write` (see MuseServeOptions).
 */

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string];
}

export interface MuseClientConfig {
  executable: string;
  /** Sahkarmi's own per-chat transcripts and the host's working folder. */
  transcriptDir: string;
  /** Starts the host with --disable-write (see MuseServeOptions.writesNeedApproval). */
  writesNeedApproval?: () => boolean;
  env?: NodeJS.ProcessEnv;
  spawnImpl?: typeof spawn;
  version?: string;
}

/** The label Sahkarmi uses for Muse in messages. */
export const MUSE_LABEL = "Meta Muse";
/** Words AgentService reads as a used-up plan (isQuotaError) and moves to the next account. */
export const MUSE_USAGE_LIMIT_MESSAGE =
  "Meta Muse: the usage limit of this Muse Code account is used up for now.";

interface MuseSession {
  threadId: string;
  sessionId: string;
  instructions: string;
  instructionsSent: boolean;
  cwd: string;
  roots: string[];
  activeTurn: MuseTurn | null;
  /** The route of Sahkarmi's own tools for this chat (muse-tools.ts), when Muse took them. */
  toolToken: string | null;
  /** The owner's own tool servers: Muse takes none, said once in the chat (A19). */
  toolsLeft: string[];
}

interface MuseTurn {
  id: string;
  /** Muse's own turn id, once the ack names it. */
  museTurnId: string | null;
  userText: string;
  text: string;
  thought: string;
  agentItemId: string;
  tools: Map<string, ThreadItem>;
  /** Approvals the owner allowed in this turn (a multi-stage command is asked about once). */
  allowed: Set<string>;
}

/** What Sahkarmi's gate is asked: the same shape the ACP adapter sends. */
export interface MusePermissionAsk {
  kind: string | null;
  title: string;
  rawInput: Record<string, unknown> | null;
  paths: string[];
}

/** Turns an MSP approval subject into the question for Sahkarmi's gate. Unknown kinds ask. */
export function musePermissionAsk(params: unknown): MusePermissionAsk {
  const subject = isRecord(params) && isRecord(params.subject) ? params.subject : {};
  const kind = getString(subject, "kind");
  const toolName = getString(subject, "toolName") ?? getString(params, "toolName") ?? "tool";
  switch (kind) {
    case "shell": {
      const command = getString(subject, "command") ?? "";
      return {
        kind: "execute",
        title: command || "Run a command",
        rawInput: { command },
        paths: [],
      };
    }
    case "fileAccess": {
      const path = getString(subject, "path");
      const access = getString(subject, "access");
      return {
        kind: access === "read" ? "read" : "edit",
        title: `${access === "read" ? "Read" : "Change"} ${path ?? "a file"}`,
        rawInput: { path, access },
        paths: path ? [path] : [],
      };
    }
    case "network": {
      const host = getString(subject, "host") ?? "";
      const protocol = getString(subject, "protocol") ?? "https";
      return {
        kind: "fetch",
        title: `Reach ${host}`,
        rawInput: { url: `${protocol}://${host}` },
        paths: [],
      };
    }
    case "process":
      return {
        kind: "execute",
        title: `Control ${getString(subject, "target") ?? "a program"}`,
        rawInput: { command: `control ${getString(subject, "target") ?? "a program"}` },
        paths: [],
      };
    default:
      // tool, unixSocket, computerUseTakeover and any kind Sahkarmi does not know yet: shown with
      // the tool's name and arguments, and asked about (never allowed automatically).
      return {
        kind: null,
        title: `${toolName}${kind ? ` (${kind})` : ""}`,
        rawInput: { arguments: getString(params, "rawArgs") ?? "" },
        paths: [],
      };
  }
}

interface ApprovalChoice {
  choiceId: string;
  decision: string;
  scope: string;
}

/**
 * The server's own choice for Sahkarmi's verdict, never one Sahkarmi builds. Allowed: the plain
 * "approved" choice for this one request only. Denied: a plain "denied" choice (this request
 * only when offered). Null when the menu has no such choice: then the step is not allowed.
 */
export function museChoiceFor(params: unknown, allowed: boolean): ApprovalChoice | null {
  const choices = (
    isRecord(params) && Array.isArray(params.availableChoices) ? params.availableChoices : []
  ).filter(
    (choice): choice is ApprovalChoice =>
      isRecord(choice) &&
      typeof choice.choiceId === "string" &&
      typeof choice.decision === "string" &&
      typeof choice.scope === "string",
  );
  if (allowed) {
    return (
      choices.find((choice) => choice.decision === "approved" && choice.scope === "once") ?? null
    );
  }
  return (
    choices.find((choice) => choice.decision === "denied" && choice.scope === "once") ??
    choices.find((choice) => choice.decision === "denied") ??
    choices.find((choice) => choice.decision === "abort") ??
    null
  );
}

export class MuseClient extends EventEmitter<ClientEvents> {
  readonly provider: AgentProvider = "muse";
  readonly #config: MuseClientConfig;
  #connection: MuseConnection | null = null;
  #running = false;
  /** Meta's "Ask me" profile id from permissionProfile/list (reviewer authority human). */
  #askMeProfile: string | null = null;
  readonly #sessions = new Map<string, MuseSession>();
  readonly #threadBySession = new Map<string, string>();
  readonly #serverRequests = new Map<
    RequestId,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();
  /** Approvals already answered (approval id + requirement), so a re-sent one is not asked twice. */
  readonly #decided = new Set<string>();
  #models: Array<{ model: string; displayName: string }> = [];
  /** Meta granted "sessionMcp" at initialize: sessions may take Sahkarmi's own tools. */
  #sessionMcp = false;
  readonly #tools = new MuseToolBridge((call) => this.#callTool(call));

  constructor(config: MuseClientConfig) {
    super();
    this.#config = config;
  }

  get running(): boolean {
    return this.#running;
  }

  /** The arguments the host was (or will be) started with. */
  serveOptions(): MuseServeOptions {
    return { writesNeedApproval: this.#config.writesNeedApproval?.() ?? true };
  }

  start(): void {
    if (this.#connection) return;
    const connection = new MuseConnection({
      executable: this.#config.executable,
      cwd: this.#config.transcriptDir,
      serve: this.serveOptions(),
      env: this.#config.env,
      spawnImpl: this.#config.spawnImpl,
    });
    this.#connection = connection;
    this.#running = true;
    connection.on("diagnostic", (line) => this.emit("diagnostic", `${MUSE_LABEL}: ${line}`));
    connection.on("notification", (method, params) => this.#onNotification(method, params));
    connection.on("request", (id, method, params) => this.#onServerRequest(id, method, params));
    connection.once("exit", (error) => {
      if (!this.#running) return;
      this.#running = false;
      this.#connection = null;
      this.emit("exit", error);
    });
    connection.start();
  }

  async stop(): Promise<void> {
    this.#running = false;
    const connection = this.#connection;
    this.#connection = null;
    const stopped = new Error(`${MUSE_LABEL} stopped.`);
    for (const pending of this.#serverRequests.values()) pending.reject(stopped);
    this.#serverRequests.clear();
    this.#sessions.clear();
    this.#threadBySession.clear();
    this.#sessionMcp = false;
    await Promise.all([connection?.stop(), this.#tools.close()]);
  }

  async request<T>(method: string, params: unknown): Promise<T> {
    if (method === "thread/read") {
      return (await this.#readTranscript(requiredString(params, "threadId"))) as T;
    }
    const connection = this.#connection;
    if (!this.#running || !connection) throw new Error(`${MUSE_LABEL} is not running.`);
    switch (method) {
      case "initialize":
        await this.#initialize(connection);
        return {} as T;
      case "account/read":
        return (await readMuseAccount(connection)) as T;
      case "account/rateLimits/read":
        return { rateLimits: null, rateLimitsByLimitId: null } as T;
      case "model/list":
        return {
          stale: false,
          data: [{ model: "muse:default", displayName: "Muse Code default" }, ...this.#models],
        } as T;
      case "plugin/list":
        return { marketplaces: [] } as T;
      case "thread/start": {
        const session = await this.#startSession(connection, params, null);
        return { thread: { id: session.threadId } } as T;
      }
      case "thread/resume": {
        const threadId = requiredString(params, "threadId");
        const existing = this.#sessions.get(threadId);
        if (existing) {
          existing.instructions =
            getString(params, "developerInstructions") ?? existing.instructions;
          existing.instructionsSent = false;
          existing.toolsLeft = readCustomMcpServers(params).map((server) => server.name);
        } else {
          await this.#resumeSession(connection, params, threadId);
        }
        return { thread: { id: threadId } } as T;
      }
      case "turn/start":
        return (await this.#startTurn(connection, params)) as T;
      case "turn/interrupt": {
        const session = this.#requireSession(requiredString(params, "threadId"));
        await connection.call("turn/interrupt", {
          sessionId: session.sessionId,
          commandId: uuidv7(),
          ...(session.activeTurn?.museTurnId ? { turnId: session.activeTurn.museTurnId } : {}),
        });
        return {} as T;
      }
      case "thread/compact/start":
        return {} as T;
      default:
        throw new Error(`${MUSE_LABEL} adapter does not implement ${method}.`);
    }
  }

  notify(): void {
    // AgentService's own notifications are for Codex; Muse needs none of them.
  }

  respond(id: RequestId, result: unknown): void {
    const pending = this.#serverRequests.get(id);
    this.#serverRequests.delete(id);
    pending?.resolve(result);
  }

  respondError(id: RequestId, error: RpcError): void {
    const pending = this.#serverRequests.get(id);
    this.#serverRequests.delete(id);
    // A gate question that failed is a "no" (#decide); a tool call reports the failure.
    pending?.reject(new Error(error.message || "The request failed."));
  }

  async #initialize(connection: MuseConnection): Promise<void> {
    const result = await connection.call<Record<string, unknown>>("initialize", {
      clientInfo: { name: "sahkarmi", title: "Sahkarmi", version: this.#config.version ?? "0" },
      // Account calls are experimental in Meta's schema. Sahkarmi draws no question dialogs:
      // the host then withholds userInput/request (Meta: userInputDialogs false).
      // "sessionMcp" lets a session take Sahkarmi's own tools (config.mcpServers); a host that
      // does not grant it simply leaves it out of grantedCapabilities.
      capabilities: {
        experimentalApi: true,
        userInputDialogs: false,
        requestedCapabilities: ["sessionMcp"],
      },
    });
    this.#sessionMcp =
      isRecord(result) &&
      Array.isArray(result.grantedCapabilities) &&
      result.grantedCapabilities.includes("sessionMcp");
    connection.notify("initialized");
    const listed = await connection.call<Record<string, unknown>>("permissionProfile/list", {});
    const profiles = Array.isArray(listed.profiles) ? listed.profiles.filter(isRecord) : [];
    const askMe = profiles.find(
      (profile) =>
        profile.available === true &&
        profile.reviewerAuthority === "human" &&
        typeof profile.profileId === "string",
    );
    if (!askMe) {
      throw new Error(
        `${MUSE_LABEL} offers no "Ask me" permission profile on this computer, so Sahkarmi cannot check each step. Nothing was started.`,
      );
    }
    this.#askMeProfile = askMe.profileId as string;
    try {
      const catalog = await connection.call<Record<string, unknown>>("model/list", {}, 10_000);
      this.#models = (Array.isArray(catalog.models) ? catalog.models : [])
        .filter(isRecord)
        .map((row) => {
          const id = getString(row, "modelId") ?? getString(row, "id");
          return id
            ? {
                model: `muse:${id}`,
                displayName: getString(row, "displayName") ?? getString(row, "label") ?? id,
              }
            : null;
        })
        .filter((row): row is { model: string; displayName: string } => row !== null);
    } catch {
      this.#models = [];
    }
  }

  async #startSession(
    connection: MuseConnection,
    params: unknown,
    threadId: string | null,
    tools: MuseToolServers | null = null,
  ): Promise<MuseSession> {
    const cwd = requiredString(params, "cwd");
    const roots = workspaceRoots(params, cwd);
    const model = getString(params, "model");
    const offered = tools ?? (await this.#toolServers(params));
    let result: Record<string, unknown>;
    try {
      result = await connection.call<Record<string, unknown>>("session/start", {
        commandId: uuidv7(),
        workspaceRoot: cwd,
        workspaceRoots: roots,
        approvalMode: "promptUnmatched",
        permissionProfile: this.#requireAskMe(),
        ...(model && model !== "default" ? { modelId: model } : {}),
        ...(offered ? { config: { mcpServers: offered.mcpServers } } : {}),
      });
    } catch (error) {
      if (offered) this.#tools.drop(offered.token);
      throw error;
    }
    const sessionId = getString(isRecord(result.session) ? result.session : {}, "sessionId");
    if (!sessionId) {
      if (offered) this.#tools.drop(offered.token);
      throw new Error(`${MUSE_LABEL} did not open a session.`);
    }
    const session: MuseSession = {
      threadId: threadId ?? sessionId,
      sessionId,
      instructions: getString(params, "developerInstructions") ?? "",
      instructionsSent: false,
      cwd,
      roots,
      activeTurn: null,
      toolToken: offered?.token ?? null,
      toolsLeft: readCustomMcpServers(params).map((server) => server.name),
    };
    this.#track(session);
    return session;
  }

  /** Sahkarmi's own tools as the session's config.mcpServers, only when Meta granted it. */
  async #toolServers(params: unknown): Promise<MuseToolServers | null> {
    if (!this.#sessionMcp) return null;
    return this.#tools.serversFor(null, readToolNamespaces(params));
  }

  async #resumeSession(
    connection: MuseConnection,
    params: unknown,
    threadId: string,
  ): Promise<void> {
    const offered = await this.#toolServers(params);
    try {
      const result = await connection.call<Record<string, unknown>>("session/resume", {
        commandId: uuidv7(),
        sessionId: threadId,
        permissionProfile: this.#requireAskMe(),
        excludeItems: true,
        ...(offered ? { config: { mcpServers: offered.mcpServers } } : {}),
      });
      const sessionId =
        getString(isRecord(result.session) ? result.session : {}, "sessionId") ?? threadId;
      await connection.call("session/setApprovalMode", {
        commandId: uuidv7(),
        sessionId,
        mode: "promptUnmatched",
      });
      this.#track({
        threadId,
        sessionId,
        instructions: getString(params, "developerInstructions") ?? "",
        instructionsSent: false,
        cwd: requiredString(params, "cwd"),
        roots: workspaceRoots(params, requiredString(params, "cwd")),
        activeTurn: null,
        toolToken: offered?.token ?? null,
        toolsLeft: readCustomMcpServers(params).map((server) => server.name),
      });
    } catch {
      // The session is gone (another computer, a cleared log): a fresh one carries the chat on
      // under the same thread; Sahkarmi's own transcript keeps what was said.
      await this.#startSession(connection, params, threadId, offered);
    }
  }

  readonly #toldTools = new Set<string>();

  #track(session: MuseSession): void {
    const replaced = this.#sessions.get(session.threadId);
    if (replaced?.toolToken && replaced.toolToken !== session.toolToken) {
      this.#tools.drop(replaced.toolToken);
    }
    this.#sessions.set(session.threadId, session);
    this.#threadBySession.set(session.sessionId, session.threadId);
    if (session.toolToken) this.#tools.bind(session.toolToken, session.threadId);
  }

  #requireAskMe(): string {
    if (!this.#askMeProfile) throw new Error(`${MUSE_LABEL} is not ready yet.`);
    return this.#askMeProfile;
  }

  async #startTurn(connection: MuseConnection, params: unknown): Promise<unknown> {
    const session = this.#requireSession(requiredString(params, "threadId"));
    if (session.activeTurn) throw new Error(`The ${MUSE_LABEL} chat already has a running task.`);
    const names = session.toolsLeft.splice(0);
    const told = `${session.threadId}:${names.join()}`;
    if (names.length > 0 && !this.#toldTools.has(told)) {
      this.#toldTools.add(told);
      const message = `${MUSE_LABEL} takes no outside tools, so it works without ${names.join(", ")}.`;
      this.emit("notification", {
        method: "sahkarmi/notice",
        params: {
          ...{ threadId: session.threadId, code: "mcp_skipped", message },
          ...{ why: "none", names },
        },
      });
    }
    const clientId = getString(params, "clientUserMessageId");
    const id = clientId ?? randomUUID();
    const text = inputText(params);
    const turn: MuseTurn = {
      id,
      museTurnId: null,
      userText: text,
      text: "",
      thought: "",
      agentItemId: `${id}:assistant`,
      tools: new Map(),
      allowed: new Set(),
    };
    session.activeTurn = turn;
    const instructions =
      !session.instructionsSent && session.instructions
        ? `<sahkarmi_coworker_instructions>\n${session.instructions}\n</sahkarmi_coworker_instructions>\n\n`
        : "";
    session.instructionsSent = true;
    this.emit("notification", {
      method: "turn/started",
      params: { threadId: session.threadId, turn: { id, status: "inProgress" } },
    });
    try {
      const ack = await connection.call<Record<string, unknown>>("turn/start", {
        sessionId: session.sessionId,
        commandId: uuidv7(),
        input: [{ type: "text", text: `${instructions}${text}` }],
        displayText: text,
      });
      turn.museTurnId = getString(ack, "turnId");
    } catch (error) {
      this.#finishTurn(session, "failed", errorText(error));
    }
    return { turn: { id, status: "inProgress" } };
  }

  // -------------------------------------------------------------------------------------------
  // What Muse streams back

  #onNotification(method: string, params: unknown): void {
    const sessionId = getString(params, "sessionId");
    const threadId = sessionId ? this.#threadBySession.get(sessionId) : undefined;
    const session = threadId ? this.#sessions.get(threadId) : undefined;
    switch (method) {
      case "approval/requested":
        // The same payload as the approval/request frame; answered there only.
        return;
      case "approval/resolved":
        this.#noteResolved(params);
        return;
      case "item/started":
      case "item/updated":
      case "item/completed":
        if (session?.activeTurn) this.#onItem(session, method, params);
        return;
      case "item/delta":
        if (session?.activeTurn) this.#onDelta(session, params);
        return;
      case "turn/completed":
        if (session?.activeTurn) this.#onTurnCompleted(session, params);
        return;
      default:
        return;
    }
  }

  #onItem(session: MuseSession, method: string, params: unknown): void {
    const turn = session.activeTurn as MuseTurn;
    const item = isRecord(params) && isRecord(params.item) ? params.item : null;
    if (!item) return;
    const kind = getString(item, "kind");
    const itemId = getString(item, "itemId") ?? randomUUID();
    const done = method === "item/completed";
    if (kind === "agentMessage") {
      const text = getString(item, "text");
      if (done && typeof text === "string" && text.length >= turn.text.length) {
        const more = text.slice(turn.text.length);
        turn.text = text;
        if (more) this.#emitDelta(session, more);
      }
      return;
    }
    if (kind === "reasoning") {
      if (done) turn.thought = `${turn.thought}${getString(item, "text") ?? ""}`;
      return;
    }
    if (kind !== "toolCall") return;
    const status = getString(item, "status") ?? (done ? "completed" : "inProgress");
    const tool: ThreadItem = {
      id: `tool:${turn.id}:${itemId}`,
      type: "toolUse",
      tool: getString(item, "tool") ?? getString(item, "displayLabel") ?? "tool",
      arguments: parseArgs(getString(item, "args")),
      output: getString(item, "visibleOutput") ?? null,
      status:
        status === "inProgress" ? "inProgress" : status === "completed" ? "completed" : "failed",
    };
    turn.tools.set(itemId, tool);
    this.emit("notification", {
      method: tool.status === "inProgress" ? "item/started" : "item/completed",
      params: { threadId: session.threadId, turnId: turn.id, item: tool },
    });
  }

  #onDelta(session: MuseSession, params: unknown): void {
    const field = getString(params, "field") ?? "text";
    const delta = getString(params, "delta");
    if (field !== "text" || !delta) return;
    // Only the answer streams; a reasoning item's text arrives with its completion.
    const turn = session.activeTurn as MuseTurn;
    turn.text += delta;
    this.#emitDelta(session, delta);
  }

  #emitDelta(session: MuseSession, delta: string): void {
    const turn = session.activeTurn as MuseTurn;
    this.emit("notification", {
      method: "item/agentMessage/delta",
      params: { threadId: session.threadId, turnId: turn.id, itemId: turn.agentItemId, delta },
    });
  }

  #onTurnCompleted(session: MuseSession, params: unknown): void {
    const turn = session.activeTurn as MuseTurn;
    const museTurnId = getString(params, "turnId");
    if (turn.museTurnId && museTurnId && museTurnId !== turn.museTurnId) return;
    const terminal = getString(params, "terminal");
    const error = isRecord(params) && isRecord(params.error) ? params.error : null;
    // The Usage page: this turn's own token numbers, and the limit when Muse says it is reached.
    const turnUsage = museTurnTokens(params);
    if (turnUsage) {
      this.emit("notification", {
        method: "sahkarmi/usage",
        params: { threadId: session.threadId, turnUsage },
      });
    }
    const limit = error ? museQuotaLimit(error.quota) : null;
    if (limit) {
      this.emit("notification", {
        method: "sahkarmi/usage",
        params: { threadId: session.threadId, limits: [limit], limitsSource: MUSE_LIMIT_SOURCE },
      });
    }
    if (terminal === "completed" || terminal === "cancelled") {
      this.#finishTurn(session, terminal === "completed" ? "completed" : "interrupted", null);
      return;
    }
    // Meta: "Clients branch on presence [of quota], never by parsing message."
    if (error && error.quota !== undefined && error.quota !== null) {
      this.#finishTurn(session, "failed", MUSE_USAGE_LIMIT_MESSAGE);
      return;
    }
    const kind = getString(error, "kind");
    const message =
      kind === "authRequired"
        ? `${MUSE_LABEL}: Muse Code is signed out on this computer. Connect it again in Settings.`
        : `${MUSE_LABEL}: ${scrubMuseText(getString(error, "message") ?? "the task stopped.")}`;
    this.#finishTurn(session, "failed", message);
  }

  #finishTurn(session: MuseSession, status: string, error: string | null): void {
    const turn = session.activeTurn;
    if (!turn) return;
    session.activeTurn = null;
    const threadId = session.threadId;
    for (const tool of turn.tools.values()) {
      if (tool.status !== "inProgress") continue;
      tool.status = status === "completed" ? "completed" : "failed";
      this.emit("notification", {
        method: "item/completed",
        params: { threadId, turnId: turn.id, item: tool },
      });
    }
    if (turn.text.trim()) {
      this.emit("notification", {
        method: "item/completed",
        params: {
          threadId,
          turnId: turn.id,
          item: { id: turn.agentItemId, type: "agentMessage", text: turn.text.trim() },
        },
      });
    }
    if (error) {
      this.emit("notification", {
        method: "error",
        params: { threadId, turnId: turn.id, message: error },
      });
    }
    const announce = () =>
      this.emit("notification", {
        method: "turn/completed",
        params: { threadId, turn: { id: turn.id, status } },
      });
    void this.#appendTranscript(session, turn, status).then(announce, () => announce());
  }

  // -------------------------------------------------------------------------------------------
  // Approvals: Muse asks, Sahkarmi's gate answers

  #onServerRequest(id: RequestId, method: string, params: unknown): void {
    const connection = this.#connection;
    if (!connection) return;
    if (method !== "approval/request") {
      connection.respondError(id, -32601, `Sahkarmi does not answer ${method}.`);
      return;
    }
    // The answer to the request is only a receipt (Meta: it changes no state); the decision
    // travels as approval/decide.
    connection.respond(id, {});
    void this.#decide(connection, params);
  }

  async #decide(connection: MuseConnection, params: unknown): Promise<void> {
    const approvalId = getString(params, "approvalId");
    const sessionId = getString(params, "sessionId");
    const requirement = isRecord(params) ? params.currentRequirementId : null;
    if (!approvalId || !sessionId || !isRecord(requirement)) return;
    const key = `${approvalId}#${String(requirement.sourceIndex)}`;
    if (this.#decided.has(key)) return;
    this.#decided.add(key);
    const threadId = this.#threadBySession.get(sessionId) ?? null;
    const turn = threadId ? this.#sessions.get(threadId)?.activeTurn : null;
    let allowed = false;
    if (turn?.allowed.has(approvalId)) {
      // A later stage of a command the owner already allowed as a whole (the gate saw the full
      // command text).
      allowed = true;
    } else {
      const ask = musePermissionAsk(params);
      try {
        const verdict = await this.#askGate({ threadId, source: "acp", ...ask });
        allowed = isRecord(verdict) && verdict.allowed === true;
      } catch {
        allowed = false;
      }
    }
    let choice = museChoiceFor(params, allowed);
    if (allowed && !choice) {
      // No "this time only" choice on the menu: Sahkarmi never grants more, so it says no.
      this.emit("diagnostic", `${MUSE_LABEL}: no one-time choice offered; the step was refused.`);
      allowed = false;
      choice = museChoiceFor(params, false);
    }
    if (allowed) turn?.allowed.add(approvalId);
    if (!choice || !this.#running) {
      if (this.#running && turn) {
        await connection
          .call("turn/interrupt", { sessionId, commandId: uuidv7() })
          .catch(() => undefined);
      }
      return;
    }
    await connection
      .call("approval/decide", {
        sessionId,
        commandId: uuidv7(),
        approvalId,
        requirementId: requirement,
        choiceId: choice.choiceId,
      })
      .catch((error: unknown) =>
        this.emit("diagnostic", `${MUSE_LABEL}: approval answer failed (${errorText(error)})`),
      );
  }

  #askGate(params: Record<string, unknown>): Promise<unknown> {
    return this.#serverRequest("sahkarmi/permission", params);
  }

  /**
   * One of Sahkarmi's own tools, called by Muse through the session's MCP server: AgentService
   * answers it as the same `item/tool/call` the other AIs send, through the same checks.
   */
  #callTool(call: {
    threadId: string;
    namespace: string;
    tool: string;
    arguments: unknown;
  }): Promise<unknown> {
    if (!this.#running) return Promise.reject(new Error(`${MUSE_LABEL} is not running.`));
    const turn = this.#sessions.get(call.threadId)?.activeTurn;
    return this.#serverRequest("item/tool/call", {
      threadId: call.threadId,
      turnId: turn?.id ?? randomUUID(),
      callId: randomUUID(),
      namespace: call.namespace,
      tool: call.tool,
      arguments: call.arguments,
    });
  }

  #serverRequest(method: string, params: Record<string, unknown>): Promise<unknown> {
    const id = `muse-${randomUUID()}`;
    return new Promise((resolve, reject) => {
      this.#serverRequests.set(id, { resolve, reject });
      this.emit("request", { id, method, params });
    });
  }

  /** A step Muse let through by its own rule (not Sahkarmi's answer) is noted in the log. */
  #noteResolved(params: unknown): void {
    const by = getString(params, "resolvedBy");
    if (by && by !== "user" && getString(params, "policyResult") === "allow") {
      this.emit("diagnostic", `${MUSE_LABEL}: a step was allowed by Muse's own ${by} rule.`);
    }
  }

  #requireSession(threadId: string): MuseSession {
    const session = this.#sessions.get(threadId);
    if (!session) throw new Error(`Unknown ${MUSE_LABEL} chat: ${threadId}`);
    return session;
  }

  // -------------------------------------------------------------------------------------------
  // Sahkarmi's own transcript (one turn per line), so a chat reads while Muse is stopped

  #transcriptPath(threadId: string): string {
    return join(this.#config.transcriptDir, `${threadId.replace(/[^A-Za-z0-9_-]/g, "_")}.jsonl`);
  }

  async #readTranscript(threadId: string): Promise<ThreadResponse> {
    const text = await readFile(this.#transcriptPath(threadId), "utf8").catch(() => "");
    const turns: TurnRecord[] = [];
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        const turn: unknown = JSON.parse(line);
        if (isRecord(turn) && typeof turn.id === "string")
          turns.push(turn as unknown as TurnRecord);
      } catch {
        // A torn last line is skipped.
      }
    }
    return { thread: { id: threadId, turns } };
  }

  async #appendTranscript(session: MuseSession, turn: MuseTurn, status: string): Promise<void> {
    await mkdir(this.#config.transcriptDir, { recursive: true, mode: 0o700 });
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
        ...(turn.text.trim()
          ? [{ id: turn.agentItemId, type: "agentMessage", text: turn.text.trim() }]
          : []),
      ],
    };
    await appendFile(this.#transcriptPath(session.threadId), `${JSON.stringify(record)}\n`, {
      mode: 0o600,
    });
  }
}

/**
 * Muse's projected sign-in (account/read): which lane is in effect and a display label. A stored
 * key or the browser sign-in both count; the label is shown, never logged.
 */
export async function readMuseAccount(connection: MuseConnection): Promise<AccountReadResult> {
  const state = await connection.call<Record<string, unknown>>("account/read");
  const lane = getString(state, "state");
  if (lane === "accountLogin" || lane === "apiKey" || lane === "envKey") {
    return {
      account: { type: "muse", email: getString(state, "label"), planType: lane },
      requiresOpenaiAuth: false,
    };
  }
  return { account: null, requiresOpenaiAuth: state.credentialRequired !== false };
}

/** Where the Usage page says a Muse limit came from. */
export const MUSE_LIMIT_SOURCE = "Muse Code turn/completed error.quota";

function tokenCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null;
}

/**
 * One turn's tokens from Meta's `turn/completed` `usage` (TokenUsage: inputTokens, outputTokens,
 * cachedTokens, reasoningTokens). The total is input plus output, as Meta reports them; cached
 * and reasoning tokens are counted inside those by the provider's own convention, so they are
 * not added again. Only numbers Muse sent are used, never estimates.
 */
export function museTurnTokens(
  params: unknown,
): { total: number; input: number | null; output: number | null } | null {
  const usage = isRecord(params) && isRecord(params.usage) ? params.usage : null;
  if (!usage) return null;
  const input = tokenCount(usage.inputTokens);
  const output = tokenCount(usage.outputTokens);
  if (input === null && output === null) return null;
  return { total: (input ?? 0) + (output ?? 0), input, output };
}

/**
 * Meta's typed quota failure (QuotaDetail: limitKind, resetsAtMs) as one Usage page limit row:
 * used up, and when Muse says it resets. It carries no account name, key or message text.
 */
export function museQuotaLimit(quota: unknown): {
  id: string;
  label: string;
  usedPercent: number;
  resetsAt: string | null;
  status: "limited";
} | null {
  if (quota === undefined || quota === null) return null;
  const rawKind = isRecord(quota) ? getString(quota, "limitKind") : null;
  const kind = rawKind?.replace(/[^A-Za-z0-9]/g, "").slice(0, 40) || "limit";
  const resetsAtMs = isRecord(quota) ? tokenCount(quota.resetsAtMs) : null;
  return {
    id: `muse:${kind}`,
    label: kind === "tierLimit" ? "Plan limit" : `Plan limit (${kind})`,
    usedPercent: 100,
    resetsAt: resetsAtMs === null ? null : new Date(resetsAtMs).toISOString(),
    status: "limited",
  };
}

function requiredString(params: unknown, key: string): string {
  const value = getString(params, key);
  if (!value) throw new Error(`Missing ${key}.`);
  return value;
}

function workspaceRoots(params: unknown, cwd: string): string[] {
  const listed =
    isRecord(params) && Array.isArray(params.runtimeWorkspaceRoots)
      ? params.runtimeWorkspaceRoots.filter((root): root is string => typeof root === "string")
      : [];
  return [cwd, ...listed.filter((root) => root !== cwd)];
}

function inputText(params: unknown): string {
  const input = isRecord(params) && Array.isArray(params.input) ? params.input : [];
  return input
    .filter(isRecord)
    .map((part) => (part.type === "text" && typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n");
}

function parseArgs(text: string | null): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorText(error: unknown): string {
  return scrubMuseText(error instanceof Error ? error.message : String(error));
}
