import {
  STEP_WAYS,
  type StepRepair,
  type StepWay,
  withRepairNote,
  withWay,
} from "../shared/step-repair";

/**
 * F7: a workflow or routine step that failed is put right in a fixed order: see whether it in
 * fact happened, wait out a passing fault (three tries, each wait longer), try the next way to
 * reach the same thing, check the result. What is left goes to the owner.
 */
export type Fault = "passing" | "limit" | "way" | "lasting";

const LASTING =
  /sign.?in|log.?in again|unauthori[sz]ed|forbidden|\b40[13]\b|api key|not allowed|declined|denied|refused by|rejected|removed from the queue|cancelled|canceled|stopped|billing|credit/i;
const LIMIT = /\brate.?limit|too many requests|\b429\b|quota|usage limit|RESOURCE_EXHAUSTED/i;
const PASSING =
  /overloaded|\b50[0-4]\b|\b529\b|bad gateway|service unavailable|gateway time|internal server error|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|ERR_(?:INTERNET|NETWORK|CONNECTION|NAME)|socket hang|fetch failed|network|tim(?:e|ed)[ -]?out|connection (?:was )?(?:lost|reset|closed)|EBUSY|used by another process|file is (?:locked|in use|open)|browser (?:was )?(?:closed|restarted|gone)/i;
const WAY =
  /(?:could ?n[o']t|cannot|can't|unable to|did not|failed to) (?:find|reach|open|click|press|locate|connect)|no such (?:element|button|field|control|tool)|(?:element|button|field|control|page|connection|app|tool server) .{0,40}(?:not found|missing|changed|gone|no longer|not connected|unavailable)|stale/i;

export function faultOf(error: string): Fault {
  if (LIMIT.test(error)) return "limit";
  if (LASTING.test(error)) return "lasting";
  if (PASSING.test(error)) return "passing";
  return WAY.test(error) ? "way" : "lasting";
}

/** Nothing can have left the PC with these: no connection was ever made. */
export const neverLeft = (error: string): boolean =>
  /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ERR_(?:INTERNET_DISCONNECTED|NAME_NOT_RESOLVED)/i.test(error);

export const REPAIR_TRIES = 3;
const WAITS_MS: Record<"passing" | "limit", readonly number[]> = {
  passing: [10_000, 60_000, 240_000],
  limit: [60_000, 300_000, 900_000],
};

export const repairWait = (fault: "passing" | "limit", repair: number): number =>
  WAITS_MS[fault][Math.min(repair, REPAIR_TRIES - 1)] as number;

/** What the records say about a step that ended. */
export interface StepCheck {
  ending: "checked" | "unchecked" | "gap" | "unknown";
  /** What is missing, when the ending is "gap". */
  missing: string;
  /** Outside actions it made; they are never made a second time. */
  done: string[];
}

export interface StepReply {
  ok: boolean;
  reply: string | null;
  error: string | null;
}

export interface StepPorts {
  send(text: string): Promise<string>;
  waitFor(deliveryId: string): Promise<StepReply>;
  /** Missing: no repairs, exactly one try. */
  check?(deliveryId: string): Promise<StepCheck | null>;
  sleep(ms: number): Promise<void>;
  /** The owner stopped the run. */
  stopped(): boolean;
  /** Told before each new try. */
  onTry?(tries: number, fault: string): Promise<void>;
}

export interface StepResult extends StepReply {
  tries: number;
  repair?: StepRepair;
}

export async function runStep(text: string, ports: StepPorts, way?: StepWay): Promise<StepResult> {
  let used = way;
  let first = "";
  let how: StepRepair["how"] = "waited";
  let done: string[] = [];
  let waited = 0;
  const left = STEP_WAYS.filter((candidate) => candidate !== way);
  for (let tries = 1; ; tries += 1) {
    const base = used ? withWay(text, used) : text;
    let reply: StepReply;
    let check: StepCheck | null = null;
    try {
      const id = await ports.send(tries === 1 ? base : withRepairNote(base, first, done));
      reply = await ports.waitFor(id);
      check = ports.check ? await ports.check(id).catch(() => null) : null;
    } catch (error) {
      reply = {
        ok: false,
        reply: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
    const gap = reply.ok && check?.ending === "gap";
    if (reply.ok && !gap) {
      if (tries === 1) return { ...reply, tries };
      const checked = check?.ending === "checked";
      return { ...reply, tries, repair: { fault: first, how, checked } };
    }
    const error = gap ? `Missing: ${check?.missing ?? ""}` : (reply.error ?? "");
    first ||= error.replace(/\s+/g, " ").trim().slice(0, 200);
    done = [...new Set([...done, ...(check?.done ?? [])])];
    const fault = gap ? "gap" : faultOf(error);
    // It may have gone out: only the owner can say, so nothing is tried again.
    const over =
      !ports.check ||
      !check ||
      check.ending === "unknown" ||
      fault === "lasting" ||
      // Something is missing: that part is done once more, not over and over.
      (gap && how === "again") ||
      tries > REPAIR_TRIES ||
      ports.stopped();
    if (over) return failed(reply, tries, gap, error);
    if (fault === "way") {
      const next = left.shift();
      if (!next) return failed(reply, tries, gap, error);
      used = next;
      how = next;
    } else if (fault === "gap") {
      how = "again";
    }
    await ports.onTry?.(tries + 1, error);
    if (fault === "passing" || fault === "limit") {
      await ports.sleep(repairWait(fault, waited));
      waited += 1;
    }
    if (ports.stopped()) return failed(reply, tries, gap, error);
  }
}

/** A reply that came with something missing stays a reply: its proof line says what is missing. */
function failed(reply: StepReply, tries: number, gap: boolean, error: string): StepResult {
  return gap ? { ...reply, tries } : { ...reply, error: error || reply.error, tries };
}
