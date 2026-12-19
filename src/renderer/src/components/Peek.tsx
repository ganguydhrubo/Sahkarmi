import { onMount, Show } from "solid-js";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { PeekMessage } from "../office/OfficePeek";
import "../office/office.css";
import { useDismiss } from "./ui/floating";

/**
 * A quick look at one coworker from any page (the Office pattern): a short message without
 * leaving, and "Open chat" for the full conversation. Esc or × closes it.
 */
export function CoworkerPeek(props: {
  bot: BotProfile;
  onSend?: (botId: string, text: string) => Promise<boolean>;
  onOpenChat: (botId: string) => void;
  onClose: () => void;
}) {
  let closeButton: HTMLButtonElement | undefined;
  let card: HTMLElement | undefined;
  // The name that opened it: presses on it are its own, and Esc gives focus back to it.
  const opener = document.activeElement;
  useDismiss({ surface: () => card, keep: () => opener, onClose: () => props.onClose() });
  onMount(() => closeButton?.focus({ preventScroll: true }));
  return (
    <aside
      ref={card}
      class="office-peek coworker-peek"
      role="dialog"
      aria-label={t("officePeekLabel", { name: props.bot.name })}
    >
      <header class="office-peek-head">
        <div>
          <strong class="office-peek-name">{props.bot.name}</strong>
          <Show when={props.bot.role}>
            <span class="office-peek-role">{props.bot.role}</span>
          </Show>
        </div>
        <button
          type="button"
          class="office-peek-close"
          ref={closeButton}
          aria-label={t("officePeekClose")}
          onClick={() => props.onClose()}
        >
          ×
        </button>
      </header>
      <Show when={props.onSend}>{(send) => <PeekMessage bot={props.bot} onSend={send()} />}</Show>
      <button type="button" class="office-peek-open" onClick={() => props.onOpenChat(props.bot.id)}>
        {t("officePeekOpenChat")} →
      </button>
    </aside>
  );
}
