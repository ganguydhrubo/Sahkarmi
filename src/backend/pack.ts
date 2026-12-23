import { randomUUID } from "node:crypto";
import { type AutomaticRule, readRule } from "../shared/automatic-rules";
import {
  BOT_AVATAR_COLORS,
  BOT_AVATAR_SHAPES,
  type BotSummary,
  isCrewAvatar,
  type Routine,
  type RoutineCadence,
  WEEKDAYS,
  type WorkflowDoc,
  type WorkflowDocStep,
} from "../shared/ipc";
import {
  MAX_PACK_BYTES,
  PACK_FORMAT,
  PACK_VERSION,
  type Pack,
  type PackCoworker,
  type PackRoutine,
  type PackRule,
  type PackSkill,
  type PackWay,
  ruleTravels,
} from "../shared/pack";
import { isRecord } from "./protocol";
import {
  hideSecrets,
  parseWorkflowJson,
  routineWorkflow,
  WORKFLOW_FORMAT,
} from "./workflow-export";

const HIDDEN = "[left out]";
/** Mail ids, phone numbers, folders of this PC and what follows "?" in a web address. */
const PERSONAL: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, HIDDEN],
  [
    /(?:(?<![A-Za-z])[A-Za-z]:|\\\\[\w.-]+)[\\/][^\s"'<>|*?,;)]*(?: [^\s"'<>|*?,;)]*[\\/][^\s"'<>|*?,;)]*)*/g,
    HIDDEN,
  ],
  [/(?<![\w/.:])(?:~|\/(?:Users|home|Volumes|mnt))\/[^\s"'<>,;)]+/g, HIDDEN],
  [/(https?:\/\/[^\s"'<>?#]+)[?#][^\s"'<>]*/gi, "$1"],
  [/(https?:\/\/)[^\s"'<>/@]+@/gi, "$1"],
  [/(?<![\w-])(?!\d{4}-\d\d-\d\d(?!\d))\+?\d[\d ()-]{8,}\d(?![\w-])/g, HIDDEN],
];

/** The text as it may leave this PC. */
export function forSharing(text: string): string {
  let clean = text;
  for (const [pattern, by] of PERSONAL) clean = clean.replace(pattern, by);
  return hideSecrets(clean).replaceAll("[hidden]", HIDDEN);
}

const text = (value: unknown, max: number) =>
  typeof value === "string" ? forSharing(value).trim().slice(0, max) : "";
const list = (value: unknown, max: number): Record<string, unknown>[] =>
  Array.isArray(value) ? value.filter(isRecord).slice(0, max) : [];

function readCoworker(raw: Record<string, unknown>): PackCoworker | null {
  const name = text(raw.name, 80);
  if (!name) return null;
  const shape = BOT_AVATAR_SHAPES.find((item) => item === raw.avatarShape);
  const color = BOT_AVATAR_COLORS.find((item) => item === raw.avatarColor);
  const ways: PackWay[] = list(raw.ways, 30).flatMap((way) => {
    const title = text(way.title, 200);
    const steps = (Array.isArray(way.steps) ? way.steps : [])
      .map((step) => text(step, 200))
      .filter(Boolean)
      .slice(0, 12);
    return title && steps.length ? [{ title, steps }] : [];
  });
  return {
    name,
    role: text(raw.role, 120),
    instructions: text(raw.instructions, 4_000),
    avatarShape: shape ?? BOT_AVATAR_SHAPES[0],
    avatarColor: color ?? BOT_AVATAR_COLORS[0],
    avatarModel: isCrewAvatar(raw.avatarModel) ? raw.avatarModel : null,
    ways,
  };
}

function readCadence(raw: unknown): RoutineCadence | null {
  if (!isRecord(raw)) return null;
  const time = typeof raw.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time);
  // One date in someone else's calendar means nothing here; only repeating times travel.
  if (raw.kind === "hourly") return { kind: "hourly" };
  if ((raw.kind === "daily" || raw.kind === "weekdays") && time) {
    return { kind: raw.kind, time: raw.time as string };
  }
  const day = WEEKDAYS.find((item) => item === raw.day);
  if (raw.kind === "weekly" && time && day)
    return { kind: "weekly", day, time: raw.time as string };
  if (raw.kind === "interval" && Number.isInteger(raw.minutes) && Number(raw.minutes) >= 5) {
    return { kind: "interval", minutes: Math.min(Number(raw.minutes), 10_080) };
  }
  return null;
}

function readRoutine(raw: Record<string, unknown>, names: readonly string[]): PackRoutine | null {
  const name = text(raw.name, 120);
  if (!name) return null;
  let doc: WorkflowDoc;
  try {
    doc = parseWorkflowJson(JSON.stringify({ format: WORKFLOW_FORMAT, name, steps: raw.steps }));
  } catch {
    return null;
  }
  const steps: WorkflowDocStep[] = doc.steps.map((step) => ({ ...step, do: forSharing(step.do) }));
  const known = steps.every(
    (step) => step.kind === "approval" || step.kind === "output" || names.includes(step.by),
  );
  return known ? { name, steps, cadence: readCadence(raw.cadence) } : null;
}

function readPackRule(raw: Record<string, unknown>, names: readonly string[]): PackRule | null {
  // Read by the same check as every rule. A command always arrives without its approval.
  const rule = readRule({
    ...raw,
    id: "pack",
    workspaceId: "pack",
    act: isRecord(raw.act) ? { ...raw.act, approved: null } : raw.act,
  });
  if (!rule || !ruleTravels(rule)) return null;
  const { act } = rule;
  // A command that names something of this PC would be broken by cleaning: it stays at home.
  if (act.kind === "check" && forSharing(act.command) !== act.command) return null;
  const coworker = text(raw.coworker, 80) || null;
  if (coworker && !names.includes(coworker)) return null;
  return {
    name: text(rule.name, 120) || "Rule",
    coworker,
    when: rule.when,
    act: act.kind === "tell" ? { kind: "tell", text: forSharing(act.text) } : act,
  };
}

/** Field by field: what is not known here is dropped, so nothing unexpected gets in or out. */
export function readPack(raw: unknown): Pack {
  if (!isRecord(raw) || raw.format !== PACK_FORMAT) {
    throw new Error("That is not a Sahkarmi file.");
  }
  if (typeof raw.version !== "number" || raw.version > PACK_VERSION) {
    throw new Error("This file is from a newer Sahkarmi. Update the app, then open it again.");
  }
  const coworkers: PackCoworker[] = [];
  for (const item of list(raw.coworkers, 30)) {
    const coworker = readCoworker(item);
    if (coworker && !coworkers.some((known) => known.name === coworker.name)) {
      coworkers.push(coworker);
    }
  }
  const names = coworkers.map((coworker) => coworker.name);
  const skills: PackSkill[] = list(raw.skills, 30).flatMap((skill) => {
    const name = text(skill.name, 80);
    const body = text(skill.text, 60_000);
    return name && body ? [{ name, text: body }] : [];
  });
  const pack: Pack = {
    format: PACK_FORMAT,
    version: PACK_VERSION,
    madeBy: text(raw.madeBy, 60).replace(/\s+/g, " ") || null,
    coworkers,
    routines: list(raw.routines, 30).flatMap((item) => readRoutine(item, names) ?? []),
    rules: list(raw.rules, 30).flatMap((item) => readPackRule(item, names) ?? []),
    skills,
    apps: (Array.isArray(raw.apps) ? raw.apps : [])
      .map((app) => text(app, 60))
      .filter(Boolean)
      .slice(0, 40),
  };
  if (!pack.coworkers.length && !pack.skills.length && !pack.rules.length) {
    throw new Error("There is nothing in that file to add.");
  }
  return pack;
}

export function parsePack(json: string): Pack {
  if (Buffer.byteLength(json) > MAX_PACK_BYTES) throw new Error("That file is too large.");
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("That file is damaged. Ask for it again.");
  }
  return readPack(raw);
}

export function packJson(pack: Pack): string {
  const json = `${JSON.stringify(readPack(pack), null, 2)}\n`;
  if (Buffer.byteLength(json) > MAX_PACK_BYTES) throw new Error("This is too large to share.");
  return json;
}

/** A safe file name in any language. */
export function packFileName(pack: Pack): string {
  const name = (pack.coworkers[0]?.name ?? pack.routines[0]?.name ?? "Sahkarmi")
    // biome-ignore lint/suspicious/noControlCharactersInRegex: Windows refuses these in a name.
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/[. ]+$/g, "")
    .trim();
  return `${name || "Sahkarmi"}.sahkarmi`;
}

export interface PackParts {
  bots: BotSummary[];
  allBots: BotSummary[];
  routines: Routine[];
  rules: AutomaticRule[];
  skills: PackSkill[];
  apps: string[];
  waysOf: (botId: string) => PackWay[];
}

/** Everything these coworkers have that may be shared, already cleaned. */
export function draftPack(parts: PackParts): Pack {
  const nameOf = (botId: string | null) => parts.bots.find((bot) => bot.id === botId)?.name ?? null;
  return readPack({
    format: PACK_FORMAT,
    version: PACK_VERSION,
    madeBy: null,
    coworkers: parts.bots.map((bot) => ({
      name: bot.name,
      role: bot.role,
      instructions: bot.description,
      avatarShape: bot.avatarShape,
      avatarColor: bot.avatarColor,
      avatarModel: bot.avatarModel,
      ways: parts.waysOf(bot.id),
    })),
    routines: parts.routines.map((routine) => {
      const doc = routineWorkflow(routine, { routines: [], runs: [] }, parts.allBots);
      return { name: routine.name, steps: doc.steps, cadence: routine.cadence };
    }),
    rules: parts.rules.map((rule) => ({
      name: rule.name,
      coworker: nameOf(rule.botId),
      when: rule.when,
      act: rule.act,
    })),
    skills: parts.skills,
    apps: parts.apps,
  });
}

/** A pack rule as a rule of this workspace. One with a command stays off until it was read. */
export function ruleFromPack(
  rule: PackRule,
  workspaceId: string,
  botId: string | null,
): AutomaticRule {
  return {
    id: randomUUID(),
    name: rule.name,
    workspaceId,
    botId,
    when: rule.when,
    act: rule.act,
    enabled: rule.act.kind !== "check",
  };
}
