import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync } from "node:fs";
import { engineStarted } from "./engine-guard";
import {
  type MuseServeOptions,
  museChildEnv,
  museLaunch,
  museServeArgs,
  scrubMuseText,
} from "./muse-cli";
import { getString, isRecord, type RequestId } from "./protocol";

/**
 * One `muse serve` host and its stdio wire (Meta's MSP wire guide): JSON-RPC 2.0, one message per
 * line, the client's ids are its own strings, the server's requests carry integer ids. Only this
 * process can reach the host (the spawn boundary), and it is its one connection.
 */

interface ConnectionEvents {
  notification: [method: string, params: unknown];
  request: [id: RequestId, method: string, params: unknown];
  /** A stderr line, already scrubbed of account names and keys. */
  diagnostic: [line: string];
  exit: [error: Error];
}

export interface MuseConnectionOptions {
  executable: string;
  /** Where the host process runs (never Sahkarmi's own folder). */
  cwd: string;
  serve?: MuseServeOptions;
  env?: NodeJS.ProcessEnv;
  /** Tests replace the process start. */
  spawnImpl?: typeof spawn;
}

interface Pending {
  method: string;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout> | null;
}

export class MuseRpcError extends Error {
  readonly code: number;
  readonly data: unknown;
  constructor(code: number, message: string, data: unknown) {
    super(message);
    this.name = "MuseRpcError";
    this.code = code;
    this.data = data;
  }
}

/** A UUIDv7 (Meta's commandId idempotency handle): 48-bit time, then random bits. */
export function uuidv7(now = Date.now()): string {
  const bytes = randomBytes(16);
  const time = BigInt(now);
  for (let index = 0; index < 6; index += 1) {
    bytes[index] = Number((time >> BigInt(8 * (5 - index))) & 0xffn);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export class MuseConnection extends EventEmitter<ConnectionEvents> {
  readonly #options: MuseConnectionOptions;
  readonly #pending = new Map<string, Pending>();
  #child: ChildProcessWithoutNullStreams | null = null;
  #buffer = "";
  #nextId = 1;
  #exited = false;

  constructor(options: MuseConnectionOptions) {
    super();
    this.#options = options;
  }

  get running(): boolean {
    return this.#child !== null && !this.#exited;
  }

  /** The exact arguments the host is started with (checked by tests). */
  get args(): string[] {
    return museServeArgs(this.#options.serve);
  }

  start(): void {
    if (this.#child) return;
    try {
      mkdirSync(this.#options.cwd, { recursive: true });
    } catch {
      // Spawn reports a plain error below.
    }
    const launch = museLaunch(this.#options.executable, this.args);
    const env = museChildEnv(this.#options.env ?? process.env);
    // A script path (tests, development) runs under this program as plain Node.
    if (launch.command === process.execPath && process.versions.electron) {
      env.ELECTRON_RUN_AS_NODE = "1";
    }
    const child = (this.#options.spawnImpl ?? spawn)(launch.command, launch.args, {
      cwd: this.#options.cwd,
      stdio: ["pipe", "pipe", "pipe"],
      env,
      windowsHide: true,
      shell: false,
    }) as ChildProcessWithoutNullStreams;
    this.#child = child;
    engineStarted(child.pid);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => this.#onStdout(chunk));
    child.stderr.on("data", (chunk: Buffer) => {
      for (const line of chunk.toString("utf8").split(/\r?\n/)) {
        const clean = scrubMuseText(line.trim()).slice(0, 1_000);
        if (clean) this.emit("diagnostic", clean);
      }
    });
    child.once("error", (error) => this.#fail(error));
    child.once("exit", (code, signal) =>
      this.#fail(new Error(`Muse Code stopped (${signal ?? `exit code ${code}`}).`)),
    );
  }

  /** Closing stdin is Meta's orderly stop; the process is killed if it lingers. */
  async stop(): Promise<void> {
    const child = this.#child;
    this.#rejectAll(new Error("Muse Code stopped."));
    if (!child || child.exitCode !== null || this.#exited) {
      this.#child = null;
      return;
    }
    await new Promise<void>((resolve) => {
      const kill = setTimeout(() => child.kill("SIGKILL"), 5_000);
      kill.unref?.();
      child.once("exit", () => {
        clearTimeout(kill);
        resolve();
      });
      child.stdin.end();
    });
    this.#child = null;
  }

  call<T>(method: string, params?: unknown, timeoutMs?: number): Promise<T> {
    const id = `s${this.#nextId++}`;
    return new Promise<T>((resolve, reject) => {
      const timer =
        timeoutMs === undefined
          ? null
          : setTimeout(() => {
              this.#pending.delete(id);
              reject(new Error(`Muse Code did not answer ${method} in time.`));
            }, timeoutMs);
      timer?.unref?.();
      this.#pending.set(id, {
        method,
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });
      try {
        this.#write(
          params === undefined
            ? { jsonrpc: "2.0", id, method }
            : { jsonrpc: "2.0", id, method, params },
        );
      } catch (error) {
        if (timer) clearTimeout(timer);
        this.#pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  notify(method: string, params?: unknown): void {
    this.#write(
      params === undefined ? { jsonrpc: "2.0", method } : { jsonrpc: "2.0", method, params },
    );
  }

  respond(id: RequestId, result: Record<string, unknown>): void {
    if (!this.running) return;
    this.#write({ jsonrpc: "2.0", id, result });
  }

  respondError(id: RequestId, code: number, message: string): void {
    if (!this.running) return;
    this.#write({ jsonrpc: "2.0", id, error: { code, message } });
  }

  #write(message: unknown): void {
    if (!this.#child?.stdin.writable || this.#exited) throw new Error("Muse Code is not running.");
    this.#child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  #onStdout(chunk: string): void {
    this.#buffer += chunk;
    let newline = this.#buffer.indexOf("\n");
    while (newline >= 0) {
      const line = this.#buffer.slice(0, newline).trim();
      this.#buffer = this.#buffer.slice(newline + 1);
      newline = this.#buffer.indexOf("\n");
      if (!line) continue;
      let message: unknown;
      try {
        message = JSON.parse(line);
      } catch {
        this.emit("diagnostic", scrubMuseText(line).slice(0, 300));
        continue;
      }
      this.#onMessage(message);
    }
  }

  #onMessage(message: unknown): void {
    if (!isRecord(message)) return;
    const method = typeof message.method === "string" ? message.method : null;
    const id = message.id as RequestId | undefined | null;
    if (!method) {
      if (typeof id !== "string") return;
      const pending = this.#pending.get(id);
      if (!pending) return;
      this.#pending.delete(id);
      if (pending.timer) clearTimeout(pending.timer);
      if (isRecord(message.error)) {
        const code = typeof message.error.code === "number" ? message.error.code : -32603;
        const text = getString(message.error, "message") ?? `${pending.method} failed.`;
        pending.reject(new MuseRpcError(code, scrubMuseText(text), message.error.data));
      } else {
        pending.resolve(isRecord(message.result) ? message.result : {});
      }
      return;
    }
    if (id === undefined || id === null) this.emit("notification", method, message.params);
    else this.emit("request", id, method, message.params);
  }

  #rejectAll(error: Error): void {
    for (const pending of this.#pending.values()) {
      if (pending.timer) clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.#pending.clear();
  }

  #fail(error: Error): void {
    if (this.#exited) return;
    this.#exited = true;
    this.#rejectAll(error);
    this.emit("exit", error);
  }
}
