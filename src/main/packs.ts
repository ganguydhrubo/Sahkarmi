import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  type BrowserWindow,
  dialog,
  type OpenDialogOptions,
  type SaveDialogOptions,
} from "electron";
import {
  draftPack,
  packFileName,
  packJson,
  parsePack,
  readPack,
  ruleFromPack,
} from "../backend/pack";
import { routineFromWorkflow, WORKFLOW_FORMAT } from "../backend/workflow-export";
import type { AutomaticRule } from "../shared/automatic-rules";
import {
  type BotSummary,
  IPC_CHANNELS,
  type Routine,
  type SaveRoutineInput,
  type UpdateBotInput,
} from "../shared/ipc";
import {
  MAX_PACK_BYTES,
  PACK_EXTENSION,
  type Pack,
  type PackAdded,
  type PackSkill,
  type PackWay,
} from "../shared/pack";
import { handleTrusted } from "./trusted-ipc";

export interface PackDeps {
  sharedRoot: (workspaceId?: string) => string;
  listBots: () => BotSummary[];
  createBot: (workspaceId: string, about: string) => Promise<BotSummary>;
  updateBot: (input: UpdateBotInput) => Promise<unknown>;
  deleteBot: (botId: string) => Promise<unknown>;
  routines: () => Routine[];
  saveRoutine: (input: SaveRoutineInput) => Promise<unknown>;
  rules: (workspaceId: string) => AutomaticRule[];
  saveRule: (rule: AutomaticRule) => Promise<unknown>;
  ownSkills: () => Promise<PackSkill[]>;
  addSkill: (text: string) => Promise<unknown>;
  ways: (workspaceId: string) => PackWay[];
  addWays: (workspaceId: string, ways: PackWay[]) => void;
  /** Names of connected apps and tools a coworker may use. */
  appsOf: (bot: BotSummary) => Promise<string[]>;
}

export function packPathIn(argv: readonly unknown[]): string | null {
  const found = argv.find(
    (arg): arg is string => typeof arg === "string" && arg.toLowerCase().endsWith(".sahkarmi"),
  );
  return found && !found.startsWith("-") ? found : null;
}

export async function readPackFile(path: string): Promise<Pack> {
  if ((await stat(path)).size > MAX_PACK_BYTES) throw new Error("That file is too large.");
  return parsePack(await readFile(path, "utf8"));
}

/** Everything that may be shared about one coworker, or one routine and its coworkers. */
export async function buildDraft(deps: PackDeps, source: unknown): Promise<Pack> {
  const { kind, botId, id } = (source ?? {}) as { kind?: string; botId?: string; id?: string };
  const all = deps.listBots();
  const routines = deps.routines();
  const routine = kind === "routine" ? routines.find((item) => item.id === id) : undefined;
  const bots = routine
    ? all.filter((bot) => routine.steps.some((step) => step.botId === bot.id))
    : all.filter((bot) => kind === "coworker" && bot.id === botId);
  const first = bots[0];
  if (!first) throw new Error("There is nothing to share here.");
  const only = (item: Routine) =>
    item.steps.every((step) => !step.botId || bots.some((bot) => bot.id === step.botId));
  const apps = await Promise.all(bots.map((bot) => deps.appsOf(bot).catch(() => [])));
  const pack = draftPack({
    bots,
    allBots: all,
    routines: routine
      ? [routine]
      : routines.filter((item) => item.steps.some((step) => step.botId) && only(item)),
    rules: deps
      .rules(first.workspaceId)
      .filter((rule) => rule.botId === null || bots.some((bot) => bot.id === rule.botId)),
    skills: routine ? [] : await deps.ownSkills().catch(() => []),
    apps: [...new Set(apps.flat())],
    waysOf: () => [],
  });
  // A way of working belongs to the workspace: it is offered with the first coworker, unticked.
  const ways = readPack({
    ...pack,
    coworkers: [{ ...pack.coworkers[0], ways: deps.ways(first.workspaceId) }],
    routines: [],
    rules: [],
  }).coworkers[0].ways;
  pack.coworkers[0].ways = ways;
  return pack;
}

/** Adds what a pack holds to a workspace. Nothing in it runs now, and a failure leaves nothing. */
export async function addPack(
  deps: PackDeps,
  raw: unknown,
  workspaceId: string,
): Promise<PackAdded> {
  const pack = readPack(raw);
  const made = new Map<string, string>();
  try {
    for (const coworker of pack.coworkers) {
      const bot = await deps.createBot(workspaceId, `${coworker.role} ${coworker.instructions}`);
      made.set(coworker.name, bot.id);
      await deps.updateBot({
        botId: bot.id,
        name: coworker.name,
        role: coworker.role,
        description: coworker.instructions,
        avatarShape: coworker.avatarShape,
        avatarColor: coworker.avatarColor,
        avatarModel: coworker.avatarModel,
        sharedBy: pack.madeBy ?? "",
      });
    }
    const bots = deps.listBots();
    for (const routine of pack.routines) {
      const input = routineFromWorkflow(
        {
          format: WORKFLOW_FORMAT,
          name: routine.name,
          exportedAt: "",
          source: "routine",
          coworkers: [],
          steps: routine.steps,
          timeline: [],
        },
        Object.fromEntries(made),
        bots,
      );
      await deps.saveRoutine({
        ...input,
        steps: input.steps.map((step) =>
          step.output?.kind === "file"
            ? {
                ...step,
                output: { kind: "file", folder: join(deps.sharedRoot(workspaceId), "Results") },
              }
            : step,
        ),
        cadence: routine.cadence,
        // It waits for the person to switch it on.
        enabled: false,
      });
    }
  } catch (error) {
    for (const id of made.values()) await deps.deleteBot(id).catch(() => undefined);
    throw error;
  }
  const first = made.values().next().value ?? null;
  for (const rule of pack.rules) {
    // Someone else's rule never reaches past the coworkers that came with it.
    const botId = (rule.coworker && made.get(rule.coworker)) || first;
    await deps.saveRule(ruleFromPack(rule, workspaceId, botId));
  }
  for (const skill of pack.skills) await deps.addSkill(skill.text);
  const ways = pack.coworkers.flatMap((coworker) => coworker.ways);
  if (ways.length) deps.addWays(workspaceId, ways);
  return {
    botIds: [...made.values()],
    routines: pack.routines.length,
    rules: pack.rules.length,
    skills: pack.skills.length,
  };
}

export function registerPackIpc(
  deps: PackDeps,
  window: () => BrowserWindow | null,
  takeWaiting: () => string | null,
): void {
  handleTrusted(IPC_CHANNELS.packsDraft, (source: unknown) => buildDraft(deps, source));
  handleTrusted(IPC_CHANNELS.packsSave, async (raw: unknown) => {
    const pack = readPack(raw);
    const json = packJson(pack);
    const folder = join(deps.sharedRoot(), "Exports");
    await mkdir(folder, { recursive: true });
    const options: SaveDialogOptions = {
      defaultPath: join(folder, packFileName(pack)),
      filters: [{ name: "Sahkarmi", extensions: [PACK_EXTENSION] }],
    };
    const owner = window();
    const result = owner
      ? await dialog.showSaveDialog(owner, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return null;
    await writeFile(result.filePath, json, "utf8");
    return result.filePath;
  });
  handleTrusted(IPC_CHANNELS.packsOpen, async () => {
    const options: OpenDialogOptions = {
      properties: ["openFile"],
      filters: [{ name: "Sahkarmi", extensions: [PACK_EXTENSION] }],
    };
    const owner = window();
    const result = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options);
    const path = result.filePaths[0];
    return result.canceled || !path ? null : readPackFile(path);
  });
  handleTrusted(IPC_CHANNELS.packsWaiting, async () => {
    const path = takeWaiting();
    return path ? readPackFile(path) : null;
  });
  handleTrusted(IPC_CHANNELS.packsAdd, (input: unknown) => {
    const { pack, workspaceId } = (input ?? {}) as { pack?: unknown; workspaceId?: unknown };
    if (typeof workspaceId !== "string" || !workspaceId) throw new Error("Choose a workspace.");
    return addPack(deps, pack, workspaceId);
  });
}
