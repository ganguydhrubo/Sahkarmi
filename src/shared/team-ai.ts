import type { AgentModelId, AgentProviderId } from "./ipc";

/**
 * Which AI each coworker of a team gets (A12 point 3). Rules only: the sheet "AIs for this team",
 * the Settings default for new coworkers and the service that makes them share this file.
 */

/** One AI that is ready now, with what one coworker working on it adds to memory. */
export interface ReadyAi {
  provider: AgentProviderId;
  model: AgentModelId;
  costMb: number;
}

export interface TeamAiFacts {
  /** The AI the person prefers comes first. */
  ais: ReadyAi[];
  roomMb: number;
  /** The owner's own number of coworkers at the same time. */
  limit: number;
}

/** How work like this went on each AI. */
export type AiRecord = Partial<Record<AgentProviderId, { good: number; total: number }>>;

export interface TeamAiRow {
  botId: string;
  /** Role and remit, as written. */
  about: string;
  lead: boolean;
  model: AgentModelId;
  record?: AiRecord;
}

export type TeamAiChoice = Record<string, AgentModelId>;

const FREE: AgentProviderId = "opencode";
/** The person's own AI may run on this PC: it is never moved to an outside one by itself. */
const OWN_AI = /^opencode:sahkarmi-[a-z0-9]{1,8}\//;
/** Results needed before a record says more than the plain rule. */
const RECORD_FROM = 5;

/** Roles for short, regular work; every other role plans, analyses, writes or codes. */
const LIGHT =
  /\b(?:sort|organi[sz]er|inbox|remind|reminder|data entry|entry clerk|attendance|scheduler|schedul|receptionist|filing|notes|summar|tagging|lookup|translator|converter|collector|tracker|follow[- ]?up)/i;

export function isLightRole(about: string): boolean {
  return LIGHT.test(about);
}

export const isOwnAi = (model: AgentModelId): boolean => OWN_AI.test(model);

function byRecord(row: TeamAiRow, ais: readonly ReadyAi[]): ReadyAi | undefined {
  const rated = ais
    .map((ai) => ({ ai, seen: row.record?.[ai.provider] }))
    .filter(({ seen }) => (seen?.total ?? 0) >= RECORD_FROM)
    .map(({ ai, seen }) => ({
      ai,
      rate: ((seen?.good ?? 0) + 1) / ((seen?.total ?? 0) + 2),
    }))
    .sort((a, b) => b.rate - a.rate);
  const [first, second] = rated;
  // One AI alone proves nothing about the others, unless it does well.
  if (!first || first.rate < 0.6 || (second && first.rate - second.rate < 0.1)) return undefined;
  return first.ai;
}

/** The AI for one coworker, or null when none is ready. */
export function bestAi(row: TeamAiRow, facts: TeamAiFacts): AgentModelId | null {
  if (isOwnAi(row.model)) return row.model;
  const known = byRecord(row, facts.ais);
  if (known) return known.model;
  const strong = facts.ais.find((ai) => ai.provider !== FREE);
  const light = facts.ais.find((ai) => ai.provider === FREE);
  const pick = !row.lead && isLightRole(row.about) ? (light ?? strong) : (strong ?? light);
  return pick?.model ?? null;
}

export function bestFit(rows: readonly TeamAiRow[], facts: TeamAiFacts): TeamAiChoice {
  return Object.fromEntries(rows.map((row) => [row.botId, bestAi(row, facts) ?? row.model]));
}

/**
 * As many coworkers as the memory holds on an AI that costs a whole program each (Claude), the
 * lead and the thinking roles first; the rest in turn on the shared AIs, so that one daily limit
 * does not stop everybody.
 */
export function spreadAis(rows: readonly TeamAiRow[], facts: TeamAiFacts): TeamAiChoice {
  const heavy = facts.ais.find((ai) => ai.provider === "claude");
  const shared = facts.ais.filter((ai) => ai.provider !== "claude");
  const choice: TeamAiChoice = {};
  const open = rows.filter((row) => {
    if (isOwnAi(row.model)) choice[row.botId] = row.model;
    return !isOwnAi(row.model);
  });
  const order = [...open].sort(
    (a, b) =>
      Number(b.lead) - Number(a.lead) ||
      Number(isLightRole(a.about)) - Number(isLightRole(b.about)),
  );
  // Room for the others first: each needs its share on a shared AI.
  const least = Math.min(...shared.map((ai) => ai.costMb), Number.POSITIVE_INFINITY);
  let heavies = 0;
  if (heavy && shared.length === 0) heavies = order.length;
  else if (heavy) {
    const share = Math.ceil(order.length / (shared.length + 1));
    const spare = facts.roomMb - order.length * least;
    heavies = Math.min(share, Math.max(0, Math.floor(spare / Math.max(1, heavy.costMb - least))));
  }
  order.forEach((row, index) => {
    const ai = index < heavies ? heavy : shared[(index - heavies) % Math.max(1, shared.length)];
    choice[row.botId] = ai?.model ?? row.model;
  });
  return choice;
}

/** How many of these can work at the same time on this PC. */
export function togetherCount(
  models: readonly AgentModelId[],
  facts: TeamAiFacts,
  providerOf: (model: AgentModelId) => AgentProviderId,
): number {
  const cost = new Map(facts.ais.map((ai) => [ai.provider, ai.costMb]));
  let room = facts.roomMb;
  let count = 0;
  for (const mb of models
    .map((model) => cost.get(providerOf(model)) ?? 150)
    .sort((a, b) => a - b)) {
    // One coworker can always work.
    if (count >= facts.limit || (count > 0 && mb > room)) break;
    room -= mb;
    count += 1;
  }
  return count;
}
