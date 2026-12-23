import type { OwnResource, SuggestionKind } from "./matcher";

/** One entry of a catalog with the words that lead to it (C0b point 10). */
export interface WorkEntry {
  kind: SuggestionKind;
  id: string;
  name: string;
  /** Job names and tasks ("bank reconciliation"): counted when the words say enough. */
  words: readonly string[];
  /** Written for matching: counted whenever they are in the message. */
  sure: readonly string[];
  /** The Marketplace category of a ready coworker. */
  group?: string;
  /** Set for something the owner added himself. */
  own?: OwnResource;
}

interface Phrase {
  entry: WorkEntry;
  tokens: string[];
  sure: boolean;
  weight: number;
}

/** Small words that say nothing about the work. */
const SMALL = new Set(
  "a an and the of for to in on my our your this that these is it at by from with as or".split(" "),
);

/**
 * Single job words that are also ordinary words, or name a language or an app: alone they say
 * nothing about the work ("write it in Hindi", "use a table and charts").
 */
const ORDINARY_WORDS = new Set(
  (
    "assessment attribution bangla banner bengali catalog charts chicago checklist collections " +
    "consent dam diff dispatch documentation escalation estimate estimation formulas gem guides " +
    "gujarati hindi induction inspiration instagram kannada kindle lean marathi malayalam mom " +
    "nudge notion operations agenda personas pod poster python positioning prototype reminder " +
    "renewals scheduling scorecard shipping storyline tamil teacher telugu transcript variants " +
    "verbatim worksheet youtube pf bis tis ais apa mla brs dba cto captions dashboard glossary " +
    "salesforce hubspot mailchimp practo irctc airbnb proofreading reminder debugging"
  ).split(" "),
);

/** "invoices", "invoicing" and "invoice" are one word here. English only; others stay as they are. */
export function stem(word: string): string {
  let out = word;
  if (out.length > 4 && out.endsWith("ies")) out = `${out.slice(0, -3)}y`;
  else if (out.length > 3 && out.endsWith("s") && !out.endsWith("ss")) out = out.slice(0, -1);
  if (out.length > 5 && out.endsWith("ing")) out = out.slice(0, -3);
  else if (out.length > 5 && out.endsWith("ed")) out = out.slice(0, -2);
  if (out.length > 4 && out.endsWith("e")) out = out.slice(0, -1);
  return out;
}

export function tokensOf(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter((word) => !SMALL.has(word))
    .map(stem);
}

const indexes = new WeakMap<WorkEntry[], Map<string, Phrase[]>>();

/** Phrases by their rarest word, so a message only looks at phrases it can hold. */
function indexOf(entries: WorkEntry[]): Map<string, Phrase[]> {
  const ready = indexes.get(entries);
  if (ready) return ready;
  const seenIn = new Map<string, Set<string>>();
  const phrases: Phrase[] = [];
  for (const entry of entries) {
    for (const [sure, list] of [
      [true, entry.sure],
      [false, entry.words],
    ] as const) {
      for (const words of list) {
        if (!sure && ORDINARY_WORDS.has(words.toLowerCase())) continue;
        const tokens = [...new Set(tokensOf(words))];
        if (tokens.length === 0) continue;
        phrases.push({ entry, tokens, sure, weight: 0 });
        for (const token of tokens) {
          const set = seenIn.get(token) ?? new Set();
          set.add(entry.id);
          seenIn.set(token, set);
        }
      }
    }
  }
  const rarity = (token: string) => Math.log((entries.length + 1) / (seenIn.get(token)?.size ?? 1));
  const index = new Map<string, Phrase[]>();
  for (const phrase of phrases) {
    phrase.weight =
      phrase.tokens.reduce((sum, token) => sum + rarity(token), 0) + (phrase.sure ? 4 : 0);
    const key = [...phrase.tokens].sort((a, b) => rarity(b) - rarity(a))[0];
    index.set(key, [...(index.get(key) ?? []), phrase]);
  }
  indexes.set(entries, index);
  return index;
}

/** All the words stand close together, in any order. */
function together(message: string[], tokens: string[]): boolean {
  if (tokens.length === 1) return message.includes(tokens[0]);
  const reach = tokens.length + 3;
  for (let start = 0; start < message.length; start += 1) {
    if (!tokens.includes(message[start])) continue;
    const near = message.slice(start, start + reach);
    if (tokens.every((token) => near.includes(token))) return true;
  }
  return false;
}

/** Less than this and the words are too common to mean one kind of work. */
const ENOUGH = 4.5;
const NON_WORD = /[^\p{L}\p{M}\p{N}]+/u;
/** Latin, Greek and Cyrillic put endings on a word; the other scripts also put letters before it. */
const STARTS_WORD = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}\s]+$/u;

/** Words of another language: every word of the phrase begins (or is inside) a word written. */
function saidIn(message: string, words: string[], phrase: string): boolean {
  return phrase
    .split(" ")
    .every((part) =>
      STARTS_WORD.test(part) ? words.some((word) => word.startsWith(part)) : message.includes(part),
    );
}

export function bestWork(
  entries: WorkEntry[],
  message: string,
  options: {
    skip?: (entry: WorkEntry) => boolean;
    more?: Readonly<Record<string, string>>;
    /** What the coworker already is; its own work needs no ready coworker. */
    known?: string;
  } = {},
): WorkEntry | null {
  const index = indexOf(entries);
  const said = tokensOf(message.slice(0, 2_000));
  const known = options.known ? tokensOf(options.known) : [];
  let best: Phrase | null = null;
  for (const token of new Set(said)) {
    for (const phrase of index.get(token) ?? []) {
      if (phrase.weight < ENOUGH || (best && phrase.weight <= best.weight)) continue;
      if (!together(said, phrase.tokens) || options.skip?.(phrase.entry)) continue;
      if (phrase.entry.kind === "coworker" && together(known, phrase.tokens)) continue;
      best = phrase;
    }
  }
  if (best) return best.entry;
  if (!options.more) return null;
  const lower = message.slice(0, 2_000).toLowerCase();
  const words = lower.split(NON_WORD).filter(Boolean);
  let longest = 0;
  let found: WorkEntry | null = null;
  for (const [id, list] of Object.entries(options.more)) {
    for (const phrase of list.split("|")) {
      if (phrase.length <= longest || !saidIn(lower, words, phrase)) continue;
      const entry = entries.find((item) => item.id === id);
      if (!entry || options.skip?.(entry)) continue;
      longest = phrase.length;
      found = entry;
    }
  }
  return found;
}
