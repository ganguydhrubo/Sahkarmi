import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { DesktopHostLike } from "./desktop-host";

/**
 * Sahkarmi Hands-on: a pinned helper build (third-party licences ship with the binary), at
 * resources/bin/sahkarmi-handson, as a desktop engine behind DesktopControlService. The coworker's tools, the permission gate, the
 * one-coworker-at-a-time rule and the send/pay checks stay exactly as they are; only the input
 * itself changes hands.
 *
 * Routed to Sahkarmi Hands-on: click, move, single-axis scroll and left-button drag. Every point is first
 * checked by the Standard host (`guard_point`: never Sahkarmi's own windows), then turned into
 * the helper's 0–1 position on a fresh observation. Screenshots, typing, keys, windows, UI trees and
 * app launches stay on the Standard host, which holds the password-field and credential checks.
 *
 * Sahkarmi Hands-on starts on the first routed step with no shell, a minimal environment (no provider
 * keys) and no model config, and stops after a short quiet spell. Input that may have been sent
 * is never repeated: an unclear result is reported as "could not verify".
 */

/** What HandsOnHost needs from the helper; tests pass a fake. */
export interface HandsOnConnection {
  call(
    name: string,
    args: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<{ isError: boolean; text: string }>;
  close(): Promise<void>;
}

export interface HandsOnHostOptions {
  /**
   * Absolute path of the pinned Sahkarmi Hands-on binary, or a function giving it (null while it
   * is not on this computer, for example before its on-demand download: Standard does the step).
   */
  binaryPath: string | (() => string | null);
  /** The Standard host: guards every point and does everything Sahkarmi Hands-on does not. */
  standard: DesktopHostLike;
  /** Settings › Permissions picks the engine; read on every step, so switching needs no restart. */
  enabled?: () => boolean;
  /** Replaced in tests. */
  connect?: (binaryPath: string) => Promise<HandsOnConnection>;
  idleShutdownMs?: number;
  log?: (level: "info" | "warn" | "error", message: string, detail?: unknown) => void;
}

const ROUTED = new Set(["click", "move", "scroll", "drag"]);
const STEP_TIMEOUT_MS = 20_000;
const OBSERVE_TIMEOUT_MS = 10_000;
const STOP_TIMEOUT_MS = 3_000;
/** The helper holds screen frames in memory: it goes away soon after the last step. */
const IDLE_SHUTDOWN_MS = 2 * 60_000;
/** Only geometry is needed from an observation, so its picture is kept tiny. */
const OBSERVE_SIZE = [64, 64];
/** Environment the helper may see: nothing else, in particular no AI provider keys. */
const KEEP_ENV = [
  "SystemRoot",
  "SYSTEMROOT",
  "TEMP",
  "TMP",
  "USERPROFILE",
  "LOCALAPPDATA",
  "APPDATA",
  "HOME",
];

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A desktop pixel as the helper's 0–1 position: the first and last pixel of the bounds are 0 and 1. */
export function toUnitPoint(x: number, y: number, bounds: Rect): { x: number; y: number } {
  const inside =
    x >= bounds.x &&
    y >= bounds.y &&
    x <= bounds.x + bounds.width - 1 &&
    y <= bounds.y + bounds.height - 1;
  if (!inside) throw new Error(`(${x}, ${y}) is not on any screen.`);
  return {
    x: (x - bounds.x) / Math.max(bounds.width - 1, 1),
    y: (y - bounds.y) / Math.max(bounds.height - 1, 1),
  };
}

/** Whether a request goes to Sahkarmi Hands-on (else the Standard host does it). */
export function routedToHandsOn(body: Record<string, unknown>): boolean {
  const op = String(body.op ?? "");
  if (!ROUTED.has(op)) return false;
  if (op === "scroll") return Number(body.deltaX ?? 0) === 0 && Number(body.deltaY ?? 0) !== 0;
  if (op === "drag") return (body.button ?? "left") === "left";
  if (op === "click") return Number(body.clicks ?? 1) <= 3;
  return true;
}

export class HandsOnHost implements DesktopHostLike {
  readonly #options: HandsOnHostOptions;
  #connection: Promise<HandsOnConnection> | null = null;
  #idleTimer: NodeJS.Timeout | null = null;
  /** One step at a time, the same rule as the Standard host. */
  #queue: Promise<unknown> = Promise.resolve();

  constructor(options: HandsOnHostOptions) {
    this.#options = options;
  }

  request(body: Record<string, unknown>, timeoutMs?: number): Promise<Record<string, unknown>> {
    const on = (this.#options.enabled?.() ?? true) && this.#binary() !== null;
    const op = String(body.op ?? "");
    if (op === "show" || op === "clear_show") {
      // Without Hands-on, "show" points the mouse there (no click) and there is nothing to clear.
      if (!on) {
        return op === "show"
          ? this.#options.standard.request({ op: "move", x: body.x, y: body.y }, timeoutMs)
          : Promise.resolve({ ok: true });
      }
    } else if (!on || !routedToHandsOn(body)) {
      return this.#options.standard.request(body, timeoutMs);
    }
    const work = () =>
      op === "show" ? this.#show(body) : op === "clear_show" ? this.#clearShow() : this.#step(body);
    const run = this.#queue.then(work, work);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #step(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const op = String(body.op);
    const points: Array<[number, number]> =
      op === "drag"
        ? [
            [Number(body.fromX), Number(body.fromY)],
            [Number(body.toX), Number(body.toY)],
          ]
        : [[Number(body.x), Number(body.y)]];
    // Same guard as the Standard host, at the point of input: never Sahkarmi's own windows.
    let window: unknown;
    for (const [x, y] of points) {
      const guard = await this.#options.standard.request({ op: "guard_point", x, y, doing: op });
      window ??= guard.window;
    }

    const helper = await this.#connect();
    this.#touch();
    let observed: { isError: boolean; text: string };
    try {
      observed = await helper.call(
        "desktop_observe",
        { max_size: OBSERVE_SIZE },
        OBSERVE_TIMEOUT_MS,
      );
    } catch (error) {
      throw (
        notDoneError(error) ??
        new Error(`Sahkarmi Hands-on could not see the screen: ${String(error)}`)
      );
    }
    if (observed.isError)
      throw new Error(`Sahkarmi Hands-on could not see the screen: ${observed.text}`);
    const meta = parseJson(observed.text);
    const bounds = meta.bounds as Rect | undefined;
    if (!bounds) throw new Error("Sahkarmi Hands-on did not say where the screens are.");
    const [first, second] = points.map(([x, y]) => toUnitPoint(x, y, bounds));
    const action =
      op === "click"
        ? {
            click: {
              target: { point: first },
              button: String(body.button ?? "left"),
              count: Math.max(1, Math.min(3, Number(body.clicks ?? 1))),
            },
          }
        : op === "move"
          ? { move: { target: { point: first } } }
          : op === "scroll"
            ? { scroll: { target: { point: first }, delta: Number(body.deltaY) } }
            : { drag: { from: { point: first }, to: { point: second } } };

    let acted: { isError: boolean; text: string };
    try {
      acted = await helper.call(
        "desktop_act",
        { envelope: meta.envelope, action },
        STEP_TIMEOUT_MS,
      );
    } catch (error) {
      const notDone = notDoneError(error);
      if (notDone) throw notDone;
      // The input may have gone out: say so plainly and never send it again.
      this.#options.log?.("warn", "Sahkarmi Hands-on step outcome unknown", String(error));
      throw new Error(
        "Could not verify the last step (Sahkarmi Hands-on did not answer in time). Check the screen before doing anything else; it was not repeated.",
      );
    }
    const result = parseJson(acted.text);
    const status = String(result.status ?? "");
    if (status === "executed" || status === "verified") {
      return { ok: true, engine: "handson", ...pointsReply(op, body), window };
    }
    if (status === "reviewing") throw new HandsOnReviewError();
    const reason = String(result.reason ?? acted.text ?? "").slice(0, 300);
    throw new Error(`Sahkarmi Hands-on did not do it: ${reason || "no reason given"}.`);
  }

  /**
   * "Show me where": one quiet outline around the place, nothing clicked or typed. The point is
   * guarded like a click; a new outline replaces the last one.
   */
  async #show(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const x = Number(body.x);
    const y = Number(body.y);
    const width = Math.max(8, Number(body.width) || 0);
    const height = Math.max(8, Number(body.height) || 0);
    const guard = await this.#options.standard.request({ op: "guard_point", x, y, doing: "show" });
    const helper = await this.#connect();
    this.#touch();
    await helper
      .call("overlay_annotate", { shapes: [] }, OBSERVE_TIMEOUT_MS)
      .catch(() => undefined);
    let drawn: { isError: boolean; text: string };
    try {
      drawn = await helper.call(
        "overlay_annotate",
        {
          shapes: [
            {
              box: {
                bounds: {
                  x: Math.round(x - width / 2),
                  y: Math.round(y - height / 2),
                  width: Math.round(width),
                  height: Math.round(height),
                },
              },
            },
          ],
        },
        OBSERVE_TIMEOUT_MS,
      );
    } catch (error) {
      throw notDoneError(error) ?? new Error(`Could not draw the outline: ${String(error)}`);
    }
    if (drawn.isError) throw new Error(`Could not draw the outline: ${drawn.text.slice(0, 200)}`);
    return { ok: true, engine: "handson", shown: true, x, y, window: guard.window };
  }

  async #clearShow(): Promise<Record<string, unknown>> {
    if (!this.#connection) return { ok: true };
    const helper = await this.#connect();
    await helper
      .call("overlay_annotate", { shapes: [] }, OBSERVE_TIMEOUT_MS)
      .catch(() => undefined);
    return { ok: true };
  }

  #binary(): string | null {
    const path = this.#options.binaryPath;
    return typeof path === "function" ? path() : path;
  }

  #connect(): Promise<HandsOnConnection> {
    const binary = this.#binary();
    if (!binary) return Promise.reject(new Error("Sahkarmi Hands-on is not on this computer."));
    this.#connection ??= (this.#options.connect ?? connectHandsOn)(binary).catch((error) => {
      this.#connection = null;
      throw new Error(
        `Sahkarmi Hands-on did not start: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
    return this.#connection;
  }

  #touch(): void {
    if (this.#idleTimer) clearTimeout(this.#idleTimer);
    this.#idleTimer = setTimeout(
      () => void this.#close(),
      this.#options.idleShutdownMs ?? IDLE_SHUTDOWN_MS,
    );
    this.#idleTimer.unref?.();
  }

  /** Stop all: Sahkarmi Hands-on releases held keys and buttons at once, ahead of a slow step. */
  async stop(): Promise<void> {
    const connection = this.#connection;
    if (!connection) return;
    const helper = await connection.catch(() => null);
    await helper?.call("session_stop", {}, STOP_TIMEOUT_MS).catch(() => undefined);
    await this.#close();
  }

  async #close(): Promise<void> {
    if (this.#idleTimer) clearTimeout(this.#idleTimer);
    this.#idleTimer = null;
    const connection = this.#connection;
    this.#connection = null;
    const helper = await connection?.catch(() => null);
    await helper?.close().catch(() => undefined);
  }

  async dispose(): Promise<void> {
    await this.stop();
    await this.#options.standard.dispose();
  }
}

/** The helper's protocol errors that mean nothing was done: paused/stopped, or a refused request. */
const PAUSED_CODE = -32001;
const INVALID_CODE = -32602;

/** The step waits for the owner's Confirm on the Hands-on bar; it must never be sent again. */
export class HandsOnReviewError extends Error {
  constructor() {
    super(
      "Sahkarmi Hands-on is waiting for the owner to confirm this step on its bar on the screen. Wait for them; do not repeat it.",
    );
    this.name = "HandsOnReviewError";
  }
}

export function notDoneError(error: unknown): Error | null {
  const code = (error as { code?: unknown } | null)?.code;
  if (code === PAUSED_CODE) {
    return new Error(
      "Paused: the owner took the mouse or keyboard, or stopped Sahkarmi Hands-on. Nothing was done. Wait for them to ask you to continue.",
    );
  }
  if (code === INVALID_CODE) {
    const reason = error instanceof Error ? error.message : String(error);
    return new Error(
      `Sahkarmi Hands-on refused this step, nothing was done: ${reason.slice(0, 300)}`,
    );
  }
  return null;
}

function pointsReply(op: string, body: Record<string, unknown>): Record<string, unknown> {
  return op === "drag"
    ? { fromX: body.fromX, fromY: body.fromY, toX: body.toX, toY: body.toY }
    : { x: body.x, y: body.y };
}

function parseJson(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Starts `sahkarmi-handson mcp` over stdio with the MCP client already used for owner MCP servers. */
async function connectHandsOn(binaryPath: string): Promise<HandsOnConnection> {
  const env: Record<string, string> = {};
  for (const key of KEEP_ENV) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  const transport = new StdioClientTransport({
    command: binaryPath,
    args: ["mcp"],
    env,
    stderr: "pipe",
  });
  // The helper's own words when it fails to start (the last 2 KB), so the reason is not lost.
  let errorTail = "";
  transport.stderr?.on("data", (chunk: Buffer | string) => {
    errorTail = `${errorTail}${String(chunk)}`.slice(-2_000);
  });
  const client = new Client({ name: "sahkarmi", version: "1" });
  try {
    await client.connect(transport, { timeout: 15_000 });
  } catch (error) {
    const said = errorTail.trim().split(/\r?\n/).slice(-6).join(" | ");
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}${said ? ` (helper said: ${said})` : ""}`,
    );
  }
  return {
    async call(name, args, timeoutMs) {
      const answer = await client.callTool({ name, arguments: args }, undefined, {
        timeout: timeoutMs,
      });
      const content = Array.isArray(answer.content) ? answer.content : [];
      const text = content.find(
        (item): item is { type: "text"; text: string } =>
          typeof item === "object" && item !== null && (item as { type?: unknown }).type === "text",
      );
      return { isError: answer.isError === true, text: text?.text ?? "" };
    },
    async close() {
      await client.close();
    },
  };
}
