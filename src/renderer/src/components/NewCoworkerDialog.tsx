import { createSignal, Show } from "solid-js";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { Dialog } from "./ui/Dialog";

/** "+": a coworker gets its name first; closing this window adds nobody (A14 row 17). */
export default function NewCoworkerDialog(props: {
  onCreate: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  return (
    <Dialog
      title={t("newCoworker")}
      onClose={props.onClose}
      size="sm"
      foot={
        <>
          <button type="button" class="button-secondary" onClick={() => props.onClose()}>
            {t("cancel")}
          </button>
          <button
            type="submit"
            form="new-coworker-form"
            class="button-primary"
            disabled={busy() || !name().trim()}
          >
            {t("importCreate")}
          </button>
        </>
      }
    >
      <form
        id="new-coworker-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy() || !name().trim()) return;
          setBusy(true);
          setError(null);
          void props
            .onCreate(name().trim())
            .then(props.onClose)
            .catch((cause) => setError(errorText(cause)))
            .finally(() => setBusy(false));
        }}
      >
        <label class="workspace-team-field">
          <span>{t("targetName")}</span>
          <input
            data-autofocus
            maxLength={80}
            value={name()}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </label>
        <p class="workspace-team-hint">{t("newCoworkerNameHint")}</p>
        <Show when={error()}>
          <p class="center-view-error" role="alert">
            {error()}
          </p>
        </Show>
      </form>
    </Dialog>
  );
}
