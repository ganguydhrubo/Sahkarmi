import { createEffect, createSignal, For, on, Show } from "solid-js";
import { t } from "../i18n";
import type { RatedTurn } from "./TaskThumbs";
import "./task-changes.css";

const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/**
 * "Changes: 2" on a finished task (A14 row 8): opens the files it changed, with Undo. Nothing is
 * drawn when there is nothing to put back.
 */
export function TaskChanges(props: { turn: RatedTurn }) {
  const [files, setFiles] = createSignal<string[]>([]);
  const [result, setResult] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  createEffect(
    on(
      () => `${props.turn.botId}\n${props.turn.turnId}`,
      () => {
        setResult(null);
        void window.sahkarmi?.undo
          ?.files?.({ ...props.turn })
          .then((list) => setFiles(list ?? []))
          .catch(() => setFiles([]));
      },
    ),
  );
  const undo = () => {
    setBusy(true);
    void window.sahkarmi?.undo
      ?.turn?.({ ...props.turn })
      .then(({ restored, kept }) =>
        setResult(
          [
            restored > 0 ? t("undoDone", { count: String(restored) }) : t("undoNothing"),
            kept > 0 && t("undoKept", { count: String(kept) }),
          ]
            .filter(Boolean)
            .join(" "),
        ),
      )
      .catch(() => setResult(t("undoNothing")))
      .finally(() => setBusy(false));
  };
  return (
    <Show when={files().length > 0}>
      <details class="task-changes" data-turn-files>
        <summary>{t("changesCount", { count: String(files().length) })}</summary>
        <ul>
          <For each={files()}>{(path) => <li title={path}>{fileName(path)}</li>}</For>
        </ul>
        <Show
          when={result()}
          fallback={
            <button type="button" class="link-button" disabled={busy()} onClick={undo}>
              {t("undoButton")}
            </button>
          }
        >
          {(text) => <p role="status">{text()}</p>}
        </Show>
      </details>
    </Show>
  );
}
