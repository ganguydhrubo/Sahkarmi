import { createSignal, Show } from "solid-js";
import { t } from "../i18n";
import { onboardingState, resetOnboarding, setTipsOff } from "../onboarding";

/** The first-run choices that Help held before the tour: tips, and the welcome once more. */
export function GuidanceSettings() {
  const [step, setStep] = createSignal<"ask" | "sure" | "done">("ask");
  return (
    <section class="settings-card">
      <h2>{t("helpTipsLabel")}</h2>
      <label class="settings-row">
        <span class="settings-row-text">
          <strong>{t("helpTipsLabel")}</strong>
          <small>{t("helpTipsHint")}</small>
        </span>
        <input
          type="checkbox"
          checked={!onboardingState().tipsOff}
          onChange={(event) => setTipsOff(!event.currentTarget.checked)}
        />
      </label>
      <div class="settings-row">
        <span class="settings-row-text">
          <strong>{t("helpReset")}</strong>
          <small role="status">{step() === "done" ? t("helpResetDone") : ""}</small>
        </span>
        <Show
          when={step() === "sure"}
          fallback={
            <button type="button" onClick={() => setStep("sure")}>
              {t("helpReset")}
            </button>
          }
        >
          <fieldset class="settings-buttons">
            <legend>{t("helpResetConfirm")}</legend>
            <button
              type="button"
              onClick={() => {
                resetOnboarding();
                setStep("done");
              }}
            >
              {t("helpResetYes")}
            </button>
            <button type="button" onClick={() => setStep("ask")}>
              {t("helpResetCancel")}
            </button>
          </fieldset>
        </Show>
      </div>
    </section>
  );
}
