import type { BotProfile } from "./data";

/**
 * The name to show for a coworker. Saved names are never changed: when two coworkers in the
 * same list share a name (two "New coworker"s), each gets its role after the name when the
 * roles differ, otherwise a stable number in id order, so the two rows and chat heads can be
 * told apart. Used for display only.
 */
export function displayName(
  bot: Pick<BotProfile, "id" | "name" | "role">,
  team: readonly Pick<BotProfile, "id" | "name" | "role">[],
): string {
  const key = (value: string) => value.trim().toLocaleLowerCase();
  const twins = team.filter((other) => key(other.name) === key(bot.name));
  if (twins.length < 2 || !twins.some((other) => other.id === bot.id)) return bot.name;
  const role = bot.role.trim();
  const roleTellsApart =
    role !== "" &&
    key(role) !== key(bot.name) &&
    twins.filter((other) => key(other.role) === key(role)).length === 1;
  if (roleTellsApart) return `${bot.name} · ${role}`;
  const order = [...twins].sort((a, b) => a.id.localeCompare(b.id));
  return `${bot.name} ${order.findIndex((other) => other.id === bot.id) + 1}`;
}

/** The names of a whole team at once, for a list: each row need not look at every other row. */
export function displayNames(
  team: readonly Pick<BotProfile, "id" | "name" | "role">[],
): Map<string, string> {
  const same = new Map<string, Pick<BotProfile, "id" | "name" | "role">[]>();
  for (const bot of team) {
    const key = bot.name.trim().toLocaleLowerCase();
    const group = same.get(key);
    if (group) group.push(bot);
    else same.set(key, [bot]);
  }
  const names = new Map<string, string>();
  for (const group of same.values())
    for (const bot of group) names.set(bot.id, displayName(bot, group));
  return names;
}

/** The line under a name: the role, unless it only repeats the name. */
export function roleLine(bot: Pick<BotProfile, "name" | "role">): string {
  const role = bot.role.trim();
  return role && role.toLocaleLowerCase() !== bot.name.trim().toLocaleLowerCase() ? role : "";
}
