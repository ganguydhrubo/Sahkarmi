// Daily active count: once a day this copy of Sahkarmi tells the owner's mail relay (the same
// Apps Script that mails download clicks, deploy/apps-script/download-notify) "I was used today".
// The note carries a random ID made for this copy, the app version, how it was installed,
// whether it is new and the time zone. No name, account, chat, file or PC detail is sent, it is
// sent at most once a day in the background. It is on unless the person switched "Send anonymous
// usage data" off in Settings > About, or said no when an earlier version asked.
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/**
 * The usage relay; public by design. Since 0.41 this is the Cloudflare Worker on the project's own
 * domain (deploy/cloudflare-relay in the relay repository): it collects usage batches and hands
 * them to the Apps Script relay (repository variable DOWNLOAD_NOTIFY_URL) a few times an hour, and
 * passes every other note straight through. The own domain lets the relay move without an app update.
 */
export const USAGE_RELAY_URL = "https://relay.sahkarmi.site/";

export type InstallChannel = "installer" | "store" | "scoop" | "other";

interface UsageState {
  v: 1;
  installId: string;
  /** The local day this copy first started with daily counting (YYYY-MM-DD). */
  firstDay: string;
  /** The last local day the relay got the note. */
  lastSentDay: string | null;
  /** null: never answered (counts as on). false: the person said no, and it stays no. */
  enabled: boolean | null;
}

export type UsageCountChoice = "ask" | "on" | "off";

export interface UsagePingOptions {
  version: string;
  channel: InstallChannel;
  url?: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => Date;
  timeZone?: () => string;
  /** App health (usage-signals.ts): its summary when the person agreed to that too, else null. */
  signals?: () => Record<string, unknown> | null;
  /** Called after a note went out, so the counted numbers start again from zero. */
  onSent?: () => unknown;
}

export type UsagePingResult = "sent" | "already-sent" | "off" | "failed";

export function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function isUsageState(value: unknown): value is UsageState {
  return (
    isRecord(value) &&
    value.v === 1 &&
    typeof value.installId === "string" &&
    ID.test(value.installId) &&
    typeof value.firstDay === "string" &&
    DAY.test(value.firstDay) &&
    (value.lastSentDay === null ||
      (typeof value.lastSentDay === "string" && DAY.test(value.lastSentDay))) &&
    (value.enabled === null || typeof value.enabled === "boolean")
  );
}

export class UsagePing {
  readonly #file: JsonFile<UsageState>;
  readonly #options: UsagePingOptions;
  #state: UsageState | null = null;
  #sending: Promise<UsagePingResult> | null = null;

  constructor(userDataPath: string, options: UsagePingOptions) {
    this.#file = new JsonFile(join(userDataPath, "usage-count.json"), { recoverCorrupt: true });
    this.#options = options;
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  async initialize(): Promise<void> {
    this.#state = await this.#file.read(
      () => ({
        v: 1,
        installId: randomUUID(),
        firstDay: localDay(this.#now()),
        lastSentDay: null,
        enabled: null,
      }),
      isUsageState,
    );
    await this.#file.write(this.#state);
  }

  /** On by default; "off" only after the person said no (in this version or an earlier one). */
  choice(): UsageCountChoice {
    return this.#state?.enabled === false ? "off" : "on";
  }

  /** The random ID of this copy, shared with the usage events; null until ready. */
  installId(): string | null {
    return this.#state?.installId ?? null;
  }

  /** The local day this copy first counted (YYYY-MM-DD); null until ready. */
  firstDay(): string | null {
    return this.#state?.firstDay ?? null;
  }

  async setEnabled(enabled: boolean): Promise<UsageCountChoice> {
    if (!this.#state) throw new Error("Daily count is not ready yet.");
    this.#state = { ...this.#state, enabled };
    await this.#file.write(this.#state);
    return this.choice();
  }

  /** Sends today's note unless it went out already; never throws and never retries in a loop. */
  sendIfDue(): Promise<UsagePingResult> {
    this.#sending ??= this.#send().finally(() => {
      this.#sending = null;
    });
    return this.#sending;
  }

  async #send(): Promise<UsagePingResult> {
    const state = this.#state;
    if (!state || state.enabled === false) return "off";
    const today = localDay(this.#now());
    if (state.lastSentDay === today) return "already-sent";
    let timeZone = "";
    try {
      timeZone = this.#options.timeZone?.() ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      // An unknown zone only costs the country estimate.
    }
    let signals: Record<string, unknown> | null = null;
    try {
      signals = this.#options.signals?.() ?? null;
    } catch {
      // App health is an extra; the daily count goes without it.
    }
    const body = {
      v: 1,
      event: "app_active",
      install: state.installId,
      version: this.#options.version,
      channel: this.#options.channel,
      newInstall: state.firstDay === today,
      firstDay: state.firstDay,
      day: today,
      timeZone,
      ...(signals ? { signals } : {}),
    };
    try {
      const send = this.#options.fetch ?? fetch;
      // text/plain keeps it a simple request, the same way the website beacon talks to the relay.
      const response = await send(this.#options.url ?? USAGE_RELAY_URL, {
        method: "POST",
        headers: { "content-type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      // Any answer means the relay got it; only a network failure is tried again later.
      void response.body?.cancel().catch(() => undefined);
    } catch {
      return "failed";
    }
    // Read the state again: the switch may have moved while the note was on its way.
    this.#state = { ...(this.#state ?? state), lastSentDay: today };
    await this.#file.write(this.#state).catch(() => undefined);
    if (signals) {
      try {
        await this.#options.onSent?.();
      } catch {
        // Counting again from zero is retried with the next note.
      }
    }
    return "sent";
  }
}
