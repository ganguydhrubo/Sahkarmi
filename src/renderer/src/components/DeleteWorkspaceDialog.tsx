import { createMemo, createSignal, For, Show } from "solid-js";
import type { DeleteWorkspaceInput, WorkspaceState } from "../../../shared/ipc";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { Dialog } from "./ui/Dialog";

/**
 * Deleting one workspace, from its own row in the workspace switcher (A12: the owner could not
 * find it inside the team dialog). Its coworkers move to another workspace or are deleted with
 * it; a confirm step says which. The last workspace cannot be deleted, and the dialog says why.
 */
export default function DeleteWorkspaceDialog(props: {
  workspaceId: string;
  workspaces: WorkspaceState;
  onDelete: (input: DeleteWorkspaceInput) => Promise<void>;
  onClose: () => void;
  returnFocus?: () => HTMLElement | null | undefined;
}) {
  const workspace = createMemo(() =>
    props.workspaces.workspaces.find((item) => item.id === props.workspaceId),
  );
  const others = createMemo(() =>
    props.workspaces.workspaces.filter((item) => item.id !== props.workspaceId),
  );
  const [moveTo, setMoveTo] = createSignal(others()[0]?.id ?? "");
  const [confirming, setConfirming] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  async function remove() {
    setError(null);
    try {
      await props.onDelete({ workspaceId: props.workspaceId, moveCoworkersTo: moveTo() || null });
      props.onClose();
    } catch (cause) {
      setError(errorText(cause));
    }
  }

  return (
    <Dialog
      title={`${t("deleteWorkspace")}: ${workspace()?.name ?? ""}`}
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      size="sm"
    >
      <Show when={others().length > 0} fallback={<p>{t("deleteWorkspaceOnlyOne")}</p>}>
        <p class="workspace-team-hint">{t("deleteWorkspaceHint")}</p>
        <label class="workspace-team-field">
          <span>{t("deleteWorkspaceCoworkers")}</span>
          <select onChange={(event) => setMoveTo(event.currentTarget.value)}>
            <For each={others()}>
              {(item) => (
                <option value={item.id} selected={item.id === moveTo()}>
                  {t("deleteWorkspaceMoveTo")} {item.name}
                </option>
              )}
            </For>
            <option value="" selected={!moveTo()}>
              {t("deleteWorkspaceDeleteCoworkers")}
            </option>
          </select>
        </label>
        <Show
          when={confirming()}
          fallback={
            <button type="button" class="button-danger-quiet" onClick={() => setConfirming(true)}>
              {t("deleteWorkspace")}
            </button>
          }
        >
          <p class="workspace-team-confirm" role="alert">
            {moveTo() ? t("deleteWorkspaceConfirmMove") : t("deleteWorkspaceConfirmDelete")}
          </p>
          <button type="button" class="dlg-btn" onClick={() => setConfirming(false)}>
            {t("cancel")}
          </button>
          <button type="button" class="button-danger-quiet" onClick={() => void remove()}>
            {t("deleteWorkspaceConfirm")}
          </button>
        </Show>
      </Show>
      <Show when={error()}>
        <p class="workspace-error" role="alert">
          {error()}
        </p>
      </Show>
    </Dialog>
  );
}
