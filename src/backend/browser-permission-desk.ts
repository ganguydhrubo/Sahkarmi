import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { BrowserPermissionAsk, BrowserPermissionKind } from "../shared/ipc";

/** What the owner said: once (this time only), always (this site from now on) or no. */
export type BrowserPermissionDecision = "once" | "always" | "block";

/** How long a question waits for the owner before it counts as "no". */
export const PERMISSION_ASK_MS = 90_000;

interface Pending {
  ask: BrowserPermissionAsk;
  resolve: (allowed: boolean) => void;
  timer: ReturnType<typeof setTimeout>;
  /** Other requests for the same site and kinds that arrived while this one waited. */
  joined: Array<(allowed: boolean) => void>;
}

interface StoredPermissions {
  version: 1;
  /** site origin -> kinds the owner always allows there */
  sites: Record<string, BrowserPermissionKind[]>;
}

/** The Chromium permission names a page may ask the owner for, by what the owner sees. */
export function permissionKinds(
  permission: string,
  mediaTypes: readonly string[] | undefined,
): BrowserPermissionKind[] {
  if (permission === "media") {
    const kinds: BrowserPermissionKind[] = [];
    if (!mediaTypes || mediaTypes.length === 0 || mediaTypes.includes("audio"))
      kinds.push("microphone");
    if (mediaTypes?.includes("video")) kinds.push("camera");
    return kinds;
  }
  if (permission === "display-capture") return ["screen"];
  if (permission === "notifications") return ["notifications"];
  return [];
}

/** The site part of an address (https://meet.google.com), or null for anything else. */
export function siteOf(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

/**
 * The owner's yes or no for a web page that wants the microphone, camera, screen or
 * notifications. Before, such a request was refused without a word unless the owner had taken
 * over the browser, so calls in WhatsApp Web, Meet or Zoom could not start. Now the owner is
 * asked; "always" is kept per site, so a coworker can later start a call there on its own.
 */
export class BrowserPermissionDesk {
  readonly #file: string;
  readonly #onChange: (asks: BrowserPermissionAsk[]) => void;
  readonly #pending = new Map<string, Pending>();
  #sites = new Map<string, Set<BrowserPermissionKind>>();
  #saving: Promise<void> = Promise.resolve();

  constructor(file: string, onChange: (asks: BrowserPermissionAsk[]) => void) {
    this.#file = file;
    this.#onChange = onChange;
  }

  async load(): Promise<void> {
    try {
      const raw = JSON.parse(await readFile(this.#file, "utf8")) as Partial<StoredPermissions>;
      const sites = raw && typeof raw.sites === "object" && raw.sites ? raw.sites : {};
      this.#sites = new Map(
        Object.entries(sites).flatMap(([site, kinds]) =>
          siteOf(site) && Array.isArray(kinds)
            ? [[site, new Set(kinds.filter(isKind))] as const]
            : [],
        ),
      );
    } catch {
      this.#sites = new Map();
    }
  }

  /** True when the owner said "always" for every one of these kinds on this site. */
  allowedAlways(site: string | null, kinds: readonly BrowserPermissionKind[]): boolean {
    if (!site || kinds.length === 0) return false;
    const allowed = this.#sites.get(site);
    return !!allowed && kinds.every((kind) => allowed.has(kind));
  }

  /** Asks the owner (or answers at once from "always"); resolves true to allow. */
  ask(input: {
    site: string | null;
    kinds: BrowserPermissionKind[];
    coworkerName?: string | null;
  }): Promise<boolean> {
    const { site, kinds } = input;
    if (!site || kinds.length === 0) return Promise.resolve(false);
    if (this.allowedAlways(site, kinds)) return Promise.resolve(true);
    const key = `${site}|${[...kinds].sort().join(",")}`;
    for (const pending of this.#pending.values()) {
      if (`${pending.ask.site}|${[...pending.ask.kinds].sort().join(",")}` === key) {
        return new Promise((resolve) => pending.joined.push(resolve));
      }
    }
    return new Promise((resolve) => {
      const ask: BrowserPermissionAsk = {
        id: randomUUID(),
        site,
        kinds,
        coworkerName: input.coworkerName ?? null,
        askedAt: new Date().toISOString(),
      };
      const timer = setTimeout(() => this.answer(ask.id, "block"), PERMISSION_ASK_MS);
      timer.unref?.();
      this.#pending.set(ask.id, { ask, resolve, timer, joined: [] });
      this.#onChange(this.list());
    });
  }

  answer(id: string, decision: BrowserPermissionDecision): void {
    const pending = this.#pending.get(id);
    if (!pending) return;
    this.#pending.delete(id);
    clearTimeout(pending.timer);
    const allowed = decision !== "block";
    if (decision === "always") {
      const kinds = this.#sites.get(pending.ask.site) ?? new Set<BrowserPermissionKind>();
      for (const kind of pending.ask.kinds) kinds.add(kind);
      this.#sites.set(pending.ask.site, kinds);
      void this.#save();
    }
    pending.resolve(allowed);
    for (const resolve of pending.joined) resolve(allowed);
    if (decision === "always") {
      // Other questions from this site that "always" now covers need no answer of their own.
      for (const [otherId, other] of [...this.#pending]) {
        if (!this.allowedAlways(other.ask.site, other.ask.kinds)) continue;
        this.#pending.delete(otherId);
        clearTimeout(other.timer);
        other.resolve(true);
        for (const resolve of other.joined) resolve(true);
      }
    }
    this.#onChange(this.list());
  }

  list(): BrowserPermissionAsk[] {
    return [...this.#pending.values()].map((pending) => pending.ask);
  }

  /** Forgets every "always" for a site (Settings may offer it later). */
  forget(site: string): void {
    if (this.#sites.delete(site)) void this.#save();
  }

  /** Resolves once every change so far is on disk (saving runs in the background). */
  saved(): Promise<void> {
    return this.#saving;
  }

  /** Answers everything still waiting with "no" (the app is closing). */
  dispose(): void {
    for (const id of [...this.#pending.keys()]) this.answer(id, "block");
  }

  #save(): Promise<void> {
    const body: StoredPermissions = {
      version: 1,
      sites: Object.fromEntries([...this.#sites].map(([site, kinds]) => [site, [...kinds]])),
    };
    this.#saving = this.#saving
      .catch(() => undefined)
      .then(async () => {
        await mkdir(dirname(this.#file), { recursive: true });
        const temp = `${this.#file}.tmp`;
        await writeFile(temp, JSON.stringify(body, null, 2), "utf8");
        await rename(temp, this.#file);
      })
      .catch(() => undefined);
    return this.#saving;
  }
}

function isKind(value: unknown): value is BrowserPermissionKind {
  return (
    value === "microphone" || value === "camera" || value === "screen" || value === "notifications"
  );
}
