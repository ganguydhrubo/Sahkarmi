/**
 * Ways to reach the owner away from the desk. Exactly two: Telegram and the owner's own
 * mailbox. Both listen to the same agent hooks (tasks in, replies out, approvals out, decisions
 * in through the one desktop decide call), so neither can do more than the other or the app.
 *
 * What every channel offers the rest of the app is the outgoing half: "send the owner this".
 * The morning brief, routine results and notices use ChannelRegistry.sendToOwner, so one call
 * reaches every channel the owner has connected.
 */
export type ChannelId = "telegram" | "email";

export interface Channel {
  readonly id: ChannelId;
  /** Connected to the owner and able to deliver right now. */
  ready(): boolean;
  /** A plain message to the owner. `subject` is used by channels that have one (email). */
  sendToOwner(text: string, subject?: string): Promise<void>;
  stop(): Promise<void>;
}

export class ChannelRegistry {
  readonly #channels = new Map<ChannelId, Channel>();
  readonly #log: (message: string, detail?: unknown) => void;

  constructor(log: (message: string, detail?: unknown) => void = () => undefined) {
    this.#log = log;
  }

  register(channel: Channel): void {
    this.#channels.set(channel.id, channel);
  }

  get(id: ChannelId): Channel | undefined {
    return this.#channels.get(id);
  }

  list(): Channel[] {
    return [...this.#channels.values()];
  }

  /**
   * Sends to every connected channel. One channel failing never stops the others; returns the
   * channels that took the message.
   */
  async sendToOwner(text: string, subject?: string): Promise<ChannelId[]> {
    const delivered: ChannelId[] = [];
    await Promise.all(
      this.list()
        .filter((channel) => channel.ready())
        .map(async (channel) => {
          try {
            await channel.sendToOwner(text, subject);
            delivered.push(channel.id);
          } catch (error) {
            this.#log(`${channel.id}: message to the owner not delivered`, error);
          }
        }),
    );
    return delivered;
  }

  async stop(): Promise<void> {
    await Promise.all(this.list().map((channel) => channel.stop().catch(() => undefined)));
  }
}

/** What the channel needs of the Telegram bridge (telegram-bridge.ts). */
export interface TelegramLike {
  status(): { paired: boolean };
  sendToOwner(text: string): Promise<void>;
  stop(): Promise<void>;
}

/** The Telegram bridge as a channel. The bridge itself is unchanged; this only wraps it. */
export class TelegramChannel implements Channel {
  readonly id = "telegram" as const;
  readonly #bridge: TelegramLike;

  constructor(bridge: TelegramLike) {
    this.#bridge = bridge;
  }

  /** Paired: the bridge's own sendToOwner decides the rest, exactly as before channels existed. */
  ready(): boolean {
    return this.#bridge.status().paired;
  }

  sendToOwner(text: string): Promise<void> {
    return this.#bridge.sendToOwner(text);
  }

  stop(): Promise<void> {
    return this.#bridge.stop();
  }
}
