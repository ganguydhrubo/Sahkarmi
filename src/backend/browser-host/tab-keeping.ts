import type { ClosedBrowserTab } from "../../shared/ipc";
import { readKept, writeProved } from "../json-file";
import { isRecord } from "../protocol";
import type { StoredBrowserTab } from "./types";

/**
 * Which tabs stay (A13 point 31: 1,154 tabs were saved for 31 coworkers, because nothing ever
 * closed one). Closing a tab never signs anyone out: sign-ins live in the coworker's browser, not
 * in its tabs. Every closed tab stays in "Recently closed" for 30 days.
 */

/** Tabs a coworker keeps once nothing protects them. */
export const KEEP_TABS = 5;
/** Tabs kept from a list saved before the last use was recorded (their age is unknown). */
export const KEEP_UNDATED_TABS = 3;
export const OLD_TAB_MS = 7 * 24 * 60 * 60_000;
export const CLOSED_TAB_DAYS = 30;
const MAX_CLOSED_TABS = 3_000;

export interface KeepableTab {
  id: string;
  lastUsed: number;
  /** The owner opened or typed in it, it waits for the owner, it is on screen or in use. */
  protected: boolean;
}

/**
 * The tabs of one coworker to close now that a task ended: those the task never touched (`since`;
 * null while the plan still has open steps), then the oldest ones over the limit.
 */
export function tabsToClose(tabs: readonly KeepableTab[], since: number | null): string[] {
  const loose = tabs
    .filter((tab) => !tab.protected)
    .sort((left, right) => right.lastUsed - left.lastUsed);
  return loose
    .filter((tab, index) => index >= KEEP_TABS || (since !== null && tab.lastUsed < since))
    .map((tab) => tab.id);
}

/** The saved tabs to bring back at start, and those that move to "Recently closed". */
export function tidySavedTabs(
  saved: readonly StoredBrowserTab[],
  now: number,
): { kept: StoredBrowserTab[]; closed: StoredBrowserTab[] } {
  const perOwner = new Map<string, StoredBrowserTab[]>();
  for (const tab of saved) {
    const owner = tab.ownerBotId ?? "";
    perOwner.set(owner, [...(perOwner.get(owner) ?? []), tab]);
  }
  const closing = new Set<string>();
  for (const tabs of perOwner.values()) {
    // Newest first; undated ones are in the order they were opened, older than any dated one.
    const order = tabs
      .map((tab, index) => ({ tab, used: tab.lastUsed ?? index - tabs.length }))
      .filter(({ tab }) => !tab.ownerOpened)
      .sort((left, right) => right.used - left.used);
    let kept = 0;
    for (const { tab } of order) {
      const dated = tab.lastUsed !== undefined;
      const old = dated && now - (tab.lastUsed ?? 0) > OLD_TAB_MS;
      if (old || kept >= (dated ? KEEP_TABS : KEEP_UNDATED_TABS)) closing.add(tab.id);
      else kept += 1;
    }
  }
  return {
    kept: saved.filter((tab) => !closing.has(tab.id)),
    closed: saved.filter((tab) => closing.has(tab.id)),
  };
}

function isClosedTab(value: unknown): value is ClosedBrowserTab {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.url === "string" &&
    /^https?:\/\//i.test(value.url) &&
    typeof value.title === "string" &&
    typeof value.closedAt === "number" &&
    (value.ownerBotId === null || typeof value.ownerBotId === "string") &&
    (value.ownerThreadId === null || typeof value.ownerThreadId === "string")
  );
}

/** "Recently closed": a file of its own, written only when tabs close. */
export class ClosedTabs {
  #tabs: ClosedBrowserTab[] = [];
  #tidied = 0;
  #loaded: Promise<void> | null = null;
  /** The file could not be read; nothing is written over it until it was. */
  #unread = false;
  #writes: Promise<unknown> = Promise.resolve();

  constructor(readonly path: string) {}

  load(): Promise<void> {
    this.#loaded ??= this.#read().catch(() => {
      this.#unread = true;
    });
    return this.#loaded;
  }

  async #read(): Promise<void> {
    const parsed = await readKept(this.path);
    this.#unread = false;
    if (!isRecord(parsed)) return;
    const stored = Array.isArray(parsed.tabs) ? parsed.tabs.filter(isClosedTab) : [];
    // Tabs closed while the file was being read stay first.
    this.#tabs = [...this.#tabs, ...stored];
    if (typeof parsed.tidied === "number") this.#tidied += parsed.tidied;
  }

  /** Newest first, of one coworker (null: the owner's own tabs). */
  list(botId: string | null, now = Date.now()): ClosedBrowserTab[] {
    const oldest = now - CLOSED_TAB_DAYS * 24 * 60 * 60_000;
    return this.#tabs.filter((tab) => tab.ownerBotId === botId && tab.closedAt >= oldest);
  }

  /** How many tabs the one clean-up moved here, until the owner has seen it. */
  get tidied(): number {
    return this.#tidied;
  }

  /** True when the list with these tabs is proved written. */
  async add(tabs: readonly ClosedBrowserTab[], tidied = false): Promise<boolean> {
    if (tabs.length === 0) return true;
    await this.load();
    const oldest = Date.now() - CLOSED_TAB_DAYS * 24 * 60 * 60_000;
    // The same page closed again and again is one entry.
    const pages = new Set(tabs.map((tab) => `${tab.ownerBotId}\n${tab.url}`));
    this.#tabs = [
      ...tabs,
      ...this.#tabs.filter(
        (tab) => tab.closedAt >= oldest && !pages.has(`${tab.ownerBotId}\n${tab.url}`),
      ),
    ].slice(0, MAX_CLOSED_TABS);
    if (tidied) this.#tidied += tabs.length;
    return this.#save();
  }

  /** Takes back tabs that stay open after all, because the list could not be written. */
  takeBack(tabs: readonly ClosedBrowserTab[], tidied = false): void {
    const ids = new Set(tabs.map((tab) => tab.id));
    this.#tabs = this.#tabs.filter((tab) => !ids.has(tab.id));
    if (tidied) this.#tidied = Math.max(0, this.#tidied - tabs.length);
  }

  async seen(): Promise<void> {
    await this.load();
    if (this.#tidied === 0) return;
    this.#tidied = 0;
    await this.#save();
  }

  async forgetBot(botId: string): Promise<void> {
    await this.load();
    const left = this.#tabs.filter((tab) => tab.ownerBotId !== botId);
    if (left.length === this.#tabs.length) return;
    this.#tabs = left;
    await this.#save();
  }

  #save(): Promise<boolean> {
    const write = this.#writes.then(async () => {
      if (this.#unread) await this.#read();
      const list = { version: 1, tidied: this.#tidied, tabs: this.#tabs };
      await writeProved(this.path, `${JSON.stringify(list)}\n`);
      return true;
    });
    const result = write.catch(() => false);
    this.#writes = result;
    return result;
  }
}
