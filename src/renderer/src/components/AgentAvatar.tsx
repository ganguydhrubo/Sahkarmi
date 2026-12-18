import type { JSX } from "solid-js";
import type { CrewAvatar } from "../../../shared/ipc";
import { type CrewMember, crewMember, stableCrewMember } from "../crew";
import { teamLook, teamTint } from "../crew-looks";
import type { BotProfile } from "../data";

type AvatarSource = Pick<BotProfile, "avatarModel"> & Partial<Pick<BotProfile, "id">>;

interface AgentAvatarProps {
  bot?: AvatarSource;
  /**
   * A crew robot; `undefined` defers to the bot. `null` (no robot chosen) and old drawn
   * shapes now show a stable one of the five characters (owner, 18 Dec).
   */
  model?: CrewAvatar | null;
  /** Picks the character when there is no coworker (for example a sample row). */
  seed?: string;
  class?: string;
  style?: Record<string, string>;
  /**
   * The open chat's header: the robot shows its layered pose and nods or lifts an arm once
   * when the coworker starts or finishes a job (revamp.css, `data-live`). Lists leave it off,
   * so a long team list decodes one small still per robot and nothing moves at idle.
   */
  live?: boolean;
}

function joinClasses(...names: (string | undefined)[]): string {
  return names.filter((name): name is string => Boolean(name)).join(" ");
}

function CrewFace(props: {
  member: CrewMember;
  class?: string;
  style?: Record<string, string>;
  live?: boolean;
}) {
  const style = (): JSX.CSSProperties => ({
    ...(props.style ?? {}),
    "--crew-halo": props.member.halo,
  });
  return (
    <span
      class={joinClasses("bot-avatar crew-avatar", props.class)}
      style={style()}
      data-crew={props.member.id}
      data-live={props.live ? "" : undefined}
      aria-hidden="true"
    >
      <span class="crew-pose" aria-hidden="true" />
      <img class="crew-avatar-still" src={props.member.still} alt="" draggable={false} />
    </span>
  );
}

/**
 * A coworker's face: always one of the five characters. A coworker saved with an old drawn
 * shape (or no character) shows a stable one chosen from its id; the saved value stays on disk
 * unread, so going back to 0.41.0 still works (owner, 18 Dec).
 */
export function AgentAvatar(props: AgentAvatarProps) {
  const member = () =>
    (props.model !== undefined ? crewMember(props.model) : undefined) ??
    crewMember(teamLook(props.bot?.id)) ??
    crewMember(props.bot?.avatarModel) ??
    stableCrewMember(props.bot?.id ?? props.seed);
  // The same face twice in a team gets a tinted ring, so the two are told apart.
  const tint = () => (props.model === undefined ? teamTint(props.bot?.id) : 0);
  return (
    <CrewFace
      member={member()}
      class={`${props.class ?? ""}${tint() ? ` crew-tint crew-tint-${tint()}` : ""}`}
      style={props.style}
      live={props.live}
    />
  );
}
