import { isRecord } from "./protocol";

/**
 * ACP's session/prompt answer may carry the turn's token counts (`usage`: inputTokens,
 * outputTokens, totalTokens, thoughtTokens, cachedReadTokens, cachedWriteTokens). OpenCode
 * 1.19 sends them; agents that do not are simply not counted. Only numbers the agent sent are
 * used, never estimates.
 */
export interface AcpTurnTokens {
  total: number;
  input: number | null;
  output: number | null;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null;
}

export function acpTurnTokens(result: unknown): AcpTurnTokens | null {
  const usage = isRecord(result) && isRecord(result.usage) ? result.usage : null;
  const total = count(usage?.totalTokens);
  if (!usage || total === null) return null;
  return { total, input: count(usage.inputTokens), output: count(usage.outputTokens) };
}

/** The own-AI connection a model id belongs to: "opencode:sahkarmi-ab12cd34/llama3" → "sahkarmi-ab12cd34". */
export function ownAiProviderOf(model: string | null | undefined): string | null {
  return model?.match(/^opencode:(sahkarmi-[a-z0-9]{1,8})\//)?.[1] ?? null;
}
