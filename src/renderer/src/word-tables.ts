import { createSignal } from "solid-js";
import type { LanguageCode } from "./preferences";

type Words = Record<string, string>;

/** Filled in by the build (scripts/split-word-tables.ts); empty in tests, where tables are whole. */
const LOADERS: Partial<Record<LanguageCode, () => Promise<{ default: Words }>>> = {};

const [loaded, setLoaded] = createSignal<Partial<Record<LanguageCode, Words>>>({});

/** Loads one language's lines of the split tables; loadLanguage waits for it. */
export async function loadWordTables(code: LanguageCode): Promise<void> {
  const load = LOADERS[code];
  if (!load || loaded()[code]) return;
  const words = (await load()).default;
  setLoaded((current) => ({ ...current, [code]: words }));
}

const CODES = "hi bn ar de es fr he it ja ko nl pl pt ru tr zh".split(" ") as LanguageCode[];

/** A table whose other languages come later; until then, and if they never come, English. */
export function splitTable(id: string, en: string): Record<LanguageCode, string> {
  const table = { en } as Record<LanguageCode, string>;
  for (const code of CODES) {
    Object.defineProperty(table, code, { enumerable: true, get: () => loaded()[code]?.[id] ?? en });
  }
  return table;
}

/** Filled in by the build: English words of screens opened later. In tests i18n.ts has them all. */
const LATE_ENGLISH: (() => Promise<{ default: Words }>) | null = null;

const [lateEnglish, setLateEnglish] = createSignal<Words>({});

export { lateEnglish };

/** Asked once at start; if it fails, the next missing word asks again. */
let asked = false;
export function loadLateEnglish(): void {
  const load = LATE_ENGLISH as (() => Promise<{ default: Words }>) | null;
  if (!load || asked) return;
  asked = true;
  load()
    .then((words) => setLateEnglish(words.default))
    .catch(() => {
      asked = false;
    });
}
