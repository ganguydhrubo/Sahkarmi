import { Show } from "solid-js";
import type { UpdateStatus } from "../../../shared/ipc";
import { t } from "../i18n";

const APP_UPDATE_PHASES = ["available", "downloading", "ready", "installing", "error"];

/**
 * One "Updates" button at the foot of the Simple rail, in place of the floating update button,
 * the sidebar update bar and the "AI updates" footer. It looks like every other rail place (icon
 * and one word) with a count of what is new: a Sahkarmi update, AI tool updates, new models. The
 * detail is in its hover title; a click opens Settings › Updates, where every action is. Hidden
 * when there is nothing new.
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
  const count = () =>
    (appUpdate() ? 1 : 0) + Math.max(0, props.toolUpdates) + (props.newModels > 0 ? 1 : 0);
  return (
    <Show when={text()}>
      {(label) => (
        <button
          type="button"
          class="simple-rail-place rail-update-place"
          classList={{
            "rail-update-app": appUpdate(),
            "rail-update-ready": props.update.phase === "ready",
            "rail-update-error": props.update.phase === "error",
          }}
          title={t("pillOpenUpdates", { status: label().replace(/[.।。!]+$/u, "") })}
          aria-label={t("pillOpenUpdates", { status: label().replace(/[.।。!]+$/u, "") })}
          onClick={() => props.onOpen()}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" class="rail-nav-icon">
            <path d="M10 3.2v8.6M6.6 8.6 10 12l3.4-3.4M4 14.2v1.2c0 .8.6 1.4 1.4 1.4h9.2c.8 0 1.4-.6 1.4-1.4v-1.2" />
          </svg>
          <span>{t("updates")}</span>
          <Show when={count() > 0}>
            <span class="rail-badge rail-update-badge" aria-hidden="true">
              {count()}
            </span>
          </Show>
        </button>
      )}
    </Show>
  );
}
