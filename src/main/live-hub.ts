/**
 * The one owner of Hands-on Live's state. The Live session itself runs in the main window (its
 * microphone and speaker); it reports every change here, and the hub is what the chat, the small
 * Hands-on panel and anything else show. Each change carries the session id and a rising number,
 * so a window can drop older or foreign changes; a window that opens asks for the whole state.
 * Commands from any window (Stop, mute, end) pass through here once, by id, so a double click or
 * a shortcut plus a button never acts twice.
 */
export type LiveHubPhase =
  | "off"
  | "preparing"
  | "authorizing"
  | "listening"
  | "hearing"
  | "thinking"
  | "speaking"
  | "error";

export interface LiveHubState {
  seq: number;
  sessionId: string | null;
  botId: string | null;
  botName: string | null;
  phase: LiveHubPhase;
  /** What the owner said last (or is saying). */
  heard: string;
  /** What the coworker is doing now, in a few words. */
  doing: string;
  micPaused: boolean;
  problem: string | null;
}

export type LiveHubReport = Partial<Omit<LiveHubState, "seq" | "sessionId">>;

export type LiveCommandType = "start" | "stop" | "end" | "mute" | "unmute" | "open-chat";

export interface LiveCommand {
  id: string;
  type: LiveCommandType;
  /** "start" only: the coworker to start with (else the last one used). */
  botId?: string;
}

const OFF: Omit<LiveHubState, "seq"> = {
  sessionId: null,
  botId: null,
  botName: null,
  phase: "off",
  heard: "",
  doing: "",
  micPaused: false,
  problem: null,
};

export class LiveHub {
  #state: LiveHubState = { seq: 0, ...OFF };
  readonly #seen = new Set<string>();
  /** The coworker Live last ran with: the shortcut starts there. */
  #lastBotId: string | null = null;
  readonly #onChange: (state: LiveHubState) => void;
  readonly #onCommand: (command: LiveCommand) => void;

  constructor(options: {
    onChange: (state: LiveHubState) => void;
    onCommand: (command: LiveCommand) => void;
  }) {
    this.#onChange = options.onChange;
    this.#onCommand = options.onCommand;
  }

  get state(): LiveHubState {
    return { ...this.#state };
  }

  get lastBotId(): string | null {
    return this.#lastBotId;
  }

  /**
   * The Live session reports a change. A new session id starts a fresh state; a report from any
   * other session than the current one is ignored (a late message from an ended session).
   */
  report(sessionId: string, change: LiveHubReport): boolean {
    if (!sessionId) return false;
    if (change.phase === "off") {
      if (this.#state.sessionId !== sessionId) return false;
      this.#state = { seq: this.#state.seq + 1, ...OFF };
      this.#onChange(this.state);
      return true;
    }
    if (this.#state.sessionId !== sessionId) {
      // Only a session that is starting may take over.
      if (change.phase !== "preparing") return false;
      this.#state = { seq: this.#state.seq, ...OFF, sessionId };
    }
    const next = { ...this.#state, ...stripUndefined(change), seq: this.#state.seq + 1 };
    if (next.botId) this.#lastBotId = next.botId;
    this.#state = next;
    this.#onChange(this.state);
    return true;
  }

  /** The main window went away (closed, reloaded, crashed): Live is over, shown as off. */
  reset(): void {
    if (this.#state.phase === "off" && !this.#state.sessionId) return;
    this.#state = { seq: this.#state.seq + 1, ...OFF };
    this.#onChange(this.state);
  }

  /** A command from any window; the same id never runs twice. */
  command(command: LiveCommand): boolean {
    if (!command.id || this.#seen.has(command.id)) return false;
    this.#seen.add(command.id);
    if (this.#seen.size > 500) {
      const oldest = this.#seen.values().next().value;
      if (oldest) this.#seen.delete(oldest);
    }
    // Nothing to stop or mute when Live is off; "start" is the only command then.
    if (command.type !== "start" && this.#state.phase === "off") return false;
    this.#onCommand({
      ...command,
      ...(command.type === "start" && !command.botId && this.#lastBotId
        ? { botId: this.#lastBotId }
        : {}),
    });
    return true;
  }
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}
