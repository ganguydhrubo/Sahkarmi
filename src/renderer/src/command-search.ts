import "./voice-commands";
import fuzzysort from "fuzzysort";
import {
  allCommands,
  type Command,
  commandLabel,
  RECENT_LIMIT,
  recentCommandIds,
} from "./commands";
import { tEnglish } from "./i18n";

/*
 * Ctrl+K search, kept apart from commands.ts so the fuzzy matcher loads only with the palette
 * (it is not part of the first screen's script).
 */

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
  options: { chatOnly?: boolean; limit?: number; spoken?: boolean } = {},
): Command[] {
  const limit = options.limit ?? 8;
  const recentIds = recentCommandIds();
  const items: Searchable[] = allCommands()
    .filter((command) => !options.chatOnly || command.chat)
    // Commands that need words (a workspace's name) are for spoken use; Ctrl+K cannot ask.
    .filter((command) => options.spoken || !command.args?.length)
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
