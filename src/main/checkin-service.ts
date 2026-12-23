import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type CheckInLevel, checkInPrompt, dueCheckIn } from "../shared/checkin";

/**
 * C3: runs each coworker's own check-ins (shared/checkin.ts). Kept in its own small file, so the
 * coworker store is untouched: { botId: { level, done: [slot keys of the last few days] } }.
 * Once a minute; a check-in is an ordinary message to the coworker, so the usual approvals,
 * memory limits and queue rules all apply to it.
 */
interface Entry {
  level: CheckInLevel;
  done: string[];
}

const LEVELS = new Set<CheckInLevel>(["off", "quiet", "normal", "active"]);
/** Slot keys kept per coworker: a few days of the busiest level. */
const KEEP_DONE = 16;

export class CheckInService {
  readonly #path: string;
  readonly #send: (botId: string, text: string) => Promise<unknown>;
  readonly #now: () => Date;
  readonly #mayRun: () => boolean;
  #entries: Record<string, Entry>;
  #timer: NodeJS.Timeout | null = null;

  constructor(options: {
    userDataPath: string;
    send: (botId: string, text: string) => Promise<unknown>;
    now?: () => Date;
    /** False while the PC is short of memory: the check-in comes a little later (A16 point 15). */
    mayRun?: () => boolean;
  }) {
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
    this.#entries[botId] = { level: next, done: this.#entries[botId]?.done ?? [] };
    this.#write();
    return next;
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
        () => sent.push(botId),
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
