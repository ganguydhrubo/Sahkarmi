import { createSignal } from "solid-js";
import type { CrewAvatar } from "../../shared/ipc";
import { CREW, crewMember } from "./crew";

/**
 * Which of the five characters each coworker without its own character shows. Spread across
 * the team: each such coworker, in a stable id order, gets the character its team uses least,
 * so a team of five shows five different faces (owner, 18 Dec). Display only; nothing is saved.
 */
const [looks, setLooks] = createSignal<ReadonlyMap<string, CrewAvatar>>(new Map());

export function teamLook(botId: string | undefined): CrewAvatar | undefined {
  return botId ? looks().get(botId) : undefined;
}

export function assignTeamLooks(
  bots: readonly { id: string; avatarModel?: CrewAvatar | null; workspaceId?: string }[],
): ReadonlyMap<string, CrewAvatar> {
  const result = new Map<string, CrewAvatar>();
  const byTeam = new Map<string, typeof bots>();
  for (const bot of bots) {
    const team = bot.workspaceId ?? "";
    byTeam.set(team, [...(byTeam.get(team) ?? []), bot]);
  }
  for (const team of byTeam.values()) {
    const used = new Map<CrewAvatar, number>(CREW.map((member) => [member.id, 0]));
    for (const bot of team) {
      if (crewMember(bot.avatarModel))
        used.set(bot.avatarModel as CrewAvatar, (used.get(bot.avatarModel as CrewAvatar) ?? 0) + 1);
    }
    for (const bot of [...team].sort((a, b) => a.id.localeCompare(b.id))) {
      if (crewMember(bot.avatarModel)) continue;
      const pick = CREW.map((member) => member.id).sort(
        (a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0),
      )[0] as CrewAvatar;
      used.set(pick, (used.get(pick) ?? 0) + 1);
      result.set(bot.id, pick);
    }
  }
  setLooks(result);
  return result;
}
