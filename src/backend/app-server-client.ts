import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AgentClient, AgentProvider } from "./agent-client";
import { engineStarted } from "./engine-guard";
import { JsonLineDecoder } from "./jsonl";
import { isRecord, type RequestId, type RpcError, type RpcMessage } from "./protocol";
import { envForProvider } from "./secret-store";

const APP_SERVER_ARGS = ["app-server", "--listen", "stdio://"];
const NOT_RUNNING = "Codex App Server is not running.";
const STOP_GRACE_MS = 2_000;
const DIAGNOSTIC_LIMIT = 2_000;

/** An error answer from the App Server, with its JSON-RPC code and data. */
export class AppServerError extends Error {
  readonly code: number;
  readonly data: unknown;

  constructor(message: string, code: number, data?: unknown) {
    super(message);
    this.name = "AppServerError";
    this.code = code;
    this.data = data;
  }
}

export interface CodexLaunch {
  command: string;
  args: string[];
  env: NodeJS.ProcessEnv;
  verbatim: boolean;
}

const WINDOWS_TRIPLES: Partial<Record<string, string>> = {
  x64: "x86_64-pc-windows-msvc",
  arm64: "aarch64-pc-windows-msvc",
};

/** Finds the native codex.exe that an npm-installed `codex.cmd` shim would start. */
export function npmNativeCodex(
  shim: string,
  arch: string = process.arch,
): { executable: string; packageRoot: string } | null {
  const triple = WINDOWS_TRIPLES[arch];
  if (!triple) return null;
  const shimFolder = dirname(shim);
  const packageRoot = join(shimFolder, "node_modules", "@openai", "codex");
  const platformPackage = join("node_modules", "@openai", `codex-win32-${arch}`, "vendor");
  const vendorFolders = [
    join(packageRoot, platformPackage),
    join(shimFolder, platformPackage),
    join(packageRoot, "vendor"),
  ];
  for (const vendor of vendorFolders) {
    for (const candidate of [
      join(vendor, triple, "bin", "codex.exe"),
      join(vendor, triple, "codex", "codex.exe"),
    ]) {
      if (existsSync(candidate)) return { executable: candidate, packageRoot };
    }
  }
  return null;
}

/** Works out how to start Codex, unwrapping or quoting Windows script shims. */
export function codexLaunch(
  executable: string,
  args: string[],
  platform: NodeJS.Platform = process.platform,
  environment: NodeJS.ProcessEnv = process.env,
): CodexLaunch {
  if (platform !== "win32" || !/\.(cmd|bat)$/i.test(executable)) {
    return { command: executable, args, env: environment, verbatim: false };
  }
  const native = npmNativeCodex(executable);
  if (native) {
    return {
      command: native.executable,
      args,
      env: {
        ...environment,
        CODEX_MANAGED_PACKAGE_ROOT: native.packageRoot,
        CODEX_MANAGED_BY_NPM: "1",
      },
      verbatim: false,
    };
  }
  const shell = environment.ComSpec?.trim() || "cmd.exe";
  const commandLine = [executable, ...args]
    .map((part) => `"${part.replaceAll("%", "%%")}"`)
    .join(" ");
  return {
    command: shell,
    args: ["/d", "/s", "/c", `"${commandLine}"`],
    env: environment,
    verbatim: true,
  };
}

const SECRET_RUN = /(?:sk|sess|bearer|token)[-_a-z0-9.=]{8,}/gi;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

/** Hides keys and e-mail addresses in a log line and caps its length. */
export function redactDiagnostic(message: string): string {
  return message
    .replace(SECRET_RUN, "[redacted]")
    .replace(EMAIL, "[redacted-email]")
    .slice(0, DIAGNOSTIC_LIMIT);
}

interface Waiting {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

function hasExited(child: ChildProcessWithoutNullStreams): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

/** Ends the child and everything it started (tools, MCP servers). */
function endProcessTree(child: ChildProcessWithoutNullStreams, signal: NodeJS.Signals): void {
  if (hasExited(child)) return;
  if (process.platform !== "win32" || child.pid === undefined) {
    child.kill(signal);
    return;
  }
  const fallback = () => {
    if (!hasExited(child)) child.kill(signal);
  };
  try {
    const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });
    killer.once("error", fallback);
    killer.once("exit", fallback);
  } catch {
    fallback();
  }
}

/** JSON-RPC client for `codex app-server` over stdio. */
export class CodexAppServerClient extends EventEmitter implements AgentClient {
  readonly provider: AgentProvider = "codex";
  readonly #executable: string;
  readonly #defaultTimeoutMs: number;
  readonly #waiting = new Map<RequestId, Waiting>();
  #child: ChildProcessWithoutNullStreams | null = null;
  #nextId = 1;

  constructor(executable: string, requestTimeoutMs = 30_000) {
    super();
    this.#executable = executable;
    this.#defaultTimeoutMs = requestTimeoutMs;
  }

  get pid(): number | undefined {
    return this.#child?.pid;
  }

  get running(): boolean {
    return this.#child !== null;
  }

  start(): void {
    if (this.#child) return;
    const launch = codexLaunch(
      this.#executable,
      APP_SERVER_ARGS,
      process.platform,
      envForProvider("codex", process.env),
    );
    const child = spawn(launch.command, launch.args, {
      env: launch.env,
      shell: false,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      windowsVerbatimArguments: launch.verbatim,
    });
    this.#child = child;
    engineStarted(child.pid);

    const decoder = new JsonLineDecoder((line) => {
      if (this.#child !== child) return;
      this.emit("diagnostic", redactDiagnostic(`Skipped a non-JSON line from Codex: ${line}`));
    });
    const stderrText = new TextDecoder("utf-8");

    child.stdout.on("data", (chunk: Buffer) => {
      if (this.#child !== child) return;
      let messages: RpcMessage[];
      try {
        messages = decoder.push(chunk);
      } catch (error) {
        this.#fail(child, new Error(`Codex protocol error: ${String(error)}`));
        return;
      }
      for (const message of messages) {
        if (this.#child !== child) return;
        this.#receive(message);
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (this.#child !== child) return;
      const text = stderrText.decode(chunk, { stream: true }).trim();
      if (text) this.emit("diagnostic", redactDiagnostic(text));
    });
    child.stdin.on("error", () => {
      // A closed pipe shows up as an exit; nothing more to do here.
    });
    child.once("error", (error) => this.#fail(child, error));
    child.once("exit", (code, signal) => {
      const how =
        code !== null ? `code ${code}` : signal !== null ? `signal ${signal}` : "code unknown";
      this.#fail(child, new Error(`Codex App Server exited with ${how}.`));
    });
  }

  async stop(): Promise<void> {
    const child = this.#child;
    if (!child) return;
    this.#child = null;
    this.#rejectAll(new Error("Codex App Server stopped."));
    child.stdin.end();
    if (hasExited(child)) return;
    await new Promise<void>((resolve) => {
      const grace = setTimeout(() => endProcessTree(child, "SIGKILL"), STOP_GRACE_MS);
      child.once("exit", () => {
        clearTimeout(grace);
        resolve();
      });
      endProcessTree(child, "SIGTERM");
    });
  }

  request<T>(method: string, params: unknown, timeoutMs = this.#defaultTimeoutMs): Promise<T> {
    if (!this.#child) return Promise.reject(new Error(NOT_RUNNING));
    const id = this.#nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new Error(`Codex request timed out: ${method}`));
      }, timeoutMs);
      this.#waiting.set(id, { resolve: resolve as (value: unknown) => void, reject, timer });
      this.#send({ method, id, params });
    });
  }

  notify(method: string, params: unknown = {}): void {
    this.#requireRunning();
    this.#send({ method, params });
  }

  respond(id: RequestId, result: unknown): void {
    this.#requireRunning();
    this.#send({ id, result });
  }

  respondError(id: RequestId, error: RpcError): void {
    this.#requireRunning();
    this.#send({ id, error });
  }

  #requireRunning(): void {
    if (!this.#child) throw new Error(NOT_RUNNING);
  }

  #send(message: unknown): void {
    this.#child?.stdin.write(`${JSON.stringify(message)}\n`);
  }

  #receive(message: RpcMessage): void {
    if ("method" in message) {
      if ("id" in message && message.id !== undefined) {
        this.emit("request", { method: message.method, id: message.id, params: message.params });
      } else {
        this.emit("notification", { method: message.method, params: message.params });
      }
      return;
    }
    const waiting = this.#waiting.get(message.id);
    if (!waiting) return;
    this.#waiting.delete(message.id);
    clearTimeout(waiting.timer);
    const failure: unknown = message.error;
    if (isRecord(failure)) {
      waiting.reject(
        new AppServerError(
          typeof failure.message === "string" ? failure.message : "Unknown error",
          typeof failure.code === "number" ? failure.code : -1,
          failure.data,
        ),
      );
      return;
    }
    waiting.resolve(message.result);
  }

  #rejectAll(error: Error): void {
    for (const waiting of this.#waiting.values()) {
      clearTimeout(waiting.timer);
      waiting.reject(error);
    }
    this.#waiting.clear();
  }

  #fail(child: ChildProcessWithoutNullStreams, error: Error): void {
    if (this.#child !== child) return;
    this.#child = null;
    this.#rejectAll(error);
    endProcessTree(child, "SIGTERM");
    this.emit("exit", error);
  }
}
