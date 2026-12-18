import { createSignal } from "solid-js";
import type { CrewAvatar } from "../../shared/ipc";
import { CREW, crewMember } from "./crew";

/**
 * Which of the five characters each coworker shows. Spread across
 * the team: each such coworker, in a stable id order, gets the character its team uses least,
 * so a team of five shows five different faces (owner, 18 Dec). Display only; nothing is saved.
 */
const [looks, setLooks] = createSignal<ReadonlyMap<string, CrewAvatar>>(new Map());

const [tints, setTints] = createSignal<ReadonlyMap<string, number>>(new Map());

/**
 * 0 for the first coworker in a team with its character; 1, 2, ... for later ones with the same
 * character, so two of the same face are told apart by a tinted ring (owner, 18 Dec).
 */
export function teamTint(botId: string | undefined): number {
  return botId ? (tints().get(botId) ?? 0) : 0;
}

export function teamLook(botId: string | undefined): CrewAvatar | undefined {
  return botId ? looks().get(botId) : undefined;
}

/** Each coworker's character, chosen once and kept on this computer (owner, 18 Dec). */
const LOOKS_KEY = "sahkarmi:team-looks";

function readKept(): Record<string, CrewAvatar> {
  try {
    const value = JSON.parse(window.localStorage.getItem(LOOKS_KEY) ?? "{}");
    return value && typeof value === "object" ? (value as Record<string, CrewAvatar>) : {};
  } catch {
    return {};
  }
}

function writeKept(kept: Record<string, CrewAvatar>): void {
  try {
    window.localStorage.setItem(LOOKS_KEY, JSON.stringify(kept));
  } catch {
    // Storage blocked: the faces still hold until Sahkarmi closes.
  }
}

/**
 * Gives every coworker its character. A coworker that already has one keeps it for good, however
 * the team changes (added, removed, reordered). Only a coworker seen for the first time gets one:
 * its saved character when no one else shows it, else the one its team uses least, never the
 * same as its neighbours in the list. Nothing in the coworker's own data changes.
 */
export function assignTeamLooks(
  bots: readonly { id: string; avatarModel?: CrewAvatar | null; workspaceId?: string }[],
): ReadonlyMap<string, CrewAvatar> {
  const kept = readKept();
  let changed = false;
  const result = new Map<string, CrewAvatar>();
  const byTeam = new Map<string, typeof bots>();
  for (const bot of bots) {
    const team = bot.workspaceId ?? "";
    byTeam.set(team, [...(byTeam.get(team) ?? []), bot]);
  }
  for (const team of byTeam.values()) {
    const used = new Map<CrewAvatar, number>(CREW.map((member) => [member.id, 0]));
    for (const bot of team) {
      const look = crewMember(kept[bot.id]) ? kept[bot.id] : undefined;
      if (look) used.set(look, (used.get(look) ?? 0) + 1);
    }
    // Saved characters first, so a newcomer never takes one a teammate has chosen.
    for (const bot of team) {
      const saved = crewMember(bot.avatarModel) ? (bot.avatarModel as CrewAvatar) : null;
      if (kept[bot.id] || !saved || (used.get(saved) ?? 0) > 0) continue;
      kept[bot.id] = saved;
      used.set(saved, 1);
      changed = true;
    }
    team.forEach((bot, index) => {
      const known = kept[bot.id];
      if (known && crewMember(known)) {
        result.set(bot.id, known);
        return;
      }
      const saved = crewMember(bot.avatarModel) ? (bot.avatarModel as CrewAvatar) : null;
      const near = new Set([kept[team[index - 1]?.id ?? ""], kept[team[index + 1]?.id ?? ""]]);
      const pick =
        saved && (used.get(saved) ?? 0) === 0
          ? saved
          : (CREW.map((member) => member.id).sort(
              (a, b) =>
                (used.get(a) ?? 0) - (used.get(b) ?? 0) ||
                Number(near.has(a)) - Number(near.has(b)),
            )[0] as CrewAvatar);
      used.set(pick, (used.get(pick) ?? 0) + 1);
      kept[bot.id] = pick;
      changed = true;
      result.set(bot.id, pick);
    });
  }
  if (changed) writeKept(kept);
  const tintOf = new Map<string, number>();
  for (const team of byTeam.values()) {
    const seen = new Map<CrewAvatar, number>();
    for (const bot of team) {
      const look = result.get(bot.id);
      if (!look) continue;
      const n = seen.get(look) ?? 0;
      seen.set(look, n + 1);
      if (n > 0) tintOf.set(bot.id, Math.min(3, n));
    }
  }
  setTints(tintOf);
  setLooks(result);
  return result;
}
