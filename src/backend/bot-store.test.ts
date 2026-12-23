// @vitest-environment node

import { access, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  BotStore,
  DEFAULT_AGENT_MODEL,
  DEFAULT_COWORKERS,
  DEFAULT_REASONING_EFFORT,
  DEFAULT_WORKSPACE_ID,
} from "./bot-store";

const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => rm(root, { recursive: true })));
});

async function sandbox(): Promise<{ root: string; userData: string; home: string }> {
  const root = await mkdtemp(join(tmpdir(), "sahkarmi-bots-"));
  temporaryRoots.push(root);
  return { root, userData: join(root, "profile"), home: join(root, "home") };
}

async function opened(userData: string, home: string): Promise<BotStore> {
  const store = new BotStore(userData, home);
  await store.initialize();
  return store;
}

/** A coworker record exactly as the first (version 1) bots.json stored it. */
function legacyBot(id: string, home: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    name: `Legacy ${id}`,
    role: "Local teammate",
    description: "Kept from the first release",
    notifications: false,
    model: "gpt-5.6-sol",
    reasoningEffort: "low",
    threadId: `thread-${id}`,
    workspacePath: join(home, "PreviousApp", "Bots", id),
    preview: "Last words",
    updatedAt: "2026-01-02T03:04:05.000Z",
    avatarShape: "cloud",
    avatarColor: "violet",
    ...extra,
  };
}

async function writeState(userData: string, state: unknown, prefix = ""): Promise<string> {
  await mkdir(userData, { recursive: true });
  const path = join(userData, "bots.json");
  await writeFile(path, `${prefix}${JSON.stringify(state)}`);
  return path;
}

describe("BotStore paths and first start", () => {
  it("keeps state in bots.json and coworker folders under home/Sahkarmi", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);

    expect(store.sharedRoot).toBe(join(home, "Sahkarmi", "Shared"));
    expect(store.downloadsRoot).toBe(join(home, "Sahkarmi", "Downloads"));
    for (const folder of ["Coworkers", "Shared", "Downloads"]) {
      expect((await stat(join(home, "Sahkarmi", folder))).isDirectory()).toBe(true);
    }
    await expect(access(join(userData, "bots.json"))).resolves.toBeUndefined();
  });

  it("seeds the starter team once, each with its own folder and the default runtime", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);

    expect(store.list().map((bot) => bot.id)).toEqual(DEFAULT_COWORKERS.map((item) => item.id));
    for (const bot of store.list()) {
      expect(bot).toMatchObject({
        workspaceId: DEFAULT_WORKSPACE_ID,
        model: DEFAULT_AGENT_MODEL,
        reasoningEffort: DEFAULT_REASONING_EFFORT,
        notifications: true,
        threadId: null,
        preview: "No messages yet",
        updatedAt: null,
        workspacePath: join(home, "Sahkarmi", "Coworkers", bot.id),
      });
      expect((await stat(bot.workspacePath)).isDirectory()).toBe(true);
    }
    const saved = JSON.parse(await readFile(join(userData, "bots.json"), "utf8"));
    expect(saved).toMatchObject({
      version: 2,
      examplesInitialized: true,
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      folders: [],
    });
    expect(saved.workspaces).toEqual([
      { id: DEFAULT_WORKSPACE_ID, name: "My Business", createdAt: expect.any(String) },
    ]);

    // Deleting one starter coworker does not bring it back on the next start.
    await store.deleteBot("dev-code");
    const again = await opened(userData, home);
    expect(again.list().map((bot) => bot.id)).not.toContain("dev-code");
    expect(again.list()).toHaveLength(DEFAULT_COWORKERS.length - 1);
  });

  it("uses gpt-5.6-sol at medium effort as the default runtime", () => {
    expect(DEFAULT_AGENT_MODEL).toBe("gpt-5.6-sol");
    expect(DEFAULT_REASONING_EFFORT).toBe("medium");
  });

  it("writes bots.json as two-space JSON ending in a newline, leaving no temporary files", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    await Promise.all([
      store.getOrCreate("alpha"),
      store.getOrCreate("beta"),
      store.updatePreview(DEFAULT_COWORKERS[0].id, "hello"),
    ]);

    const raw = await readFile(join(userData, "bots.json"), "utf8");
    expect(raw).toBe(`${JSON.stringify(JSON.parse(raw), null, 2)}\n`);
    expect(JSON.parse(raw).bots.map((bot: { id: string }) => bot.id)).toEqual(
      expect.arrayContaining(["alpha", "beta"]),
    );
    expect((await readdir(userData)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
    if (process.platform !== "win32") {
      expect((await stat(join(userData, "bots.json"))).mode & 0o777).toBe(0o600);
    }
  });
});

describe("BotStore reading saved state", () => {
  it("loads a version 1 file into the default workspace without seeding or losing a field", async () => {
    const { userData, home } = await sandbox();
    const path = await writeState(userData, {
      version: 1,
      examplesInitialized: true,
      bots: [legacyBot("chief", home), legacyBot("sales-outbound", home, { threadId: null })],
    });

    const store = await opened(userData, home);
    expect(store.list()).toEqual([
      { ...legacyBot("chief", home), workspaceId: DEFAULT_WORKSPACE_ID },
      {
        ...legacyBot("sales-outbound", home, { threadId: null }),
        workspaceId: DEFAULT_WORKSPACE_ID,
      },
    ]);
    expect(store.workspaces()).toMatchObject({
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      workspaces: [{ id: DEFAULT_WORKSPACE_ID, name: "My Business" }],
      folders: [],
    });
    const saved = JSON.parse(await readFile(path, "utf8"));
    expect(saved.version).toBe(2);
    expect(saved.brandFacesApplied).toBe(true);
    expect(saved.bots[0]).toMatchObject({ id: "chief", workspaceId: DEFAULT_WORKSPACE_ID });
  });

  it("seeds only the missing starter coworkers when examples were never added", async () => {
    const { userData, home } = await sandbox();
    await writeState(userData, {
      version: 1,
      examplesInitialized: false,
      bots: [legacyBot("asha-accounts", home), legacyBot("chief", home)],
    });
    const store = await opened(userData, home);
    const ids = store.list().map((bot) => bot.id);
    expect(ids.slice(0, 2)).toEqual(["asha-accounts", "chief"]);
    expect(ids.filter((id) => id === "asha-accounts")).toHaveLength(1);
    expect(ids).toHaveLength(DEFAULT_COWORKERS.length + 1);
    expect(store.list()[0].name).toBe("Legacy asha-accounts");
  });

  it("accepts a leading byte-order mark", async () => {
    const { userData, home } = await sandbox();
    await writeState(
      userData,
      { version: 1, examplesInitialized: true, bots: [legacyBot("chief", home)] },
      "﻿",
    );
    const store = await opened(userData, home);
    expect(store.list().map((bot) => bot.id)).toEqual(["chief"]);
  });

  it("moves a coworker on a retired Gemini model to the bundled free model", async () => {
    const { userData, home } = await sandbox();
    await writeState(userData, {
      version: 1,
      examplesInitialized: true,
      bots: [legacyBot("chief", home, { model: "gemini-pro" })],
    });
    const store = await opened(userData, home);
    expect(store.list()[0].model).toBe("opencode-free");
  });

  it("puts coworkers of unknown workspaces into the first one and repairs the active one", async () => {
    const { userData, home } = await sandbox();
    await writeState(userData, {
      version: 2,
      examplesInitialized: true,
      brandFacesApplied: true,
      activeWorkspaceId: "gone",
      workspaces: [
        { id: "shop", name: "Shop", createdAt: "2026-02-01T00:00:00.000Z" },
        { id: "", name: "broken", createdAt: "2026-02-01T00:00:00.000Z" },
      ],
      folders: [],
      bots: [
        legacyBot("chief", home, { workspaceId: "shop" }),
        legacyBot("orphan", home, { workspaceId: "missing" }),
      ],
    });
    const store = await opened(userData, home);
    expect(store.workspaces().workspaces.map((item) => item.id)).toEqual(["shop"]);
    expect(store.workspaces().activeWorkspaceId).toBe("shop");
    expect(store.list().map((bot) => bot.workspaceId)).toEqual(["shop", "shop"]);
  });

  it("keeps optional coworker fields stored by later versions", async () => {
    const { userData, home } = await sandbox();
    const extra = {
      workspaceId: DEFAULT_WORKSPACE_ID,
      avatarModel: "mailer",
      pendingRuntime: { model: "claude-opus-5", reasoningEffort: "high" },
      branchedFrom: {
        botId: "sales-outbound",
        name: "Sales",
        messageId: "m-1",
        createdAt: "2026-03-01T00:00:00.000Z",
      },
    };
    await writeState(userData, {
      version: 2,
      examplesInitialized: true,
      brandFacesApplied: true,
      activeWorkspaceId: DEFAULT_WORKSPACE_ID,
      workspaces: [
        { id: DEFAULT_WORKSPACE_ID, name: "Mine", createdAt: "2026-01-01T00:00:00.000Z" },
      ],
      folders: [],
      bots: [legacyBot("chief", home, extra)],
    });
    const store = await opened(userData, home);
    expect(store.list()[0]).toEqual(legacyBot("chief", home, extra));
  });

  const refused: Array<[string, (home: string) => unknown]> = [
    ["a newer version", () => ({ version: 3, examplesInitialized: true, bots: [] })],
    ["no examples flag", () => ({ version: 1, bots: [] })],
    ["bots that are not a list", () => ({ version: 1, examplesInitialized: true, bots: {} })],
    [
      "an unsafe coworker id",
      (home) => ({ version: 1, examplesInitialized: true, bots: [legacyBot("../x", home)] }),
    ],
    [
      "an unknown avatar shape",
      (home) => ({
        version: 1,
        examplesInitialized: true,
        bots: [legacyBot("chief", home, { avatarShape: "star" })],
      }),
    ],
    [
      "a broken pending runtime",
      (home) => ({
        version: 1,
        examplesInitialized: true,
        bots: [legacyBot("chief", home, { pendingRuntime: { model: "nope" } })],
      }),
    ],
  ];
  for (const [label, build] of refused) {
    it(`refuses to load or overwrite a file with ${label}`, async () => {
      const { userData, home } = await sandbox();
      const path = await writeState(userData, build(home));
      const before = await readFile(path, "utf8");
      await expect(new BotStore(userData, home).initialize()).rejects.toThrow(
        "Coworker state is corrupt or from a newer Sahkarmi version; refusing to overwrite it.",
      );
      await expect(readFile(path, "utf8")).resolves.toBe(before);
    });
  }

  it("refuses duplicate coworker ids and unreadable JSON", async () => {
    const { userData, home } = await sandbox();
    const path = await writeState(userData, {
      version: 1,
      examplesInitialized: true,
      bots: [legacyBot("chief", home), legacyBot("chief", home)],
    });
    await expect(new BotStore(userData, home).initialize()).rejects.toThrow(
      "Coworker state contains duplicate ids; refusing to overwrite it.",
    );
    await writeFile(path, "{not json");
    await expect(new BotStore(userData, home).initialize()).rejects.toThrow();
    await expect(readFile(path, "utf8")).resolves.toBe("{not json");
  });
});

describe("BotStore coworkers", () => {
  it("gives each new coworker one of the five characters, the one its team uses least", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const team = await store.createWorkspace("Shop");
    const id = team.workspaces.find((workspace) => workspace.name === "Shop")?.id ?? "";
    const made = [];
    for (let index = 0; index < 5; index += 1) made.push(await store.createBot(id));
    const looks = made.map((bot) => bot.avatarModel);
    expect(new Set(looks).size).toBe(5);
    // Names stay as saved; only the look is set.
    expect(made.every((bot) => bot.name === "New coworker")).toBe(true);
  });

  it("adds a new coworker at the top of the active workspace with a fresh folder", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const first = await store.createBot();
    const second = await store.createBot();

    expect(first.id).toMatch(/^bot-[0-9a-f-]{36}$/);
    expect(first.id).not.toBe(second.id);
    expect(first).toMatchObject({
      name: "New coworker",
      role: "",
      description: "",
      workspaceId: DEFAULT_WORKSPACE_ID,
      workspacePath: join(home, "Sahkarmi", "Coworkers", first.id),
      model: DEFAULT_AGENT_MODEL,
      threadId: null,
    });
    expect((await stat(first.workspacePath)).isDirectory()).toBe(true);
    expect(
      store
        .list()
        .slice(0, 2)
        .map((bot) => bot.id),
    ).toEqual([second.id, first.id]);
    const reopened = await opened(userData, home);
    expect(
      reopened
        .list()
        .slice(0, 2)
        .map((bot) => bot.id),
    ).toEqual([second.id, first.id]);
    await expect(store.createBot("nowhere")).rejects.toThrow("Unknown workspace: nowhere");
    await expect(store.createBot(undefined, "  ")).rejects.toThrow("Coworker name is required.");
    expect((await store.createBot(undefined, " Riya ")).name).toBe("Riya");
  });

  it("makes the first coworker of an empty workspace its CEO, never a later one", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const team = (await store.createWorkspace("Clinic")).activeWorkspaceId;
    const ceo = () =>
      store.workspaces().workspaces.find((item) => item.id === team)?.ceoBotId ?? null;

    const lead = await store.createBot(team);
    expect(lead.workspaceId).toBe(team);
    expect(ceo()).toBe(lead.id);
    await store.createBot(team);
    expect(ceo()).toBe(lead.id);
    await store.setWorkspaceCeo(team, null);
    await store.createBot(team);
    expect(ceo()).toBeNull();
    // The starter workspace already had coworkers: no CEO is chosen there.
    await store.createBot(DEFAULT_WORKSPACE_ID);
    expect(
      store.workspaces().workspaces.find((item) => item.id === DEFAULT_WORKSPACE_ID)?.ceoBotId ??
        null,
    ).toBeNull();
  });

  it("finds or creates a coworker by a safe id", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const made = await store.getOrCreate("sales-outbound");
    expect(made).toMatchObject({
      id: "sales-outbound",
      name: "Sales Outbound",
      role: "Coworker",
      description: "",
      workspaceId: DEFAULT_WORKSPACE_ID,
      avatarShape: "pebble",
      avatarColor: "magenta",
    });
    expect(store.list().at(-1)?.id).toBe("sales-outbound");
    const named = await store.getOrCreate("chief", "Boss", "Leader");
    expect(named).toMatchObject({
      name: "Boss",
      role: "Leader",
      avatarShape: "hex",
      avatarColor: "black",
    });

    // An existing coworker is returned as it is, and its folder is made again if it went missing.
    await rm(named.workspacePath, { recursive: true });
    const found = await store.getOrCreate("chief", "Other", "Other");
    expect(found).toEqual(named);
    expect((await stat(named.workspacePath)).isDirectory()).toBe(true);

    for (const bad of ["../outside", "Upper", "-dash", "", "a".repeat(65), "a/b", "a.b"]) {
      await expect(store.getOrCreate(bad)).rejects.toThrow("Invalid bot id.");
    }
    await expect(store.getOrCreate("a".repeat(64))).resolves.toMatchObject({ id: "a".repeat(64) });
  });

  it("hands out copies, never the stored records", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const made = await store.getOrCreate("chief");
    made.name = "changed";
    const listed = store.list().find((bot) => bot.id === "chief");
    if (!listed) throw new Error("missing");
    listed.name = "changed too";
    expect(store.list().find((bot) => bot.id === "chief")?.name).toBe("Chief");
  });

  it("saves edited settings with trimming and length limits", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    await store.getOrCreate("chief");
    const updated = await store.updateBot({
      botId: "chief",
      name: `  ${"N".repeat(90)}  `,
      role: `  ${"R".repeat(130)} `,
      description: ` ${"D".repeat(4_100)} `,
      notifications: false,
      reasoningEffort: "high",
      avatarShape: "cloud",
      avatarColor: "green",
      avatarModel: "mailer",
      template: { id: "tpl-sales", version: 3, briefHash: "0123abcd" },
    });
    expect(updated.name).toBe("N".repeat(80));
    expect(updated.role).toBe("R".repeat(120));
    expect(updated.description).toBe("D".repeat(4_000));
    expect(updated.updatedAt).toEqual(expect.any(String));

    const reopened = await opened(userData, home);
    expect(reopened.list().find((bot) => bot.id === "chief")).toMatchObject({
      name: "N".repeat(80),
      notifications: false,
      reasoningEffort: "high",
      avatarShape: "cloud",
      avatarColor: "green",
      avatarModel: "mailer",
      template: { id: "tpl-sales", version: 3, briefHash: "0123abcd" },
    });
    await reopened.updateBot({ botId: "chief", avatarModel: null });
    expect(reopened.list().find((bot) => bot.id === "chief")?.avatarModel).toBeNull();

    await expect(store.updateBot({ botId: "chief", name: "   " })).rejects.toThrow(
      "Coworker name is required.",
    );
    await expect(store.updateBot({ botId: "nobody", name: "x" })).rejects.toThrow(
      "Unknown bot: nobody",
    );
  });

  it("drops the chat thread only when the model moves to another provider", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    await store.getOrCreate("chief");
    await store.setThreadId("chief", "codex-thread");
    expect((await store.updateBot({ botId: "chief", model: "gpt-5.6-sol" })).threadId).toBe(
      "codex-thread",
    );
    expect(
      (await store.updateBot({ botId: "chief", model: "claude-sonnet-5" })).threadId,
    ).toBeNull();
    await store.setThreadId("chief", "claude-thread");
    expect((await store.updateBot({ botId: "chief", model: "claude-opus-5" })).threadId).toBe(
      "claude-thread",
    );
  });

  it("gives up the automatic first model once the owner picks a model", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const [first, second] = DEFAULT_COWORKERS;
    await store.updateBot({ botId: first.id, model: "claude-opus-5" });
    expect(store.takeAutoModelSelection(first.id)).toBe(false);
    expect(store.takeAutoModelSelection(second.id)).toBe(true);
  });

  it("removes a coworker, its CEO seat, and keeps it removed", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    const team = (await store.createWorkspace("Team")).activeWorkspaceId;
    const lead = await store.createBot(team);
    const removed = await store.deleteBot(lead.id);
    expect(removed.id).toBe(lead.id);
    expect(store.list().some((bot) => bot.id === lead.id)).toBe(false);
    expect(store.workspaces().workspaces.find((item) => item.id === team)?.ceoBotId).toBeNull();
    const reopened = await opened(userData, home);
    expect(reopened.list().some((bot) => bot.id === lead.id)).toBe(false);
    await expect(store.deleteBot(lead.id)).rejects.toThrow(`Unknown bot: ${lead.id}`);
  });

  it("stores the chat thread and a 180-character preview", async () => {
    const { userData, home } = await sandbox();
    const store = await opened(userData, home);
    await store.getOrCreate("chief");
    await store.setThreadId("chief", "thread-9");
    await store.updatePreview("chief", "p".repeat(300));
    const reopened = await opened(userData, home);
    const chief = reopened.list().find((bot) => bot.id === "chief");
    expect(chief?.threadId).toBe("thread-9");
    expect(chief?.preview).toBe("p".repeat(180));
    expect(chief?.updatedAt).toEqual(expect.any(String));
    await expect(store.setThreadId("ghost", "t")).rejects.toThrow("Unknown bot: ghost");
    await expect(store.updatePreview("ghost", "t")).rejects.toThrow("Unknown bot: ghost");
  });
});

describe("BotStore owner features", () => {
  it("creates coworkers in the active workspace and keeps workspaces across restarts", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-store-"));
    temporaryRoots.push(root);
    const userData = join(root, "user-data");
    const store = new BotStore(userData, join(root, "home"));
    await store.initialize();

    const state = await store.createWorkspace("Kolkata Showroom");
    const showroom = state.activeWorkspaceId;
    expect(showroom).not.toBe(DEFAULT_WORKSPACE_ID);
    const bot = await store.createBot();
    expect(bot.workspaceId).toBe(showroom);
    await store.renameWorkspace(showroom, "Kolkata Store");

    const restored = new BotStore(userData, join(root, "home"));
    await restored.initialize();
    expect(restored.workspaces().activeWorkspaceId).toBe(showroom);
    expect(restored.workspaces().workspaces.map((workspace) => workspace.name)).toEqual([
      "My Business",
      "Kolkata Store",
    ]);
    expect(restored.list().filter((candidate) => candidate.workspaceId === showroom)).toHaveLength(
      1,
    );
    await expect(restored.setActiveWorkspace("missing")).rejects.toThrow("Unknown workspace");
  });

  it("files coworkers into folders three levels deep and keeps them when a folder goes", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-store-"));
    temporaryRoots.push(root);
    const userData = join(root, "user-data");
    const home = join(root, "home");
    const store = new BotStore(userData, home);
    await store.initialize();
    const bot = await store.createBot();
    const lastFolder = async (name: string, parentId: string | null) => {
      const state = await store.createFolder({
        workspaceId: DEFAULT_WORKSPACE_ID,
        name,
        parentId,
      });
      const folder = state.folders?.at(-1);
      if (!folder) throw new Error("folder missing");
      return folder;
    };

    const clients = await lastFolder("Clients", null);
    const acme = await lastFolder("Acme", clients.id);
    const q4 = await lastFolder("Q4", acme.id);

    await expect(
      store.createFolder({ workspaceId: DEFAULT_WORKSPACE_ID, name: "Deeper", parentId: q4.id }),
    ).rejects.toThrow(/3 levels/);
    await expect(store.moveFolder(clients.id, acme.id)).rejects.toThrow(/own folders/);
    await expect(store.moveFolder(q4.id, null)).resolves.toBeTruthy();
    // Q4 > Clients > Acme is three levels: allowed; anything under Acme would be a fourth.
    await expect(store.moveFolder(clients.id, q4.id)).resolves.toBeTruthy();
    await expect(
      store.createFolder({ workspaceId: DEFAULT_WORKSPACE_ID, name: "Deeper", parentId: acme.id }),
    ).rejects.toThrow(/3 levels/);
    await expect(store.moveFolder(q4.id, acme.id)).rejects.toThrow(/own folders/);
    await expect(store.moveFolder(clients.id, null)).resolves.toBeTruthy();

    expect((await store.setBotFolder(bot.id, acme.id)).folderId).toBe(acme.id);
    expect((await store.renameFolder(acme.id, "Acme Robotics")).folders).toContainEqual(
      expect.objectContaining({ id: acme.id, name: "Acme Robotics", parentId: clients.id }),
    );

    const restored = new BotStore(userData, home);
    await restored.initialize();
    expect(restored.workspaces().folders?.map((folder) => folder.name)).toEqual([
      "Clients",
      "Acme Robotics",
      "Q4",
    ]);
    expect(restored.list().find((entry) => entry.id === bot.id)?.folderId).toBe(acme.id);

    await restored.reorderFolder(q4.id, "up");
    expect(restored.workspaces().folders?.map((folder) => folder.name)).toEqual([
      "Q4",
      "Acme Robotics",
      "Clients",
    ]);

    // Deleting the middle folder lifts its coworker up to the parent, not out of the tree.
    await restored.deleteFolder(acme.id);
    expect(restored.list().find((entry) => entry.id === bot.id)?.folderId).toBe(clients.id);
    await restored.deleteFolder(clients.id);
    expect(restored.list().find((entry) => entry.id === bot.id)?.folderId ?? null).toBeNull();
    expect(restored.workspaces().folders?.map((folder) => folder.name)).toEqual(["Q4"]);
  });

  it("keeps a folder inside its own workspace", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-store-"));
    temporaryRoots.push(root);
    const store = new BotStore(join(root, "user-data"), join(root, "home"));
    await store.initialize();
    const bot = await store.createBot();
    const other = (await store.createWorkspace("Side project")).workspaces.at(-1);
    const folder = (
      await store.createFolder({ workspaceId: other?.id ?? "", name: "Elsewhere", parentId: null })
    ).folders?.at(-1);
    if (!folder) throw new Error("folder missing");

    await expect(store.setBotFolder(bot.id, folder.id)).rejects.toThrow(/own workspace/);
    await expect(store.setBotFolder(bot.id, "folder-missing")).rejects.toThrow(/Unknown folder/);
  });
});
