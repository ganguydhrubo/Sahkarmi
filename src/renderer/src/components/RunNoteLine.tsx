import { Show } from "solid-js";
import type { RunNote } from "../../../shared/ipc";
import { type FailureNote, failureNote } from "../failure-note";
import { t } from "../i18n";
import { language, speechLocale } from "../preferences";

function when(iso: string | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(speechLocale(), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** The cause in the app's language. The service writes its sentences in English only, so in any
    other language a cause without a known reason is the plain line, with the sentence behind it. */
function cause(note: RunNote): FailureNote {
  if (!note.detail) return { body: "" };
  const said = failureNote(note.detail, note.reason);
  if (said.details || language() === "en") return said;
  return { body: t("failInside"), details: note.detail };
}

/** The plain sentence for why a scheduled task or routine ran late, waited or did not start. */
export function runNoteText(note: RunNote): string {
  switch (note.kind) {
    case "late":
      return t("runNoteLate", { at: when(note.at), due: when(note.dueAt) });
    case "paused":
      return t("runNotePaused", { at: when(note.at) });
    case "busy":
      return t("runNoteBusy", { at: when(note.at) });
    default:
      return t("runNoteFailed", {
        at: when(note.at),
        detail: cause(note).body,
      });
  }
}

/** One small line under a task or routine, shown only when its last run was not on time. */
export function RunNoteLine(props: { note: RunNote | null | undefined }) {
  return (
    <Show when={props.note}>
      {(note) => (
        <small class="run-note" classList={{ "run-note-failed": note().kind === "failed" }}>
          {runNoteText(note())}
          <Show when={note().kind === "failed" && cause(note()).details}>
            {(details) => (
              <details class="message-details">
                <summary>{t("mcpxInstallLog")}</summary>
                <pre dir="auto">{details()}</pre>
              </details>
            )}
          </Show>
        </small>
      )}
    </Show>
  );
}
