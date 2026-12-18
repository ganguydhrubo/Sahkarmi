import { createSignal } from "solid-js";
import type { CrewAvatar } from "../../shared/ipc";
import { CREW, crewMember } from "./crew";

/**
 * Which of the five characters each coworker shows. Spread across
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
    // The team in its list order: neighbours in the list never share a face, and the first five
    // are all different. A saved character is kept by the first coworker that has it; a second
    // coworker with the same saved character shows another (owner, 18 Dec: Maya and Omar looked
    // the same). Nothing saved changes.
    const used = new Map<CrewAvatar, number>(CREW.map((member) => [member.id, 0]));
    const looksInOrder: (CrewAvatar | null)[] = team.map(() => null);
    team.forEach((bot, index) => {
      const saved = crewMember(bot.avatarModel) ? (bot.avatarModel as CrewAvatar) : null;
      if (saved && (used.get(saved) ?? 0) === 0) {
        used.set(saved, 1);
        looksInOrder[index] = saved;
      }
    });
    team.forEach((_bot, index) => {
      if (looksInOrder[index]) return;
      const near = new Set([looksInOrder[index - 1], looksInOrder[index + 1]]);
      const pick = CREW.map((member) => member.id).sort(
        (a, b) =>
          (used.get(a) ?? 0) - (used.get(b) ?? 0) || Number(near.has(a)) - Number(near.has(b)),
      )[0] as CrewAvatar;
      used.set(pick, (used.get(pick) ?? 0) + 1);
      looksInOrder[index] = pick;
    });
    team.forEach((bot, index) => {
      result.set(bot.id, looksInOrder[index] as CrewAvatar);
    });
  }
  setLooks(result);
  return result;
}
