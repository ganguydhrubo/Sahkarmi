import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { access, copyFile, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import {
  actOn,
  cleanMore,
  localDay,
  type MemoryAct,
  type MemoryMore,
  type MemoryUser,
  type MemoryVersion,
  mayUse,
  memoryCategory,
  mergeMemory,
  scopeOf,
  wordsOn,
} from "../shared/agent-memory";
import type { AgentMemory, AgentMemoryCategory } from "../shared/ipc";
import { readDate } from "./business/values";
import { JsonFile } from "./json-file";
import { contentTerms, matchFromTerms, passesGroundingFloor } from "./knowledge/knowledge-search";
import {
  cleanTags,
  MemoryDb,
  type MemoryRow,
  normalizeKey,
  type RecallMessage,
} from "./memory/memory-db";
import { isRecord } from "./protocol";

/**
 * Team memory ("Smriti"): facts, decisions and owner preferences coworkers save with
 * sahkarmi.save_memory, scoped to one workspace (Shop A's notes never reach Shop B).
 *
 * Memories live in SQLite (`memory/memory.sqlite`, FTS5 search, one memory per key). The first
 * start after the update moves the old `smriti-memory.json` in: every entry goes to the
 * workspace of the coworker that wrote it (or the active workspace when that is unknown) and
 * the JSON is kept beside it as `smriti-memory.json.bak`.
 *
 * If SQLite cannot open, the JSON file is used as before, written atomically (temp file and
 * rename). A JSON file that cannot be parsed is never overwritten: a copy is kept and memory
 * stays read-only until the owner looks at it.
 */

const MEMORY_FILE_NAME = "smriti-memory.json";
const MEMORY_DB_FOLDER = "memory";
const MEMORY_DB_FILE = "memory.sqlite";
/** Memories added to a message unasked, and their total size. */
export const AUTO_MEMORY_LIMIT = 3;
export const AUTO_MEMORY_CHARS = 1_500;
export const MEMORY_PAGE_MAX = 50;
/** While the old file stands in for the database, the database is tried again this often. */
export const OPEN_AGAIN_MS = 30_000;

export interface MemoryStoreOptions {
  /** The workspace a coworker belongs to (for the one-time move from JSON). */
  workspaceOfBot?: (botId: string) => string | undefined;
  /** The workspace shown in the window (owner of memories with no known author). */
  activeWorkspace?: () => string | undefined;
  log?: (level: "warn" | "error", line: string) => void;
  /** false: never open SQLite (tests of the JSON fallback). */
  sqlite?: boolean;
  /** A memory was forgotten: whoever still holds it lets it go now. */
  onForget?: (id: string) => void;
  now?: () => Date;
}

export interface MemoryEntry {
  workspaceId: string;
  key: string;
  content: string;
  category?: AgentMemoryCategory;
  tags?: string[];
  authorBotId?: string;
  id?: string;
  more?: MemoryMore;
  /** Saved by the owner's own hand on the Memory screen. */
  owner?: boolean;
}

export interface MemoryPage {
  memories: AgentMemory[];
  total: number;
  offset: number;
}

export type RecallHit = RecallMessage;

interface MemoryBackend {
  readonly kind: "sqlite" | "json";
  list(
    workspaceId: string,
    category: string | undefined,
    limit: number,
    offset: number,
  ): MemoryPage;
  search(
    workspaceId: string,
    query: string,
    category: string | undefined,
    limit: number,
  ): AgentMemory[];
  relevant(workspaceId: string, text: string, limit: number): AgentMemory[];
  get(id: string): AgentMemory | null;
  /** Finds by id, else by key and reach in the workspace, and stores what `merge` makes of it. */
  save(
    entry: MemoryEntry,
    merge: (before: AgentMemory | null) => AgentMemory,
  ): Promise<AgentMemory>;
  delete(id: string, workspaceId: string | undefined): Promise<boolean>;
  recordMessages(messages: RecallMessage[]): void;
  recall(botIds: string[], words: string[], limit: number): RecallMessage[] | null;
  close(): void;
}

export class AgentMemoryStore {
  readonly #userDataPath: string;
  readonly #options: MemoryStoreOptions;
  #backend: MemoryBackend | null = null;
  #opening: Promise<MemoryBackend> | null = null;

  constructor(userDataPath: string, options: MemoryStoreOptions = {}) {
    this.#userDataPath = userDataPath;
    this.#options = options;
  }

  async initialize(): Promise<void> {
    await this.#ready();
  }

  /** "sqlite", or "json" when SQLite could not open (memory still works, scoped and atomic). */
  async kind(): Promise<"sqlite" | "json"> {
    return (await this.#ready()).kind;
  }

  /** One page of a workspace's memories, newest first. */
  async list(
    workspaceId: string,
    options: { category?: string; limit?: number; offset?: number; who?: MemoryUser } = {},
  ): Promise<MemoryPage> {
    const limit = clamp(options.limit ?? 20, 1, 500);
    const offset = Math.max(0, Math.floor(options.offset ?? 0));
    const backend = await this.#ready();
    const { who } = options;
    if (!who) return backend.list(workspaceId, options.category, limit, offset);
    const usable = all(backend, workspaceId, options.category).filter((one) => mayUse(one, who));
    return { memories: usable.slice(offset, offset + limit), total: usable.length, offset };
  }

  /** Every memory of a workspace, for the owner's export and for finding rules that disagree. */
  async everything(workspaceId: string): Promise<AgentMemory[]> {
    return all(await this.#ready(), workspaceId);
  }

  /** Word search (every form of a word matches), best first; an empty query lists the newest. */
  async search(
    workspaceId: string,
    query: string,
    options: { category?: string; limit?: number; who?: MemoryUser } = {},
  ): Promise<AgentMemory[]> {
    const backend = await this.#ready();
    const limit = clamp(options.limit ?? 20, 1, 100);
    const { who } = options;
    if (!query.trim()) {
      return (await this.list(workspaceId, { category: options.category, limit, who })).memories;
    }
    if (!who) return backend.search(workspaceId, query, options.category, limit);
    return backend
      .search(workspaceId, query, options.category, 200)
      .filter((one) => mayUse(one, who))
      .slice(0, limit);
  }

  /**
   * The memories worth adding to a message: at most three, within 1,500 characters, and only
   * ones that share enough real words with it (small talk brings none).
   */
  async relevant(
    workspaceId: string,
    text: string,
    who: Omit<MemoryUser, "about"> = {},
  ): Promise<AgentMemory[]> {
    const days = daysIn(text, this.#now());
    const found = (await this.#ready()).relevant(workspaceId, text, 100).flatMap((one) => {
      if (!mayUse(one, { ...who, about: text })) return [];
      const said = wordsOn(one, days);
      // Ended before the day in question: it is history, not advice.
      return said.length ? [{ ...one, content: withPeriods(one, said) }] : [];
    });
    const picked: AgentMemory[] = [];
    let used = 0;
    for (const memory of found) {
      const size = memory.key.length + memory.content.length;
      if (used + size > AUTO_MEMORY_CHARS) {
        if (picked.length > 0) break;
        // One long memory alone is cut to fit.
        picked.push({
          ...memory,
          content: `${memory.content.slice(0, Math.max(0, AUTO_MEMORY_CHARS - memory.key.length - 1))}…`,
        });
        break;
      }
      picked.push(memory);
      used += size;
      if (picked.length >= AUTO_MEMORY_LIMIT) break;
    }
    return picked;
  }

  /** Saves by id (the owner editing) or by key in the workspace (no duplicates). */
  async save(entry: MemoryEntry): Promise<AgentMemory> {
    const key = entry.key.trim().replace(/\s+/g, " ").slice(0, 120);
    const content = entry.content.trim().slice(0, 8_000);
    if (!key || !content) throw new Error("A memory needs a key and content.");
    if (!entry.workspaceId) throw new Error("A memory belongs to a workspace.");
    const more = entry.more ? cleanMore(entry.more) : undefined;
    // What a coworker says can never confirm, pin, or carry a history of its own.
    const given = more && {
      ...more,
      confirmedAt: undefined,
      waiting: undefined,
      versions: undefined,
      pinned: undefined,
      off: undefined,
    };
    const fresh = {
      id: entry.id ?? randomUUID(),
      workspaceId: entry.workspaceId,
      now: this.#now().toISOString(),
    };
    return (await this.#ready()).save({ ...entry, key, content, more }, (before) =>
      mergeMemory(
        before,
        {
          key,
          content,
          category: memoryCategory(entry.category),
          tags: cleanTags(Array.isArray(entry.tags) ? entry.tags : []),
          authorBotId: entry.authorBotId,
          more: given,
          owner: entry.owner === true,
        },
        fresh,
      ),
    );
  }

  /** The owner's click: pin, off, confirm, refuse, earlier words. False when it is not there. */
  async act(id: string, workspaceId: string, act: MemoryAct): Promise<boolean> {
    const backend = await this.#ready();
    const before = backend.get(id);
    if (before?.workspaceId !== workspaceId) return false;
    const after = actOn(before, act, this.#now().toISOString());
    if (!after) return this.delete(id, workspaceId);
    await backend.save({ ...after, workspaceId, id }, () => after);
    // Words that are not in force any more must not stay in a chat's list of sent notes.
    this.#options.onForget?.(id);
    return true;
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  /** Deletes a memory; with a workspace, only one of that workspace. */
  async delete(id: string, workspaceId?: string): Promise<boolean> {
    const gone = await (await this.#ready()).delete(id, workspaceId);
    if (gone) this.#options.onForget?.(id);
    return gone;
  }

  /** Adds chat messages to the recall index (no-op without SQLite). */
  async recordMessages(messages: RecallMessage[]): Promise<void> {
    (await this.#ready()).recordMessages(messages);
  }

  /**
   * Messages of these coworkers containing every word, newest first; null when there is no
   * index (the caller then searches the chats it has in memory).
   */
  async recall(botIds: string[], words: string[], limit: number): Promise<RecallHit[] | null> {
    return (await this.#ready()).recall(botIds, words, limit);
  }

  close(): void {
    this.#backend?.close();
    this.#backend = null;
    this.#opening = null;
  }

  async #ready(): Promise<MemoryBackend> {
    if (this.#backend) {
      const poor = this.#backend.kind === "json" && this.#options.sqlite !== false;
      if (!poor || Date.now() < this.#openAgainAt) return this.#backend;
      // The database could not be opened before (held by the run that was cut off): try again.
      this.#openAgainAt = Date.now() + OPEN_AGAIN_MS;
      const found = await this.#openDatabase();
      if (found && this.#backend) this.#backend = found;
      else found?.close();
      return this.#backend ?? this.#ready();
    }
    this.#opening ??= this.#open().then((backend) => {
      this.#backend = backend;
      if (backend.kind === "json") this.#openAgainAt = Date.now() + OPEN_AGAIN_MS;
      return backend;
    });
    return this.#opening;
  }

  #openAgainAt = 0;

  async #open(): Promise<MemoryBackend> {
    const jsonPath = join(this.#userDataPath, MEMORY_FILE_NAME);
    return (
      (await this.#openDatabase()) ??
      JsonBackend.open(jsonPath, this.#options, (level, line) => this.#log(level, line))
    );
  }

  async #openDatabase(): Promise<MemoryBackend | null> {
    const jsonPath = join(this.#userDataPath, MEMORY_FILE_NAME);
    if (this.#options.sqlite !== false) {
      try {
        const folder = join(this.#userDataPath, MEMORY_DB_FOLDER);
        mkdirSync(folder, { recursive: true });
        const db = new MemoryDb(join(folder, MEMORY_DB_FILE));
        try {
          await this.#importJson(db, jsonPath);
        } catch (error) {
          db.close();
          throw error;
        }
        return new SqliteBackend(db);
      } catch (error) {
        this.#log(
          "error",
          `team memory database unavailable, using ${MEMORY_FILE_NAME}: ${String(error)}`,
        );
      }
    }
    return null;
  }

  /**
   * Moves smriti-memory.json into SQLite: once after the update, and again whenever a run without
   * the database left memories there. What the database knows more recently stays.
   */
  async #importJson(db: MemoryDb, jsonPath: string): Promise<void> {
    const again = db.getMeta("json-imported") !== null;
    let raw: string;
    try {
      raw = await readFile(jsonPath, "utf8");
    } catch (error) {
      if (isRecord(error) && error.code === "ENOENT") {
        if (!again) db.setMeta("json-imported", new Date().toISOString());
        return;
      }
      throw error;
    }
    let list: unknown;
    try {
      list = JSON.parse(raw);
      if (!Array.isArray(list)) throw new Error("not a list");
    } catch (error) {
      // Left exactly as it is; the next start tries again. New memories go to SQLite.
      this.#log("error", `${MEMORY_FILE_NAME} is damaged and was not imported: ${String(error)}`);
      return;
    }
    const entries = list
      .filter(isStoredMemory)
      .sort((a, b) => String(a.updatedAt).localeCompare(String(b.updatedAt)));
    db.transaction(() => {
      for (const item of entries) {
        const workspaceId =
          item.workspaceId ??
          (item.authorBotId ? this.#options.workspaceOfBot?.(item.authorBotId) : undefined) ??
          this.#options.activeWorkspace?.() ??
          "default";
        const known = again
          ? db.findByKey(workspaceId, item.key.trim().slice(0, 120), scopeOf(item.more))
          : null;
        if (known && known.updatedAt >= String(item.updatedAt)) continue;
        db.upsert(
          {
            workspaceId,
            ...(item.more ? { more: cleanMore(item.more) } : {}),
            key: item.key.trim().slice(0, 120) || "Note",
            content: item.content,
            category: memoryCategory(item.category),
            tags: Array.isArray(item.tags) ? item.tags.filter((t) => typeof t === "string") : [],
            authorBotId: item.authorBotId,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          },
          () => (typeof item.id === "string" && !db.get(item.id) ? item.id : randomUUID()),
        );
      }
      db.setMeta("json-imported", new Date().toISOString());
    });
    await rename(jsonPath, await freeName(`${jsonPath}.bak`)).catch((error: unknown) => {
      this.#log("warn", `${MEMORY_FILE_NAME} imported but not renamed: ${String(error)}`);
    });
    this.#log("warn", `team memory: ${entries.length} memories moved into ${MEMORY_DB_FILE}`);
  }

  #log(level: "warn" | "error", line: string): void {
    this.#options.log?.(level, line);
  }
}

class SqliteBackend implements MemoryBackend {
  readonly kind = "sqlite" as const;
  readonly #db: MemoryDb;

  constructor(db: MemoryDb) {
    this.#db = db;
  }

  list(
    workspaceId: string,
    category: string | undefined,
    limit: number,
    offset: number,
  ): MemoryPage {
    return {
      memories: this.#db.list(workspaceId, { category, limit, offset }).map(publicMemory),
      total: this.#db.count(workspaceId, category),
      offset,
    };
  }

  search(
    workspaceId: string,
    query: string,
    category: string | undefined,
    limit: number,
  ): AgentMemory[] {
    const match = matchFromTerms(contentTerms(query)) ?? matchFromTerms(queryWords(query));
    if (!match) return [];
    return this.#db.search(workspaceId, match, { category, limit }).map(publicMemory);
  }

  relevant(workspaceId: string, text: string, limit: number): AgentMemory[] {
    const terms = contentTerms(text);
    const match = matchFromTerms(terms);
    if (!match) return [];
    const hits = this.#db.search(workspaceId, match, { limit });
    const best = hits[0] ? -hits[0].rank : 0;
    return hits
      .filter((hit) =>
        passesGroundingFloor(
          terms,
          `${hit.key} ${hit.content} ${hit.tags.join(" ")}`,
          -hit.rank,
          best,
        ),
      )
      .map(publicMemory);
  }

  get(id: string): AgentMemory | null {
    const row = this.#db.get(id);
    return row && publicMemory(row);
  }

  async save(
    entry: MemoryEntry,
    merge: (before: AgentMemory | null) => AgentMemory,
  ): Promise<AgentMemory> {
    return this.#db.transaction(() => {
      const byId = entry.id ? this.#db.get(entry.id) : null;
      if (byId && byId.workspaceId !== entry.workspaceId) {
        throw new Error("That memory belongs to another workspace.");
      }
      const before = byId ?? this.#db.findByKey(entry.workspaceId, entry.key, scopeOf(entry.more));
      const next = merge(before && publicMemory(before));
      return publicMemory(
        this.#db.upsert({ ...next, workspaceId: entry.workspaceId }, () => next.id),
      );
    });
  }

  async delete(id: string, workspaceId: string | undefined): Promise<boolean> {
    const existing = this.#db.get(id);
    if (!existing || (workspaceId && existing.workspaceId !== workspaceId)) return false;
    return this.#db.delete(id);
  }

  recordMessages(messages: RecallMessage[]): void {
    this.#db.recordMessages(messages);
  }

  recall(botIds: string[], words: string[], limit: number): RecallMessage[] {
    const parts = words.map((word) => `"${word.replace(/"/g, '""')}"*`);
    if (parts.length === 0) return [];
    return this.#db.recall(botIds, parts.join(" AND "), limit);
  }

  close(): void {
    this.#db.close();
  }
}

/** The old JSON file, now written atomically and scoped by workspace. */
class JsonBackend implements MemoryBackend {
  readonly kind = "json" as const;
  readonly #file: JsonFile<AgentMemory[]>;
  readonly #memories = new Map<string, AgentMemory & { workspaceId: string }>();
  /** Set when the file could not be parsed: nothing is written over it. */
  #readOnlyReason: string | null = null;

  private constructor(path: string) {
    this.#file = new JsonFile<AgentMemory[]>(path);
  }

  static async open(
    path: string,
    options: MemoryStoreOptions,
    log: (level: "warn" | "error", line: string) => void,
  ): Promise<JsonBackend> {
    const backend = new JsonBackend(path);
    try {
      const list = await backend.#file.read(() => [], isMemoryList);
      for (const item of list.filter(isStoredMemory)) {
        const workspaceId =
          item.workspaceId ??
          (item.authorBotId ? options.workspaceOfBot?.(item.authorBotId) : undefined) ??
          options.activeWorkspace?.() ??
          "default";
        backend.#memories.set(item.id, {
          ...item,
          category: memoryCategory(item.category),
          tags: Array.isArray(item.tags) ? item.tags.filter((t) => typeof t === "string") : [],
          workspaceId,
          ...(item.more ? { more: cleanMore(item.more) } : {}),
        });
      }
    } catch (error) {
      const copy = await freeName(`${path}.corrupt.bak`);
      await copyFile(path, copy).catch(() => undefined);
      backend.#readOnlyReason = `Team memory is read-only: ${MEMORY_FILE_NAME} could not be read (a copy is kept at ${copy}).`;
      log("error", `${backend.#readOnlyReason} ${String(error)}`);
    }
    return backend;
  }

  #inWorkspace(workspaceId: string, category?: string) {
    return [...this.#memories.values()]
      .filter((m) => m.workspaceId === workspaceId && (!category || m.category === category))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  list(
    workspaceId: string,
    category: string | undefined,
    limit: number,
    offset: number,
  ): MemoryPage {
    const all = this.#inWorkspace(workspaceId, category);
    return { memories: all.slice(offset, offset + limit), total: all.length, offset };
  }

  search(
    workspaceId: string,
    query: string,
    category: string | undefined,
    limit: number,
  ): AgentMemory[] {
    const terms = queryWords(query);
    if (terms.length === 0) return [];
    return this.#inWorkspace(workspaceId, category)
      .map((m) => ({ m, n: countWords(terms, m) }))
      .filter((entry) => entry.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, limit)
      .map((entry) => entry.m);
  }

  relevant(workspaceId: string, text: string, limit: number): AgentMemory[] {
    const terms = contentTerms(text);
    if (terms.length === 0) return [];
    return this.#inWorkspace(workspaceId)
      .filter((m) => passesGroundingFloor(terms, `${m.key} ${m.content} ${m.tags.join(" ")}`, 1, 1))
      .slice(0, limit);
  }

  get(id: string): AgentMemory | null {
    return this.#memories.get(id) ?? null;
  }

  async save(
    entry: MemoryEntry,
    merge: (before: AgentMemory | null) => AgentMemory,
  ): Promise<AgentMemory> {
    if (this.#readOnlyReason) throw new Error(this.#readOnlyReason);
    const byId = entry.id ? this.#memories.get(entry.id) : undefined;
    if (byId && byId.workspaceId !== entry.workspaceId) {
      throw new Error("That memory belongs to another workspace.");
    }
    const byKey = [...this.#memories.values()].find(
      (m) =>
        m.workspaceId === entry.workspaceId &&
        normalizeKey(m.key) === normalizeKey(entry.key) &&
        scopeOf(m.more) === scopeOf(entry.more),
    );
    if (byId && byKey && byKey.id !== byId.id) this.#memories.delete(byKey.id);
    const memory = { ...merge(byId ?? byKey ?? null), workspaceId: entry.workspaceId };
    this.#memories.set(memory.id, memory);
    await this.#file.write([...this.#memories.values()]);
    return memory;
  }

  async delete(id: string, workspaceId: string | undefined): Promise<boolean> {
    if (this.#readOnlyReason) throw new Error(this.#readOnlyReason);
    const existing = this.#memories.get(id);
    if (!existing || (workspaceId && existing.workspaceId !== workspaceId)) return false;
    this.#memories.delete(id);
    await this.#file.write([...this.#memories.values()]);
    return true;
  }

  recordMessages(): void {
    /* no recall index without SQLite */
  }

  recall(): null {
    return null;
  }

  close(): void {
    /* nothing open */
  }
}

function publicMemory(row: MemoryRow): AgentMemory {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    category: row.category,
    key: row.key,
    content: row.content,
    ...(row.authorBotId ? { authorBotId: row.authorBotId } : {}),
    tags: row.tags,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(row.more ? { more: row.more } : {}),
  };
}

function all(backend: MemoryBackend, workspaceId: string, category?: string): AgentMemory[] {
  const found: AgentMemory[] = [];
  for (;;) {
    const page = backend.list(workspaceId, category, 500, found.length);
    found.push(...page.memories);
    if (page.memories.length < 500) return found;
  }
}

const period = (one: { validFrom?: string; validUntil?: string }) =>
  [one.validFrom && `from ${one.validFrom}`, one.validUntil && `until ${one.validUntil}`]
    .filter(Boolean)
    .join(" ");

/** The words in force with their days; the one that fits the paper's own date is to be used. */
function withPeriods(memory: AgentMemory, said: MemoryVersion[]): string {
  const about = [
    memory.more?.party && `for ${memory.more.party}`,
    memory.more?.source && `source: ${memory.more.source}`,
    memory.more?.unsure && "not certain",
  ].filter(Boolean);
  const text = said
    .map((one) => (period(one) ? `[valid ${period(one)}] ${one.content}` : one.content))
    .join(" / ");
  return about.length ? `${text} (${about.join("; ")})` : text;
}

/** A memory as a coworker reads it: no proposals nobody confirmed, and "ended" said plainly. */
export function forCoworker(memory: AgentMemory, now: Date): AgentMemory & { ended?: true } {
  if (!memory.more) return memory;
  const { waiting: _waiting, ...more } = memory.more;
  const ended = wordsOn(memory, [localDay(now)]).length === 0;
  return { ...memory, more, ...(ended ? { ended } : {}) };
}

const WRITTEN_DAY =
  /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\.?\s+\p{L}{3,}\.?,?\s+\d{4}|\p{L}{3,}\s+\d{1,2},?\s+\d{4}/gu;

/** The days a task is about: every day it names (either order when that is open), and today. */
export function daysIn(text: string, now: Date): string[] {
  const days = [...text.slice(0, 20_000).matchAll(WRITTEN_DAY)].flatMap(([raw]) => {
    const plain = raw.replace(/[.,](?=\s)/g, "");
    return [readDate(plain, "dmy"), readDate(plain, "mdy")].filter((day) => day !== null);
  });
  return [...new Set([...days.slice(0, 20), localDay(now)])];
}

/** Every word of an explicit search, small talk included (the coworker chose them). */
function queryWords(query: string): string[] {
  return [...query.normalize("NFC").matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’._-]*/gu)]
    .map((match) => match[0])
    .filter((word) => word.length >= 2)
    .slice(0, 12);
}

function countWords(terms: string[], memory: AgentMemory): number {
  const text = `${memory.key} ${memory.content} ${memory.tags.join(" ")}`.toLowerCase();
  return terms.filter((term) => text.includes(term.toLowerCase())).length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(Number.isFinite(value) ? value : min)));
}

function isStoredMemory(value: unknown): value is AgentMemory {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.key === "string" &&
    typeof value.content === "string" &&
    typeof value.updatedAt === "string" &&
    typeof value.createdAt === "string"
  );
}

function isMemoryList(value: unknown): value is AgentMemory[] {
  return Array.isArray(value);
}

/** `path`, or `path.1`, `path.2`… whichever does not exist yet. */
async function freeName(path: string): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = attempt === 0 ? path : `${path}.${attempt}`;
    try {
      await access(candidate);
    } catch {
      return candidate;
    }
  }
  return `${path}.${Date.now()}`;
}
