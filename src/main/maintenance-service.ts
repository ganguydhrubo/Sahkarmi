import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { arch, release, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { app, type BrowserWindow, dialog, type SaveDialogOptions } from "electron";
import type { AgentService } from "../backend/agent-service";
import type { CoworkerBrowser } from "../backend/browser-host";
import type { MailboxStore } from "../backend/mailbox-store";
import type {
  BotSummary,
  ExportResult,
  StorageCleanInput,
  StorageCleanResult,
  StorageUsage,
} from "../shared/ipc";
import { cleanUpRuntimes } from "./runtime-cleanup";
import {
  removeOldLogs,
  removeOrphanGeminiHomes,
  removeOrphanPartitions,
  storageUsage,
} from "./storage-cleanup";
import type { UpdateService } from "./update-service";

const runFile = promisify(execFile);

const BACKUP_FOLDER_NAME = "Sahkarmi Backup";
const PRIVATE_DIR_MODE = 0o700;
const PRIVATE_FILE_MODE = 0o600;

const DELIVERY_STATUSES = [
  "queued",
  "starting",
  "running",
  "completed",
  "failed",
  "interrupted",
  "cancelled",
] as const;

const PRIVACY_NOTE =
  "Contains no conversations, URLs, email addresses, tokens, file contents, file paths, or raw error messages.";

export interface DataExportContext {
  service: Pick<AgentService, "listBots" | "readConversation" | "listQueue">;
  mailbox: Pick<MailboxStore, "listExportAttachments">;
  parentWindow: BrowserWindow | null;
}

export interface DiagnosticsExportContext {
  service: Pick<AgentService, "getStatus" | "listBots" | "listQueue">;
  browser: Pick<CoworkerBrowser, "listTabs" | "getControlState">;
  updater: Pick<UpdateService, "getStatus">;
  parentWindow: BrowserWindow | null;
}

export interface StorageContext {
  userData: string;
  transfersRoot: string;
  moreTransfers?: () => string[];
  botIds: () => string[];
  mailbox: Pick<MailboxStore, "removeAttachmentsOlderThan">;
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

async function askForDestination(
  parentWindow: BrowserWindow | null,
  options: SaveDialogOptions,
): Promise<string | null> {
  const answer = parentWindow
    ? await dialog.showSaveDialog(parentWindow, options)
    : await dialog.showSaveDialog(options);
  if (answer.canceled || !answer.filePath) return null;
  return answer.filePath;
}

function prettyJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function backupProfile(bot: BotSummary) {
  return {
    id: bot.id,
    workspaceId: bot.workspaceId,
    name: bot.name,
    role: bot.role,
    description: bot.description,
    notifications: bot.notifications,
    model: bot.model,
    reasoningEffort: bot.reasoningEffort,
    threadId: bot.threadId,
    preview: bot.preview,
    updatedAt: bot.updatedAt,
    avatarShape: bot.avatarShape,
    avatarColor: bot.avatarColor,
  };
}

function psLiteral(path: string): string {
  return `'${path.replaceAll("'", "''")}'`;
}

async function zipFolder(folder: string, target: string): Promise<void> {
  if (process.platform === "win32") {
    await runFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Compress-Archive -LiteralPath ${psLiteral(folder)} -DestinationPath ${psLiteral(target)} -Force`,
      ],
      { windowsHide: true },
    );
    return;
  }
  await runFile("/usr/bin/ditto", ["-c", "-k", "--keepParent", folder, target]);
}

/** Windows has no answer for Documents when the folder was moved or its drive is gone. */
function saveFolder(): string {
  for (const name of ["documents", "home"] as const) {
    try {
      return app.getPath(name);
    } catch {
      // The next one; without any, the save window opens where it last was.
    }
  }
  return "";
}

export async function exportSahkarmiData(context: DataExportContext): Promise<ExportResult> {
  const destination = await askForDestination(context.parentWindow, {
    defaultPath: join(saveFolder(), `Sahkarmi-backup-${todayStamp()}.zip`),
    filters: [{ name: "ZIP archive", extensions: ["zip"] }],
    showsTagField: false,
  });
  if (!destination) return { saved: false };

  let workFolder: string | null = null;
  const candidate = `${destination}.${randomUUID()}.tmp.zip`;
  try {
    workFolder = await mkdtemp(join(tmpdir(), "sahkarmi-export-"));
    const backupRoot = join(workFolder, BACKUP_FOLDER_NAME);
    await mkdir(backupRoot, { mode: PRIVATE_DIR_MODE });

    const bots = context.service.listBots();
    const [conversations, queues, attachments] = await Promise.all([
      Promise.all(bots.map((bot) => context.service.readConversation(bot.id))),
      Promise.all(bots.map((bot) => context.service.listQueue(bot.id))),
      context.mailbox.listExportAttachments(),
    ]);

    const manifest = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      application: { name: "Sahkarmi", version: app.getVersion() },
      scope: {
        includes: ["agent profiles", "conversation snapshots", "queues", "attachments"],
        excludes: ["Codex credentials", "browser cookies", "agent workspace files"],
      },
      bots: bots.map(backupProfile),
      conversations,
      queues,
    };
    await writeFile(join(backupRoot, "sahkarmi-data.json"), prettyJson(manifest), {
      encoding: "utf8",
      mode: PRIVATE_FILE_MODE,
    });

    for (const attachment of attachments) {
      const target = join(backupRoot, attachment.relativePath);
      await mkdir(dirname(target), { recursive: true, mode: PRIVATE_DIR_MODE });
      await copyFile(attachment.sourcePath, target);
    }

    await zipFolder(backupRoot, candidate);
    await rename(candidate, destination);
    return { saved: true };
  } finally {
    if (workFolder) await rm(workFolder, { recursive: true, force: true });
    await rm(candidate, { force: true });
  }
}

export async function exportDiagnostics(context: DiagnosticsExportContext): Promise<ExportResult> {
  const destination = await askForDestination(context.parentWindow, {
    defaultPath: join(saveFolder(), `Sahkarmi-diagnostics-${todayStamp()}.json`),
    filters: [{ name: "JSON document", extensions: ["json"] }],
    showsTagField: false,
  });
  if (!destination) return { saved: false };

  const status = context.service.getStatus();
  const bots = context.service.listBots();
  const queues = bots.map((bot) => {
    const snapshot = context.service.listQueue(bot.id);
    const deliveries: Record<string, number> = {};
    for (const name of DELIVERY_STATUSES) deliveries[name] = 0;
    for (const delivery of snapshot.deliveries) {
      if (Object.hasOwn(deliveries, delivery.status)) {
        deliveries[delivery.status] = (deliveries[delivery.status] ?? 0) + 1;
      }
    }
    return { botId: bot.id, paused: snapshot.paused, deliveries };
  });
  const update = context.updater.getStatus();

  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    application: {
      version: app.getVersion(),
      packaged: app.isPackaged,
      platform: process.platform,
      architecture: arch(),
      osRelease: release(),
      electron: process.versions.electron,
      chromium: process.versions.chrome,
      node: process.versions.node,
    },
    agent: {
      phase: status.phase,
      cliVersion: status.cliVersion,
      authentication: status.auth.kind,
      capabilities: status.capabilities,
      fullAccess: status.fullAccess,
      botCount: bots.length,
      queues,
    },
    browser: {
      tabCount: context.browser.listTabs().length,
      activeControlCount: context.browser.getControlState().sessions.length,
    },
    update: {
      phase: update.phase,
      currentVersion: update.currentVersion,
      availableVersion: update.availableVersion,
      progress: update.progress,
      checkedAt: update.checkedAt,
    },
    privacy: PRIVACY_NOTE,
  };

  await writeFile(destination, prettyJson(report), { encoding: "utf8", mode: PRIVATE_FILE_MODE });
  return { saved: true };
}

export function readStorageUsage(context: StorageContext): Promise<StorageUsage> {
  return storageUsage(context);
}

function fromRemoval(result: {
  removed: string[];
  failed: string[];
  bytes?: number;
}): StorageCleanResult {
  return {
    removedItems: result.removed.length,
    bytes: result.bytes ?? 0,
    skipped: result.failed.length,
  };
}

export async function cleanStorage(
  context: StorageContext,
  input: StorageCleanInput,
): Promise<StorageCleanResult> {
  switch (input.category) {
    case "browser":
      return fromRemoval(await removeOrphanPartitions(context.userData, context.botIds()));
    case "accounts":
      return fromRemoval(await removeOrphanGeminiHomes(context.userData));
    case "logs":
      return fromRemoval(await removeOldLogs(context.userData));
    case "runtimes":
      return fromRemoval(await cleanUpRuntimes(context.userData));
    case "attachments": {
      const days = Math.max(1, Math.floor(input.olderThanDays));
      const outcome = await context.mailbox.removeAttachmentsOlderThan(days);
      return { removedItems: outcome.removed, bytes: outcome.bytes, skipped: 0 };
    }
  }
}
