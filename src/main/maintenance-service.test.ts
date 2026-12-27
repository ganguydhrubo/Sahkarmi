// @vitest-environment node

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const electron = vi.hoisted(() => ({
  documents: "",
  showSaveDialog: vi.fn(),
}));

vi.mock("electron", () => ({
  app: {
    getVersion: () => "4.5.6",
    getPath: (name: string) => {
      if (name !== "documents") return `unused-${name}`;
      if (!electron.documents) throw new Error("Failed to get 'documents' path");
      return electron.documents;
    },
    isPackaged: false,
  },
  dialog: { showSaveDialog: electron.showSaveDialog },
}));

import {
  cleanStorage,
  exportDiagnostics,
  exportSahkarmiData,
  readStorageUsage,
  type StorageContext,
} from "./maintenance-service";

type Context = Parameters<typeof exportSahkarmiData>[0];
type DiagnosticsContext = Parameters<typeof exportDiagnostics>[0];

let root = "";

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "maint-spec-"));
  electron.documents = join(root, "Documents");
  electron.showSaveDialog.mockReset();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

function fullBot(id: string) {
  return {
    id,
    workspaceId: "ws-1",
    name: `Name ${id}`,
    role: "Writer",
    description: "Writes",
    notifications: true,
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: `thread-${id}`,
    workspacePath: `C:\\secret\\${id}`,
    preview: "last line",
    updatedAt: "2026-01-02T03:04:05.000Z",
    avatarShape: "blob",
    avatarColor: "teal",
    avatarModel: "robot-1",
    template: { id: "tpl" },
    publishingAccounts: [{ id: "acc" }],
    pendingRuntime: { model: "x" },
    folderId: "f1",
  };
}

function backupBot(id: string) {
  const {
    workspacePath: _w,
    avatarModel: _a,
    template: _t,
    publishingAccounts: _p,
    pendingRuntime: _r,
    folderId: _f,
    ...rest
  } = fullBot(id);
  return rest;
}

function queue(statuses: string[], paused = false) {
  return { paused, deliveries: statuses.map((status, i) => ({ id: `d${i}`, status })) };
}

it("still opens the save window when Windows has no Documents folder", async () => {
  electron.documents = "";
  electron.showSaveDialog.mockResolvedValue({ canceled: true });
  await expect(exportSahkarmiData({ parentWindow: null } as unknown as Context)).resolves.toEqual({
    saved: false,
  });
  const options = electron.showSaveDialog.mock.calls[0]?.at(-1);
  expect(options.defaultPath).toMatch(/^unused-home.*Sahkarmi-backup-.*\.zip$/);
});

describe("save dialog", () => {
  it("returns saved:false and writes nothing when the dialog is cancelled", async () => {
    electron.showSaveDialog.mockResolvedValue({ canceled: true, filePath: join(root, "x.zip") });
    const listBots = vi.fn(() => []);
    const context = {
      service: { listBots },
      mailbox: {},
      parentWindow: null,
    } as unknown as Context;
    await expect(exportSahkarmiData(context)).resolves.toEqual({ saved: false });
    expect(listBots).not.toHaveBeenCalled();
    expect(existsSync(join(root, "x.zip"))).toBe(false);
  });

  it("treats an empty file path as cancelled", async () => {
    electron.showSaveDialog.mockResolvedValue({ canceled: false, filePath: "" });
    const context = {
      service: {},
      browser: {},
      updater: {},
      parentWindow: null,
    } as unknown as DiagnosticsContext;
    await expect(exportDiagnostics(context)).resolves.toEqual({ saved: false });
  });

  it("proposes a dated backup ZIP in Documents, attached to the parent window", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-09T23:30:00.000Z"));
    electron.showSaveDialog.mockResolvedValue({ canceled: true });
    const parent = { id: 1 };
    await exportSahkarmiData({
      service: {},
      mailbox: {},
      parentWindow: parent,
    } as unknown as Context);
    expect(electron.showSaveDialog).toHaveBeenCalledWith(parent, {
      defaultPath: join(electron.documents, "Sahkarmi-backup-2026-03-09.zip"),
      filters: [{ name: "ZIP archive", extensions: ["zip"] }],
      showsTagField: false,
    });
  });

  it("proposes a dated diagnostics JSON without a parent window", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T12:00:00.000Z"));
    electron.showSaveDialog.mockResolvedValue({ canceled: true });
    await exportDiagnostics({
      service: {},
      browser: {},
      updater: {},
      parentWindow: null,
    } as unknown as DiagnosticsContext);
    expect(electron.showSaveDialog).toHaveBeenCalledTimes(1);
    expect(electron.showSaveDialog.mock.calls[0]).toEqual([
      {
        defaultPath: join(electron.documents, "Sahkarmi-diagnostics-2026-11-30.json"),
        filters: [{ name: "JSON document", extensions: ["json"] }],
        showsTagField: false,
      },
    ]);
  });
});

describe("exportDiagnostics", () => {
  it("writes the privacy-safe report with per-status queue counts", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-05-05T05:05:05.000Z"));
    const destination = join(root, "diag.json");
    await writeFile(destination, "old contents");
    electron.showSaveDialog.mockResolvedValue({ canceled: false, filePath: destination });
    const queues: Record<string, ReturnType<typeof queue>> = {
      "bot-a": queue(["queued", "queued", "running", "completed", "mystery"], true),
      "bot-b": queue([]),
    };
    const context = {
      service: {
        getStatus: () => ({
          phase: "ready",
          cliVersion: "1.2.3",
          auth: { kind: "chatgpt", email: "someone@example.com" },
          capabilities: { images: true },
          fullAccess: false,
          lastError: "secret error text",
        }),
        listBots: () => [fullBot("bot-a"), fullBot("bot-b")],
        listQueue: (id: string) => queues[id],
      },
      browser: {
        listTabs: () => [{ url: "https://private.example" }, { url: "x" }, { url: "y" }],
        getControlState: () => ({ sessions: [{ botId: "bot-a" }] }),
      },
      updater: {
        getStatus: () => ({
          phase: "available",
          currentVersion: "4.5.6",
          availableVersion: "4.6.0",
          progress: null,
          checkedAt: "2026-05-05T00:00:00.000Z",
          message: "raw message",
        }),
      },
      parentWindow: null,
    } as unknown as DiagnosticsContext;

    await expect(exportDiagnostics(context)).resolves.toEqual({ saved: true });
    const text = readFileSync(destination, "utf8");
    expect(text.endsWith("}\n")).toBe(true);
    expect(text).toContain('\n  "schemaVersion": 1,');
    const report = JSON.parse(text);
    expect(Object.keys(report)).toEqual([
      "schemaVersion",
      "generatedAt",
      "application",
      "agent",
      "browser",
      "update",
      "privacy",
    ]);
    expect(report.generatedAt).toBe("2026-05-05T05:05:05.000Z");
    expect(report.application).toMatchObject({
      version: "4.5.6",
      packaged: false,
      platform: process.platform,
      node: process.versions.node,
    });
    expect(typeof report.application.architecture).toBe("string");
    expect(typeof report.application.osRelease).toBe("string");
    expect(report.agent).toEqual({
      phase: "ready",
      cliVersion: "1.2.3",
      authentication: "chatgpt",
      capabilities: { images: true },
      fullAccess: false,
      botCount: 2,
      queues: [
        {
          botId: "bot-a",
          paused: true,
          deliveries: {
            queued: 2,
            starting: 0,
            running: 1,
            completed: 1,
            failed: 0,
            interrupted: 0,
            cancelled: 0,
          },
        },
        {
          botId: "bot-b",
          paused: false,
          deliveries: {
            queued: 0,
            starting: 0,
            running: 0,
            completed: 0,
            failed: 0,
            interrupted: 0,
            cancelled: 0,
          },
        },
      ],
    });
    expect(Object.keys(report.agent.queues[0].deliveries)).toEqual([
      "queued",
      "starting",
      "running",
      "completed",
      "failed",
      "interrupted",
      "cancelled",
    ]);
    expect(report.browser).toEqual({ tabCount: 3, activeControlCount: 1 });
    expect(report.update).toEqual({
      phase: "available",
      currentVersion: "4.5.6",
      availableVersion: "4.6.0",
      progress: null,
      checkedAt: "2026-05-05T00:00:00.000Z",
    });
    expect(report.privacy).toBe(
      "Contains no conversations, URLs, email addresses, tokens, file contents, file paths, or raw error messages.",
    );
    for (const leak of ["someone@example.com", "private.example", "secret", "raw message"]) {
      expect(text).not.toContain(leak);
    }
  });
});

function dataContext(attachments: Array<{ sourcePath: string; relativePath: string }>) {
  return {
    service: {
      listBots: () => [fullBot("bot-a"), fullBot("bot-b")],
      readConversation: async (id: string) => ({ botId: id, messages: [{ body: `hi ${id}` }] }),
      listQueue: (id: string) => ({ botId: id, ...queue(["queued"]) }),
    },
    mailbox: { listExportAttachments: async () => attachments },
    parentWindow: null,
  } as unknown as Context;
}

describe("exportSahkarmiData", () => {
  it("rejects, leaves no destination and cleans its temp folder when a copy fails", async () => {
    const temp = join(root, "temp");
    await mkdir(temp);
    vi.stubEnv("TEMP", temp);
    vi.stubEnv("TMP", temp);
    vi.stubEnv("TMPDIR", temp);
    const out = join(root, "out");
    await mkdir(out);
    const destination = join(out, "backup.zip");
    electron.showSaveDialog.mockResolvedValue({ canceled: false, filePath: destination });

    await expect(
      exportSahkarmiData(
        dataContext([
          { sourcePath: join(root, "missing.bin"), relativePath: join("attachments", "x") },
        ]),
      ),
    ).rejects.toThrow();
    expect(readdirSync(out)).toEqual([]);
    expect(readdirSync(temp)).toEqual([]);
  });

  it.runIf(process.platform === "win32")(
    "zips a 'Sahkarmi Backup' folder with the manifest and attachments",
    async () => {
      const temp = join(root, "temp");
      await mkdir(temp);
      vi.stubEnv("TEMP", temp);
      vi.stubEnv("TMP", temp);
      const source = join(root, "source.txt");
      await writeFile(source, "attachment body");
      const out = join(root, "it's out");
      await mkdir(out);
      const destination = join(out, "backup.zip");
      await writeFile(destination, "previous file");
      electron.showSaveDialog.mockResolvedValue({ canceled: false, filePath: destination });

      await expect(
        exportSahkarmiData(
          dataContext([
            { sourcePath: source, relativePath: join("attachments", "1-m1", "a1-note.txt") },
          ]),
        ),
      ).resolves.toEqual({ saved: true });

      expect(readdirSync(out)).toEqual(["backup.zip"]);
      expect(readdirSync(temp)).toEqual([]);

      const unpacked = join(root, "unpacked");
      const psQuote = (value: string) => `'${value.replaceAll("'", "''")}'`;
      // Unpack with .NET directly, not Expand-Archive: when the test runs under pwsh (as in CI),
      // Windows PowerShell inherits PowerShell 7's module path, loads its Archive module, and
      // that module's Expand-Archive fails quietly on .NET Framework, leaving an empty folder.
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory(${psQuote(destination)}, ${psQuote(unpacked)})`,
        ],
        { windowsHide: true },
      );
      expect(readdirSync(unpacked)).toEqual(["Sahkarmi Backup"]);
      const backup = join(unpacked, "Sahkarmi Backup");
      expect(readFileSync(join(backup, "attachments", "1-m1", "a1-note.txt"), "utf8")).toBe(
        "attachment body",
      );
      const text = readFileSync(join(backup, "sahkarmi-data.json"), "utf8");
      expect(text.endsWith("\n")).toBe(true);
      const manifest = JSON.parse(text);
      expect(Object.keys(manifest)).toEqual([
        "schemaVersion",
        "exportedAt",
        "application",
        "scope",
        "bots",
        "conversations",
        "queues",
      ]);
      expect(manifest.schemaVersion).toBe(1);
      expect(Number.isNaN(Date.parse(manifest.exportedAt))).toBe(false);
      expect(manifest.application).toEqual({ name: "Sahkarmi", version: "4.5.6" });
      expect(manifest.scope).toEqual({
        includes: ["agent profiles", "conversation snapshots", "queues", "attachments"],
        excludes: ["Codex credentials", "browser cookies", "agent workspace files"],
      });
      expect(manifest.bots).toEqual([backupBot("bot-a"), backupBot("bot-b")]);
      expect(Object.keys(manifest.bots[0])).toEqual([
        "id",
        "workspaceId",
        "name",
        "role",
        "description",
        "notifications",
        "model",
        "reasoningEffort",
        "threadId",
        "preview",
        "updatedAt",
        "avatarShape",
        "avatarColor",
      ]);
      expect(manifest.conversations).toEqual([
        { botId: "bot-a", messages: [{ body: "hi bot-a" }] },
        { botId: "bot-b", messages: [{ body: "hi bot-b" }] },
      ]);
      expect(manifest.queues.map((entry: { botId: string }) => entry.botId)).toEqual([
        "bot-a",
        "bot-b",
      ]);
      expect(text).not.toContain("secret");
      expect(readFileSync(source, "utf8")).toBe("attachment body");
    },
    60_000,
  );
});

async function file(path: string, contents = "12345"): Promise<void> {
  await mkdir(join(path, ".."), { recursive: true });
  await writeFile(path, contents);
}

function storageContext(
  userData: string,
  botIds: string[] = [],
  removeAttachmentsOlderThan = vi.fn(async () => ({ removed: 0, bytes: 0 })),
): StorageContext {
  return {
    userData,
    transfersRoot: join(userData, "..", "Transfers"),
    botIds: () => botIds,
    mailbox: { removeAttachmentsOlderThan },
  };
}

describe("readStorageUsage", () => {
  it("reports every category in order with sizes", async () => {
    const userData = join(root, "userData");
    await file(join(userData, "logs", "main.log"), "1234");
    await file(join(root, "Transfers", "m1", "a.txt"), "123456");
    const usage = await readStorageUsage(storageContext(userData));
    expect(usage.categories.map((category) => category.id)).toEqual([
      "browser",
      "runtimes",
      "accounts",
      "attachments",
      "knowledge",
      "logs",
      "mailboxArchive",
    ]);
    expect(usage.categories.find((c) => c.id === "logs")).toEqual({
      id: "logs",
      bytes: 4,
      partial: false,
    });
    expect(usage.categories.find((c) => c.id === "attachments")?.bytes).toBe(6);
    expect(Number.isNaN(Date.parse(usage.measuredAt))).toBe(false);
  });
});

describe("cleanStorage", () => {
  it("browser: removes only partitions of coworkers that no longer exist", async () => {
    const userData = join(root, "userData");
    const partitions = join(userData, "Partitions");
    await file(join(partitions, "sahkarmi-browser-bot-keep", "Cookies"));
    await file(join(partitions, "sahkarmi-browser-BOT-Upper", "Cookies"));
    await file(join(partitions, "sahkarmi-browser-bot-gone", "Cookies"), "1234567");
    await file(join(partitions, "sahkarmi-browser", "Cookies"));
    await file(join(partitions, "sahkarmi-profile-abcd1234", "Cookies"));
    await file(join(partitions, "other", "Cookies"));

    const result = await cleanStorage(storageContext(userData, ["bot-keep", "bot-upper"]), {
      category: "browser",
    });
    expect(result).toEqual({ removedItems: 1, bytes: 7, skipped: 0 });
    expect(readdirSync(partitions).sort()).toEqual(
      [
        "other",
        "sahkarmi-browser",
        "sahkarmi-browser-BOT-Upper",
        "sahkarmi-browser-bot-keep",
        "sahkarmi-profile-abcd1234",
      ].sort(),
    );
  });

  it("browser: removes nothing when the coworker list is empty", async () => {
    const userData = join(root, "userData");
    await file(join(userData, "Partitions", "sahkarmi-browser-bot-gone", "Cookies"));
    expect(await cleanStorage(storageContext(userData, []), { category: "browser" })).toEqual({
      removedItems: 0,
      bytes: 0,
      skipped: 0,
    });
    expect(existsSync(join(userData, "Partitions", "sahkarmi-browser-bot-gone"))).toBe(true);
  });

  it("accounts: removes sign-in folders no saved account uses", async () => {
    const userData = join(root, "userData");
    const homes = join(userData, "gemini-accounts");
    await file(join(homes, "acc-one", "creds.json"));
    await file(join(homes, "custom-home", "creds.json"));
    await file(join(homes, "orphan", "creds.json"), "123");
    await writeFile(
      join(userData, "gemini-accounts.json"),
      JSON.stringify({
        accounts: [{ id: "ACC-ONE" }, { id: "x", home: join(homes, "custom-home") }],
      }),
    );
    expect(await cleanStorage(storageContext(userData), { category: "accounts" })).toEqual({
      removedItems: 1,
      bytes: 3,
      skipped: 0,
    });
    expect(readdirSync(homes).sort()).toEqual(["acc-one", "custom-home"]);
  });

  it("accounts: removes nothing without a readable account list", async () => {
    const userData = join(root, "userData");
    await file(join(userData, "gemini-accounts", "orphan", "creds.json"));
    await writeFile(join(userData, "gemini-accounts.json"), "{ not json");
    expect(await cleanStorage(storageContext(userData), { category: "accounts" })).toEqual({
      removedItems: 0,
      bytes: 0,
      skipped: 0,
    });
    expect(existsSync(join(userData, "gemini-accounts", "orphan"))).toBe(true);
  });

  it("logs: removes rotated logs and keeps the current one", async () => {
    const userData = join(root, "userData");
    const logs = join(userData, "logs");
    await file(join(logs, "main.log"), "current");
    await file(join(logs, "main.log.1"), "12");
    await file(join(logs, "main.LOG.22"), "123");
    await file(join(logs, "main.log.old"), "x");
    expect(await cleanStorage(storageContext(userData), { category: "logs" })).toEqual({
      removedItems: 2,
      bytes: 5,
      skipped: 0,
    });
    expect(readdirSync(logs).sort()).toEqual(["main.log", "main.log.old"]);
  });

  it("runtimes: removes old downloaded tool versions and keeps the one in use", async () => {
    const temp = join(root, "temp");
    await mkdir(temp);
    vi.stubEnv("TEMP", temp);
    vi.stubEnv("TMP", temp);
    vi.stubEnv("TMPDIR", temp);
    const userData = join(root, "userData");
    const claude = join(userData, "runtime", "claude");
    await file(join(claude, "2.0.0", ".sahkarmi-started"));
    await file(join(claude, "1.0.0", "claude.exe"), "1234");
    await file(join(userData, "settings.json"), "{}");
    const result = await cleanStorage(storageContext(userData), { category: "runtimes" });
    expect(result.removedItems).toBe(1);
    expect(result.skipped).toBe(0);
    expect(result.bytes).toBe(4);
    expect(readdirSync(claude)).toEqual(["2.0.0"]);
    expect(existsSync(join(userData, "settings.json"))).toBe(true);
  });

  it("attachments: asks the mailbox for whole days, at least one", async () => {
    const remove = vi.fn(async () => ({ removed: 3, bytes: 900 }));
    const context = storageContext(join(root, "userData"), [], remove);
    expect(await cleanStorage(context, { category: "attachments", olderThanDays: 30 })).toEqual({
      removedItems: 3,
      bytes: 900,
      skipped: 0,
    });
    await cleanStorage(context, { category: "attachments", olderThanDays: 7.9 });
    await cleanStorage(context, { category: "attachments", olderThanDays: 0 });
    await cleanStorage(context, { category: "attachments", olderThanDays: -4 });
    expect(remove.mock.calls).toEqual([[30], [7], [1], [1]]);
  });
});
