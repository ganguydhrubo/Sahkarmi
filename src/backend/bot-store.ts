import { randomUUID } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import {
  type AgentModelId,
  type AgentReasoningEffort,
  BOT_AVATAR_COLORS,
  BOT_AVATAR_SHAPES,
  type BotAvatarColor,
  type BotAvatarShape,
  type BotSummary,
  type BranchOrigin,
  CREW_AVATARS,
  type CreateFolderInput,
  type CrewAvatar,
  type DeleteWorkspaceInput,
  isAgentModel,
  isAvatarColor,
  isAvatarShape,
  isBotTemplateRef,
  isCrewAvatar,
  isReasoningEffort,
  legacyModelReplacement,
  MAX_FOLDER_DEPTH,
  type PendingBotRuntime,
  type PublishingAccount,
  providerForModel,
  type SidebarFolder,
  type UpdateBotInput,
  type WorkspaceState,
  type WorkspaceSummary,
} from "../shared/ipc";
import { isRecord } from "./protocol";
import type { LearnedPlaces } from "./skill-library";
import {
  crossing,
  type DiskMemory,
  folderName,
  type Place,
  type PlaceState,
  placeAt,
  placeKeys,
  standingFolder,
  withMemory,
} from "./workspace-places";

/** A coworker as kept in bots.json; the same shape the renderer sees. */
type StoredBot = BotSummary;

interface StoredState {
  version: 2;
  examplesInitialized: boolean;
  /** The one-time step that gives starter coworkers their brand robot has run. */
  brandFacesApplied?: boolean;
  activeWorkspaceId: string;
  workspaces: WorkspaceSummary[];
  folders: SidebarFolder[];
  bots: StoredBot[];
  /** Whose files lie where (workspace-places.ts); absent until the first start of 0.43. */
  walls?: PlaceState;
}

const MAX_FOLDERS = 200;

export const DEFAULT_WORKSPACE_ID = "my-business";

interface DefaultCoworker {
  id: string;
  name: string;
  role: string;
  description: string;
  avatarShape: BotAvatarShape;
  avatarColor: BotAvatarColor;
  /** The Sahkarmi brand robot this coworker wears by default. */
  avatarModel?: CrewAvatar;
}

/** The starter team. Names and roles are editable; avatars are abstract shapes, never photos. */
export const DEFAULT_COWORKERS: readonly DefaultCoworker[] = [
  {
    id: "mitra-lead",
    name: "Mitra",
    role: "Orchestrator",
    description:
      "Always ready, never misses a single detail. Leads workflow coordination, multi-agent dispatch and deep check diagnostics across project files.",
    avatarShape: "blob",
    avatarColor: "orange",
    avatarModel: "startup",
  },
  {
    id: "asha-accounts",
    name: "Asha",
    role: "Accounts",
    description:
      "Every rupee accounted for, down to the last paisa. Handles invoices, GST-ready bookkeeping, payment follow-ups and reconciliations. Uses INR (₹) and Indian number formatting (lakh/crore). Never makes or schedules a payment without an approval.",
    avatarShape: "hex",
    avatarColor: "orange",
  },
  {
    id: "vikram-sales",
    name: "Vikram",
    role: "Sales",
    description:
      "Turning cold leads into handshake deals. Researches leads, drafts outreach and WhatsApp/email follow-ups, keeps the pipeline sheet current and prepares quotations. Asks for approval before contacting any customer.",
    avatarShape: "wedge",
    avatarColor: "blue",
    avatarModel: "outreach",
  },
  {
    id: "meera-support",
    name: "Meera",
    role: "Support",
    description:
      "Turning customer frustrations into smiles in 12 languages. Triages customer queries, drafts polite replies, tracks tickets and escalates anything urgent. Asks for approval before sending replies to customers.",
    avatarShape: "pebble",
    avatarColor: "green",
    avatarModel: "whatsapp",
  },
  {
    id: "arjun-research",
    name: "Arjun",
    role: "Research",
    description:
      "Finding needles in data haystacks with pin-point accuracy. Does market, competitor, supplier and compliance research for Indian businesses, cites sources and summarises findings into the Shared folder.",
    avatarShape: "squircle",
    avatarColor: "violet",
  },
  {
    id: "kavya-content",
    name: "Kavya",
    role: "Content",
    description:
      "Words that captivate, campaigns that convert. Writes social posts, product descriptions, blogs and festival campaigns matching the brand voice. Asks for approval before publishing anything.",
    avatarShape: "cloud",
    avatarColor: "yellow",
    avatarModel: "publisher",
  },
  {
    id: "dev-code",
    name: "Dev",
    role: "Code",
    description:
      "Zero warnings, zero bugs, infinite uptime. Deep code inspections, refactoring, linting and verification across all project files.",
    avatarShape: "tablet",
    avatarColor: "green",
  },
  {
    id: "tara-ops",
    name: "Tara",
    role: "Ops",
    description:
      "Runs like clockwork while you sleep. Schedules background routines, cron jobs and backups.",
    avatarShape: "teardrop",
    avatarColor: "cyan",
  },
  {
    id: "kabir-security",
    name: "Kabir",
    role: "Security",
    description:
      "Locked tight. Safe, sound, and fully compliant. Guardrails credentials, security audits, and permission verification.",
    avatarShape: "squircle",
    avatarColor: "blue",
  },
];

export const DEFAULT_AGENT_MODEL: AgentModelId = "gpt-5.6-sol";
export const DEFAULT_REASONING_EFFORT: AgentReasoningEffort = "medium";

const CORRUPT_STATE_ERROR =
  "Coworker state is corrupt or from a newer Sahkarmi version; refusing to overwrite it.";
const DIR_MODE = 0o700;

export class BotStore {
  readonly #statePath: string;
  /** The walls once more: 0.42 opened on this data drops them from bots.json. */
  readonly #wallsPath: string;
  #wallsKept = "";
  readonly #botsRoot: string;
  readonly #appRoot: string;
  readonly #sharedRoot: string;
  readonly #downloadsRoot: string;
  #state: StoredState = emptyState();
  readonly #newDefaultBotIds = new Set<string>();
  #writeChain: Promise<void> = Promise.resolve();

  constructor(userDataPath: string, homePath: string) {
    const appRoot = join(homePath, "Sahkarmi");
    this.#appRoot = appRoot;
    this.#statePath = join(userDataPath, "bots.json");
    this.#wallsPath = join(userDataPath, "workspace-places.json");
    this.#botsRoot = join(appRoot, "Coworkers");
    this.#sharedRoot = join(appRoot, "Shared");
    this.#downloadsRoot = join(appRoot, "Downloads");
  }

  get userDataPath(): string {
    return dirname(this.#statePath);
  }

  /** The first workspace's Shared folder; the skills of all workspaces are in it. */
  get sharedRoot(): string {
    return this.#sharedRoot;
  }

  /** Every coworker's own folder lives under this root. */
  get botsRoot(): string {
    return this.#botsRoot;
  }

  get downloadsRoot(): string {
    return this.#downloadsRoot;
  }

  #walls(): PlaceState {
    this.#state.walls ??= {
      home: this.#state.workspaces[0]?.id ?? DEFAULT_WORKSPACE_ID,
      splitAt: Date.now(),
      places: {},
    };
    const walls = this.#state.walls;
    for (const { id, name } of this.#state.workspaces) {
      if (id === walls.home || walls.places[id]) continue;
      const folder = standingFolder(this.#appRoot, id) ?? folderName(name, id);
      walls.places[id] = { folder };
    }
    return walls;
  }

  /** The Shared and Downloads folder of a workspace; without one, of the workspace on screen. */
  placeIn(workspaceId: string = this.#state.activeWorkspaceId): Place {
    return placeAt(this.#appRoot, placeKeys(this.#walls(), workspaceId)[0] ?? null);
  }

  #workspaceIdOf(botId: string | null | undefined): string {
    const bot = botId ? this.#state.bots.find((candidate) => candidate.id === botId) : null;
    return bot?.workspaceId ?? this.#state.activeWorkspaceId;
  }

  placeOf(botId: string | null | undefined): Place {
    return this.placeIn(this.#workspaceIdOf(botId));
  }

  /** Every shared folder this coworker may use: its workspace's, and those that joined it. */
  sharedRootsOf(botId: string | null | undefined): string[] {
    const keys = placeKeys(this.#walls(), this.#workspaceIdOf(botId));
    return keys.map((key) => placeAt(this.#appRoot, key).shared);
  }

  /** The Shared folders of all workspaces (the owner's own view, storage, clean-up). */
  allShared(): string[] {
    const walls = this.#walls();
    const folders = [null, ...Object.values(walls.places).map((place) => place.folder)];
    return folders.map((folder) => placeAt(this.#appRoot, folder).shared);
  }

  /** Where the playbooks a coworker may use lie; without one, those of the workspace on screen. */
  learnedPlaces(botId: string | null = null): LearnedPlaces {
    const shared = [...new Set([...this.sharedRootsOf(botId), this.#sharedRoot])];
    // These places serve one pass over the playbooks, and the disk's answers are kept that long.
    const answers: DiskMemory = new Map();
    const may = (path: string) => withMemory(answers, () => this.crossing(botId, [path]) === null);
    return { shared, may };
  }

  /** The first workspace's Shared folder when it still has files of before the walls, for others. */
  olderShared(): string | null {
    const walls = this.#walls();
    if (this.#state.activeWorkspaceId === walls.home) return null;
    const own = new Set(["Skills", "Transfers", "Exports"]);
    try {
      const names = readdirSync(this.#sharedRoot).filter((name) => !own.has(name));
      const old = names.some(
        (name) => statSync(join(this.#sharedRoot, name)).birthtimeMs <= walls.splitAt,
      );
      return old ? this.#sharedRoot : null;
    } catch {
      return null;
    }
  }

  /** The name of the other workspace whose files this touches, or null. */
  crossing(
    botId: string | null,
    paths: readonly string[],
    command = "",
    reads = true,
    mine?: (path: string) => boolean,
  ): string | null {
    const hit = crossing(
      {
        ...{ appRoot: this.#appRoot, state: this.#walls(), paths, command, reads },
        workspaceId: this.#workspaceIdOf(botId),
        cwd: this.#state.bots.find((bot) => bot.id === botId)?.workspacePath,
      },
      mine,
    );
    if (!hit) return null;
    const owner = this.#state.workspaces.find((workspace) => workspace.id === hit.workspaceId);
    return owner?.name ?? "another workspace";
  }

  async #makePlaces(): Promise<void> {
    const places = this.#state.workspaces.map((workspace) => this.placeIn(workspace.id));
    await Promise.all(
      places
        .flatMap((place) => [place.shared, place.downloads])
        .map((folder) => mkdir(folder, { recursive: true, mode: DIR_MODE })),
    );
  }

  async initialize(): Promise<void> {
    await Promise.all(
      [this.#botsRoot, this.#sharedRoot, this.#downloadsRoot, dirname(this.#statePath)].map(
        (folder) => mkdir(folder, { recursive: true, mode: DIR_MODE }),
      ),
    );
    this.#state = await this.#readStateFile();
    const state = this.#state;

    if (!state.examplesInitialized) {
      const present = new Set(state.bots.map((bot) => bot.id));
      for (const starter of DEFAULT_COWORKERS) {
        if (present.has(starter.id)) continue;
        const bot = this.#createRecord(starter.id, starter.name, starter.role, starter.description);
        bot.avatarShape = starter.avatarShape;
        bot.avatarColor = starter.avatarColor;
        if (starter.avatarModel) bot.avatarModel = starter.avatarModel;
        state.bots.push(bot);
        present.add(bot.id);
        this.#newDefaultBotIds.add(bot.id);
        await mkdir(bot.workspacePath, { recursive: true, mode: DIR_MODE });
      }
      state.examplesInitialized = true;
    }

    if (!state.brandFacesApplied) {
      for (const starter of DEFAULT_COWORKERS) {
        if (!starter.avatarModel) continue;
        const bot = state.bots.find((candidate) => candidate.id === starter.id);
        if (bot && bot.avatarModel === undefined) bot.avatarModel = starter.avatarModel;
      }
      state.brandFacesApplied = true;
    }

    await this.#makePlaces();
    // Always written once, so an older file comes back as version 2.
    await this.#persist();
  }

  /** Only default coworkers created by this store instance may receive an automatic first model. */
  takeAutoModelSelection(botId: string): boolean {
    return this.#newDefaultBotIds.delete(botId);
  }

  list(): BotSummary[] {
    return this.#state.bots.map((bot) => ({ ...bot }));
  }

  workspaces(): WorkspaceState {
    return {
      workspaces: this.#state.workspaces.map((workspace) => ({ ...workspace })),
      activeWorkspaceId: this.#state.activeWorkspaceId,
      folders: this.#state.folders.map((folder) => ({ ...folder })),
    };
  }

  // ---- Sidebar folders: nest to MAX_FOLDER_DEPTH inside one workspace ----

  async createFolder(input: CreateFolderInput): Promise<WorkspaceState> {
    this.#requireWorkspace(input.workspaceId);
    if (this.#state.folders.length >= MAX_FOLDERS) throw new Error("That is enough folders.");
    const parent = input.parentId ? this.#requireFolder(input.parentId) : null;
    if (parent && parent.workspaceId !== input.workspaceId) {
      throw new Error("A folder stays inside its own workspace.");
    }
    if (parent && this.#folderDepth(parent.id) >= MAX_FOLDER_DEPTH) {
      throw new Error(`Folders go ${MAX_FOLDER_DEPTH} levels deep at most.`);
    }
    this.#state.folders.push({
      id: `folder-${randomUUID()}`,
      workspaceId: input.workspaceId,
      name: requiredText(input.name, "Folder name", 60),
      parentId: parent?.id ?? null,
    });
    await this.#persist();
    return this.workspaces();
  }

  async renameFolder(folderId: string, name: string): Promise<WorkspaceState> {
    this.#requireFolder(folderId).name = requiredText(name, "Folder name", 60);
    await this.#persist();
    return this.workspaces();
  }

  /** Puts a folder (with everything in it) inside another folder, or at the top with null. */
  async moveFolder(folderId: string, parentId: string | null): Promise<WorkspaceState> {
    const folder = this.#requireFolder(folderId);
    if (parentId === folderId) throw new Error("A folder cannot go inside itself.");
    if (parentId) {
      const parent = this.#requireFolder(parentId);
      if (parent.workspaceId !== folder.workspaceId) {
        throw new Error("A folder stays inside its own workspace.");
      }
      if (this.#folderAncestors(parent.id).includes(folderId)) {
        throw new Error("A folder cannot go inside one of its own folders.");
      }
      if (this.#folderDepth(parent.id) + this.#subtreeHeight(folderId) > MAX_FOLDER_DEPTH) {
        throw new Error(`Folders go ${MAX_FOLDER_DEPTH} levels deep at most.`);
      }
    }
    folder.parentId = parentId;
    await this.#persist();
    return this.workspaces();
  }

  /** Moves a folder before or after its neighbour among the folders of the same parent. */
  async reorderFolder(folderId: string, direction: "up" | "down"): Promise<WorkspaceState> {
    const folder = this.#requireFolder(folderId);
    const siblings = this.#state.folders.filter(
      (candidate) =>
        candidate.workspaceId === folder.workspaceId && candidate.parentId === folder.parentId,
    );
    const at = siblings.indexOf(folder);
    const swapWith = siblings[direction === "up" ? at - 1 : at + 1];
    if (!swapWith) return this.workspaces();
    const all = this.#state.folders;
    const from = all.indexOf(folder);
    const to = all.indexOf(swapWith);
    all[from] = swapWith;
    all[to] = folder;
    await this.#persist();
    return this.workspaces();
  }

  /** Removes one folder; its coworkers and folders move up to where it was. */
  async deleteFolder(folderId: string): Promise<WorkspaceState> {
    const folder = this.#requireFolder(folderId);
    for (const child of this.#state.folders) {
      if (child.parentId === folderId) child.parentId = folder.parentId;
    }
    for (const bot of this.#state.bots) {
      if (bot.folderId === folderId) bot.folderId = folder.parentId;
    }
    this.#state.folders = this.#state.folders.filter((candidate) => candidate.id !== folderId);
    await this.#persist();
    return this.workspaces();
  }

  async setBotFolder(botId: string, folderId: string | null): Promise<BotSummary> {
    const bot = this.#requireBot(botId);
    if (folderId) {
      const folder = this.#requireFolder(folderId);
      if (folder.workspaceId !== bot.workspaceId) {
        throw new Error("A coworker goes into a folder of its own workspace.");
      }
      bot.folderId = folderId;
    } else {
      delete bot.folderId;
    }
    await this.#persist();
    return { ...bot };
  }

  #requireFolder(id: string): SidebarFolder {
    const folder = this.#state.folders.find((candidate) => candidate.id === id);
    if (!folder) throw new Error(`Unknown folder: ${id}`);
    return folder;
  }

  #folderAncestors(id: string): string[] {
    const chain: string[] = [];
    let current = this.#state.folders.find((candidate) => candidate.id === id);
    while (current?.parentId && chain.length < 10) {
      chain.push(current.parentId);
      const parentId = current.parentId;
      current = this.#state.folders.find((candidate) => candidate.id === parentId);
    }
    return chain;
  }

  /** 1 for a top-level folder, 2 for one inside it, and so on. */
  #folderDepth(id: string): number {
    return this.#folderAncestors(id).length + 1;
  }

  /** 1 for a folder with no folders inside, 2 with one level of folders, and so on. */
  #subtreeHeight(id: string): number {
    const children = this.#state.folders.filter((candidate) => candidate.parentId === id);
    return 1 + Math.max(0, ...children.map((child) => this.#subtreeHeight(child.id)));
  }

  /** Remembers where a branched coworker came from. */
  async setBranchOrigin(botId: string, origin: BranchOrigin): Promise<BotSummary> {
    const bot = this.#requireBot(botId);
    bot.branchedFrom = { ...origin };
    await this.#persist();
    return { ...bot };
  }

  async createWorkspace(name: string): Promise<WorkspaceState> {
    const workspace: WorkspaceSummary = {
      id: `ws-${randomUUID()}`,
      name: requiredText(name, "Workspace name", 60),
      createdAt: new Date().toISOString(),
    };
    this.#state.workspaces.push(workspace);
    this.#state.activeWorkspaceId = workspace.id;
    await this.#makePlaces();
    await this.#persist();
    return this.workspaces();
  }

  async renameWorkspace(workspaceId: string, name: string): Promise<WorkspaceState> {
    const workspace = this.#requireWorkspace(workspaceId);
    workspace.name = requiredText(name, "Workspace name", 60);
    await this.#persist();
    return this.workspaces();
  }

  async setActiveWorkspace(workspaceId: string): Promise<WorkspaceState> {
    this.#requireWorkspace(workspaceId);
    this.#state.activeWorkspaceId = workspaceId;
    await this.#persist();
    return this.workspaces();
  }

  /**
   * Removes a workspace, moving its remaining coworkers to `moveCoworkersTo`. The service deletes
   * the ones that go with it first; a coworker is never left pointing at a workspace that is gone.
   */
  async deleteWorkspace(input: DeleteWorkspaceInput): Promise<WorkspaceState> {
    this.#requireWorkspace(input.workspaceId);
    if (this.#state.workspaces.length <= 1) {
      throw new Error("This is your only workspace, so it cannot be deleted.");
    }
    if (input.moveCoworkersTo === input.workspaceId) {
      throw new Error("Choose a different workspace to move the coworkers to.");
    }
    const members = this.#state.bots.filter((bot) => bot.workspaceId === input.workspaceId);
    if (input.moveCoworkersTo === null) {
      if (members.length > 0) throw new Error("This workspace still has coworkers.");
    } else {
      this.#requireWorkspace(input.moveCoworkersTo);
      for (const bot of members) {
        bot.workspaceId = input.moveCoworkersTo;
        delete bot.folderId;
      }
    }
    const target = input.moveCoworkersTo;
    if (target !== null) {
      // Its files go with its coworkers: the folders stay, and open to the new workspace.
      const walls = this.#walls();
      const place = target === walls.home ? walls : walls.places[target];
      if (place) {
        const joined = [...(place.joined ?? []), ...placeKeys(walls, input.workspaceId)];
        place.joined = [...new Set(joined)];
      }
    }
    this.#state.folders = this.#state.folders.filter(
      (folder) => folder.workspaceId !== input.workspaceId,
    );
    this.#state.workspaces = this.#state.workspaces.filter(
      (workspace) => workspace.id !== input.workspaceId,
    );
    if (this.#state.activeWorkspaceId === input.workspaceId) {
      this.#state.activeWorkspaceId =
        input.moveCoworkersTo ?? this.#state.workspaces[0]?.id ?? DEFAULT_WORKSPACE_ID;
    }
    await this.#persist();
    return this.workspaces();
  }

  async setWorkspaceCeo(workspaceId: string, botId: string | null): Promise<WorkspaceState> {
    const workspace = this.#requireWorkspace(workspaceId);
    if (botId !== null) {
      const bot = this.#requireBot(botId);
      if (bot.workspaceId !== workspaceId) {
        throw new Error("Only a coworker in this workspace can be its CEO.");
      }
    }
    workspace.ceoBotId = botId;
    await this.#persist();
    return this.workspaces();
  }

  async setPublishingAccounts(botId: string, accounts: PublishingAccount[]): Promise<BotSummary> {
    const bot = this.#requireBot(botId);
    bot.publishingAccounts = accounts;
    await this.#persist();
    return { ...bot };
  }

  /** A new coworker at the top of the list; the first one in a workspace becomes its CEO. */
  async createBot(
    workspaceId: string = this.#state.activeWorkspaceId,
    name = "New coworker",
  ): Promise<BotSummary> {
    const called = name.trim().slice(0, 80);
    if (!called) throw new Error("Coworker name is required.");
    const workspace = this.#requireWorkspace(workspaceId);
    const wasEmpty = !this.#state.bots.some((bot) => bot.workspaceId === workspaceId);
    const bot = this.#createRecord(`bot-${randomUUID()}`, called, "", "", workspaceId);
    // A new coworker gets one of the five characters, the one its team uses least, so two
    // new coworkers never look the same (0.41.0 reads this field too).
    const used = new Map<CrewAvatar, number>(CREW_AVATARS.map((id) => [id, 0]));
    for (const other of this.#state.bots) {
      if (other.workspaceId === workspaceId && other.avatarModel) {
        used.set(other.avatarModel, (used.get(other.avatarModel) ?? 0) + 1);
      }
    }
    bot.avatarModel = [...used.entries()].sort((a, b) => a[1] - b[1])[0]?.[0] ?? "startup";
    this.#state.bots.unshift(bot);
    if (wasEmpty && workspace.ceoBotId == null) workspace.ceoBotId = bot.id;
    await mkdir(bot.workspacePath, { recursive: true, mode: DIR_MODE });
    await this.#persist();
    return { ...bot };
  }

  async updateBot(input: UpdateBotInput): Promise<BotSummary> {
    const bot = this.#requireBot(input.botId);
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) throw new Error("Coworker name is required.");
      bot.name = name.slice(0, 80);
    }
    if (input.role !== undefined) bot.role = input.role.trim().slice(0, 120);
    if (input.description !== undefined) {
      bot.description = input.description.trim().slice(0, 4000);
    }
    if (input.notifications !== undefined) bot.notifications = input.notifications;
    if (input.model !== undefined) {
      // The owner chose a model, so no automatic first pick may replace it.
      this.#newDefaultBotIds.delete(bot.id);
      if (providerForModel(input.model) !== providerForModel(bot.model)) bot.threadId = null;
      bot.model = input.model;
    }
    if (input.reasoningEffort !== undefined) bot.reasoningEffort = input.reasoningEffort;
    if (input.avatarShape !== undefined) bot.avatarShape = input.avatarShape;
    if (input.avatarColor !== undefined) bot.avatarColor = input.avatarColor;
    if (input.avatarModel !== undefined) bot.avatarModel = input.avatarModel;
    if (input.template !== undefined) bot.template = { ...input.template };
    if (input.sharedBy !== undefined) bot.sharedBy = input.sharedBy.slice(0, 60);
    bot.updatedAt = new Date().toISOString();
    await this.#persist();
    return { ...bot };
  }

  /** Forgets a coworker (its folder on disk is left alone). */
  async deleteBot(id: string): Promise<BotSummary> {
    const bot = this.#requireBot(id);
    this.#state.bots = this.#state.bots.filter((candidate) => candidate !== bot);
    for (const workspace of this.#state.workspaces) {
      if (workspace.ceoBotId === id) workspace.ceoBotId = null;
    }
    await this.#persist();
    return { ...bot };
  }

  async getOrCreate(id: string, name?: string, role?: string): Promise<BotSummary> {
    assertBotId(id);
    const existing = this.#state.bots.find((bot) => bot.id === id);
    if (existing) {
      await mkdir(existing.workspacePath, { recursive: true, mode: DIR_MODE });
      return { ...existing };
    }
    const bot = this.#createRecord(id, name ?? titleFromId(id), role ?? "Coworker");
    this.#state.bots.push(bot);
    await mkdir(bot.workspacePath, { recursive: true, mode: DIR_MODE });
    await this.#persist();
    return { ...bot };
  }

  /** Remembers (or clears) a model or effort to apply once the coworker's current work ends. */
  async setPendingRuntime(id: string, runtime: PendingBotRuntime | null): Promise<void> {
    const bot = this.#requireBot(id);
    if (runtime) bot.pendingRuntime = { ...runtime };
    else delete bot.pendingRuntime;
    bot.updatedAt = new Date().toISOString();
    await this.#persist();
  }

  /** The coworker's next message starts a new chat on the same AI (a repeated job's clean chat). */
  async clearThread(id: string): Promise<void> {
    const bot = this.#requireBot(id);
    if (bot.threadId === null) return;
    bot.threadId = null;
    bot.updatedAt = new Date().toISOString();
    await this.#persist();
  }

  async setThreadId(id: string, threadId: string): Promise<void> {
    const bot = this.#requireBot(id);
    bot.threadId = threadId;
    bot.updatedAt = new Date().toISOString();
    await this.#persist();
  }

  async updatePreview(id: string, preview: string): Promise<void> {
    const bot = this.#requireBot(id);
    bot.preview = preview.slice(0, 180);
    bot.updatedAt = new Date().toISOString();
    await this.#persist();
  }

  /** Loads bots.json (version 1 or 2), repairing references; never writes. */
  async #readStateFile(): Promise<StoredState> {
    let raw: string;
    try {
      raw = await readFile(this.#statePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyState();
      throw error;
    }
    const parsed: unknown = JSON.parse(raw.replace(/^﻿/, ""));
    if (
      !isRecord(parsed) ||
      (parsed.version !== 1 && parsed.version !== 2) ||
      typeof parsed.examplesInitialized !== "boolean" ||
      !Array.isArray(parsed.bots)
    ) {
      throw new Error(CORRUPT_STATE_ERROR);
    }

    const workspaces: WorkspaceSummary[] =
      parsed.version === 2 && Array.isArray(parsed.workspaces)
        ? parsed.workspaces.filter(isStoredWorkspace).map((workspace) => ({ ...workspace }))
        : [];
    if (workspaces.length === 0) workspaces.push(defaultWorkspace());
    const fallbackWorkspaceId = workspaces[0].id;
    const workspaceIds = new Set(workspaces.map((workspace) => workspace.id));

    const entries: unknown[] = parsed.bots;
    for (const entry of entries) {
      if (!isRecord(entry)) continue;
      if (typeof entry.workspaceId !== "string" || !workspaceIds.has(entry.workspaceId)) {
        entry.workspaceId = fallbackWorkspaceId;
      }
      const replacement = legacyModelReplacement(entry.model);
      if (replacement) entry.model = replacement;
    }
    if (!entries.every(isStoredBot)) throw new Error(CORRUPT_STATE_ERROR);
    const bots = entries as StoredBot[];
    if (new Set(bots.map((bot) => bot.id)).size !== bots.length) {
      throw new Error("Coworker state contains duplicate ids; refusing to overwrite it.");
    }

    const activeWorkspaceId =
      typeof parsed.activeWorkspaceId === "string" && workspaceIds.has(parsed.activeWorkspaceId)
        ? parsed.activeWorkspaceId
        : fallbackWorkspaceId;

    const folders: SidebarFolder[] = Array.isArray(parsed.folders)
      ? parsed.folders
          .filter(
            (folder): folder is SidebarFolder =>
              isStoredFolder(folder) && workspaceIds.has(folder.workspaceId),
          )
          .map((folder) => ({ ...folder }))
      : [];
    const folderIds = new Set(folders.map((folder) => folder.id));
    for (const folder of folders) {
      if (folder.parentId !== null && !folderIds.has(folder.parentId)) folder.parentId = null;
    }
    for (const bot of bots) {
      if (bot.folderId === undefined) continue;
      if (bot.folderId === null || !folderIds.has(bot.folderId)) delete bot.folderId;
    }

    return {
      version: 2,
      examplesInitialized: parsed.examplesInitialized,
      ...(parsed.brandFacesApplied === true ? { brandFacesApplied: true } : {}),
      activeWorkspaceId,
      workspaces,
      folders,
      bots,
      ...(isPlaceState(parsed.walls) ? { walls: parsed.walls } : await this.#keptWalls()),
    };
  }

  /** What an older version did meanwhile lies in the one folder for all, so it counts as old. */
  async #keptWalls(): Promise<{ walls?: PlaceState }> {
    try {
      const kept: unknown = JSON.parse(await readFile(this.#wallsPath, "utf8"));
      return isPlaceState(kept) ? { walls: { ...kept, splitAt: Date.now() } } : {};
    } catch {
      return {};
    }
  }

  /** Queues a write of the state as it is now; writes happen one after another. */
  #persist(): Promise<void> {
    const text = `${JSON.stringify(this.#state, null, 2)}\n`;
    const walls = this.#state.walls ? JSON.stringify(this.#state.walls) : "";
    const write = this.#writeChain
      .catch(() => undefined)
      .then(async () => {
        await replaceFile(this.#statePath, text);
        if (!walls || walls === this.#wallsKept) return;
        await replaceFile(this.#wallsPath, walls);
        this.#wallsKept = walls;
      });
    this.#writeChain = write;
    return write;
  }

  #createRecord(
    id: string,
    name: string,
    role: string,
    description = "",
    workspaceId: string = this.#state.workspaces[0]?.id ?? DEFAULT_WORKSPACE_ID,
  ): StoredBot {
    assertBotId(id);
    return {
      id,
      workspaceId,
      name,
      role,
      description,
      notifications: true,
      model: DEFAULT_AGENT_MODEL,
      reasoningEffort: DEFAULT_REASONING_EFFORT,
      threadId: null,
      workspacePath: join(this.#botsRoot, id),
      preview: "No messages yet",
      updatedAt: null,
      avatarShape: defaultAvatarShape(id),
      avatarColor: defaultAvatarColor(id),
    };
  }

  #requireWorkspace(id: string): WorkspaceSummary {
    const workspace = this.#state.workspaces.find((candidate) => candidate.id === id);
    if (!workspace) throw new Error(`Unknown workspace: ${id}`);
    return workspace;
  }

  #requireBot(id: string): StoredBot {
    const bot = this.#state.bots.find((candidate) => candidate.id === id);
    if (!bot) throw new Error(`Unknown bot: ${id}`);
    return bot;
  }
}

function defaultWorkspace(): WorkspaceSummary {
  return { id: DEFAULT_WORKSPACE_ID, name: "My Business", createdAt: new Date().toISOString() };
}

function emptyState(): StoredState {
  return {
    version: 2,
    examplesInitialized: false,
    activeWorkspaceId: DEFAULT_WORKSPACE_ID,
    workspaces: [defaultWorkspace()],
    folders: [],
    bots: [],
  };
}

function isStoredFolder(value: unknown): value is SidebarFolder {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.workspaceId === "string" &&
    typeof value.name === "string" &&
    (value.parentId === null || typeof value.parentId === "string")
  );
}

/** Windows refuses a rename for a moment while an antivirus or indexer holds the target. */
async function renameWithRetry(source: string, target: string): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await rename(source, target);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 4 || (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES")) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}

async function replaceFile(path: string, text: string): Promise<void> {
  const temporaryPath = `${path}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, text, { encoding: "utf8", mode: 0o600 });
  await renameWithRetry(temporaryPath, path);
}

function isPlaceState(value: unknown): value is PlaceState {
  return (
    isRecord(value) &&
    typeof value.home === "string" &&
    typeof value.splitAt === "number" &&
    isRecord(value.places) &&
    Object.values(value.places).every((one) => isRecord(one) && typeof one.folder === "string")
  );
}

function isStoredWorkspace(value: unknown): value is WorkspaceSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.name === "string" &&
    typeof value.createdAt === "string"
  );
}

function requiredText(value: string, label: string, maxLength: number): string {
  const text = value.trim();
  if (!text) throw new Error(`${label} is required.`);
  return text.slice(0, maxLength);
}

function assertBotId(id: string): void {
  if (!isValidBotId(id)) throw new Error("Invalid bot id.");
}

/** 1–64 lowercase letters, digits and dashes, not starting with a dash; never a path. */
function isValidBotId(id: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) && basename(id) === id;
}

/** "sales-outbound" → "Sales Outbound". */
function titleFromId(id: string): string {
  return id
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isStoredBot(value: unknown): value is StoredBot {
  if (!isRecord(value)) return false;
  const optional = (field: unknown, check: (item: unknown) => boolean, allowNull: boolean) =>
    field === undefined || (allowNull && field === null) || check(field);
  const isText = (field: unknown) => typeof field === "string";
  return (
    typeof value.id === "string" &&
    isValidBotId(value.id) &&
    isText(value.workspaceId) &&
    isText(value.name) &&
    isText(value.role) &&
    isText(value.description) &&
    isText(value.workspacePath) &&
    isText(value.preview) &&
    typeof value.notifications === "boolean" &&
    isAgentModel(value.model) &&
    isReasoningEffort(value.reasoningEffort) &&
    (value.threadId === null || isText(value.threadId)) &&
    (value.updatedAt === null || isText(value.updatedAt)) &&
    isAvatarShape(value.avatarShape) &&
    isAvatarColor(value.avatarColor) &&
    optional(value.avatarModel, isCrewAvatar, true) &&
    optional(value.template, isBotTemplateRef, false) &&
    optional(value.sharedBy, isText, false) &&
    optional(value.pendingRuntime, isPendingRuntime, true) &&
    optional(value.folderId, isText, true) &&
    optional(value.branchedFrom, isBranchOrigin, true)
  );
}

function isBranchOrigin(value: unknown): value is BranchOrigin {
  return (
    isRecord(value) &&
    typeof value.botId === "string" &&
    typeof value.name === "string" &&
    typeof value.messageId === "string" &&
    typeof value.createdAt === "string"
  );
}

function isPendingRuntime(value: unknown): value is PendingBotRuntime {
  return isRecord(value) && isAgentModel(value.model) && isReasoningEffort(value.reasoningEffort);
}

/** A small stable string hash (unsigned 32-bit) so each id always gets the same look. */
function avatarHash(value: string): number {
  let hash = 0;
  for (const character of value) {
    hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function defaultAvatarShape(id: string): BotAvatarShape {
  return BOT_AVATAR_SHAPES[avatarHash(id) % BOT_AVATAR_SHAPES.length] ?? "blob";
}

function defaultAvatarColor(id: string): BotAvatarColor {
  return BOT_AVATAR_COLORS[avatarHash(`${id}:color`) % BOT_AVATAR_COLORS.length] ?? "orange";
}
