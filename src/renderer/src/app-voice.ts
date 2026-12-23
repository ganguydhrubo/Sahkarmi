import { allCommands, type Command, commandLabel } from "./commands";
import { tEnglish } from "./i18n";
import { readSpokenLists } from "./voice-commands";

/**
 * Running Sahkarmi itself by voice in Hands-on (Part C). Commands, not clicks: a spoken request
 * runs the same Ctrl+K command a button runs, never a click inside Sahkarmi's own window.
 *
 * Risk levels (voice plan 5.3):
 *  0 look — open a place, go back, describe the page: runs at once.
 *  1 reversible — make a workspace, switch a feature, run a routine, mute: runs at once, with Undo.
 *  2 hard to undo / 3 critical — never run from here; the owner does it with the normal approval.
 * Locked (approvals, permissions, task queue, deciding approvals) has no command at all.
 */
export type CommandRisk = 0 | 1 | 2 | 3;

const LOOK = [
  /^go:/,
  /^settings:/,
  /^nav:/,
  /^app:find$/,
  /^bot:[^:]+$/,
  /^chat:(browser|coworker-settings|inspector-files|inspector-schedule|ask-side)$/,
  /^app:(help|tour|sidebar)$/,
  /^live:start$/,
];
const REVERSIBLE = [
  /^ws:(new|switch:|rename)/,
  /^feature:(on|off):/,
  /^routine:run:/,
  /^(schedule|workflow):run:/,
  /^bot:(mute|unread|edit|job|stop):/,
  /^app:(new-coworker|finish-sound|keep-awake|language:|refresh-models|check-updates)/,
  /^chat:(attach|schedule|teach|export)$/,
];

/** Critical (level 3): a spoken yes never counts, only the phone or the Allow button. */
const CRITICAL = [
  /^app:check-updates/,
  /^chat:export$/,
  /:send/,
  /:pay/,
  /:post/,
  /sign-?in/,
  /sign-?out/,
];

export function riskOf(id: string): CommandRisk {
  if (CRITICAL.some((pattern) => pattern.test(id))) return 3;
  if (LOOK.some((pattern) => pattern.test(id))) return 0;
  if (REVERSIBLE.some((pattern) => pattern.test(id))) return 1;
  return 2;
}

/**
 * The owner's OK for a level 2 or 3 command: the normal approval card (voice yes for level 2,
 * phone or Allow for both). Given by Hands-on, bound to its Live session; without it, nothing
 * above level 1 can run from here.
 */
export type AskOwner = (title: string, critical: boolean) => Promise<boolean>;

export interface FoundCommand {
  id: string;
  title: string;
  risk: CommandRisk;
  args: { name: string; description: string }[];
}

function describe(command: Command): FoundCommand {
  return {
    id: command.id,
    title: tEnglish(command.labelKey, command.labelValues),
    risk: riskOf(command.id),
    args: command.args ?? [],
  };
}

/** The few best commands for what the owner said (any language: the model passes the meaning). */
export async function findAppCommands(query: string, limit = 6): Promise<FoundCommand[]> {
  const [{ searchCommands }] = await Promise.all([import("./command-search"), readSpokenLists()]);
  return searchCommands(query, { limit, spoken: true }).map(describe);
}

export interface AppCommandOutcome {
  done: boolean;
  /** One short line for the Hands-on card: "Opened Settings › Phone". */
  line: string;
  /** Present for a reversible step: undoes it (Live shows Undo for 8 seconds). */
  undo?: () => unknown;
}

/** Runs one command by id. Never anything above level 1: those keep the owner's own approval. */
/** Part E: the command's family only ("bot-delete", "go-board"), never a coworker's id. */
function countCommand(id: string, risk: CommandRisk, outcome: "done" | "asked" | "refused"): void {
  const family = id
    .split(":")
    .slice(0, 2)
    .join("-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 40);
  const level = (["look", "reversible", "hard-undo", "critical"] as const)[risk];
  void import("./usage-counts").then((counts) =>
    counts.countVoiceCommand(family || "unknown", level, outcome),
  );
}

export async function runAppCommand(
  id: string,
  args: Record<string, string> = {},
  askOwner?: AskOwner,
  /** Called when a command that waited for the owner's OK has run (or was not allowed). */
  afterAsk?: (outcome: AppCommandOutcome) => void,
): Promise<AppCommandOutcome> {
  const command = allCommands().find((item) => item.id === id);
  if (!command) return { done: false, line: `No command "${id}". Use find_commands first.` };
  const risk = riskOf(id);
  const missing = (command.args ?? []).filter((arg) => !args[arg.name]?.trim());
  if (missing.length) {
    return {
      done: false,
      line: `Ask the owner for: ${missing.map((arg) => arg.description).join(" ")}`,
    };
  }
  if (risk >= 2) {
    countCommand(id, risk, askOwner ? "asked" : "refused");
    if (!askOwner) {
      return {
        done: false,
        line: "This needs the owner's own OK: ask them to do it with the button or from their phone.",
      };
    }
    // The card shows now; the exact command (this id, these words) runs only if it is allowed.
    const title = commandLabel(command);
    void askOwner(title, risk === 3).then(async (allowed) => {
      if (!allowed) {
        afterAsk?.({ done: false, line: `Not allowed: ${title}` });
        return;
      }
      await (command.runWith ? command.runWith(args) : command.run());
      afterAsk?.({ done: true, line: title });
    });
    return {
      done: false,
      line:
        risk === 3
          ? `Asked the owner on the approval card: ${title}. It needs their phone or the Allow button; a spoken yes does not count. It runs only when they allow it.`
          : `Asked the owner on the approval card: ${title}. They can say yes, use their phone, or press Allow. It runs only when they allow it.`,
    };
  }
  await (command.runWith ? command.runWith(args) : command.run());
  countCommand(id, risk, "done");
  const title = commandLabel(command);
  return { done: true, line: risk === 0 ? title : `${title} · Undo`, undo: command.undo };
}

/** Where the app is and what the page shows, for "what is this page?". Read from the screen. */
export function describeAppState(): string {
  const crumb = document
    .querySelector(".center-view-crumb, .topbar-title, header h1")
    ?.textContent?.trim();
  const heading = document
    .querySelector(".center-view h1, .center-view h2, .conversation-title")
    ?.textContent?.trim();
  const waiting = document.querySelectorAll(".inline-approvals .approval-card").length;
  const dialog = document
    .querySelector("[role=dialog], [role=alertdialog]")
    ?.getAttribute("aria-label");
  const lines = [
    `Place: ${crumb || heading || "Home"}`,
    heading && heading !== crumb ? `Heading: ${heading}` : "",
    dialog ? `Open dialog: ${dialog}` : "",
    waiting ? `Approvals waiting in this chat: ${waiting}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * The free voice path (no provider model): a short "open X" / "go to X" phrase opens that place
 * directly. Only look-only commands (level 0) run this way; anything else goes to the coworker as
 * words, as before. Verbs in the app's languages; the place is found by the Ctrl+K search.
 */
const OPEN_VERBS = [
  "open",
  "go to",
  "take me to",
  "switch to",
  "kholo",
  "khol do",
  "खोलो",
  "खोलें",
  "पर जाओ",
  "খোলো",
  "খুলুন",
  "যাও",
  "abre",
  "abrir",
  "ir a",
  "ouvre",
  "ouvrir",
  "aller à",
  "öffne",
  "gehe zu",
  "apri",
  "vai a",
  "открой",
  "перейди",
  "aç",
  "git",
  "打开",
  "去",
  "開いて",
  "열어",
  "otwórz",
  "abra",
  "open de",
];
const MAX_OPEN_WORDS = 6;
/** "Show X" opens a place only for approvals: "show the invoice" is work for the coworker. */
const SHOW_VERBS = [
  "show me",
  "show",
  "dikhao",
  "दिखाओ",
  "दिखाइए",
  "দেখাও",
  "দেখান",
  "muéstrame",
  "muestra",
  "montre",
  "zeig mir",
  "zeige",
  "zeig",
  "mostra",
  "mostrar",
  "mostre",
  "покажи",
  "göster",
  "اعرض",
  "أظهر",
  "הצג",
  "显示",
  "見せて",
  "보여줘",
  "pokaż",
  "toon",
];

/**
 * The Sahkarmi place a short spoken "open X" names ("open Settings" → its command), without
 * running it; `place` is the name as said, for asking when the app in front has it too.
 */
export async function spokenPlace(said: string): Promise<{ id: string; place: string } | null> {
  const shown = spokenThing(said, SHOW_VERBS);
  if (shown) {
    const [found] = await findAppCommands(shown, 1);
    return found?.id === "go:approvals" ? { id: found.id, place: shown } : null;
  }
  const place = spokenThing(said);
  if (!place) return null;
  if (/^(back|previous|पीछे|পিছনে)$/u.test(place)) return { id: "nav:back", place };
  const found = (await findAppCommands(place, 3)).filter((command) => command.risk === 0);
  const best = found[0];
  if (!best || best.args.length) return null;
  return { id: best.id, place };
}

/** What a short "open X" names, in the words said; null for any other sentence. */
export function spokenThing(said: string, verbs: readonly string[] = OPEN_VERBS): string | null {
  const text = said
    .toLowerCase()
    .replace(/[.!?।,]+$/u, "")
    .trim();
  if (!text || text.split(/\s+/).length > MAX_OPEN_WORDS) return null;
  const verb = verbs.find(
    (word) => text.startsWith(`${word} `) || text.endsWith(` ${word}`) || text === word,
  );
  if (!verb) return null;
  const place = (
    text.startsWith(`${verb} `) ? text.slice(verb.length) : text.slice(0, -verb.length)
  )
    .trim()
    .replace(/^(the|a)\s+/, "")
    .trim();
  return place || null;
}

export async function spokenOpen(said: string): Promise<AppCommandOutcome | null> {
  const found = await spokenPlace(said);
  return found ? runAppCommand(found.id) : null;
}
