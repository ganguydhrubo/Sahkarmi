import type { AgentMemory, AgentMemoryCategory } from "./ipc";

/**
 * F10: what a memory knows about itself (where it came from, when it is valid, who may use it,
 * what it said before) and the plain rules over it. No screen, no database here.
 */
export const MEMORY_CATEGORIES = [
  "fact",
  "decision",
  "preference",
  "architecture",
  "company",
  "customer",
  "supplier",
  "product",
  "price-rule",
  "discount-rule",
  "approval-rule",
  "report-format",
  "writing-style",
  "promise",
  "exception",
] as const;

export function memoryCategory(value: unknown): AgentMemoryCategory {
  return (MEMORY_CATEGORIES as readonly unknown[]).includes(value)
    ? (value as AgentMemoryCategory)
    : "fact";
}

/** Only the owner puts these in force: never a mail, a paper or an AI alone. */
export const isRule = (kind: AgentMemoryCategory): boolean =>
  kind === "price-rule" || kind === "discount-rule" || kind === "approval-rule";

/** "party": only while the work is about the customer, supplier, product or project it names. */
export const MEMORY_REACHES = ["workspace", "owner", "coworker", "party", "chat"] as const;
export type MemoryReach = (typeof MEMORY_REACHES)[number];

/** Something the memory said, with the days it was valid. */
export interface MemoryVersion {
  content: string;
  at: string;
  source?: string;
  validFrom?: string;
  validUntil?: string;
}

export interface MemoryMore {
  source?: string;
  confirmedAt?: string;
  /** Days as yyyy-mm-dd, both included. */
  validFrom?: string;
  validUntil?: string;
  unsure?: true;
  /** Missing: the whole workspace. */
  reach?: Exclude<MemoryReach, "workspace">;
  /** The coworker or the chat it is for. */
  reachId?: string;
  /** The customer, supplier, product or project it belongs to. */
  party?: string;
  pinned?: true;
  off?: true;
  /** A rule somebody other than the owner wrote down; it changes nothing until he confirms. */
  waiting?: MemoryVersion;
  versions?: MemoryVersion[];
}

export type MemoryAct =
  | { do: "pin" | "unpin" | "off" | "on" | "confirm" | "reject" }
  | { do: "restore"; version: number };

const MAX_VERSIONS = 20;
/** A memory that ends within this many days is shown as ending soon. */
export const ENDS_SOON_DAYS = 30;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: unknown) => (typeof value === "string" && DAY.test(value) ? value : undefined);
const words = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;

/** Drops what is empty, so a memory without extras stays as small as before. */
function tidy<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, one]) => one !== undefined)) as T;
}

function cleanVersion(value: unknown): MemoryVersion | undefined {
  const one = value as Partial<MemoryVersion> | null;
  const content = words(one?.content, 8_000);
  if (!content) return undefined;
  return tidy({
    content,
    at: words(one?.at, 40) ?? "",
    source: words(one?.source, 300),
    validFrom: day(one?.validFrom),
    validUntil: day(one?.validUntil),
  });
}

/** Whatever came from a window, a file or the disk, as extras the app can use. */
export function cleanMore(value: unknown): MemoryMore {
  if (!value || typeof value !== "object") return {};
  const more = value as Record<string, unknown>;
  const reach = MEMORY_REACHES.find((one) => one === more.reach);
  const versions = (Array.isArray(more.versions) ? more.versions : [])
    .flatMap((one) => cleanVersion(one) ?? [])
    .slice(0, MAX_VERSIONS);
  return tidy({
    source: words(more.source, 300),
    confirmedAt: words(more.confirmedAt, 40),
    validFrom: day(more.validFrom),
    validUntil: day(more.validUntil),
    unsure: more.unsure === true ? true : undefined,
    reach: reach === "workspace" ? undefined : reach,
    reachId: words(more.reachId, 200),
    party: words(more.party, 200),
    pinned: more.pinned === true ? true : undefined,
    off: more.off === true ? true : undefined,
    waiting: cleanVersion(more.waiting),
    versions: versions.length ? versions : undefined,
  } as MemoryMore);
}

/** One key may exist once for the workspace, and once for each narrower reach. */
export const scopeOf = (more: MemoryMore | undefined): string =>
  more?.reach ? `${more.reach}:${more.reachId ?? plain(more.party ?? "")}` : "";

/** What a coworker can say in the tags of a memory; the rest stay ordinary tags. */
export function moreFromTags(
  tags: readonly string[],
  who: { botId: string; threadId?: string | null },
): { tags: string[]; category?: AgentMemoryCategory; more: MemoryMore } {
  const rest: string[] = [];
  const raw: Record<string, unknown> = {};
  let category: AgentMemoryCategory | undefined;
  for (const tag of tags) {
    const [, name = "", value = ""] = /^\s*(\w+)\s*:\s*(.+)$/.exec(tag) ?? [];
    const said = value.trim();
    if (name === "kind" && memoryCategory(said) === said) category = memoryCategory(said);
    else if (name === "for") raw.party = said;
    else if (name === "from" && day(said)) raw.validFrom = said;
    else if (name === "until" && day(said)) raw.validUntil = said;
    else if (name === "source") raw.source = said;
    else if (name === "only" && said === "me") Object.assign(raw, coworker(who.botId));
    else if (name === "only" && said === "chat" && who.threadId) {
      Object.assign(raw, { reach: "chat", reachId: who.threadId });
    } else if (name === "only" && said === "party") raw.reach = "party";
    else if (tag.trim() === "unsure") raw.unsure = true;
    else rest.push(tag);
  }
  // Without a name there is nothing it could be kept to.
  if (raw.reach === "party" && !raw.party) raw.reach = undefined;
  return { tags: rest, ...(category ? { category } : {}), more: cleanMore(raw) };
}
const coworker = (id: string) => ({ reach: "coworker", reachId: id });

const contentOf = (memory: AgentMemory): MemoryVersion =>
  tidy({
    content: memory.content,
    at: memory.updatedAt,
    source: memory.more?.source,
    validFrom: memory.more?.validFrom,
    validUntil: memory.more?.validUntil,
  });

/** The new words in force, the old ones kept as history; an open old period ends the day before. */
function replaced(memory: AgentMemory, next: MemoryVersion, now: string): AgentMemory {
  const old = contentOf(memory);
  if (next.validFrom && !old.validUntil && (old.validFrom ?? "") < next.validFrom) {
    old.validUntil = dayBefore(next.validFrom);
  }
  const { waiting: _waiting, ...more } = memory.more ?? {};
  return {
    ...memory,
    content: next.content,
    updatedAt: now,
    more: tidy({
      ...more,
      source: next.source,
      validFrom: next.validFrom,
      validUntil: next.validUntil,
      versions: [old, ...(more.versions ?? [])].slice(0, MAX_VERSIONS),
    }),
  };
}

const sameWords = (one: MemoryVersion, two: MemoryVersion) =>
  one.content === two.content &&
  one.validFrom === two.validFrom &&
  one.validUntil === two.validUntil;

export interface MemorySave {
  key: string;
  content: string;
  category: AgentMemoryCategory;
  tags: string[];
  authorBotId?: string;
  /** Given: these extras. Missing: the old ones stay. */
  more?: MemoryMore;
  /** The owner's own hand; anything else cannot put a rule in force. */
  owner: boolean;
}

/** One save over what was there. */
export function mergeMemory(
  before: AgentMemory | null,
  entry: MemorySave,
  fresh: { id: string; workspaceId: string; now: string },
): AgentMemory {
  const { now } = fresh;
  // A rule stays a rule, whatever kind an AI calls it.
  const category =
    before && !entry.owner && isRule(before.category) ? before.category : entry.category;
  const next: MemoryVersion = tidy({
    content: entry.content,
    at: now,
    source: entry.more?.source,
    validFrom: entry.more?.validFrom,
    validUntil: entry.more?.validUntil,
  });
  const base = { key: entry.key, category, tags: entry.tags };
  const author = entry.authorBotId ?? before?.authorBotId;
  const proposal = !entry.owner && isRule(category);
  if (!before) {
    return tidy({
      id: fresh.id,
      workspaceId: fresh.workspaceId,
      ...base,
      content: entry.content,
      authorBotId: author,
      createdAt: now,
      updatedAt: now,
      more: orNone({
        ...entry.more,
        confirmedAt: entry.owner && entry.more ? now : undefined,
        waiting: proposal ? next : undefined,
      }),
    });
  }
  if (proposal) {
    // The words in force stay exactly as they are.
    if (sameWords(contentOf(before), next) && isConfirmed(before)) return before;
    if (!isConfirmed(before)) {
      const more = { ...before.more, waiting: next };
      return { ...before, ...base, content: entry.content, updatedAt: now, more };
    }
    // In force before anybody could confirm it (the owner's own, or an older one): it stays so.
    const confirmedAt = before.more?.confirmedAt ?? before.updatedAt;
    return { ...before, more: { ...before.more, confirmedAt, waiting: next } };
  }
  const changed =
    entry.content !== before.content || (!!entry.more && !sameWords(contentOf(before), next));
  const merged = {
    ...(changed ? replaced(before, next, now) : before),
    ...base,
    ...(author ? { authorBotId: author } : {}),
    updatedAt: now,
  };
  const kept = merged.more ?? {};
  return tidy({
    ...merged,
    more: orNone({
      ...kept,
      ...(entry.more
        ? {
            source: entry.more.source ?? kept.source,
            party: entry.more.party ?? (entry.owner ? undefined : kept.party),
            unsure: entry.more.unsure,
            reach: entry.more.reach,
            reachId: entry.more.reachId,
          }
        : {}),
      ...(entry.owner && entry.more ? { confirmedAt: now, waiting: undefined } : {}),
    }),
  });
}

const orNone = (more: MemoryMore): MemoryMore | undefined => {
  const clean = tidy(more);
  return Object.keys(clean).length ? clean : undefined;
};

/** A rule only an AI wrote down is not in force yet. */
export const isConfirmed = (memory: AgentMemory): boolean =>
  !memory.more?.waiting || !!memory.more.confirmedAt;

/** The owner's own click on a memory; null when it is gone by that (a refused new rule). */
export function actOn(memory: AgentMemory, act: MemoryAct, now: string): AgentMemory | null {
  const more = memory.more ?? {};
  const withMore = (change: MemoryMore) =>
    tidy({ ...memory, more: orNone({ ...more, ...change }) });
  switch (act.do) {
    case "pin":
      return withMore({ pinned: true });
    case "unpin":
      return withMore({ pinned: undefined });
    case "off":
      return withMore({ off: true });
    case "on":
      return withMore({ off: undefined });
    case "confirm": {
      const next = more.waiting;
      const said = next && next.content !== memory.content ? replaced(memory, next, now) : memory;
      const dates = next ? { validFrom: next.validFrom, validUntil: next.validUntil } : {};
      return tidy({
        ...said,
        more: orNone({ ...said.more, ...dates, confirmedAt: now, waiting: undefined }),
      });
    }
    case "reject":
      return isConfirmed(memory) ? withMore({ waiting: undefined }) : null;
    case "restore": {
      const back = more.versions?.[act.version];
      if (!back) return memory;
      const versions = more.versions?.filter((_, index) => index !== act.version);
      const next = replaced({ ...memory, more: { ...more, versions } }, back, now);
      return tidy({ ...next, more: orNone({ ...next.more, confirmedAt: now }) });
    }
  }
}

const plain = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

/** Who asks, and what about. Without a coworker only what the whole workspace may use. */
export interface MemoryUser {
  botId?: string;
  threadId?: string | null;
  /** The words of the task: they name the customer or project it is about. */
  about: string;
}

/** A coworker never gets a memory outside its reach, one switched off, or a rule not confirmed. */
export function mayUse(memory: AgentMemory, who: MemoryUser): boolean {
  const more = memory.more;
  if (!more) return true;
  if (more.off || !isConfirmed(memory)) return false;
  if (!more.reach) return true;
  if (more.reach === "coworker") return !!who.botId && more.reachId === who.botId;
  if (more.reach === "chat") return !!who.threadId && more.reachId === who.threadId;
  if (more.reach === "party") {
    return !!more.party && names(plain(who.about), plain(more.party));
  }
  return false;
}

/** Letters written without spaces between words. */
const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;

/** The name stands there as a word of its own: "Ana" is not in "banana". */
function names(text: string, name: string): boolean {
  const joined = (char: string) => /[\p{L}\p{N}]/u.test(char) && !UNSPACED.test(char);
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    if (!joined(text.charAt(at - 1)) && !joined(text.charAt(at + name.length))) return true;
  }
  return false;
}

const validOn = (one: Pick<MemoryMore, "validFrom" | "validUntil">, on: string) =>
  (!one.validFrom || one.validFrom <= on) && (!one.validUntil || on <= one.validUntil);

/**
 * What the memory says on these days: its present words, or the earlier ones that were valid
 * then. Null when it says nothing for any of them (a price rule that has ended).
 */
export function wordsOn(memory: AgentMemory, days: readonly string[]): MemoryVersion[] {
  const dated = (one: MemoryVersion) => !!(one.validFrom || one.validUntil);
  const all = [contentOf(memory), ...(memory.more?.versions ?? []).filter(dated)];
  const found = new Set<MemoryVersion>();
  // Newest first: for one day the first that fits is the one in force.
  for (const on of days) {
    const fits = all.find((one) => validOn(one, on));
    if (fits) found.add(fits);
  }
  return [...found];
}

export function endsSoon(memory: AgentMemory, today: string): boolean {
  const until = memory.more?.validUntil;
  return !!until && until >= today && until <= addDays(today, ENDS_SOON_DAYS);
}

/** Rules of one kind about one party that are both valid and say different things. */
export function disagreeing(memories: readonly AgentMemory[]): Map<string, string[]> {
  const found = new Map<string, string[]>();
  const rules = memories.filter((one) => isRule(one.category) && !one.more?.off);
  for (const [index, one] of rules.entries()) {
    for (const two of rules.slice(index + 1)) {
      if (
        one.category !== two.category ||
        plain(one.more?.party ?? "") !== plain(two.more?.party ?? "") ||
        plain(one.content) === plain(two.content) ||
        !overlap(one.more, two.more) ||
        !aboutTheSame(one.key, two.key)
      ) {
        continue;
      }
      found.set(one.id, [...(found.get(one.id) ?? []), two.id]);
      found.set(two.id, [...(found.get(two.id) ?? []), one.id]);
    }
  }
  return found;
}

const overlap = (one: MemoryMore = {}, two: MemoryMore = {}) =>
  (one.validFrom ?? "") <= (two.validUntil ?? "9999") &&
  (two.validFrom ?? "") <= (one.validUntil ?? "9999");

function aboutTheSame(one: string, two: string): boolean {
  // Numbers in a name are mostly a year or a paper's number, not another subject.
  const set = (text: string) => new Set(plain(text).match(/\p{L}[\p{L}\p{M}]+/gu) ?? []);
  const [a, b] = [set(one), set(two)];
  const shared = [...a].filter((word) => b.has(word)).length;
  return shared > 0 && shared * 2 >= Math.max(a.size, b.size);
}

/** The person's own calendar day. */
export function localDay(at: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

export function addDays(on: string, days: number): string {
  const at = new Date(`${on}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}
const dayBefore = (on: string) => addDays(on, -1);
