import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type CheckInLevel, type CheckInUse, checkInPrompt, dueCheckIn } from "../shared/checkin";
import type { AgentEvent } from "../shared/ipc";

/**
 * C3: runs each coworker's own check-ins (shared/checkin.ts). Kept in its own small file, so the
 * coworker store is untouched: { botId: { level, done: [slot keys of the last few days] } }.
 * Once a minute; a check-in is an ordinary message to the coworker, so the usual approvals,
 * memory limits and queue rules all apply to it.
 */
interface Entry {
  level: CheckInLevel;
  done: string[];
  /** One line per check-in of the last 30 days: when, and what it used (null: not reported). */
  uses?: Array<{ at: number; tokens: number | null }>;
}

const KEEP_USES_MS = 30 * 24 * 60 * 60_000;

const LEVELS = new Set<CheckInLevel>(["off", "quiet", "normal", "active"]);
/** Slot keys kept per coworker: a few days of the busiest level. */
const KEEP_DONE = 16;

export class CheckInService {
  readonly #path: string;
  readonly #send: (botId: string, text: string) => Promise<unknown>;
  readonly #now: () => Date;
  readonly #mayRun: () => boolean;
  readonly #tokensOf: (botId: string) => number | null;
  readonly #settleMs: number;
  /** Check-ins on their way: message id, and once it runs, its turn and the count before it. */
  readonly #open = new Map<string, { messageId: string; turnId?: string; before: number }>();
  #entries: Record<string, Entry>;
  #timer: NodeJS.Timeout | null = null;

  constructor(options: {
    userDataPath: string;
    send: (botId: string, text: string) => Promise<unknown>;
    now?: () => Date;
    /** False while the PC is short of memory: the check-in comes a little later (A16 point 15). */
    mayRun?: () => boolean;
    /** Tokens counted for a coworker so far, to say what a check-in used. */
    tokensOf?: (botId: string) => number | null;
    /** The AI's own count can arrive a moment after its turn ended. */
    settleMs?: number;
  }) {
    this.#tokensOf = options.tokensOf ?? (() => null);
    this.#settleMs = options.settleMs ?? 3_000;
    this.#path = join(options.userDataPath, "checkins.json");
    this.#send = options.send;
    this.#now = options.now ?? (() => new Date());
    this.#mayRun = options.mayRun ?? (() => true);
    this.#entries = this.#read();
  }

  start(): void {
    if (this.#timer) return;
    this.#timer = setInterval(() => void this.tick(), 60_000);
    this.#timer.unref?.();
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
  }

  level(botId: string): CheckInLevel {
    return this.#entries[botId]?.level ?? "off";
  }

  setLevel(botId: string, level: unknown): CheckInLevel {
    const next = LEVELS.has(level as CheckInLevel) ? (level as CheckInLevel) : "off";
    this.#entries[botId] = {
      ...this.#entries[botId],
      done: this.#entries[botId]?.done ?? [],
      level: next,
    };
    this.#write();
    return next;
  }

  use(botId: string): CheckInUse {
    const since = this.#now().getTime() - KEEP_USES_MS;
    const uses = (this.#entries[botId]?.uses ?? []).filter((use) => use.at >= since);
    const known = uses.filter((use) => use.tokens !== null);
    return {
      count: uses.length,
      tokens: known.length ? known.reduce((sum, use) => sum + (use.tokens ?? 0), 0) : null,
    };
  }

  /** Follows a check-in to the end of its own turn: only that turn is counted, no other work. */
  handleEvent(event: AgentEvent): void {
    if (event.type === "queue-changed") {
      const open = this.#open.get(event.snapshot.botId);
      if (!open || open.turnId) return;
      const mine = event.snapshot.deliveries.find((item) => item.messageId === open.messageId);
      if (!mine) return;
      if (mine.turnId) {
        open.turnId = mine.turnId;
        open.before = this.#tokensOf(event.snapshot.botId) ?? 0;
      }
    } else if (event.type === "turn-completed") {
      const { botId, turnId } = event;
      const open = this.#open.get(botId);
      if (!open || open.turnId !== turnId) return;
      this.#open.delete(botId);
      const timer = setTimeout(() => {
        const entry = this.#entries[botId];
        if (!entry) return;
        const used = (this.#tokensOf(botId) ?? 0) - open.before;
        const at = this.#now().getTime();
        entry.uses = [
          ...(entry.uses ?? []).filter((use) => use.at >= at - KEEP_USES_MS),
          { at, tokens: used > 0 ? used : null },
        ];
        this.#write();
      }, this.#settleMs);
      timer.unref?.();
    }
  }

  /** Sends every check-in that is due; returns the coworkers it wrote to. */
  async tick(): Promise<string[]> {
    const sent: string[] = [];
    const now = this.#now();
    for (const [botId, entry] of Object.entries(this.#entries)) {
      const slot = dueCheckIn(entry.level, now, new Set(entry.done));
      if (!slot || !this.#mayRun()) continue;
      // Marked first: a failed send is not retried in a burst every minute.
      entry.done = [...entry.done, slot].slice(-KEEP_DONE);
      this.#write();
      await this.#send(botId, checkInPrompt()).then(
        (receipt) => {
          sent.push(botId);
          const messageId = (receipt as { messageId?: unknown } | undefined)?.messageId;
          if (typeof messageId === "string") {
            this.#open.set(botId, { messageId, before: this.#tokensOf(botId) ?? 0 });
          }
        },
        () => undefined,
      );
    }
    return sent;
  }

  #read(): Record<string, Entry> {
    try {
      const parsed = JSON.parse(readFileSync(this.#path, "utf8")) as Record<string, Entry>;
      const clean: Record<string, Entry> = {};
      for (const [botId, entry] of Object.entries(parsed)) {
        if (!entry || !LEVELS.has(entry.level)) continue;
        clean[botId] = {
          level: entry.level,
          done: Array.isArray(entry.done)
            ? entry.done.filter((key) => typeof key === "string")
            : [],
          uses: Array.isArray(entry.uses)
            ? entry.uses.filter(
                (use) =>
                  Number.isFinite(use?.at) && (use.tokens === null || Number.isFinite(use.tokens)),
              )
            : [],
        };
      }
      return clean;
    } catch {
      return {};
    }
  }

  #write(): void {
    try {
      const temporary = `${this.#path}.${process.pid}.tmp`;
      writeFileSync(temporary, `${JSON.stringify(this.#entries, null, 2)}\n`);
      renameSync(temporary, this.#path);
    } catch {
      // A failed save only means a check-in may run again.
    }
  }
}
