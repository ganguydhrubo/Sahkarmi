import { onCleanup, onMount, Show } from "solid-js";
import { FOUNDER } from "../founder";
import { t } from "../i18n";
import { holdTips } from "../onboarding";

/** First-run card inside an empty chat. Never an overlay: the chat and composer stay usable. */
export function WelcomeCard(props: {
  agentReady: boolean;
  onStart: () => void;
  /** First result: one tap runs a real job on a sample file that ships with the app. */
  onTrySample?: () => void;
  onConnect: () => void;
  onExplore: () => void;
  onDismiss: () => void;
}) {
  onMount(() => onCleanup(holdTips()));
  return (
    <section class="welcome-card" aria-labelledby="welcome-card-title">
      <div class="welcome-card-copy">
        <p class="welcome-founder">{t("founderWelcome", { name: FOUNDER.name })}</p>
        <h2 id="welcome-card-title">{t("welcomeTitle")}</h2>
        <p>{t("welcomeBody")}</p>
        <Show when={!props.agentReady}>
          <p>{t("welcomeNeedsProvider")}</p>
        </Show>
      </div>
      <div class="welcome-card-actions">
        <Show when={props.agentReady && props.onTrySample}>
          <button type="button" class="button-primary" onClick={() => props.onTrySample?.()}>
            {t("welcomeTrySample")}
          </button>
        </Show>
        <button
          type="button"
          classList={{ "button-primary": !(props.agentReady && props.onTrySample) }}
          onClick={() => (props.agentReady ? props.onStart() : props.onConnect())}
        >
          {props.agentReady ? t("welcomeStart") : t("welcomeConnect")}
        </button>
        <button type="button" onClick={props.onExplore}>
          {t("welcomeExplore")}
        </button>
        <button type="button" class="welcome-card-dismiss" onClick={props.onDismiss}>
          {t("welcomeNotNow")}
        </button>
      </div>
    </section>
  );
}
