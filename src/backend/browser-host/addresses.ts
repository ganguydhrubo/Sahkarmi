import { readFile } from "node:fs/promises";
import { persistentBrowserUrl } from "../browser-state";
import { isRecord } from "../protocol";
import type { StoredBrowserState, StoredBrowserTab } from "./types";

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** What a coworker or the owner typed, as a full http(s) address; anything else is refused. */
export function normalizeBrowserUrl(input: string): string {
  const typed = input.trim();
  if (!typed) throw new Error("A browser URL is required.");
  const address = new URL(HAS_SCHEME.test(typed) ? typed : `https://${typed}`);
  if (address.protocol !== "http:" && address.protocol !== "https:") {
    throw new Error("Only HTTP(S) browser URLs are allowed.");
  }
  return address.toString();
}

/** Every page load asks for a fresh copy, so a coworker never reads a cached page. */
export function browserLoadOptions(): { extraHeaders: string } {
  return { extraHeaders: "Cache-Control: no-cache\nPragma: no-cache" };
}

export function isPersistableBrowserUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** Where a page may go: the web, or an empty page. */
export function isAllowedMainUrl(value: string): boolean {
  return value === "about:blank" || isPersistableBrowserUrl(value);
}

function emptyState(): StoredBrowserState {
  return { version: 1, activeTabId: null, tabs: [] };
}

function isMissingFile(error: unknown): boolean {
  return isRecord(error) && error.code === "ENOENT";
}

function isStoredTab(value: unknown): value is StoredBrowserTab {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.url === "string" &&
    isPersistableBrowserUrl(value.url) &&
    (value.ownerThreadId === null || typeof value.ownerThreadId === "string") &&
    (value.ownerBotId === null || typeof value.ownerBotId === "string")
  );
}

/** The saved tabs; a missing or unreadable file is an empty list, other read errors are thrown. */
export async function readBrowserState(path: string): Promise<StoredBrowserState> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (isMissingFile(error) || error instanceof SyntaxError) return emptyState();
    throw error;
  }
  if (!isRecord(parsed) || parsed.version !== 1) return emptyState();
  const seen = new Set<string>();
  const tabs: StoredBrowserTab[] = [];
  for (const entry of Array.isArray(parsed.tabs) ? parsed.tabs : []) {
    if (!isStoredTab(entry) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    tabs.push({
      id: entry.id,
      url: persistentBrowserUrl(entry.url),
      ownerThreadId: entry.ownerThreadId,
      ownerBotId: entry.ownerBotId,
      ...(typeof entry.lastUsed === "number" ? { lastUsed: entry.lastUsed } : {}),
      ...(typeof entry.title === "string" && entry.title ? { title: entry.title } : {}),
      ...(entry.ownerOpened === true ? { ownerOpened: true } : {}),
    });
  }
  return {
    version: 1,
    activeTabId: typeof parsed.activeTabId === "string" ? parsed.activeTabId : null,
    tabs,
  };
}
