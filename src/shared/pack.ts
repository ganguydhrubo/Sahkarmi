import type { AutomaticRule, RuleThen, RuleWhen } from "./automatic-rules";
import type {
  BotAvatarColor,
  BotAvatarShape,
  CrewAvatar,
  RoutineCadence,
  WorkflowDocStep,
} from "./ipc";

/**
 * A Pack (A11 G4, C8): one small file that hands coworkers, routines, skills and automatic rules
 * to someone else. Data only. It never holds sign-ins, keys, chats, files, memory or folders.
 */
export const PACK_FORMAT = "sahkarmi.pack";
export const PACK_VERSION = 1;
export const PACK_EXTENSION = "sahkarmi";
export const MAX_PACK_BYTES = 1_000_000;

export interface PackWay {
  title: string;
  steps: string[];
}

export interface PackCoworker {
  name: string;
  role: string;
  instructions: string;
  avatarShape: BotAvatarShape;
  avatarColor: BotAvatarColor;
  avatarModel: CrewAvatar | null;
  /** Ways of working the person ticked. */
  ways: PackWay[];
}

export interface PackRoutine {
  name: string;
  steps: WorkflowDocStep[];
  cadence: RoutineCadence | null;
}

export interface PackRule {
  name: string;
  /** Name of a coworker in this pack; null: the whole team. */
  coworker: string | null;
  when: RuleWhen;
  act: RuleThen;
}

export interface PackSkill {
  name: string;
  text: string;
}

export interface Pack {
  format: typeof PACK_FORMAT;
  version: typeof PACK_VERSION;
  /** The name the maker typed. Nobody checked it. */
  madeBy: string | null;
  coworkers: PackCoworker[];
  routines: PackRoutine[];
  rules: PackRule[];
  skills: PackSkill[];
  /** Names of apps and outside tools it works with. */
  apps: string[];
}

export type PackSource = { kind: "coworker"; botId: string } | { kind: "routine"; id: string };

export interface PackAdded {
  botIds: string[];
  routines: number;
  rules: number;
  skills: number;
}

export interface PacksApi {
  /** Everything that could go into the file; the person unticks what stays. */
  draft: (source: PackSource) => Promise<Pack>;
  /** Cleans it once more and saves it where the person chooses; null: they changed their mind. */
  save: (pack: Pack) => Promise<string | null>;
  /** Opens a file for reading only. Nothing is added. */
  open: () => Promise<Pack | null>;
  /** A pack file the person double-clicked, handed over once. */
  waiting: () => Promise<Pack | null>;
  add: (pack: Pack, workspaceId: string) => Promise<PackAdded>;
  onWaiting: (listener: () => void) => () => void;
}

/** A rule can travel when it needs nothing from this PC: no folder, routine or workflow. */
export function ruleTravels(rule: Pick<AutomaticRule, "when" | "act">): boolean {
  return (
    rule.when.kind !== "file-saved" && rule.act.kind !== "routine" && rule.act.kind !== "workflow"
  );
}
