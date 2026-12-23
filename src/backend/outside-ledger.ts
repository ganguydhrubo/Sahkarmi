import { coverOf, fingerprint, outsideTheYes } from "./approval-cover";
import { type OutsideCall, outcomeOf } from "./outside-actions";
import type { Job, OutsideAction, ProofStore } from "./proof-store";

export interface LedgerTurn {
  turnId: string;
  job: string;
  automatic?: boolean;
}

/** A message to somebody, by its name or because it has a receiver. */
const MESSAGE = /send|mail|message|reply|post|publish|tweet|comment|sms|invite|remind/i;

export interface LedgerPorts {
  /** The running turn, and a mark of the owner's instruction it works on. */
  turnOf: (botId: string) => LedgerTurn | null;
  /**
   * Messages to others wait for the owner: the run started long after its time (F13 point 3), or
   * it is part of a goal, which only prepares drafts (F2 point 5).
   */
  holds?: (botId: string) => "late" | "goal" | null;
  /** The question the owner said yes to when this turn began with that yes. */
  yesOf?: (botId: string) => { title: string; details: string; amount: string | null } | null;
}

/**
 * Every outside write goes through here (F1 points 4 and 5, F13 point 1): it is written down
 * before it is made, it is not made a second time after a break, and a yes for one receiver does
 * not let a call to another one through.
 */
export class OutsideLedger {
  readonly #open = new Map<string, string>();

  constructor(
    readonly store: ProofStore,
    private readonly ports: LedgerPorts,
  ) {}

  /** Why this call must not be made, or null. */
  refusal(botId: string, call: OutsideCall, args?: unknown): string | null {
    const now = this.#now(botId);
    const before = this.store.repeatOf(now.turnId, { botId, ...now }, call.print);
    if (before) {
      const what = `${before.name}${before.target ? ` (${before.target})` : ""}`;
      return before.status === "unknown"
        ? `Not done again: "${what}" was started at ${before.at} and nobody knows whether it went through. Look in the app or on the page whether it did (read only). If you cannot tell, ask the owner and stop.`
        : `Not done again: "${what}" already went through at ${before.at}, before the work broke off. Go on with the next step.`;
    }
    const held = MESSAGE.test(call.name) ? this.ports.holds?.(botId) : null;
    if (held) {
      const why =
        held === "late"
          ? `this run started long after its time, so "${call.name}" may come too late`
          : "work for a goal prepares drafts only";
      return `Not sent: ${why}. Show the owner the text and the receiver with sahkarmi.request_approval and stop; it goes out only after that yes.`;
    }
    const yes = args === undefined ? null : this.ports.yesOf?.(botId);
    const other = yes ? outsideTheYes(yes, coverOf(args)) : null;
    if (yes && other) {
      return `Not done: the owner's yes was for "${yes.title}", and this call has "${other}", which was not in it. Ask again with sahkarmi.request_approval and name exactly this.`;
    }
    return null;
  }

  async run<T>(
    botId: string,
    call: OutsideCall,
    work: (id: string) => Promise<T>,
    read: (result: T) => { success: boolean; text: string },
  ): Promise<T> {
    const id = this.begin(botId, call);
    try {
      const result = await work(id);
      const { success, text } = read(result);
      this.store.end(id, outcomeOf(success, text));
      // Outside a turn nothing can break off after it.
      if (!this.ports.turnOf(botId)) this.store.endTurn(this.#now(botId).turnId, true);
      return result;
    } catch (error) {
      this.store.end(id, outcomeOf(false, String(error)));
      throw error;
    }
  }

  begin(botId: string, call: OutsideCall): string {
    const { turnId, job } = this.#now(botId);
    return this.store.begin({ botId, turnId, job, ...call });
  }

  /** A tool the AI's own program runs: only its start and its end are seen. */
  seen(itemId: string, botId: string, call: OutsideCall | null, ended: boolean | null, text = "") {
    const known = this.#open.get(itemId);
    if (ended === null) {
      if (call && !known) this.#open.set(itemId, this.begin(botId, call));
      return;
    }
    if (known) this.store.end(known, outcomeOf(ended, text));
    this.#open.delete(itemId);
  }

  endTurn(turnId: string, inOrder: boolean, job?: Job): OutsideAction[] {
    return this.store.endTurn(turnId, inOrder, job);
  }

  #now(botId: string): LedgerTurn {
    return this.ports.turnOf(botId) ?? { turnId: `none:${botId}`, job: "" };
  }
}

export const jobMark = (instruction: string | null): string => fingerprint(instruction ?? "");
