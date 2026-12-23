import type { BotProfile } from "./data";

const NO_MESSAGES = new Set(["", "No messages yet"]);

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
