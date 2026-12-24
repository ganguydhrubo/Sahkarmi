import { Show } from "solid-js";
import type { BotProfile } from "../../data";
import { errorText } from "../../failure-note";
import { frameWord } from "../../frame-words";
import { t } from "../../i18n";
import { AgentAvatar } from "../AgentAvatar";
import { LazyDialog as Dialog } from "../ui/LazyDialog";
import "./delete-coworker.css";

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
      title={frameWord("delete-ask", { name: props.bot.name })}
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
            {props.busy ? frameWord("deleting") : t("delete")}
          </button>
        </>
      }
    >
      <p id="bot-delete-description">{frameWord("delete-why")}</p>
      <Show when={props.error}>
        <p class="bot-delete-error">{errorText(props.error)}</p>
      </Show>
    </Dialog>
  );
}
