import { spokenPlace, spokenThing } from "./app-voice";

/**
 * What a spoken request to Open Dive means (B0). Understood on this PC first, without an AI:
 *  - an app command ("open approvals", "approvals kholo"): the place's command id;
 *  - give work ("tell Riya to make the sales report", "Riya ko bolo sales report banao",
 *    "রিয়াকে বলো সেলস রিপোর্ট বানাতে"): the coworker and the words for it;
 *  - open a coworker ("open Riya", "রিয়া খোলো");
 *  - stop a coworker's task ("stop Amit's task", "Amit ka kaam roko", "অমিতের কাজ বন্ধ করো").
 * Two coworkers with the same name end in a question, never a guess. Anything else is "none":
 * the caller gives it to the AI with the list of actions, or says it did not understand.
 */

export interface SpokenBot {
  id: string;
  name: string;
  role?: string;
}

export type SpokenRequest =
  | { kind: "app"; id: string; place: string }
  | { kind: "work"; botId: string; text: string }
  | { kind: "open-bot"; botId: string; name: string }
  | { kind: "stop-task"; botId: string }
  | { kind: "which"; then: "work" | "stop-task" | "open-bot"; choices: SpokenBot[]; text?: string }
  | { kind: "no-such-coworker"; name: string }
  | { kind: "none" };

// "tell Riya to …", "ask the accountant to …".
const WORK_EN = /^(?:please\s+)?(?:tell|ask|get)\s+(.+?)\s+to\s+(.+)$/i;
// Hindi in both scripts: "Riya ko bolo (ki) …", "रिया को बोलो …", "Riya se kaho …".
const WORK_HI =
  /^(.+?)\s+(?:ko|se|को|से)\s+(?:bolo|kaho|boliye|kahiye|बोलो|कहो|बोलिए|कहिए)\s+(?:ki\s+|कि\s+)?(.+)$/i;
// Bangla: "রিয়াকে বলো …", "রিয়া কে বলুন …".
const WORK_BN = /^(.+?)\s*কে\s+(?:বলো|বলুন|বল)\s+(?:যে\s+)?(.+)$/u;

const STOP_EN = /^(?:stop|cancel)\s+(.+?)(?:'s|’s)?\s+(?:task|job|work)$/i;
const STOP_HI = /^(.+?)\s+(?:ka|ki|का|की)\s+(?:kaam|task|काम)\s+(?:roko|band karo|रोको|बंद करो)$/i;
const STOP_BN = /^(.+?)(?:এর|র)\s+(?:কাজ|টাস্ক)\s+(?:বন্ধ\s+করো|থামাও|বন্ধ\s+করুন)$/u;

/** Folds a name in Latin, Devanagari or Bengali letters to a rough sound key ("Riya" = "রিয়া"). */
export function nameKey(name: string): string {
  let text = name.toLowerCase();
  // Letters with a dot below (nukta) come as one or two code points: both mean the same sound.
  for (const [pair, latin] of NUKTA) text = text.split(pair).join(latin);
  text = [...text].map((char) => INDIC[char] ?? char).join("");
  return text
    .normalize("NFKD")
    .replace(/[^a-z]/g, "")
    .replace(/ph/g, "f")
    .replace(/(sh|s|z)+/g, "s")
    .replace(/([kgcjtdpb])h/g, "$1")
    .replace(/w/g, "v")
    .replace(/[aeiou]/g, "")
    .replace(/(.)\1+/g, "$1");
}

const NUKTA: Array<[string, string]> = [
  ["য়", "y"],
  ["য়", "y"],
  ["ড়", "r"],
  ["ড়", "r"],
  ["ঢ়", "r"],
  ["ঢ়", "r"],
  ["ड़", "r"],
  ["ड़", "r"],
  ["ढ़", "r"],
  ["ढ़", "r"],
  ["ज़", "j"],
  ["ज़", "j"],
  ["फ़", "f"],
  ["फ़", "f"],
];

// Consonants and independent vowels of Devanagari (first letter) and Bengali (second), by
// sound. Vowel signs and the virama are left out: the key keeps consonants only.
const INDIC: Record<string, string> = {};
for (const [latin, letters] of Object.entries({
  k: "कক",
  kh: "खখ",
  g: "गগ",
  gh: "घঘ",
  ng: "ङঙ",
  c: "चচ",
  ch: "छছ",
  j: "जজझঝ",
  ny: "ञঞ",
  t: "टটतত",
  th: "ठঠथথ",
  d: "डডदদ",
  dh: "ढঢधধ",
  n: "णণनন",
  p: "पপ",
  f: "फফ",
  b: "बবभভ",
  m: "मম",
  y: "यয",
  r: "रর",
  l: "लল",
  v: "व",
  s: "शশषষसস",
  h: "हহ",
  a: "अঅआআ",
  i: "इইईঈ",
  u: "उউऊঊ",
  e: "एএऐঐ",
  o: "ओওऔঔ",
})) {
  for (const letter of letters) INDIC[letter] = latin;
}

/** Strips "the", Bangla "-কে / -র / -এর" and Hindi "ji" off a spoken name. */
function cleanName(said: string): string {
  return said
    .replace(/^(?:the|my)\s+/i, "")
    .replace(/(?:এর|কে|র)$/u, "")
    .replace(/\s+(?:ji|जी)$/i, "")
    .trim();
}

function sameName(said: string, bot: SpokenBot): boolean {
  const key = nameKey(cleanName(said));
  return key === nameKey(bot.name) || key === nameKey(bot.name.split(/\s+/)[0] ?? "");
}

/** The coworkers a spoken name or role can mean: exact first name, full name, or role. */
export function matchBots(said: string, bots: readonly SpokenBot[]): SpokenBot[] {
  const name = cleanName(said);
  const key = nameKey(name);
  if (!key) return [];
  const lower = name.toLowerCase();
  const byName = bots.filter((bot) => {
    const full = nameKey(bot.name);
    const first = nameKey(bot.name.split(/\s+/)[0] ?? "");
    return key === full || key === first;
  });
  if (byName.length) return byName;
  // "the accountant": a role named in the app's words.
  return bots.filter((bot) => bot.role && bot.role.toLowerCase() === lower);
}

function withBot(
  said: string,
  bots: readonly SpokenBot[],
  then: "work" | "stop-task",
  text?: string,
): SpokenRequest {
  const found = matchBots(said, bots);
  const only = found[0];
  if (found.length === 1 && only) {
    return then === "work"
      ? { kind: "work", botId: only.id, text: text ?? "" }
      : { kind: "stop-task", botId: only.id };
  }
  if (found.length > 1) return { kind: "which", then, choices: found, text };
  return { kind: "no-such-coworker", name: cleanName(said) };
}

export async function understandSpoken(
  said: string,
  bots: readonly SpokenBot[],
): Promise<SpokenRequest> {
  const text = said
    .trim()
    .replace(/[.!?।]+$/u, "")
    .trim();
  if (!text) return { kind: "none" };
  for (const pattern of [STOP_EN, STOP_HI, STOP_BN]) {
    const found = pattern.exec(text);
    if (found?.[1]) return withBot(found[1], bots, "stop-task");
  }
  for (const pattern of [WORK_EN, WORK_HI, WORK_BN]) {
    const found = pattern.exec(text);
    if (found?.[1] && found[2]?.trim()) return withBot(found[1], bots, "work", found[2].trim());
  }
  // By name only: "open sales" may be a page, "open Riya" cannot.
  const thing = spokenThing(text);
  const named = thing ? matchBots(thing, bots).filter((bot) => sameName(thing, bot)) : [];
  const [only] = named;
  const then = "open-bot" as const;
  if (named.length > 1) return { kind: "which", then, choices: named };
  if (only) return { kind: "open-bot", botId: only.id, name: only.name };
  const place = await spokenPlace(text);
  if (place) return { kind: "app", id: place.id, place: place.place };
  return { kind: "none" };
}
