import { fileURLToPath } from "node:url";
import type {
  AccountUsage,
  AccountUsageLimit,
  AccountUsageWindow,
  AgentProviderStatus,
  BotSummary,
} from "../../shared/ipc";
import { PROVIDER_LABELS, providerForModel } from "../../shared/ipc";
import type { AgentProvider } from "../agent-client";
import { AppServerError } from "../app-server-client";
import { CodexCliError } from "../cli";
import {
  type AccountRateLimitResult,
  type AccountRateLimitsReadResult,
  type AccountRateLimitWindowResult,
  type DynamicToolCallParams,
  isRecord,
} from "../protocol";

/** A finite number, or null for anything else. */
export function finiteNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function usageWindow(
  window: AccountRateLimitWindowResult | null | undefined,
): AccountUsageWindow | null {
  const used = finiteNumberOrNull(window?.usedPercent);
  if (used === null) return null;
  return {
    usedPercent: Math.min(100, Math.max(0, used)),
    windowDurationMins: finiteNumberOrNull(window?.windowDurationMins),
    resetsAt: finiteNumberOrNull(window?.resetsAt),
  };
}

function usageLimit(key: string, limit: AccountRateLimitResult): AccountUsageLimit {
  return {
    id: limit.limitId || key,
    primary: usageWindow(limit.primary),
    secondary: usageWindow(limit.secondary),
  };
}

/** Codex's `account/rateLimits/read` answer as the app's usage shape. */
export function normalizeAccountUsage(result: AccountRateLimitsReadResult): AccountUsage {
  const byId = Object.entries(result.rateLimitsByLimitId ?? {}).filter(
    (entry): entry is [string, AccountRateLimitResult] => Boolean(entry[1]),
  );
  if (byId.length > 0) {
    return { limits: byId.map(([key, limit]) => usageLimit(key, limit)) };
  }
  const single = result.rateLimits;
  return { limits: single ? [usageLimit(single.limitId || "codex", single)] : [] };
}

/** Codex's note that skill descriptions were trimmed: nothing the owner can act on. */
export function isNonActionableCodexWarning(text: string): boolean {
  return (
    text.startsWith("Skill descriptions were shortened to fit") ||
    // A setting another Codex version wrote; Codex goes on without it (A13 point 22).
    /^Codex is ignoring \d+ unrecognized configuration settings?/.test(text)
  );
}

/** Codex refuses to use an archived thread until it is unarchived. */
export function isArchivedThreadError(error: unknown): boolean {
  return error instanceof AppServerError && /\bis archived\b/i.test(error.message);
}

/** The AI's program no longer holds a chat Sahkarmi had opened in it (closed or restarted). */
export function isLostSessionError(error: unknown): boolean {
  return error instanceof Error && /^Unknown .+ session: /.test(error.message);
}

/** The shape of an `item/tool/call` request's params. */
export function isDynamicToolCall(value: unknown): value is DynamicToolCallParams {
  return (
    isRecord(value) &&
    typeof value.threadId === "string" &&
    typeof value.turnId === "string" &&
    typeof value.callId === "string" &&
    typeof value.tool === "string" &&
    (typeof value.namespace === "string" || value.namespace === null) &&
    "arguments" in value
  );
}

export function providerForBot(bot: Pick<BotSummary, "model">): AgentProvider {
  return providerForModel(bot.model);
}

export function providerLabel(provider: AgentProvider): string {
  return PROVIDER_LABELS[provider];
}

/** Puts one provider's row in the list (replacing its old row in place). */
export function setProviderStatus(
  statuses: AgentProviderStatus[],
  id: AgentProvider,
  patch: Omit<AgentProviderStatus, "id">,
): void {
  const row: AgentProviderStatus = { id, ...patch };
  const index = statuses.findIndex((status) => status.id === id);
  if (index >= 0) statuses[index] = row;
  else statuses.push(row);
}

/** setProviderStatus on a copy; the given list is left alone. */
export function updateProviderStatus(
  statuses: AgentProviderStatus[] | undefined,
  id: AgentProvider,
  patch: Omit<AgentProviderStatus, "id">,
): AgentProviderStatus[] {
  const copy = structuredClone(statuses ?? []);
  setProviderStatus(copy, id, patch);
  return copy;
}

/** The provider row for a start that failed. */
export function providerFailureStatus(
  error: unknown,
  version: string | null | undefined,
): Omit<AgentProviderStatus, "id"> {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof CodexCliError && error.code === "missing") {
    return { state: "not-installed", version: null, message };
  }
  if (error instanceof CodexCliError && error.code === "outdated") {
    return { state: "outdated", version: version ?? null, message };
  }
  return { state: "error", version: version ?? null, message };
}

/** The client's own timeout for one request. */
export function isRequestTimeout(error: unknown, method: string): boolean {
  return error instanceof Error && error.message === `Codex request timed out: ${method}`;
}

/** What a Sahkarmi tool call answers the model. */
export interface ToolAnswer {
  success: boolean;
  contentItems: Array<{ type: "inputText"; text: string }>;
}

export function toolAnswer(success: boolean, text: string): ToolAnswer {
  return { success, contentItems: [{ type: "inputText", text }] };
}

export function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/**
 * A file path as an AI sent it, made into one this computer opens. Gemini turns file:///C:/x
 * into /C:/x, which Windows refuses (A13 point 19: 13 times in four days, files in
 * Shared/Transfers). A file:// address is read as one; anything else is left as it came.
 */
export function agentPath(path: string, platform: NodeJS.Platform = process.platform): string {
  const trimmed = path.trim();
  if (/^file:\/\//i.test(trimmed)) {
    try {
      return fileURLToPath(trimmed, { windows: platform === "win32" });
    } catch {
      return trimmed;
    }
  }
  if (platform === "win32" && /^[\\/][A-Za-z]:[\\/]/.test(trimmed)) return trimmed.slice(1);
  return trimmed;
}
