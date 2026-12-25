import { createSignal, Show } from "solid-js";
import type { UpdateStatus } from "../../../shared/ipc";
import { t } from "../i18n";
import { updateReasonWord, updateWhen, updateWord } from "./update-words";

export function UpdateControl(props: { status: UpdateStatus; onAction: () => Promise<void> }) {
  const [error, setError] = createSignal<string | null>(null);
  const busy = () => ["checking", "downloading", "installing"].includes(props.status.phase);
  /** The line under the button, in the owner's language where the reason is known. */
  const line = () => {
    const { failure, note, message } = props.status;
    if (note) return updateWord(note);
    if (!failure) return message;
    const reason = updateReasonWord(failure.reason, failure.code);
    if (failure.where === "check") return updateWord("check", { reason });
    if (failure.where === "download") return updateWord("download", { reason });
    // The service's own sentence is English and carries the raw reason (A20 point 1).
    if (failure.where === "install") return updateWord("install");
    return message;
  };
  const label = () => {
    switch (props.status.phase) {
      case "checking":
        return t("updateChecking");
      case "downloading":
        return `${t("updateDownloading")} ${props.status.progress ?? 0}%`;
      case "ready":
        return t("updateRestart");
      case "installing":
        return t("updateInstalling");
      case "available":
        return t("updateDownload");
      case "error":
        return t("updateRetry");
      default:
        return t("checkUpdates");
    }
  };
  return (
    <div class="update-control">
      <button
        type="button"
        disabled={busy()}
        onClick={() => {
          setError(null);
          void props.onAction().catch(() => setError(t("updateActionFailed")));
        }}
      >
        {label()}
      </button>
      <Show when={props.status.phase === "downloading"}>
        <progress
          max="100"
          value={props.status.progress ?? 0}
          aria-label={t("updateDownloading")}
        />
      </Show>
      <Show when={props.status.availableVersion}>
        <span class="settings-meta">v{props.status.availableVersion}</span>
      </Show>
      <Show when={props.status.phase === "up-to-date"}>
        <p class="settings-meta" role="status">
          {t("updateCurrent")}
        </p>
      </Show>
      <Show when={line() || error()}>
        <p class="settings-meta" role="status">
          {error() ?? line()}
        </p>
      </Show>
    </div>
  );
}

/** Where this copy came from, the newest version and how the last try ended (A15 point 5). */
export function UpdateFacts(props: { status: UpdateStatus }) {
  const origin = () => {
    const from = props.status.origin;
    // "It updates itself" would be untrue beside "no updates in this copy".
    if (from === "installer" && props.status.phase === "unsupported") return "";
    return from && from !== "other" ? updateWord(from) : "";
  };
  const newest = () =>
    props.status.availableVersion ??
    (props.status.phase === "up-to-date" ? props.status.currentVersion : null);
  const last = () => {
    const tried = props.status.lastTry;
    if (!tried) return "";
    const values = { version: tried.version, when: updateWhen(tried.at) };
    return tried.ok
      ? updateWord("lastOk", values)
      : updateWord("lastBad", { ...values, reason: updateReasonWord(tried.reason, tried.code) });
  };
  return (
    <>
      <Show when={origin()}>
        <p class="settings-meta">{origin()}</p>
      </Show>
      <Show when={newest()}>
        {(version) => <p class="settings-meta">{updateWord("newest", { version: version() })}</p>}
      </Show>
      <Show when={last()}>
        <p class="settings-meta">{last()}</p>
      </Show>
    </>
  );
}
