import { errorSignature } from "./error-signature";
import { adviceFor, isWaitingNotError } from "./lesson-book";

const ANOTHER_WAY =
  "This failed the same way before in this task. Do not try it like this again: take another allowed way, or tell the owner plainly what stops you.";
const TASKS_KEPT = 200;

/**
 * C0c point 5: the same error twice in one task. The second answer carries what to do instead, so
 * the coworker changes its way and does not try a third time. The error's own words are never
 * repeated as advice: they may come from a web page.
 */
export class SameErrors {
  readonly #tasks = new Map<string, Map<string, number>>();

  /** The advice to add to this failed answer, or null the first time. */
  note(task: string, error: string): string | null {
    if (isWaitingNotError(error)) return null;
    const signature = errorSignature(error);
    if (!signature) return null;
    const seen = this.#tasks.get(task) ?? new Map<string, number>();
    this.#tasks.delete(task);
    this.#tasks.set(task, seen);
    if (this.#tasks.size > TASKS_KEPT) {
      const oldest = this.#tasks.keys().next().value;
      if (oldest !== undefined) this.#tasks.delete(oldest);
    }
    const times = (seen.get(signature) ?? 0) + 1;
    seen.set(signature, times);
    if (times < 2) return null;
    const lesson = adviceFor(signature)?.text;
    return lesson ? `${lesson} ${ANOTHER_WAY}` : ANOTHER_WAY;
  }
}
