import { Show } from "solid-js";
import type { BotProfile } from "../../data";
import { t } from "../../i18n";
import { AgentAvatar } from "../AgentAvatar";
import { LazyDialog as Dialog } from "../ui/LazyDialog";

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
  /** The coworker's row or ⋯ button, which opened the menu that opened this. */
  returnFocus?: () => HTMLElement | null | undefined;
}) {
  return (
    <Dialog
      role="alertdialog"
      size="sm"
      class="bot-delete-dialog"
      backdropClass="bot-delete-backdrop"
      titleId="bot-delete-title"
      describedBy="bot-delete-description"
      title={`Delete ${props.bot.name}?`}
      icon={<AgentAvatar bot={props.bot} style={{ width: "36px", height: "36px" }} />}
      locked={props.busy}
      onClose={() => props.onCancel()}
      returnFocus={props.returnFocus}
      foot={
        <>
          <button
            type="button"
            class="dlg-btn"
            disabled={props.busy}
            onClick={() => props.onCancel()}
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            class="dlg-danger bot-delete-confirm"
            disabled={props.busy}
            onClick={() => props.onConfirm()}
          >
            {props.busy ? "Deleting…" : t("delete")}
          </button>
        </>
      }
    >
      <p id="bot-delete-description">{DELETE_EXPLANATION}</p>
      <Show when={props.error}>
        <p class="bot-delete-error">{props.error}</p>
      </Show>
    </Dialog>
  );
}
