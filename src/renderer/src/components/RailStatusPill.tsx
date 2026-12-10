import { Show } from "solid-js";
import type { UpdateStatus } from "../../../shared/ipc";
import { t } from "../i18n";

const APP_UPDATE_PHASES = ["available", "downloading", "ready", "installing", "error"];

/**
 * One status pill at the foot of the Simple rail, in place of the floating update button, the
 * sidebar update bar and the "AI updates" footer. It names the most important news (a Sahkarmi
 * update first, then an AI tool update, then new models) and opens Settings › Updates, where
 * every action is. Hidden when there is nothing new.
 */
export function RailStatusPill(props: {
  update: UpdateStatus;
  newModels: number;
  toolUpdates: number;
  onOpen: () => void;
}) {
  const appUpdate = () => APP_UPDATE_PHASES.includes(props.update.phase);
  const text = (): string | null => {
    switch (props.update.phase) {
      case "ready":
        return t("updateBarReady");
      case "downloading":
        return t("updateBarDownloading", { progress: String(props.update.progress ?? 0) });
      case "installing":
        return t("updateBarInstalling");
      case "available":
        return t("updateBarAvailable");
      case "error":
        return t("updateActionFailed");
    }
    if (props.toolUpdates > 0) return t("pillToolUpdate");
    if (props.newModels > 0) return t("pillNewModels", { count: String(props.newModels) });
    return null;
  };
  return (
    <Show when={text()}>
      {(label) => (
        <button
          type="button"
          class="rail-status-pill"
          classList={{
            "rail-status-pill-app": appUpdate(),
            "rail-status-pill-ready": props.update.phase === "ready",
            "rail-status-pill-error": props.update.phase === "error",
          }}
          title={t("pillOpenUpdates", { status: label() })}
          aria-label={t("pillOpenUpdates", { status: label() })}
          onClick={() => props.onOpen()}
        >
          <span class="rail-status-dot" aria-hidden="true" />
          <span class="rail-status-text">{label()}</span>
        </button>
      )}
    </Show>
  );
}
