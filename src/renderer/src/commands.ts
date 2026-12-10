import fuzzysort from "fuzzysort";
import { createSignal } from "solid-js";
import { type MessageKey, t, tEnglish } from "./i18n";

/**
 * One thing the owner can do from Ctrl+K (and, for chat commands, from "/" in the message box).
 * The label is an i18n key, so the row reads in the app language and is also found by its
 * English words.
 */
export interface Command {
  /** Stable id: "go:board", "settings:voice", "bot:mute:<id>", "chat:attach". */
  id: string;
  labelKey: MessageKey;
  /** Values for the label's {placeholders}, such as a coworker's name. */
  labelValues?: Record<string, string>;
  /** Where the command lives, shown in small text before the label ("Settings ›"). */
  breadcrumbKey: MessageKey;
  /** The keyboard shortcut, as shown to the owner ("Ctrl+N"). */
  shortcut?: string;
  /** Extra words that should find it ("phone" finds Telegram). Not shown. */
  aliases?: string[];
  /** Offered by "/" in the message box. */
  chat?: boolean;
  run: () => void;
}

export type CommandSource = () => Command[];

const [sources, setSources] = createSignal<ReadonlyMap<string, CommandSource>>(new Map());

/**
 * Adds (or replaces) the commands of one part of the app. The source is a function, so the list
 * follows the app: a coworker that is added shows up without registering again. Returns the
 * function that removes them; components call it from onCleanup.
 */
export function registerCommands(owner: string, source: CommandSource): () => void {
  setSources((current) => new Map(current).set(owner, source));
  return () =>
    setSources((current) => {
      if (current.get(owner) !== source) return current;
      const next = new Map(current);
      next.delete(owner);
      return next;
    });
}

/** Every registered command, in registration order (ids are unique: a later one wins). */
export function allCommands(): Command[] {
  const byId = new Map<string, Command>();
  for (const source of sources().values()) {
    for (const command of source()) byId.set(command.id, command);
  }
  return [...byId.values()];
}

export function commandLabel(command: Command): string {
  return t(command.labelKey, command.labelValues);
}

const RECENT_KEY = "sahkarmi:recent-commands";
const RECENT_LIMIT = 8;

function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

const [recent, setRecent] = createSignal<string[]>(readRecent());

/** Runs a command and remembers it, so it is offered first next time. */
export function runCommand(command: Command): void {
  const next = [command.id, ...recent().filter((id) => id !== command.id)].slice(0, RECENT_LIMIT);
  setRecent(next);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Remembering recent commands is a convenience only.
  }
  command.run();
}

interface Searchable {
  command: Command;
  label: string;
  english: string;
  aliases: string;
  recentRank: number;
}

/**
 * The commands that match `query`: fuzzy over the label in the app language, the English label
 * and the aliases. Recently used commands come first when nothing is typed and win ties after.
 */
export function searchCommands(
  query: string,
  options: { chatOnly?: boolean; limit?: number } = {},
): Command[] {
  const limit = options.limit ?? 8;
  const recentIds = recent();
  const items: Searchable[] = allCommands()
    .filter((command) => !options.chatOnly || command.chat)
    .map((command) => {
      const rank = recentIds.indexOf(command.id);
      return {
        command,
        label: commandLabel(command),
        english: tEnglish(command.labelKey, command.labelValues),
        aliases: (command.aliases ?? []).join(" "),
        recentRank: rank < 0 ? RECENT_LIMIT : rank,
      };
    });
  const needle = query.trim();
  if (!needle) {
    return items
      .filter((item) => options.chatOnly || item.recentRank < RECENT_LIMIT)
      .sort((left, right) => left.recentRank - right.recentRank)
      .slice(0, limit)
      .map((item) => item.command);
  }
  const results = fuzzysort.go(needle, items, {
    keys: ["label", "english", "aliases"],
    threshold: 0.3,
    limit: limit * 3,
  });
  return [...results]
    .map((result) => ({
      item: result.obj,
      // A recent command gets a small lift, enough to win a near tie.
      score: result.score + (RECENT_LIMIT - result.obj.recentRank) * 0.01,
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map((entry) => entry.item.command);
}

/** For tests: forget registrations and recents. */
export function resetCommandsForTests(): void {
  setSources(new Map());
  setRecent([]);
}

const [paletteRequest, setPaletteRequest] = createSignal<{ chatOnly: boolean } | null>(null);

/** The latest ask to open the palette from inside a screen ("/" in the message box). */
export { paletteRequest };

export function openPalette(options: { chatOnly?: boolean } = {}): void {
  setPaletteRequest({ chatOnly: options.chatOnly === true });
}
