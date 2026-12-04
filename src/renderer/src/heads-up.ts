import type { DiskFree, ProviderUsageSummary } from "../../shared/ipc";

/**
 * Heads-up on Home: a problem the owner can still avoid, in one line, with the one thing to
 * do about it. Built only from what this PC already knows (free disk space, the AI limits
 * already read, Windows' device list). No AI call, nothing sent anywhere.
 */
export type HeadsUpKind = "disk" | "limit" | "device";

export interface HeadsUpItem {
  /** Stable for one cause, so "Hide for today" hides this cause only. */
  id: string;
  kind: HeadsUpKind;
  level: "warning" | "critical";
  /** Values for the text: {free}, {name}, {percent}, {count}. */
  values: Record<string, string>;
}

export interface HeadsUpSignals {
  disk: DiskFree | null;
  providers: ReadonlyArray<Pick<ProviderUsageSummary, "provider" | "limits">>;
  /** Names of devices Windows reports as not working. */
  deviceProblems: readonly string[];
}

const GB = 1024 ** 3;
const AI_NAMES: Record<string, string> = {
  codex: "ChatGPT",
  claude: "Claude",
  antigravity: "Gemini",
  opencode: "OpenCode",
};

/** At most two, the most serious first: a short list gets read, a long one gets ignored. */
export function headsUpItems(
  signals: HeadsUpSignals,
  hidden: ReadonlySet<string> = new Set(),
): HeadsUpItem[] {
  const items: HeadsUpItem[] = [];
  const disk = signals.disk;
  if (disk && disk.totalBytes > 0 && Number.isFinite(disk.freeBytes)) {
    const freeGb = disk.freeBytes / GB;
    const critical = freeGb < 2;
    if (critical || freeGb < 5 || disk.freeBytes / disk.totalBytes < 0.03) {
      items.push({
        id: "disk",
        kind: "disk",
        level: critical ? "critical" : "warning",
        values: { free: freeGb < 10 ? freeGb.toFixed(1) : String(Math.round(freeGb)) },
      });
    }
  }
  let worst: { provider: string; percent: number; limited: boolean } | null = null;
  for (const provider of signals.providers) {
    for (const limit of provider.limits) {
      const limited = limit.status === "limited";
      const percent = limited ? 100 : (limit.usedPercent ?? 0);
      if (!limited && percent < 85) continue;
      if (!worst || percent > worst.percent) {
        worst = { provider: provider.provider, percent, limited };
      }
    }
  }
  if (worst) {
    items.push({
      id: `limit:${worst.provider}`,
      kind: "limit",
      level: worst.limited || worst.percent >= 95 ? "critical" : "warning",
      values: {
        name: AI_NAMES[worst.provider] ?? worst.provider,
        percent: String(Math.min(100, Math.round(worst.percent))),
      },
    });
  }
  if (signals.deviceProblems.length > 0) {
    items.push({
      id: `device:${signals.deviceProblems.length}`,
      kind: "device",
      level: "warning",
      values: {
        count: String(signals.deviceProblems.length),
        name: signals.deviceProblems[0].slice(0, 60),
      },
    });
  }
  return items
    .filter((item) => !hidden.has(item.id))
    .sort((a, b) => Number(b.level === "critical") - Number(a.level === "critical"))
    .slice(0, 2);
}

const HIDDEN_KEY = "sahkarmi:heads-up-hidden";

/** What the owner hid today (a new day shows a still-open problem again). */
export function hiddenToday(today: string, storage: Pick<Storage, "getItem"> | null): Set<string> {
  try {
    const saved = JSON.parse(storage?.getItem(HIDDEN_KEY) ?? "null") as unknown;
    if (
      typeof saved === "object" &&
      saved !== null &&
      (saved as { day?: unknown }).day === today &&
      Array.isArray((saved as { ids?: unknown }).ids)
    ) {
      return new Set((saved as { ids: unknown[] }).ids.filter((id) => typeof id === "string"));
    }
  } catch {
    // An unreadable note only means nothing is hidden.
  }
  return new Set();
}

export function hideToday(
  id: string,
  today: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): Set<string> {
  const ids = hiddenToday(today, storage);
  ids.add(id);
  try {
    storage?.setItem(HIDDEN_KEY, JSON.stringify({ day: today, ids: [...ids] }));
  } catch {
    // Hidden for this visit only.
  }
  return ids;
}
