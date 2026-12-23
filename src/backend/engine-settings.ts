import { totalmem } from "node:os";
import { join } from "node:path";
import { isStepChoice } from "../shared/computer-step";
import {
  type AgentProviderId,
  type ConcurrencyMode,
  DEFAULT_ENGINE_SETTINGS,
  ENGINE_SETTINGS_LIMITS,
  type EngineSettings,
  isAgentModel,
  isAgentProvider,
  MIN_MEMORY_LIMIT_MB,
} from "../shared/ipc";
import { JsonFile } from "./json-file";
import { isSmallPc } from "./memory-pressure";
import { isRecord } from "./protocol";

/** Coworkers at once on a new install with 8 GB or less. */
const SMALL_PC_TURNS = 4;

function clamp(value: unknown, limits: { min: number; max: number }, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(limits.max, Math.max(limits.min, Math.round(value)));
}

/** Any stored or requested value, made safe: unknown keys dropped, numbers kept in range. */
export function normaliseEngineSettings(
  value: unknown,
  base: EngineSettings = DEFAULT_ENGINE_SETTINGS,
): EngineSettings {
  const input = isRecord(value) ? value : {};
  const order = backupOrder(input.backupOrder, base.backupOrder);
  return {
    maxConcurrentTurns: clamp(
      input.maxConcurrentTurns,
      ENGINE_SETTINGS_LIMITS.maxConcurrentTurns,
      base.maxConcurrentTurns,
    ),
    concurrencyMode: concurrencyMode(input.concurrencyMode, base.concurrencyMode),
    watchdogMinutes: clamp(
      input.watchdogMinutes,
      ENGINE_SETTINGS_LIMITS.watchdogMinutes,
      base.watchdogMinutes,
    ),
    memoryLimitMb: memoryLimit(input.memoryLimitMb, base.memoryLimitMb),
    memoryWarnPercent: clamp(
      input.memoryWarnPercent,
      ENGINE_SETTINGS_LIMITS.memoryWarnPercent,
      base.memoryWarnPercent ?? DEFAULT_ENGINE_SETTINGS.memoryWarnPercent,
    ),
    maxStepsPerTurn: clamp(
      input.maxStepsPerTurn,
      ENGINE_SETTINGS_LIMITS.maxStepsPerTurn,
      base.maxStepsPerTurn ?? DEFAULT_ENGINE_SETTINGS.maxStepsPerTurn,
    ),
    // Only present once the owner has set one, so files from before it stay as they were.
    ...(order.length > 0 ? { backupOrder: order } : {}),
    ...secondLook(input.secondLookAbove, base.secondLookAbove),
    ...stepChoice(input.computerStep, base.computerStep),
    ...newCoworkerAi(input.newCoworkerAi, base.newCoworkerAi),
  };
}

/** A whole amount above nothing; 0 turns the second look off and is not written down. */
function secondLook(value: unknown, before: number | undefined): { secondLookAbove?: number } {
  const above = clamp(value, { min: 0, max: Number.MAX_SAFE_INTEGER }, before ?? 0);
  return above > 0 ? { secondLookAbove: above } : {};
}

/** Known AIs only, each once, in the owner's order; anything else keeps what was there. */
function backupOrder(value: unknown, fallback: AgentProviderId[] | undefined): AgentProviderId[] {
  if (!Array.isArray(value)) return [...(fallback ?? [])];
  const order: AgentProviderId[] = [];
  for (const item of value) {
    if (isAgentProvider(item) && !order.includes(item)) order.push(item);
  }
  return order;
}

/** The owner's step for this computer; "auto" is the default and is not written down. */
function stepChoice(
  value: unknown,
  fallback: EngineSettings["computerStep"],
): Pick<EngineSettings, "computerStep"> {
  const choice = isStepChoice(value) ? value : fallback;
  return choice && choice !== "auto" ? { computerStep: choice } : {};
}

/** A model id, or "best", which is the default and is not written down. */
function newCoworkerAi(
  value: unknown,
  fallback: EngineSettings["newCoworkerAi"],
): Pick<EngineSettings, "newCoworkerAi"> {
  const choice = value === "best" || isAgentModel(value) ? value : fallback;
  return choice && choice !== "best" ? { newCoworkerAi: choice } : {};
}

/** "fixed" or "auto"; anything else keeps what was there ("fixed" when nothing was). */
function concurrencyMode(value: unknown, fallback: ConcurrencyMode | undefined): ConcurrencyMode {
  if (value === "fixed" || value === "auto") return value;
  return fallback === "auto" ? "auto" : "fixed";
}

/** 0 (Automatic), or between 1 GB and the PC's installed RAM. */
function memoryLimit(value: unknown, fallback: number | undefined): number {
  const base = fallback ?? DEFAULT_ENGINE_SETTINGS.memoryLimitMb;
  if (typeof value !== "number" || !Number.isFinite(value)) return base;
  if (value <= 0) return 0;
  const ramMb = Math.floor(totalmem() / (1024 * 1024));
  return Math.round(
    Math.min(Math.max(value, MIN_MEMORY_LIMIT_MB), Math.max(ramMb, MIN_MEMORY_LIMIT_MB)),
  );
}

function isStored(value: unknown): value is EngineSettings {
  return isRecord(value);
}

/** The owner's engine limits, in <userData>/engine-settings.json. Read once, then from memory. */
export class EngineSettingsStore {
  readonly #file: JsonFile<EngineSettings>;
  #current: EngineSettings = { ...DEFAULT_ENGINE_SETTINGS };

  constructor(userDataPath: string) {
    this.#file = new JsonFile<EngineSettings>(join(userDataPath, "engine-settings.json"));
  }

  async initialize(): Promise<void> {
    const stored = await this.#file
      .read(() => ({ ...DEFAULT_ENGINE_SETTINGS }), isStored)
      .catch(() => ({ ...DEFAULT_ENGINE_SETTINGS }));
    this.#current = normaliseEngineSettings(stored);
  }

  /**
   * A new person's first start (C0): on a PC with 8 GB or less fewer coworkers work at once. It is
   * written down like the owner's own number, so Settings shows it and it can be changed there.
   */
  async fitNewInstall(totalMb = totalmem() / (1024 * 1024)): Promise<void> {
    if (!isSmallPc(totalMb)) return;
    if (this.#current.maxConcurrentTurns !== DEFAULT_ENGINE_SETTINGS.maxConcurrentTurns) return;
    await this.update({ maxConcurrentTurns: SMALL_PC_TURNS });
  }

  get(): EngineSettings {
    return { ...this.#current };
  }

  async update(input: unknown): Promise<EngineSettings> {
    this.#current = normaliseEngineSettings(input, this.#current);
    await this.#file.write(this.#current);
    return this.get();
  }
}
