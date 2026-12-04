import { readFile } from "node:fs/promises";
import { isRecord } from "./protocol";

/** The address as it may be saved for restored tabs: normalised, with any login removed. */
export function persistentBrowserUrl(value: string): string {
  const address = new URL(value);
  address.username = "";
  address.password = "";
  return address.toString();
}

const WEB_ADDRESS = /https?:\/\/\S+/;

/**
 * Lists the web pages each coworker has used, read from the permission audit log
 * (`permission-audit.json`). Best effort: any failure gives an empty list.
 */
export async function browserPagesFromAudit(
  auditPath: string,
): Promise<Array<{ botId: string; url: string }>> {
  try {
    const stored: unknown = JSON.parse(await readFile(auditPath, "utf8"));
    const entries = isRecord(stored) ? (stored.entries ?? []) : [];
    if (!Array.isArray(entries)) return [];
    const pages: Array<{ botId: string; url: string }> = [];
    for (const entry of entries) {
      if (!isRecord(entry)) continue;
      const { botId, action } = entry;
      if (typeof botId !== "string" || typeof action !== "string") continue;
      const found = WEB_ADDRESS.exec(action);
      if (found) pages.push({ botId, url: found[0] });
    }
    return pages;
  } catch {
    return [];
  }
}
