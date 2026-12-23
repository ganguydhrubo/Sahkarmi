import type { QueueDelivery } from "../shared/ipc";

/** F6: two coworkers never do one piece of work twice. Plain code, no AI call. */

const same = (path: string) => path.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();

interface Hold {
  botId: string;
  until: number;
}

/** One writer for each file: from its first change until its turn ends, or long after the last. */
export class FileHolds {
  readonly #holds = new Map<string, Hold>();
  readonly #waiting = new Set<() => void>();

  constructor(
    private readonly keepMs = 10 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** Who is writing one of these files, or null. */
  holder(botId: string, paths: readonly string[]): { botId: string; path: string } | null {
    for (const path of paths) {
      const hold = this.#holds.get(same(path));
      if (hold && hold.botId !== botId && hold.until > this.now()) {
        return { botId: hold.botId, path };
      }
    }
    return null;
  }

  take(botId: string, paths: readonly string[]): void {
    for (const path of paths) {
      this.#holds.set(same(path), { botId, until: this.now() + this.keepMs });
    }
  }

  release(botId: string): void {
    for (const [path, hold] of this.#holds) {
      if (hold.botId === botId || hold.until <= this.now()) this.#holds.delete(path);
    }
    for (const wake of [...this.#waiting]) wake();
  }

  /** Waits until the files are free; the holder that is still there after `ms`, or null. */
  async whenFree(botId: string, paths: readonly string[], ms: number) {
    const end = Date.now() + ms;
    for (;;) {
      const holder = this.holder(botId, paths);
      const left = end - Date.now();
      if (!holder || left <= 0) return holder;
      await new Promise<void>((resolve) => {
        const wake = () => {
          clearTimeout(timer);
          this.#waiting.delete(wake);
          resolve();
        };
        const timer = setTimeout(wake, left);
        this.#waiting.add(wake);
      });
    }
  }
}

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\s\p{P}]+/gu, " ")
    .trim();
const names = (files: ReadonlyArray<{ name: string }>) =>
  files
    .map((file) => file.name.toLowerCase())
    .sort()
    .join("|");
const DAY_MS = 86_400_000;
/** "Thanks" or "go on" is said many times a day; it is not a job. */
const SHORTEST = 24;

/**
 * A job given by a coworker that another one has already, or finished in the last day. The same
 * coworker may ask two others the same thing (a second opinion); the owner may ask anything.
 */
export function sameWork(
  job: { senderId: string; recipientId: string; text: string; files: Array<{ name: string }> },
  others: readonly QueueDelivery[],
  now = Date.now(),
): QueueDelivery | null {
  const text = words(job.text);
  if (text.length < SHORTEST) return null;
  const files = names(job.files);
  const found = others.filter(
    (other) =>
      ["queued", "starting", "running", "completed"].includes(other.status) &&
      now - Date.parse(other.createdAt) < DAY_MS &&
      other.replyToMessageId === null &&
      !(
        other.sender.kind === "bot" &&
        other.sender.botId === job.senderId &&
        other.recipientBotId !== job.recipientId
      ) &&
      words(other.text) === text &&
      names(other.attachments) === files,
  );
  return found.find((other) => other.status === "completed") ?? found[0] ?? null;
}
