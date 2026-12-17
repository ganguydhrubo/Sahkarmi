import { type JSX, Show } from "solid-js";
import type { BotAvatarColor, BotAvatarShape, CrewAvatar } from "../../../shared/ipc";
import { type CrewMember, crewMember } from "../crew";
import type { BotProfile } from "../data";
import { AgentMark } from "./AgentMark";

type AvatarSource = Pick<BotProfile, "avatarShape" | "avatarColor" | "accent" | "avatarModel">;

interface AgentAvatarProps {
  bot?: AvatarSource;
  shape?: BotAvatarShape;
  color?: BotAvatarColor;
  /** A crew robot; `null` forces the drawn mark, `undefined` defers to the bot. */
  model?: CrewAvatar | null;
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

/** A coworker's face: a crew robot when one is chosen, otherwise the drawn mark. */
export function AgentAvatar(props: AgentAvatarProps) {
  const shape = (): BotAvatarShape => props.shape ?? props.bot?.avatarShape ?? "blob";
  const color = (): BotAvatarColor => props.color ?? props.bot?.avatarColor ?? "orange";
  const member = () => crewMember(props.model !== undefined ? props.model : props.bot?.avatarModel);

  return (
    <Show
      when={member()}
      fallback={
        <span
          class={joinClasses(
            "bot-avatar",
            `bot-avatar-${props.bot?.accent ?? "neutral"}`,
            `bot-avatar-shape-${shape()}`,
            `bot-avatar-color-${color()}`,
            props.class,
          )}
          style={props.style}
          aria-hidden="true"
        >
          <AgentMark shape={shape()} color={color()} />
        </span>
      }
    >
      {(robot) => (
        <CrewFace member={robot()} class={props.class} style={props.style} live={props.live} />
      )}
    </Show>
  );
}
