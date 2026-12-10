import { Show } from "solid-js";
import { t } from "../i18n";
import { dismissToast, toast } from "../toast";

/** The app's one toast (P1-9): a line, at most one Undo, and a close button. */
export function Toast() {
  return (
    <Show when={toast()}>
      {(item) => (
        <div
          class="undo-toast"
          classList={{ "undo-toast-error": item().tone === "error" }}
          role="status"
        >
          <span>{item().text}</span>
          <Show when={item().undo}>
            {(undo) => (
              <button
                type="button"
                onClick={() => {
                  dismissToast(item().id);
                  undo()();
                }}
              >
                {t("undo")}
              </button>
            )}
          </Show>
          <button type="button" aria-label={t("toastClose")} onClick={() => dismissToast()}>
            ×
          </button>
        </div>
      )}
    </Show>
  );
}
