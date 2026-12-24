import type { PermissionLevel } from "../../shared/ipc";
import type { DynamicToolCallParams, DynamicToolResult } from "../protocol";
import type { DesktopHostLike } from "./desktop-host";
import {
  DesktopArgumentError,
  type DesktopCall,
  parseDesktopCall,
  type ScreenshotTransform,
  type SensitiveDesktopStep,
  sensitiveDesktopStep,
} from "./desktop-tools";

export interface DesktopControlDeps {
  host: DesktopHostLike;
  /** The owner's current "Control this PC" level (Settings > Permissions). */
  level: () => PermissionLevel;
  /** Settings > Permissions > Ask every time: one yes never covers the next message. */
  askEveryTime?: () => boolean;
  /** Asks the permission service (and through it the owner) once; see the gate below. */
  authorize: (input: {
    botId: string;
    provider: string;
    threadId: string;
    /** Always the same words, so a deferred approval matches when the coworker repeats it. */
    action: string;
    reason: string;
    /** "shell" for a step that opens a command line (Win+R); otherwise desktop control. */
    category?: "desktop_control" | "shell" | SensitiveDesktopStep["category"];
  }) => Promise<{ allowed: boolean; reason: string }>;
  /** A line in that coworker's chat, so the owner always sees who is using the desktop. */
  notify: (botId: string, message: string) => void;
  botName: (botId: string) => string;
  now?: () => number;
  /**
   * During Hands-on Live: the screen's words after a step; "" when nothing changed since this
   * coworker was last told, null when the screen could not be read.
   */
  screenAfter?: (botId: string) => Promise<string | null>;
  /** During Open Dive: shows the owner where the next click lands (never in the AI's pictures). */
  pointAt?: (x: number, y: number) => Promise<void>;
}

/** Steps a "steps" list may hold: routine ones, each checked like a single step. */
const LIST_STEPS = new Set([
  "click",
  "type",
  "key",
  "scroll",
  "move",
  "show",
  "focus_window",
  "launch_app",
]);
/** Steps after which the screen has probably changed. */
const ACTION_STEPS = new Set([
  "click",
  "type",
  "key",
  "scroll",
  "drag",
  "launch_app",
  "close_window",
]);

/** Another coworker waits this long after the last desktop step before it may take over. */
const EXCLUSIVE_MS = 20_000;
/** In Open Dive, after this many steps in a row that change nothing the coworker stops and asks. */
const IDLE_STEPS = 3;
const IDLE_NOTE =
  "The last 3 steps changed nothing on the screen. Stop here: do not try again. Say in one short line what you tried and ask the owner what to do.";
/**
 * A chat gets one "is using your desktop" line, and another only after this long without a
 * desktop step there. Three minutes repeated it during one long task (a slow upload, a model
 * thinking) and after the coworker's last reply, when its follow-up turns checked the screen.
 */
const NOTICE_AGAIN_MS = 30 * 60_000;
export const DESKTOP_APPROVAL_ACTION = "Use this PC's screen, mouse and keyboard in any app";
export const LIVE_APPROVAL_ACTION = "Use this PC during a call";
const SCREENSHOT_TIMEOUT_MS = 30_000;
/** After the owner allows one send, that coworker may send again without a card for this long. */
const SEND_TRUST_MS = 15 * 60_000;
const LAUNCH_TIMEOUT_MS = 45_000;

function text(message: string, success = true): DynamicToolResult {
  return { success, contentItems: [{ type: "inputText", text: message }] };
}

/**
 * Runs the sahkarmi_desktop tools for every coworker, whatever its AI provider.
 *
 * Permission gate (category "desktop_control"):
 *   - "deny": every desktop tool is refused.
 *   - "auto" (or Auto mode): allowed, no card.
 *   - "ask" (the default): the first desktop step of a coworker files one approval card; once the
 *     owner approves, that coworker may use the desktop until Sahkarmi restarts, the owner
 *     changes the level, or the coworker is deleted. Pre-authorisations work as everywhere else.
 * Only one coworker drives the desktop at a time, and the first step after a quiet spell puts a
 * line in its chat saying it is using the desktop.
 */
/** "Report.xlsx - Excel" → "Excel": the app's own name ends most window titles. */
export function appNameOf(title: string): string {
  const parts = title
    .split(/\s[-–—|]\s/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (parts.at(-1) ?? title).slice(0, 40) || "this app";
}

export class DesktopControlService {
  readonly #deps: DesktopControlDeps;
  readonly #now: () => number;
  /** Coworkers the owner approved this session, with the level that was in force then. */
  readonly #approved = new Map<string, PermissionLevel>();
  readonly #lastStep = new Map<string, number>();
  readonly #transforms = new Map<string, ScreenshotTransform>();
  /** Text each coworker typed since its last approved send: Enter or a click may send it. */
  readonly #typed = new Map<string, string>();
  /** When each coworker's last send was allowed (ease of use: no card for every message). */
  readonly #sendTrustedAt = new Map<string, number>();
  #holder: { botId: string; at: number } | null = null;
  /** Coworkers in a Hands-on Live session (their approval lasts until Live ends). */
  readonly #liveBots = new Set<string>();
  /** Steps in a row that changed nothing on the screen, in the coworker's running turn (Live). */
  readonly #idle = new Map<string, { turnId: string; count: number }>();
  /** The window each coworker last brought forward or typed in, to notice when it has changed. */
  readonly #knownFront = new Map<string, { pid: number; title: string }>();
  /** How often each coworker was stopped: a running list of steps ends at a change. */
  readonly #stopped = new Map<string, number>();

  constructor(deps: DesktopControlDeps) {
    this.#deps = deps;
    this.#now = deps.now ?? Date.now;
  }

  /** True while the coworker holds an approval from this session (for tests and the UI). */
  isApproved(botId: string): boolean {
    return this.#approved.get(botId) === this.#deps.level();
  }

  forgetBot(botId: string): void {
    this.#approved.delete(botId);
    for (const chat of this.#lastStep.keys()) {
      if (chat.startsWith(`${botId}\n`)) this.#lastStep.delete(chat);
    }
    this.#transforms.delete(botId);
    this.#typed.delete(botId);
    this.#sendTrustedAt.delete(botId);
    this.#knownFront.delete(botId);
    if (this.#holder?.botId === botId) this.#holder = null;
  }

  /**
   * Hands-on Live starts: one approval covers using this PC for the whole Live session, so the
   * owner's spoken instructions run without a card for every routine step. Send, pay, post and
   * delete still ask each time. "auto" needs no card; "deny" stays denied.
   */
  async beginLive(input: {
    botId: string;
    provider: string;
    threadId: string;
  }): Promise<{ allowed: boolean; reason: string }> {
    const level = this.#deps.level();
    if (level === "deny") {
      return { allowed: false, reason: "Control this PC is turned off." };
    }
    if (level !== "auto" && this.#approved.get(input.botId) !== level) {
      const verdict = await this.#deps.authorize({
        ...input,
        action: LIVE_APPROVAL_ACTION,
        reason:
          "During this call you will talk and watch while the coworker sees the screen and works in your apps. Sending, paying, posting and deleting still ask you.",
      });
      if (!verdict.allowed) return verdict;
      this.#approved.set(input.botId, level);
    }
    this.#liveBots.add(input.botId);
    return { allowed: true, reason: "This call may use this PC." };
  }

  /** Hands-on Live ended: the session's authority goes with it. */
  endLive(botId: string): void {
    if (!this.#liveBots.delete(botId)) return;
    this.#approved.delete(botId);
    this.#sendTrustedAt.delete(botId);
    this.#typed.delete(botId);
    this.#idle.delete(botId);
    if (this.#holder?.botId === botId) this.#holder = null;
  }

  /**
   * Open Dive opened: the screen helper starts now, before the first words, so the first step
   * does not wait for it. Reads window titles only; nothing is touched and nothing is kept.
   */
  async warm(): Promise<void> {
    if (this.#deps.level() === "deny") return;
    await this.#deps.host.request({ op: "list_windows", includeMinimized: false });
  }

  /**
   * Hands-on Live's instant commands (scroll, tabs, back, open an app, show or click a control by
   * its exact name), run without asking an AI. Only for a coworker in a Live session. Lookups
   * read the front window; every action goes through handleDynamicTool, so the same permission
   * gate, Live authority, pause and one-coworker-at-a-time rules apply as for any coworker step.
   * Show and click act only when exactly one control has that name; otherwise nothing happens
   * and the phrase is left for the coworker.
   */
  async runInstant(
    botId: string,
    provider: string,
    threadId: string,
    command:
      | { kind: "scroll"; direction: "down" | "up" }
      | { kind: "tab"; direction: "next" | "previous" }
      | { kind: "back" }
      | { kind: "open"; target: string }
      | { kind: "show" | "click"; name: string }
      | { kind: "volume"; direction: "up" | "down" | "mute" }
      | { kind: "window"; name: string | null },
    platform: NodeJS.Platform = process.platform,
  ): Promise<{ done: boolean; reason: string }> {
    if (!this.#liveBots.has(botId)) return { done: false, reason: "No call is on." };
    const tool = (name: string, args: Record<string, unknown>) =>
      this.handleDynamicTool(
        {
          threadId,
          turnId: "live",
          callId: `live-${name}`,
          namespace: null,
          tool: name,
          arguments: args,
          botId,
        },
        provider,
      );
    const result = (reply: DynamicToolResult) => ({
      done: reply.success !== false,
      reason: reply.contentItems.map((item) => ("text" in item ? item.text : "")).join(" "),
    });
    const mac = platform === "darwin";
    switch (command.kind) {
      case "tab":
        return result(
          await tool("key", { keys: command.direction === "next" ? "ctrl+tab" : "ctrl+shift+tab" }),
        );
      case "volume":
        // Five presses are ten steps of a hundred: enough to hear, easy to undo.
        return result(
          await tool("key", {
            keys: `volume${command.direction}`,
            ...(command.direction === "mute" ? {} : { repeat: 5 }),
          }),
        );
      case "window": {
        const listing = await this.#deps.host.request({
          op: "list_windows",
          includeMinimized: command.name !== null,
        });
        const others = ((listing.windows as Record<string, unknown>[] | undefined) ?? []).filter(
          (window) => window.sahkarmi !== true && window.handle !== listing.foreground,
        );
        const wanted = command.name?.trim().toLocaleLowerCase();
        const matches = wanted
          ? others.filter(
              (window) =>
                appNameOf(String(window.title ?? ""))
                  .toLocaleLowerCase()
                  .includes(wanted) || String(window.process ?? "").toLocaleLowerCase() === wanted,
            )
          : // The windows come front to back: the next one is the one used before this.
            others.slice(0, 1);
        if (matches.length !== 1) {
          return { done: false, reason: matches.length === 0 ? "none" : "several" };
        }
        return result(await tool("focus_window", { handle: String(matches[0]?.handle) }));
      }
      case "back":
        return result(await tool("key", { keys: mac ? "cmd+[" : "alt+left" }));
      case "open":
        return result(await tool("launch_app", { target: command.target }));
      case "scroll": {
        const front = await this.#frontWindow();
        if (!front) return { done: false, reason: "No window is in front." };
        return result(
          await tool("scroll", {
            x: Math.round(front.x + front.width / 2),
            y: Math.round(front.y + front.height / 2),
            deltaY: command.direction === "down" ? 5 : -5,
          }),
        );
      }
      case "show":
      case "click": {
        const front = await this.#frontWindow();
        if (!front) return { done: false, reason: "No window is in front." };
        const tree = await this.#deps.host.request({
          op: "read_ui",
          handle: front.handle,
          maxDepth: 12,
        });
        const wanted = command.name.trim().toLocaleLowerCase();
        const matches = ((tree.nodes as Record<string, unknown>[] | undefined) ?? []).filter(
          (node) =>
            String(node.name ?? "")
              .trim()
              .toLocaleLowerCase() === wanted &&
            node.disabled !== true &&
            node.offscreen !== true,
        );
        if (matches.length !== 1) {
          return { done: false, reason: matches.length === 0 ? "none" : "several" };
        }
        const name = String(matches[0]?.name ?? command.name);
        return result(await tool(command.kind, { element: name, handle: front.handle }));
      }
    }
  }

  /**
   * One step the live model takes itself during Hands-on Live (type, press keys), only while
   * this coworker's Live session is on, through the same checks as any coworker step.
   */
  async runLiveStep(
    botId: string,
    provider: string,
    threadId: string,
    tool: "type" | "key",
    args: Record<string, unknown>,
  ): Promise<{ done: boolean; reason: string }> {
    if (!this.#liveBots.has(botId)) return { done: false, reason: "No call is on." };
    const reply = await this.handleDynamicTool(
      {
        threadId,
        turnId: "live",
        callId: `live-${tool}`,
        namespace: null,
        tool,
        arguments: args,
        botId,
      },
      provider,
    );
    return {
      done: reply.success !== false,
      reason: reply.contentItems.map((item) => ("text" in item ? item.text : "")).join(" "),
    };
  }

  /**
   * Ask-when-unsure: whether the window in front (not Sahkarmi) has exactly one usable control
   * with this name, read the same way an instant click finds it. Read-only: nothing is clicked.
   */
  async frontControl(name: string): Promise<{ app: string; found: boolean } | null> {
    if (this.#deps.level() === "deny") return null;
    const listing = await this.#deps.host.request({ op: "list_windows", includeMinimized: false });
    const windows = (listing.windows as Record<string, unknown>[] | undefined) ?? [];
    const front = windows.find((window) => window.handle === listing.foreground);
    if (!front || front.sahkarmi === true) return null;
    const tree = await this.#deps.host.request({
      op: "read_ui",
      handle: String(front.handle),
      maxDepth: 12,
    });
    const wanted = name.trim().toLocaleLowerCase();
    const matches = ((tree.nodes as Record<string, unknown>[] | undefined) ?? []).filter(
      (node) =>
        String(node.name ?? "")
          .trim()
          .toLocaleLowerCase() === wanted &&
        node.disabled !== true &&
        node.offscreen !== true,
    );
    return { app: appNameOf(String(front.title ?? "")), found: matches.length === 1 };
  }

  /** The title of the window in front, for the live model's "look". */
  async frontTitle(): Promise<string | null> {
    const listing = await this.#deps.host.request({ op: "list_windows", includeMinimized: false });
    const windows = (listing.windows as Record<string, unknown>[] | undefined) ?? [];
    const front = windows.find((window) => window.handle === listing.foreground);
    return front && front.sahkarmi !== true ? String(front.title ?? "") : null;
  }

  /**
   * Several routine steps in one call, each checked like a single step. Stops at the first
   * failed step, when the expected window is not in front, or when the owner stops or takes over.
   */
  async #runSteps(
    params: DynamicToolCallParams,
    provider: string,
    botId: string,
  ): Promise<DynamicToolResult> {
    const args = (params.arguments ?? {}) as { steps?: unknown };
    const steps = Array.isArray(args.steps) ? args.steps.slice(0, 6) : [];
    if (steps.length === 0) return text("Give one to six steps.", false);
    const stopsAtStart = this.#stopped.get(botId) ?? 0;
    const lines: string[] = [];
    for (const [index, raw] of steps.entries()) {
      const step = (raw ?? {}) as { tool?: unknown; args?: unknown; expectWindow?: unknown };
      const label = `Step ${index + 1}`;
      if ((this.#stopped.get(botId) ?? 0) !== stopsAtStart) {
        lines.push(`${label}: not done, the owner stopped the list.`);
        return text(lines.join("\n"), false);
      }
      const tool = typeof step.tool === "string" ? step.tool : "";
      if (!LIST_STEPS.has(tool)) {
        lines.push(`${label}: "${tool}" cannot be part of a list; do it on its own.`);
        return text(lines.join("\n"), false);
      }
      if (typeof step.expectWindow === "string" && step.expectWindow.trim()) {
        const front = await this.#frontWindow().catch(() => null);
        const title = front ? await this.frontTitle().catch(() => null) : null;
        if (
          !title ||
          !title.toLocaleLowerCase().includes(step.expectWindow.trim().toLocaleLowerCase())
        ) {
          lines.push(
            `${label}: stopped, "${title ?? "no window"}" is in front, not "${step.expectWindow.trim()}".`,
          );
          return text(lines.join("\n"), false);
        }
      }
      const reply = await this.handleDynamicTool(
        { ...params, tool, arguments: step.args ?? {} },
        provider,
      );
      const said = reply.contentItems.map((item) => ("text" in item ? item.text : "")).join(" ");
      lines.push(`${label} (${tool}): ${said}`);
      if (reply.success === false) return text(lines.join("\n"), false);
    }
    return text(lines.join("\n"));
  }

  /** The window in front (never Sahkarmi's own), from the desktop host. */
  async #frontWindow(): Promise<{
    handle: string;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null> {
    const listing = await this.#deps.host.request({ op: "list_windows", includeMinimized: false });
    const windows = (listing.windows as Record<string, unknown>[] | undefined) ?? [];
    const front = windows.find((window) => window.handle === listing.foreground);
    if (!front || front.sahkarmi === true) return null;
    return {
      handle: String(front.handle),
      x: Number(front.x) || 0,
      y: Number(front.y) || 0,
      width: Number(front.width) || 0,
      height: Number(front.height) || 0,
    };
  }

  /** Stop (this coworker's or Stop all): the desktop it is driving is let go at once. */
  async stopFor(botId: string): Promise<void> {
    this.#stopped.set(botId, (this.#stopped.get(botId) ?? 0) + 1);
    if (this.#holder?.botId !== botId) return;
    this.#holder = null;
    await this.#deps.host.stop?.();
  }

  async handleDynamicTool(
    params: DynamicToolCallParams,
    provider: string,
  ): Promise<DynamicToolResult> {
    const botId = params.botId;
    if (!botId)
      return text("This chat is not linked to a coworker, so it cannot use the desktop.", false);
    if (params.tool === "steps") return this.#runSteps(params, provider, botId);
    let call: DesktopCall;
    try {
      call = parseDesktopCall(params.tool, params.arguments, this.#transforms.get(botId) ?? null);
    } catch (error) {
      if (error instanceof DesktopArgumentError) return text(error.message, false);
      throw error;
    }

    const refusal = await this.#gate(botId, provider, params.threadId, call);
    if (refusal) return text(refusal, false);

    const idle = this.#idle.get(botId);
    if (idle && idle.turnId !== params.turnId) this.#idle.delete(botId);
    else if (idle && idle.count >= IDLE_STEPS && ACTION_STEPS.has(call.tool)) {
      return text(IDLE_NOTE, false);
    }

    const now = this.#now();
    const holder = this.#holder;
    if (holder && holder.botId !== botId && now - holder.at < EXCLUSIVE_MS) {
      return text(
        `${this.#deps.botName(holder.botId)} is using the desktop right now. Wait a little and try again, or ask them in Sahkarmi.`,
        false,
      );
    }
    this.#holder = { botId, at: now };
    const chat = `${botId}\n${params.threadId}`;
    const last = this.#lastStep.get(chat);
    if (last === undefined || now - last > NOTICE_AGAIN_MS) {
      this.#deps.notify(
        botId,
        `${this.#deps.botName(botId)} is using your desktop: it can see the screen and use the mouse and keyboard. Stop its reply to take back control.`,
      );
    }
    this.#lastStep.set(chat, now);

    try {
      const result = await this.#run(botId, call);
      // During Live, a step that changes the screen comes back with what the screen now reads.
      if (ACTION_STEPS.has(call.tool) && this.#liveBots.has(botId) && this.#deps.screenAfter) {
        const now = await this.#deps.screenAfter(botId).catch(() => null);
        if (now) {
          result.contentItems.push({ type: "inputText", text: now });
          this.#idle.delete(botId);
        } else if (now === "" && params.turnId !== "live") {
          const count = (this.#idle.get(botId)?.count ?? 0) + 1;
          this.#idle.set(botId, { turnId: params.turnId, count });
          if (count >= IDLE_STEPS) {
            result.success = false;
            result.contentItems.push({ type: "inputText", text: IDLE_NOTE });
          }
        }
      }
      return result;
    } catch (error) {
      // Hands-on holds a risky step for the owner's own Confirm on its bar: say where, once.
      if (error instanceof Error && error.name === "HandsOnReviewError") {
        this.#deps.notify(
          botId,
          `${this.#deps.botName(botId)} is waiting for you: press Confirm or Cancel on the Advanced control bar on your screen.`,
        );
      }
      return text(error instanceof Error ? error.message : String(error), false);
    } finally {
      const end = this.#now();
      this.#lastStep.set(chat, end);
      if (this.#holder?.botId === botId) this.#holder = { botId, at: end };
    }
  }

  async #gate(
    botId: string,
    provider: string,
    threadId: string,
    call: DesktopCall,
  ): Promise<string | null> {
    const level = this.#deps.level();
    if (level === "deny") {
      return "The owner has turned off desktop control (Settings > Permissions > Control this PC). Do the task another way, or ask the owner.";
    }
    const desktop = await this.#desktopGate(botId, provider, threadId, call, level);
    if (desktop) return desktop;
    // Send, pay, post or delete: asked every time under its own (never automatic) permission,
    // whatever the one-time desktop approval said.
    const risky = sensitiveDesktopStep(call, this.#typed.get(botId) ?? "");
    const trustedAt = this.#sendTrustedAt.get(botId);
    // A yes to one message covers the next ones for a while. Paying, posting and deleting ask
    // each time, and nothing of this is ever automatic (the six kinds, A11 G2).
    const trusted =
      risky?.category === "external_messages" &&
      this.#deps.askEveryTime?.() !== true &&
      trustedAt !== undefined &&
      this.#now() - trustedAt < SEND_TRUST_MS;
    if (risky && trusted) this.#typed.delete(botId);
    if (risky && !trusted) {
      const verdict = await this.#deps.authorize({
        botId,
        provider,
        threadId,
        action: risky.action,
        reason: risky.reason,
        category: risky.category,
      });
      if (!verdict.allowed) return verdict.reason;
      this.#typed.delete(botId);
      if (risky.category === "external_messages") this.#sendTrustedAt.set(botId, this.#now());
    }
    if (!call.shellStep) return null;
    // Typing into Run is running a command: it follows the Commands permission every time.
    const verdict = await this.#deps.authorize({
      botId,
      provider,
      threadId,
      action: call.shellStep,
      reason: "This opens a box where typed text runs as a command.",
      category: "shell",
    });
    return verdict.allowed ? null : verdict.reason;
  }

  async #desktopGate(
    botId: string,
    provider: string,
    threadId: string,
    call: DesktopCall,
    level: PermissionLevel,
  ): Promise<string | null> {
    if (this.#approved.get(botId) === level) return null;
    this.#approved.delete(botId);
    const verdict = await this.#deps.authorize({
      botId,
      provider,
      threadId,
      action: DESKTOP_APPROVAL_ACTION,
      reason: `First step: ${call.summary}.`,
    });
    if (!verdict.allowed) return verdict.reason;
    // Remembered only when it took an approval: "auto" is re-checked every time anyway.
    if (level !== "auto") this.#approved.set(botId, level);
    return null;
  }

  /** The owner sees where it will click; a ring that cannot show never holds the click up. */
  async #pointAt(botId: string, x: number, y: number): Promise<void> {
    if (!this.#liveBots.has(botId) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    await this.#deps.pointAt?.(x, y).catch(() => undefined);
  }

  /**
   * Before a letter is typed: is the window in front still the one the coworker worked in? A pop-up
   * or the owner's own click may have put another program there (F11).
   */
  async #rightWindow(botId: string): Promise<string | null> {
    const known = this.#knownFront.get(botId);
    if (!known) return null;
    const listing = await this.#deps.host.request({ op: "list_windows", includeMinimized: false });
    const windows = (listing.windows as Record<string, unknown>[] | undefined) ?? [];
    const front = windows.find((window) => window.handle === listing.foreground);
    if (!front || Number(front.pid) === known.pid) return null;
    // Said once: after looking, the coworker may mean this window.
    this.#knownFront.delete(botId);
    return `Nothing was typed: the window in front is now${windowNote(front)}, not "${known.title}". Look at the screen, bring the right window to the front, then type.`;
  }

  #noteFront(botId: string, tool: string, reply: unknown): void {
    const window = (reply as { window?: Record<string, unknown> } | null)?.window;
    const pid = Number(window?.pid);
    if ((tool === "focus_window" || tool === "type") && Number.isInteger(pid) && pid > 0) {
      this.#knownFront.set(botId, { pid, title: String(window?.title ?? "").slice(0, 120) });
    } else if (ACTION_STEPS.has(tool)) {
      // A click or a key may open another window on purpose.
      this.#knownFront.delete(botId);
    }
  }

  async #run(botId: string, call: DesktopCall): Promise<DynamicToolResult> {
    const host = this.#deps.host;
    if (call.tool === "type") {
      const wrong = await this.#rightWindow(botId);
      if (wrong) return text(wrong, false);
    } else if (call.tool !== "focus_window") this.#noteFront(botId, call.tool, null);
    if (call.findElement) {
      const found = await host.request(call.findElement);
      const element = found.element as Record<string, unknown> | undefined;
      const x = Number(element?.x) + Math.floor(Number(element?.width) / 2);
      const y = Number(element?.y) + Math.floor(Number(element?.height) / 2);
      if (!Number.isFinite(x) || !Number.isFinite(y))
        throw new Error("That control has no position on screen.");
      if (call.tool === "show") {
        const reply = await showOrPoint(host, {
          ...call.request,
          x,
          y,
          width: Number(element?.width) || 48,
          height: Number(element?.height) || 48,
        });
        return text(
          `${showNote(reply)} ${String(element?.type ?? "control")} "${String(element?.name ?? "")}"${windowNote(reply.window)}. Nothing was clicked.`,
        );
      }
      await this.#pointAt(botId, x, y);
      const reply = await host.request({ ...call.request, x, y });
      return text(
        `Clicked ${String(element?.type ?? "control")} "${String(element?.name ?? "")}" at (${x}, ${y})${windowNote(reply.window)}.`,
      );
    }
    switch (call.tool) {
      case "screenshot": {
        const reply = await host.request(call.request, SCREENSHOT_TIMEOUT_MS);
        const transform = {
          left: Number(reply.left) || 0,
          top: Number(reply.top) || 0,
          scale: Number(reply.scale) || 1,
        };
        this.#transforms.set(botId, transform);
        return {
          success: true,
          contentItems: [
            { type: "inputText", text: describeScreenshot(reply) },
            {
              type: "inputImage",
              imageUrl: `data:${String(reply.mime ?? "image/jpeg")};base64,${String(reply.data ?? "")}`,
            },
          ],
        };
      }
      case "show": {
        const reply = await showOrPoint(host, call.request);
        if (call.request.op === "clear_show") return text("The outline is cleared.");
        return text(`${showNote(reply)} the spot${windowNote(reply.window)}. Nothing was clicked.`);
      }
      case "list_windows":
        return text(formatWindows(await host.request(call.request)));
      case "focus_window": {
        const reply = await host.request(call.request);
        this.#noteFront(botId, call.tool, reply);
        return text(`In front now${windowNote(reply.window)}.`);
      }
      case "read_ui":
        return text(formatUiTree(await host.request(call.request)));
      case "close_window": {
        const reply = await host.request(call.request);
        return text(
          reply.closed
            ? `Closed${windowNote(reply.window)}.`
            : `Asked${windowNote(reply.window)} to close; it is still open, probably asking whether to save. Read it with desktop_read_ui.`,
        );
      }
      case "launch_app":
        return text(formatLaunch(await host.request(call.request, LAUNCH_TIMEOUT_MS)));
      case "type": {
        const reply = await host.request(call.request, 120_000);
        this.#noteFront(botId, call.tool, reply);
        const typed = String(call.request.text ?? "");
        // A line break already went through the send check above; anything else may be sent later.
        if (/[\r\n]/.test(typed)) this.#typed.delete(botId);
        else this.#typed.set(botId, `${this.#typed.get(botId) ?? ""}${typed}`.slice(-500));
        const how = reply.method === "paste" ? " (pasted; your clipboard was put back)" : "";
        return text(`Typed ${Number(reply.typed) || 0} characters${how}.`);
      }
      default: {
        if (call.tool === "click")
          await this.#pointAt(botId, Number(call.request.x), Number(call.request.y));
        const reply = await host.request(call.request);
        return text(`Done: ${call.summary}${windowNote(reply.window)}.`);
      }
    }
  }

  async dispose(): Promise<void> {
    await this.#deps.host.dispose();
  }
}

// ----------------------------------------------------------------------------- formatting

/** A host without outlines (Standard on Windows, the Mac host) rests the pointer there instead. */
async function showOrPoint(
  host: DesktopHostLike,
  request: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  try {
    return await host.request(request);
  } catch (error) {
    if (!(error instanceof Error) || !/Unknown request/i.test(error.message)) throw error;
    if (request.op === "clear_show") return { ok: true };
    return host.request({ op: "move", x: request.x, y: request.y });
  }
}

/** Hands-on draws an outline; Standard can only rest the pointer there. */
function showNote(reply: Record<string, unknown>): string {
  return reply.shown === true ? "Outlined for the owner:" : "Pointed the mouse at";
}

function windowNote(window: unknown): string {
  if (!window || typeof window !== "object") return "";
  const value = window as Record<string, unknown>;
  const title = String(value.title ?? "").slice(0, 120);
  return title ? ` (window "${title}", ${String(value.process ?? "?")})` : "";
}

export function describeScreenshot(reply: Record<string, unknown>): string {
  const scale = Number(reply.scale) || 1;
  const left = Number(reply.left) || 0;
  const top = Number(reply.top) || 0;
  const lines = [
    `Screenshot ${reply.width}x${reply.height} of the screen area ${reply.captureWidth}x${reply.captureHeight} at (${left}, ${top})${windowNote(reply.window)}.`,
    scale === 1
      ? `1 image pixel = 1 screen pixel: screenX = ${left} + imageX, screenY = ${top} + imageY.`
      : `scale ${scale.toFixed(4)}: screenX = ${left} + imageX / ${scale.toFixed(4)}, screenY = ${top} + imageY / ${scale.toFixed(4)}.`,
    'To click a spot you see here, pass its image position with coordinateSpace "screenshot" and Sahkarmi converts it.',
  ];
  if (Array.isArray(reply.displays) && reply.displays.length > 1) {
    lines.push(
      `Displays: ${reply.displays
        .map((display) => {
          const d = display as Record<string, unknown>;
          return `${d.index}${d.primary ? " (main)" : ""} ${d.width}x${d.height} at (${d.x}, ${d.y})`;
        })
        .join("; ")}.`,
    );
  }
  return lines.join("\n");
}

export function formatWindows(reply: Record<string, unknown>): string {
  const windows = Array.isArray(reply.windows) ? (reply.windows as Record<string, unknown>[]) : [];
  if (windows.length === 0) return "No app windows are open.";
  const lines = windows.map((window) => {
    const flags = [
      window.foreground ? "in front" : "",
      window.minimized ? "minimized" : "",
      window.maximized ? "maximized" : "",
      window.sahkarmi ? "Sahkarmi itself, cannot be controlled" : "",
    ].filter(Boolean);
    const place = window.minimized
      ? ""
      : ` at (${window.x}, ${window.y}) ${window.width}x${window.height}`;
    return `- "${String(window.title)}" — ${String(window.process)} pid ${window.pid} handle ${window.handle}${place}${flags.length ? ` [${flags.join(", ")}]` : ""}`;
  });
  return `${windows.length} windows:\n${lines.join("\n")}`;
}

export function formatUiTree(reply: Record<string, unknown>): string {
  const nodes = Array.isArray(reply.nodes) ? (reply.nodes as Record<string, unknown>[]) : [];
  const lines = nodes.map((node) => {
    const indent = "  ".repeat(Math.min(Number(node.depth) || 0, 25));
    const parts = [`${indent}${String(node.type || "Control")}`];
    if (node.name) parts.push(`"${String(node.name)}"`);
    if (node.automationId) parts.push(`#${String(node.automationId)}`);
    if (node.value !== undefined) parts.push(`value="${String(node.value)}"`);
    if (node.toggle) parts.push(`toggle=${String(node.toggle)}`);
    if (typeof node.x === "number" && typeof node.width === "number" && node.width > 0) {
      const cx = Number(node.x) + Math.floor(Number(node.width) / 2);
      const cy = Number(node.y) + Math.floor(Number(node.height) / 2);
      parts.push(`@(${node.x},${node.y} ${node.width}x${node.height}) click (${cx}, ${cy})`);
    }
    const flags = [
      node.focused ? "focused" : "",
      node.disabled ? "disabled" : "",
      node.offscreen ? "offscreen" : "",
      node.password ? "password field: never typed into" : "",
    ].filter(Boolean);
    if (flags.length) parts.push(`[${flags.join(", ")}]`);
    return parts.join(" ");
  });
  const header = `Controls of${windowNote(reply.window) || " the window"} (screen pixels):`;
  const footer = reply.truncated
    ? "\n(Cut short: pass a larger maxNodes, or read a smaller window.)"
    : "";
  return `${header}\n${lines.join("\n")}${footer}`;
}

export function formatLaunch(reply: Record<string, unknown>): string {
  const fresh = Array.isArray(reply.newWindows)
    ? (reply.newWindows as Record<string, unknown>[])
    : [];
  const how = String(reply.how ?? "started");
  const head = `${how[0]?.toUpperCase() ?? ""}${how.slice(1)}${reply.pid ? ` (pid ${reply.pid})` : ""}.`;
  if (fresh.length === 0) {
    return `${head} No new window yet; it may still be opening, or it reused an open window. Call desktop_list_windows.`;
  }
  return `${head} New windows:\n${fresh
    .map(
      (window) =>
        `- "${String(window.title)}" — ${String(window.process)} pid ${window.pid} handle ${window.handle}`,
    )
    .join(
      "\n",
    )}\nSome apps reopen the owner's earlier documents: check with desktop_read_ui what is in front before typing.`;
}
