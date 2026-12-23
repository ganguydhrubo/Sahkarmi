import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import type { AgentProviderId, AgentProviderStatus } from "../../../shared/ipc";
import { t } from "../i18n";
import { protectionWord } from "./protection-words";
import "./memory-line.css";

/** After this long another AI that is ready is offered, once per message, never by itself. */
export const SLOW_START_MS = 20_000;

/** AIs that cost nothing: a free one is never offered a charged one in its place. */
const FREE: readonly AgentProviderId[] = ["opencode", "antigravity"];
/** AIs that may run on this PC: their messages are never offered to one outside. */
const MAY_BE_LOCAL: readonly AgentProviderId[] = ["openmodel", "goose"];

/** The ready AI to offer instead of a slow one (A17 point 4), or null when none is right. */
export function readyInstead(
  own: AgentProviderId,
  ownModelIsHis: boolean,
  providers: readonly AgentProviderStatus[],
): AgentProviderId | null {
  if (ownModelIsHis || MAY_BE_LOCAL.includes(own)) return null;
  const ready = providers.filter(
    (row) => row.id !== own && row.state === "available" && !MAY_BE_LOCAL.includes(row.id),
  );
  const allowed = FREE.includes(own) ? ready.filter((row) => FREE.includes(row.id)) : ready;
  return allowed[0]?.id ?? null;
}

/** A message waits for its AI to start: what is happening now, in one line that changes. */
export function AiStartLine(props: {
  waiting: boolean;
  provider: AgentProviderId;
  /** The coworker runs on the owner's own model or endpoint. */
  ownModel: boolean;
  providers: readonly AgentProviderStatus[];
  nameOf: (provider: AgentProviderId) => string;
  onAnswerWith: (provider: AgentProviderId) => void;
  /** Opens the AI settings, when no other AI is ready. */
  onChoose?: () => void;
}) {
  const [waitedMs, setWaitedMs] = createSignal(0);
  createEffect(() => {
    if (!props.waiting) return;
    const since = Date.now();
    setWaitedMs(0);
    const timer = setInterval(() => setWaitedMs(Date.now() - since), 1_000);
    onCleanup(() => clearInterval(timer));
  });
  const row = () => props.providers.find((item) => item.id === props.provider);
  const name = () => props.nameOf(props.provider);
  const instead = () =>
    waitedMs() >= SLOW_START_MS
      ? readyInstead(props.provider, props.ownModel, props.providers)
      : null;
  // Not for his own model: there he chose that nothing leaves this PC.
  const stuck = () =>
    waitedMs() >= SLOW_START_MS &&
    !instead() &&
    !props.ownModel &&
    !MAY_BE_LOCAL.includes(props.provider);
  const line = () => {
    const status = row();
    if (status?.startStage === "sign-in") return t("aiStartSignIn", { ai: name() });
    const usual = status?.usualStartMs;
    const left = usual
      ? Math.ceil((usual - (Date.now() - (status?.startingSince ?? Date.now()))) / 5_000) * 5
      : 0;
    waitedMs();
    return left > 0
      ? t("aiStartAbout", { ai: name(), seconds: String(left) })
      : t("aiStart", { ai: name() });
  };
  return (
    <Show when={props.waiting}>
      <div class="memory-line" role="status">
        <Show
          when={instead()}
          fallback={
            <>
              {line()}
              {/* C1: no other AI is ready, so the way on is to connect one. */}
              <Show when={stuck() && props.onChoose}>
                {" "}
                {protectionWord("connect")}{" "}
                <button type="button" class="link-button" onClick={() => props.onChoose?.()}>
                  {protectionWord("choose")}
                </button>
              </Show>
            </>
          }
        >
          {(other) => (
            <>
              {t("aiStartSlow", { ai: name(), other: props.nameOf(other()) })}{" "}
              <button type="button" class="link-button" onClick={() => props.onAnswerWith(other())}>
                {t("aiStartAnswer", { other: props.nameOf(other()) })}
              </button>
            </>
          )}
        </Show>
      </div>
    </Show>
  );
}
