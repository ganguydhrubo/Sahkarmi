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
   * Play the robot's idle and wave loops. Only the open chat's header and the avatar editor set
   * it; lists show the still frame, so a long team list does not decode dozens of loops.
   */
  live?: boolean;
}

/** Read once at load: reduced-motion users get a still frame instead of looping images. */
const REDUCED_MOTION: boolean = (() => {
  try {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches === true;
  } catch {
    return false;
  }
})();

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
      aria-hidden="true"
    >
      <span class="crew-pose" aria-hidden="true" />
      <Show
        when={props.live && !REDUCED_MOTION}
        fallback={
          <img class="crew-avatar-still" src={props.member.still} alt="" draggable={false} />
        }
      >
        <img class="crew-avatar-idle" src={props.member.idle} alt="" draggable={false} />
        <img
          class="crew-avatar-wave"
          src={props.member.wave}
          alt=""
          draggable={false}
          loading="lazy"
        />
      </Show>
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
