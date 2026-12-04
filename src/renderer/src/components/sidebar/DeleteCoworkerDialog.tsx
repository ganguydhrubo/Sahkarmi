import { Show } from "solid-js";
import { Portal } from "solid-js/web";
import type { BotProfile } from "../../data";
import { t } from "../../i18n";
import { AgentAvatar } from "../AgentAvatar";

const DELETE_EXPLANATION =
  "This removes the coworker, its queue, schedules, approvals and managed files used only by " +
  "that conversation. Its workspace folder and CLI history stay on this computer.";

/** Asks before a coworker is removed; stays open with the reason when removing fails. */
export function DeleteCoworkerDialog(props: {
  bot: BotProfile;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Portal>
      <div
        class="bot-delete-backdrop"
        role="presentation"
        onPointerDown={(event) => {
          event.stopPropagation();
          if (event.target === event.currentTarget && !props.busy) props.onCancel();
        }}
      >
        <section
          class="bot-delete-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="bot-delete-title"
          aria-describedby="bot-delete-description"
        >
          <AgentAvatar
            bot={props.bot}
            style={{ width: "44px", height: "44px", "margin-bottom": "15px" }}
          />
          <h2 id="bot-delete-title">{`Delete ${props.bot.name}?`}</h2>
          <p id="bot-delete-description">{DELETE_EXPLANATION}</p>
          <Show when={props.error}>
            <p class="bot-delete-error">{props.error}</p>
          </Show>
          <div class="bot-delete-actions">
            <button type="button" disabled={props.busy} onClick={() => props.onCancel()}>
              {t("cancel")}
            </button>
            <button
              type="button"
              class="bot-delete-confirm"
              disabled={props.busy}
              onClick={() => props.onConfirm()}
            >
              {props.busy ? "Deleting…" : t("delete")}
            </button>
          </div>
        </section>
      </div>
    </Portal>
  );
}
