import type { AgentProviderId } from "../shared/ipc";
import type { ProcessRow } from "./app-memory";
import { AUTO_HEAVY_COST_MB, AUTO_SHARED_COST_MB } from "./concurrency";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/**
 * What one working coworker really costs in memory, for each AI brand (A16). Claude starts one
 * program for each coworker, so its cost is that program with everything it started. The other
 * AIs share one program: the cost is how much that program grew over its own size at rest, for
 * each coworker working in it. A moving value is kept on disk; until one is measured the first
 * guesses (450 and 150 MB) are used.
 */
const MB = 1024 * 1024;
/** Weight of a new reading in the moving value. */
const WEIGHT = 0.2;
/** Readings before a value is trusted over the first guess. */
export const COST_MIN_SAMPLES = 5;
/** A program this small is still starting (or is a version check), not a coworker at work. */
const CLAUDE_MIN_MB = 80;
/** A measured cost stays inside these, so one odd reading never opens or closes the gates. */
const BOUNDS = { heavy: [200, 2_000], shared: [40, 1_000] } as const;

export interface TurnCost {
  mb: number;
  samples: number;
}

interface SavedCosts {
  v: number;
  costs: Record<string, TurnCost>;
}

function isSavedCosts(value: unknown): value is SavedCosts {
  return isRecord(value) && value.v === 1 && isRecord(value.costs);
}

export interface CostReading {
  rows: ProcessRow[];
  /** Sahkarmi's own process. */
  rootPid: number;
  /** Coworkers working right now, by AI. */
  working: ReadonlyMap<AgentProviderId, number>;
  /** The shared program of each AI that has one open. */
  programs: ReadonlyMap<AgentProviderId, number>;
}

function treeMb(rows: ProcessRow[], byParent: Map<number, ProcessRow[]>, rootPid: number): number {
  const root = rows.find((row) => row.pid === rootPid);
  if (!root) return 0;
  let bytes = 0;
  const seen = new Set<number>();
  const stack = [root];
  for (let row = stack.pop(); row; row = stack.pop()) {
    if (seen.has(row.pid)) continue;
    seen.add(row.pid);
    bytes += row.bytes;
    stack.push(...(byParent.get(row.pid) ?? []));
  }
  return bytes / MB;
}

export class TurnCosts {
  readonly #file: JsonFile<SavedCosts> | null;
  readonly #costs = new Map<AgentProviderId, TurnCost>();
  /** Sahkarmi's Claude programs and the shared ones, as last seen. */
  #claude: { pid: number; mb: number }[] = [];
  readonly #shared = new Map<AgentProviderId, number>();
  /** The size of a shared program while nobody worked in it. */
  readonly #atRest = new Map<AgentProviderId, { pid: number; mb: number }>();

  constructor(path: string | null = null) {
    this.#file = path ? new JsonFile<SavedCosts>(path, { recoverCorrupt: true }) : null;
  }

  async initialize(): Promise<void> {
    if (!this.#file) return;
    try {
      const saved = await this.#file.read(() => ({ v: 1, costs: {} }), isSavedCosts);
      for (const [provider, cost] of Object.entries(saved.costs)) {
        if (Number.isFinite(cost?.mb) && Number.isFinite(cost?.samples)) {
          this.#costs.set(provider as AgentProviderId, { mb: cost.mb, samples: cost.samples });
        }
      }
    } catch {
      // Nothing measured yet: the first guesses are used.
    }
  }

  /** What one more coworker on this AI needs, without its browser pages. */
  costOf(provider: AgentProviderId | undefined): number {
    const heavy = provider === "claude";
    const measured = provider ? this.#costs.get(provider) : undefined;
    if (!measured || measured.samples < COST_MIN_SAMPLES) {
      return heavy ? AUTO_HEAVY_COST_MB : AUTO_SHARED_COST_MB;
    }
    const [low, high] = heavy ? BOUNDS.heavy : BOUNDS.shared;
    return Math.round(Math.min(high, Math.max(low, measured.mb)));
  }

  /** The measured values, for the report and Settings. */
  measured(): Partial<Record<AgentProviderId, TurnCost>> {
    return Object.fromEntries(
      [...this.#costs].map(([provider, cost]) => [
        provider,
        { mb: Math.round(cost.mb), samples: cost.samples },
      ]),
    );
  }

  note(reading: CostReading): void {
    const byParent = new Map<number, ProcessRow[]>();
    for (const row of reading.rows) {
      if (row.pid === row.ppid) continue;
      const list = byParent.get(row.ppid);
      if (list) list.push(row);
      else byParent.set(row.ppid, [row]);
    }
    this.#claude = (byParent.get(reading.rootPid) ?? [])
      .filter((row) => /^claude(\.exe)?$/i.test(row.name))
      .map((row) => ({ pid: row.pid, mb: treeMb(reading.rows, byParent, row.pid) }))
      .filter((program) => program.mb >= CLAUDE_MIN_MB);
    if ((reading.working.get("claude") ?? 0) > 0) {
      const sizes = this.#claude.map((program) => program.mb);
      if (sizes.length) this.#learn("claude", sizes.reduce((a, b) => a + b, 0) / sizes.length);
    }
    for (const [provider, pid] of reading.programs) {
      if (provider === "claude") continue;
      const mb = treeMb(reading.rows, byParent, pid);
      if (mb <= 0) continue;
      this.#shared.set(provider, mb);
      const working = reading.working.get(provider) ?? 0;
      if (working === 0) {
        this.#atRest.set(provider, { pid, mb });
        continue;
      }
      const rest = this.#atRest.get(provider);
      // Only against the same program's own size at rest; a restarted one starts over.
      if (rest?.pid === pid) this.#learn(provider, Math.max(0, mb - rest.mb) / working);
    }
  }

  claudePrograms(): { pid: number; mb: number }[] {
    return this.#claude;
  }

  /** The last seen size of the program an AI's coworkers share, in MB. */
  sharedProgramMb(provider: AgentProviderId): number {
    return this.#shared.get(provider) ?? 0;
  }

  async save(): Promise<void> {
    if (!this.#file || this.#costs.size === 0) return;
    await this.#file.write({ v: 1, costs: Object.fromEntries(this.#costs) }).catch(() => undefined);
  }

  #learn(provider: AgentProviderId, mb: number): void {
    const before = this.#costs.get(provider);
    this.#costs.set(provider, {
      mb: before ? before.mb * (1 - WEIGHT) + mb * WEIGHT : mb,
      samples: Math.min(1_000, (before?.samples ?? 0) + 1),
    });
  }
}
