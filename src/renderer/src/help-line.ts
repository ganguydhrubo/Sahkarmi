/**
 * The ready line in the message box while a coworker waits for help on a page (3q). It is in the
 * language the owner writes to that coworker in, which is often not the language of the app.
 */
const SIGN_IN = 0;
const STEP = 1;

const LINES: Record<string, readonly [string, string]> = {
  bn: ["লগইন হয়ে গেছে, এগিয়ে যাও", "হয়ে গেছে, এগিয়ে যাও"],
  "bn-latin": ["Login hoye geche, continue koro", "Hoye geche, continue koro"],
  hi: ["लॉगिन हो गया, आगे बढ़ो", "हो गया, आगे बढ़ो"],
  "hi-latin": ["Login ho gaya, continue karo", "Ho gaya, continue karo"],
  en: ["Login done, continue", "This is done, continue"],
};

const SCRIPTS: ReadonlyArray<readonly [string, RegExp]> = [
  ["bn", /[\u0980-\u09ff]/],
  ["hi", /[\u0900-\u097f]/],
];
const BENGALI =
  /\b(koro|korte|kore|korbe|hoye|hoyeche|geche|amar|tumi|kaj|kaaj|ekta|dao|ache|bolo)\b/i;
const HINDI = /\b(karo|karna|kar|hai|hain|kya|mera|mujhe|gaya|raha|nahi|bhejo|banao|dijiye|aur)\b/i;
const ENGLISH = /\b(the|and|please|this|that|with|make|send|open|find|write|is|to|for|my)\b/i;

function languageOf(text: string): string | null {
  for (const [name, letters] of SCRIPTS) if (letters.test(text)) return name;
  if (BENGALI.test(text)) return "bn-latin";
  if (HINDI.test(text)) return "hi-latin";
  return ENGLISH.test(text) && /^[\x20-\x7e\s]*$/.test(text) ? "en" : null;
}

/** `own` is what the owner wrote here, newest first; `app` is the app's language and its line. */
export function helpReadyLine(
  own: readonly string[],
  signIn: boolean,
  app: { language: string; line: string },
): string {
  const written = own
    .slice(0, 5)
    .map(languageOf)
    .find((one) => one !== null);
  return LINES[written ?? app.language]?.[signIn ? SIGN_IN : STEP] ?? app.line;
}
