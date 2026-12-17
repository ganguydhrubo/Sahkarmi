import { Show } from "solid-js";
import type { DesktopEngine, PermissionPolicyState } from "../../../shared/ipc";
import { t } from "../i18n";
import { sizeLabel } from "../live-voice";

type Policy = PermissionPolicyState;

/**
 * Settings › Permissions: the Sahkarmi Hands-on row. Offers the helper's on-demand download with
 * its size and progress, then the engine choice and (for a downloaded helper) removal. Loaded only
 * when Settings shows it, so the first screen does not carry it.
 */
export default function HandsOnEngineRow(props: {
  state: Policy;
  setPolicy: (policy: Policy) => void;
  run: (action: () => Promise<Policy>) => Promise<void>;
  runShown: (change: (current: Policy) => Policy, action: () => Promise<Policy>) => Promise<void>;
}) {
  /** Downloads the Hands-on helper; the row shows progress until it is in place. */
  async function getHandsOn() {
    const poll = setInterval(() => {
      void window.sahkarmi.permissions
        .get()
        .then(props.setPolicy)
        .catch(() => undefined);
    }, 400);
    try {
      await props.run(() => window.sahkarmi.permissions.installHandsOn());
    } finally {
      clearInterval(poll);
      await props.run(() => window.sahkarmi.permissions.get());
    }
  }

  return (
    <>
      {/* The helper is downloaded on demand; until then a button offers it with its size. */}
      <Show
        when={
          !props.state.handsOnAvailable &&
          props.state.handsOnHelper?.supported &&
          (props.state.handsOnHelper?.sizeBytes || props.state.handsOnHelper?.message)
        }
      >
        <div class="desktop-engine-choice">
          <span>
            <strong>{t("hoHandsOn")}</strong>
            <small>{props.state.handsOnHelper?.message ?? t("hoHint")}</small>
          </span>
          <Show when={props.state.handsOnHelper?.sizeBytes}>
            <button
              type="button"
              disabled={props.state.handsOnHelper?.phase === "downloading"}
              onClick={() => void getHandsOn()}
            >
              {props.state.handsOnHelper?.phase === "downloading"
                ? t("hoGetting", {
                    percent: String(
                      Math.min(
                        99,
                        Math.round(
                          ((props.state.handsOnHelper?.receivedBytes ?? 0) /
                            (props.state.handsOnHelper?.sizeBytes ?? 1)) *
                            100,
                        ),
                      ),
                    ),
                  })
                : t("hoGet", {
                    size: sizeLabel(props.state.handsOnHelper?.sizeBytes ?? 0),
                  })}
            </button>
          </Show>
        </div>
      </Show>
      <Show when={props.state.handsOnAvailable}>
        <label class="desktop-engine-choice">
          <span>
            <strong>{t("hoEngineTitle")}</strong>
            <small>{t("hoHint")}</small>
          </span>
          <select
            aria-label={t("hoEngineTitle")}
            value={props.state.desktopEngine ?? "standard"}
            onChange={(event) => {
              const engine = event.currentTarget.value as DesktopEngine;
              void props.runShown(
                (current) => ({ ...current, desktopEngine: engine }),
                () => window.sahkarmi.permissions.setDesktopEngine(engine),
              );
            }}
          >
            <option value="standard">{t("hoStandard")}</option>
            <option value="handson">{t("hoHandsOn")}</option>
          </select>
        </label>
        <Show when={props.state.handsOnHelper?.downloaded}>
          <button
            type="button"
            class="button-quiet"
            onClick={() => props.run(() => window.sahkarmi.permissions.removeHandsOn())}
          >
            {t("hoRemove")}
          </button>
        </Show>
      </Show>
    </>
  );
}
