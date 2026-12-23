import { AGENT_CATALOG } from "../../shared/agent-catalog";
import { KNOWN_API_SERVICES } from "../../shared/known-api-services";
import { CONNECTOR_PRESETS } from "../../shared/mcp-presets";
import type { ResourceKind } from "../../shared/resource-access";
import { SKILL_PACKS } from "../../shared/skill-packs";
import { COMPOSIO_CATALOG } from "../integrations/composio-catalog";
import { APP_ALIASES, APP_SITES, APP_WORK, PLAIN_WORDS } from "../integrations/composio-match";
import { bestWork, type WorkEntry } from "./work-index";

/**
 * C0b: what would help with a message, from the five catalogs the app already has: connected
 * apps (Composio), skill packs, ready outside tools (MCP), known web APIs and ready coworkers.
 * On this PC, no model call, nothing leaves the PC. One best suggestion, or none.
 */
export type SuggestionKind =
  | "app"
  | "pack"
  | "mcp"
  | "api"
  | "coworker"
  /** The owner's own API, tool, app or skill, which this coworker may not use yet. */
  | "allow"
  /** Named in the message, in no list and not added yet. */
  | "new-api"
  | "new-mcp";

/** Something the owner added himself (C0b point 11): it counts like a catalog entry. */
export interface OwnResource {
  resource: ResourceKind;
  id: string;
  name: string;
  /** What it does: its description and the names of its operations. */
  words: readonly string[];
  /** This coworker may use it already. */
  allowed: boolean;
}

export interface Suggestion {
  kind: SuggestionKind;
  id: string;
  name: string;
  /** Why, in a few English words for the log; the window words it in the person's language. */
  why: "named" | "work" | "site";
  /** With "allow": what kind of thing the coworker is let to use. */
  resource?: ResourceKind;
  /** The app needs its own plan, a Composio key or a key of the person's (said before Connect). */
  needsKey: boolean;
  /** The documentation page or address a coworker found for it. */
  link?: string;
}

export interface SuggestContext {
  /** Apps, packs, tools and coworkers already connected or added: never suggested again. */
  have?: ReadonlySet<string>;
  /** Suggestions closed twice or "Not now" in the last 30 days. */
  muted?: ReadonlySet<string>;
  /** The coworker's own role and brief: it needs no ready coworker for what it already does. */
  about?: string;
  /** The Marketplace category of the coworker, when it came from there. */
  category?: string;
  /** Words for kinds of work in the person's language (see `suggest-words`), by entry id. */
  words?: Readonly<Record<string, string>>;
  /** Kinds this person closes again and again and never takes up (point 7). */
  mutedKinds?: ReadonlySet<string>;
  /** Only what the work cannot be done without: an app, a tool, an API, or leave to use one. */
  needsOnly?: boolean;
  /** The owner's own APIs, tools and skills. */
  own?: readonly OwnResource[];
}

interface AppEntry {
  slug: string;
  name: string;
  rank: number;
  needsKey: boolean;
  /** Lower-case names to look for: the name, the slug and the aliases. */
  forms: string[];
}

let apps: AppEntry[] | null = null;

/** Apps whose names are ordinary words ("Canvas", "Exa", "Gong") only count with an alias. */
function appIndex(): AppEntry[] {
  apps ??= COMPOSIO_CATALOG.filter(([, name]) => name.length >= 4)
    .map(([slug, name, , , auth, rank]) => ({
      slug,
      name,
      rank: rank || 99_999,
      needsKey: auth === "api-key",
      forms: [name.toLowerCase(), ...(APP_ALIASES[slug] ?? [])],
    }))
    .sort((left, right) => left.rank - right.rank);
  return apps;
}

/** Each name as a ready pattern: a whole word in Latin; inside a word in Indic scripts. */
const patterns = new Map<string, RegExp | null>();
/** True for Bangla, Hindi and other non-Latin letters. */
const NON_LATIN = /[\u0370-\uffff]/;
function named(text: string, form: string): boolean {
  if (form.length < 2) return false;
  // Bangla and Hindi add endings to a name (জিমেইলে, ফেসবুকে): the name is found inside.
  if (NON_LATIN.test(form)) return text.includes(form);
  // Most names are not in a message at all: this check is far quicker than a pattern.
  if (!text.includes(form)) return false;
  let pattern = patterns.get(form);
  if (!pattern) {
    const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    pattern = new RegExp(`(?<![\\p{L}\\p{M}])${escaped}(?![\\p{L}\\p{M}])`, "iu");
    patterns.set(form, pattern);
  }
  return pattern.test(text);
}

function nameOf(kind: SuggestionKind, id: string): string | null {
  if (kind === "app") return appIndex().find((app) => app.slug === id)?.name ?? null;
  if (kind === "coworker") return AGENT_CATALOG.find((agent) => agent.id === id)?.name ?? null;
  if (kind === "mcp") return CONNECTOR_PRESETS.find((preset) => preset.id === id)?.title ?? null;
  if (kind === "pack") return SKILL_PACKS.find((pack) => pack.id === id)?.title ?? null;
  return KNOWN_API_SERVICES.find((service) => service.id === id)?.provider ?? null;
}

export function suggestFor(message: string, context: SuggestContext = {}): Suggestion | null {
  const text = message.toLowerCase();
  const skip = (id: string) => context.have?.has(id) || context.muted?.has(id);
  // 0. Something of the owner's own, by its name.
  const own = context.own ?? [];
  const mine = own.find((item) => ownNamed(text, item.name));
  if (mine) return mine.allowed || skip(mine.id) ? null : letUse(mine);
  // 1. An app named in the message (the best-ranked if several).
  for (const app of appIndex()) {
    if (skip(app.slug)) continue;
    const hit = app.forms.some((form, index) => {
      // The app's own name counts only when it is not also a plain English word.
      if (index === 0 && PLAIN_WORDS.has(form)) return false;
      return named(text, form);
    });
    if (hit && !context.mutedKinds?.has("app")) {
      return { kind: "app", id: app.slug, name: app.name, why: "named", needsKey: app.needsKey };
    }
  }
  const unknown = namedButUnknown(message);
  if (unknown && !skip(unknown.id)) return unknown;
  // 2. The kind of work described, by the words each entry brings with it.
  const best = bestWork(withOwn(own), message, {
    skip: (entry) =>
      Boolean(skip(entry.id)) ||
      Boolean(context.mutedKinds?.has(entry.kind)) ||
      (context.needsOnly === true && (entry.kind === "coworker" || entry.kind === "pack")) ||
      // A ready coworker is no help to one that already does this kind of work.
      (entry.kind === "coworker" && Boolean(context.category) && entry.group === context.category),
    more: context.words,
    known: context.about,
  });
  if (!best) return null;
  if (best.own) return best.own.allowed ? null : letUse(best.own);
  const needsKey =
    best.kind === "api" ||
    (best.kind === "app" && Boolean(appIndex().find((app) => app.slug === best.id)?.needsKey));
  return { kind: best.kind, id: best.id, name: best.name, why: "work", needsKey };
}

let entries: WorkEntry[] | null = null;
/** Every entry of the catalogs with its own words; built once, on the first message. */
function workEntries(): WorkEntry[] {
  entries ??= [
    ...Object.entries(APP_WORK).map(([id, words]) => ({
      kind: "app" as const,
      id,
      name: nameOf("app", id) ?? id,
      words: [],
      sure: words,
    })),
    ...CONNECTOR_PRESETS.map((preset) => ({
      kind: "mcp" as const,
      id: preset.id,
      name: preset.title,
      words: [],
      sure: preset.match,
    })),
    ...KNOWN_API_SERVICES.map((service) => ({
      kind: "api" as const,
      id: service.id,
      name: service.provider,
      words: [],
      sure: PLAIN_WORDS.has(service.provider.toLowerCase())
        ? service.match
        : [...service.match, service.provider],
    })),
    ...SKILL_PACKS.map((pack) => ({
      kind: "pack" as const,
      id: pack.id,
      name: pack.title,
      words: [],
      sure: pack.match,
    })),
    ...AGENT_CATALOG.map((agent) => ({
      kind: "coworker" as const,
      id: agent.id,
      name: agent.name,
      words: agent.jobFunctions,
      sure: agent.match ?? [],
      group: agent.category,
    })),
  ];
  return entries;
}

const letUse = (item: OwnResource): Suggestion => ({
  kind: "allow",
  id: item.id,
  name: item.name,
  why: "named",
  needsKey: false,
  resource: item.resource,
});

/** A plain name ("Files", "Time") counts only beside the word API, tool, skill or MCP. */
function ownNamed(text: string, name: string): boolean {
  const form = name.toLowerCase().trim();
  if (!named(text, form)) return false;
  if (form.length >= 4 && form !== "time" && !PLAIN_WORDS.has(form)) return true;
  return /(?<!\p{L})(?:api|mcp|tool|skill|server)(?!\p{L})/iu.test(text);
}

/** Words that stand before "API" without being the name of one. */
const NOT_A_NAME =
  /^(?:REST|GraphQL|HTTP|HTTPS|Web|Open|Public|Private|New|The|This|That|My|Our|Your|An?|Any|Some|JSON|Use|Add|Connect|Build|Write|Make|Create|Which|What|Free|Backend|Local|Own|Google|SOAP)$/i;

/** "use the Prokerala API": a name in Latin letters before API or MCP that no list knows. */
function namedButUnknown(message: string): Suggestion | null {
  const found = message.match(/(\S+\s+)?\b([A-Z][A-Za-z0-9.&-]{2,30}) (API|MCP)\b/);
  if (!found || NOT_A_NAME.test(found[2])) return null;
  // The first word of a sentence is always written large; it says nothing by itself.
  if (!found[1] && !/[A-Z0-9.]/.test(found[2].slice(1))) return null;
  const kind = found[3] === "MCP" ? "new-mcp" : "new-api";
  return {
    kind,
    id: `${kind}:${found[2].toLowerCase()}`,
    name: found[2],
    why: "named",
    needsKey: false,
  };
}

/** Verbs of an operation's title; what is left says what it is about. */
const OPERATION_VERBS =
  /^(?:get|gets|list|lists|fetch|find|search|show|read|return|returns|retrieve|create|update|delete|post|put|patch|all|v\d+|by|id)$/;

let ownKey = "";
let ownEntries: WorkEntry[] = [];
/** The catalogs and the owner's own things together; built again only when he adds something. */
function withOwn(own: readonly OwnResource[]): WorkEntry[] {
  const catalog = workEntries();
  if (own.length === 0) return catalog;
  const key = JSON.stringify(own);
  if (key === ownKey) return ownEntries;
  ownKey = key;
  ownEntries = [
    ...own.map((item) => ({
      kind: "allow" as const,
      id: item.id,
      name: item.name,
      words: [],
      sure: item.words
        .slice(0, 80)
        .map((line) =>
          line
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .split(/[^\p{L}\p{M}\p{N}]+/u)
            .filter((word) => word.length > 2 && !OPERATION_VERBS.test(word.toLowerCase()))
            .slice(0, 2),
        )
        // One word alone ("data") is not enough to know the work.
        .filter((pair) => pair.length === 2)
        .map((pair) => pair.join(" ")),
      own: item,
    })),
    ...catalog,
  ];
  return ownEntries;
}

/** "I cannot reach it", "it is not connected": the coworker says itself what it lacks. */
const LACKS =
  /not connected|(?:can(?:no|')t|unable to|could not|couldn't) (?:access|reach|connect|open|use)|(?:no|don't have|do not have|without) access|जुड़ा नहीं|एक्सेस नहीं|যুক্ত নেই|অ্যাক্সেস নেই|nicht verbunden|keinen Zugriff|pas connecté|pas accès|no está conectad|no tengo acceso|não está conectad|não tenho acesso|non è collegat|non ho accesso|niet gekoppeld|geen toegang|nie jest połączon|nie mam dostępu|не подключ|нет доступа|bağlı değil|erişimim yok|غير متصل|لا يمكنني الوصول|לא מחובר|אין לי גישה|接続されていません|アクセスできません|연결되어 있지 않|접근할 수 없|未连接|无法访问/iu;

/**
 * After a task: the coworker opened a site a connected app does better, or said it lacks
 * something. Only an app, a tool or an API then; never a coworker or a skill (C0b point 2).
 */
export function suggestAfter(
  done: { sites: readonly string[]; reply: string },
  context: SuggestContext = {},
): Suggestion | null {
  for (const site of done.sites) {
    const slug = APP_SITES.find(([place]) =>
      site.replace(/^https?:\/\/(?:www\.)?/i, "").startsWith(place),
    )?.[1];
    if (!slug || context.have?.has(slug) || context.muted?.has(slug)) continue;
    const app = appIndex().find((entry) => entry.slug === slug);
    if (app && !context.mutedKinds?.has("app")) {
      return { kind: "app", id: slug, name: app.name, why: "site", needsKey: app.needsKey };
    }
  }
  const lacking = done.reply.split(/(?<=[.!?।。\n])\s*/u).find((line) => LACKS.test(line));
  if (!lacking) return null;
  const found = suggestFor(lacking, { ...context, needsOnly: true });
  return found?.why === "named" ? found : null;
}
