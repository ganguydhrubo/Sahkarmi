import type { BotProfile } from "./data";
import { frameWord } from "./frame-words";
import { friendlyTaskText } from "./message-display";

/** Kept in the stored coworker by the app itself, never shown as it is (see previewLine). */
export const NO_MESSAGES_PREVIEW = "No messages yet";
export const TEAM_PLAN_PREVIEW = "Planned the team's steps";
const NO_MESSAGES = new Set(["", NO_MESSAGES_PREVIEW]);

/** The last line of a chat as a person reads it: the app's own two lines in the app's language. */
export function previewLine(preview: string): string {
  if (preview === NO_MESSAGES_PREVIEW) return frameWord("no-messages");
  return preview === TEAM_PLAN_PREVIEW ? frameWord("team-planned") : friendlyTaskText(preview);
}

/**
 * A coworker made with "+" and never used: no name of its own, no role, no chat (A13 point 24:
 * 26 of them sat in one workspace). "+" opens such a one again instead of making another.
 */
export function isEmptyCoworker(bot: BotProfile): boolean {
  return (
    bot.name.trim().toLowerCase() === "new coworker" &&
    !bot.role.trim() &&
    !(bot.description ?? "").trim() &&
    !bot.threadId &&
    !bot.template &&
    !bot.branchedFrom &&
    NO_MESSAGES.has(bot.preview.trim())
  );
}
