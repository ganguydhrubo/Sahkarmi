// "My Chrome": coworkers work in the owner's own Chrome (where they are already signed in) through
// the Sahkarmi Chrome extension. The extension connects to this small server on 127.0.0.1 only,
// proves it knows the owner's link code, and then relays DevTools commands for the tabs of its
// own Sahkarmi window. Nothing listens unless the owner turned My Chrome on in Settings.
import { randomInt, timingSafeEqual } from "node:crypto";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import type { MyChromeStatus } from "../shared/ipc";
import type { CdpConnection, CdpListener } from "./chrome-browser-host";
import { JsonFile } from "./json-file";
import { acceptUpgrade, type MiniSocket } from "./mini-websocket";
import { isRecord } from "./protocol";

/** The ports the extension tries, in order. The first free one is used. */
export const MY_CHROME_PORTS = [47615, 47616, 47617, 47618, 47619] as const;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const HELLO_TIMEOUT_MS = 5_000;

export interface MyChromeSettingsFile {
  v: 1;
  enabled: boolean;
  /** The link code the owner types into the extension once. */
  code: string;
}

export function newLinkCode(): string {
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function isSettings(value: unknown): value is MyChromeSettingsFile {
  return (
    isRecord(value) &&
    value.v === 1 &&
    typeof value.enabled === "boolean" &&
    typeof value.code === "string" &&
    value.code.length === CODE_LENGTH
  );
}

/** Same length and same characters, compared in constant time. */
export function codesMatch(given: unknown, expected: string): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given.trim().toUpperCase());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** One use of the owner's Chrome by the coworker browser, over the extension's connection. */
class BridgeSession implements CdpConnection {
  readonly closed: Promise<void>;
  #isClosed = false;
  #nextId = 0;
  #resolveClosed: () => void = () => undefined;
  readonly #socket: MiniSocket;
  readonly #pending = new Map<
    number,
    { resolve: (value: Record<string, unknown>) => void; reject: (error: Error) => void }
  >();
  readonly #listeners = new Set<CdpListener>();

  constructor(socket: MiniSocket) {
    this.#socket = socket;
    this.closed = new Promise((resolve) => {
      this.#resolveClosed = resolve;
    });
  }

  get isClosed(): boolean {
    return this.#isClosed;
  }

  on(listener: CdpListener): void {
    this.#listeners.add(listener);
  }

  off(listener: CdpListener): void {
    this.#listeners.delete(listener);
  }

  send<T = Record<string, unknown>>(
    method: string,
    params: Record<string, unknown> = {},
    sessionId?: string | null,
    timeoutMs = 30_000,
  ): Promise<T> {
    if (this.#isClosed) return Promise.reject(new Error("Your Chrome is not connected."));
    const id = ++this.#nextId;
    const result = new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error(`Chrome did not answer ${method}.`));
      }, timeoutMs);
      timer.unref?.();
      this.#pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value as T);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
    this.#socket.send(
      JSON.stringify(
        sessionId
          ? { type: "cdp", id, method, params, sessionId }
          : { type: "cdp", id, method, params },
      ),
    );
    return result;
  }

  /** Lets go of the tabs (the extension detaches; the tabs and the owner's Chrome stay open). */
  kill(): void {
    if (this.#isClosed) return;
    this.#socket.send(JSON.stringify({ type: "detachAll" }));
    this.finish();
  }

  receive(message: Record<string, unknown>): void {
    if (message.type === "result" && typeof message.id === "number") {
      const pending = this.#pending.get(message.id);
      if (!pending) return;
      this.#pending.delete(message.id);
      if (typeof message.error === "string") pending.reject(new Error(message.error));
      else pending.resolve(isRecord(message.result) ? message.result : {});
      return;
    }
    if (message.type === "event" && typeof message.method === "string") {
      const params = isRecord(message.params) ? message.params : {};
      const sessionId = typeof message.sessionId === "string" ? message.sessionId : undefined;
      for (const listener of this.#listeners) listener(message.method, params, sessionId);
    }
  }

  finish(): void {
    if (this.#isClosed) return;
    this.#isClosed = true;
    for (const pending of this.#pending.values()) {
      pending.reject(new Error("Your Chrome was disconnected."));
    }
    this.#pending.clear();
    this.#resolveClosed();
  }
}

export interface MyChromeBridgeOptions {
  ports?: readonly number[];
  extensionFolder: string;
}

export class MyChromeBridge {
  readonly #file: JsonFile<MyChromeSettingsFile>;
  readonly #ports: readonly number[];
  readonly #extensionFolder: string;
  #settings: MyChromeSettingsFile = { v: 1, enabled: false, code: newLinkCode() };
  #enabledAtStart = false;
  #server: Server | null = null;
  #port: number | null = null;
  #socket: MiniSocket | null = null;
  #extensionVersion: string | null = null;
  #session: BridgeSession | null = null;
  readonly #waiters = new Set<() => void>();
  readonly #statusListeners = new Set<() => void>();

  constructor(userDataPath: string, options: MyChromeBridgeOptions) {
    this.#file = new JsonFile(join(userDataPath, "my-chrome.json"), { recoverCorrupt: true });
    this.#ports = options.ports ?? MY_CHROME_PORTS;
    this.#extensionFolder = options.extensionFolder;
  }

  async initialize(): Promise<void> {
    this.#settings = await this.#file.read(
      () => ({ v: 1, enabled: false, code: newLinkCode() }),
      isSettings,
    );
    await this.#file.write(this.#settings);
    this.#enabledAtStart = this.#settings.enabled;
  }

  /** True when the coworker browser should be the owner's Chrome (fixed for this app run). */
  get activeThisRun(): boolean {
    return this.#enabledAtStart;
  }

  onStatusChanged(listener: () => void): () => void {
    this.#statusListeners.add(listener);
    return () => this.#statusListeners.delete(listener);
  }

  status(): MyChromeStatus {
    return {
      enabled: this.#settings.enabled,
      connected: Boolean(this.#socket && !this.#socket.closed && this.#extensionVersion),
      code: this.#settings.code,
      port: this.#port,
      extensionVersion: this.#extensionVersion,
      restartNeeded: this.#settings.enabled !== this.#enabledAtStart,
      extensionFolder: this.#extensionFolder,
    };
  }

  async setEnabled(enabled: boolean): Promise<MyChromeStatus> {
    this.#settings = { ...this.#settings, enabled };
    await this.#file.write(this.#settings);
    if (enabled) await this.start();
    else if (!this.#enabledAtStart) await this.stop();
    this.#changed();
    return this.status();
  }

  /** A new link code; the connected extension (if any) must enter it again. */
  async newCode(): Promise<MyChromeStatus> {
    this.#settings = { ...this.#settings, code: newLinkCode() };
    await this.#file.write(this.#settings);
    this.#dropSocket();
    this.#changed();
    return this.status();
  }

  /** Starts listening on 127.0.0.1 when My Chrome is on. Never throws. */
  async start(): Promise<void> {
    if (this.#server || !this.#settings.enabled) return;
    for (const port of this.#ports) {
      const server = createServer((_request, response) => {
        response.writeHead(404, { "Content-Type": "text/plain" });
        response.end("Not found");
      });
      server.on("upgrade", (request, socket, head) => {
        const accepted = acceptUpgrade(request, socket, head);
        if (accepted) this.#greet(accepted);
      });
      const ok = await new Promise<boolean>((resolve) => {
        server.once("error", () => resolve(false));
        server.listen(port, "127.0.0.1", () => resolve(true));
      });
      if (ok) {
        this.#server = server;
        this.#port = port;
        this.#changed();
        return;
      }
      server.close();
    }
  }

  async stop(): Promise<void> {
    this.#dropSocket();
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    this.#changed();
  }

  /**
   * A DevTools connection to the owner's Chrome, for the coworker browser. Waits for the
   * extension to connect (it retries by itself) and gives a clear message when it does not.
   */
  async connect(timeoutMs = 20_000): Promise<CdpConnection> {
    if (!this.#settings.enabled) {
      throw new Error("My Chrome is off. Turn it on in Settings > My Chrome.");
    }
    await this.start();
    if (!this.#linked()) {
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          this.#waiters.delete(done);
          resolve();
        };
        const timer = setTimeout(done, timeoutMs);
        timer.unref?.();
        this.#waiters.add(done);
      });
    }
    const socket = this.#socket;
    if (!socket || !this.#linked()) {
      throw new Error(
        "Your Chrome is not linked yet. Open Chrome, click the Sahkarmi extension and enter the link code from Settings > My Chrome.",
      );
    }
    this.#session?.finish();
    const session = new BridgeSession(socket);
    this.#session = session;
    void session.closed.then(() => {
      if (this.#session === session) this.#session = null;
    });
    return session;
  }

  #linked(): boolean {
    return Boolean(this.#socket && !this.#socket.closed && this.#extensionVersion);
  }

  #greet(socket: MiniSocket): void {
    let greeted = false;
    const timer = setTimeout(() => {
      if (!greeted) socket.close();
    }, HELLO_TIMEOUT_MS);
    timer.unref?.();
    socket.onMessage((text) => {
      let message: unknown;
      try {
        message = JSON.parse(text);
      } catch {
        return;
      }
      if (!isRecord(message)) return;
      if (!greeted) {
        if (message.type !== "hello" || !codesMatch(message.code, this.#settings.code)) {
          socket.send(JSON.stringify({ type: "refused", reason: "code" }));
          socket.close();
          return;
        }
        greeted = true;
        clearTimeout(timer);
        // The newest linked Chrome wins; the older connection lets go of its tabs.
        if (this.#socket && this.#socket !== socket) this.#dropSocket();
        this.#socket = socket;
        this.#extensionVersion =
          typeof message.version === "string" ? message.version.slice(0, 20) : "unknown";
        socket.send(JSON.stringify({ type: "welcome" }));
        socket.onClose(() => {
          if (this.#socket !== socket) return;
          this.#socket = null;
          this.#extensionVersion = null;
          this.#session?.finish();
          this.#changed();
        });
        for (const waiter of [...this.#waiters]) waiter();
        this.#changed();
        return;
      }
      if (socket === this.#socket) this.#session?.receive(message);
    });
  }

  #dropSocket(): void {
    const socket = this.#socket;
    this.#socket = null;
    this.#extensionVersion = null;
    this.#session?.finish();
    socket?.close();
  }

  #changed(): void {
    for (const listener of this.#statusListeners) listener();
  }
}
