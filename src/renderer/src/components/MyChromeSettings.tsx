import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { MyChromeStatus } from "../../../shared/ipc";
import { copyText } from "../clipboard";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { pressFailed } from "../press-failed";

/** While waiting for the extension to link, look again every few seconds. */
const LINK_POLL_MS = 3_000;

/** Settings → My Chrome: coworkers in the owner's own Chrome through the Sahkarmi extension. */
export function MyChromeSettings() {
  const [status, setStatus] = createSignal<MyChromeStatus | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [copied, setCopied] = createSignal(false);
  const api = () => window.sahkarmi.myChrome;

  async function run(action: () => Promise<MyChromeStatus>) {
    setBusy(true);
    setError(null);
    try {
      setStatus(await action());
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  onMount(() => {
    const myChrome = api();
    if (!myChrome) return;
    void run(() => myChrome.status());
    const timer = window.setInterval(() => {
      const current = status();
      if (current?.enabled && !current.connected) {
        void myChrome
          .status()
          .then(setStatus)
          .catch(() => {});
      }
    }, LINK_POLL_MS);
    onCleanup(() => window.clearInterval(timer));
  });

  async function copyCode() {
    const code = status()?.code;
    if (!code) return;
    try {
      await copyText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      setCopied(false);
      pressFailed(error);
    }
  }

  const stateText = () => {
    const current = status();
    if (!current?.enabled) return t("myChromeOff");
    return current.connected ? t("myChromeLinked") : t("myChromeWaiting");
  };

  return (
    <Show when={api()}>
      {(myChrome) => (
        <>
          <h3>{t("myChromeTitle")}</h3>
          <p class="settings-meta">{t("myChromeLead")}</p>
          <label class="engine-setting engine-setting-toggle">
            <input
              type="checkbox"
              checked={status()?.enabled === true}
              disabled={busy() || !status()}
              onChange={(event) => {
                const enabled = event.currentTarget.checked;
                void run(() => myChrome().setEnabled(enabled));
              }}
            />
            <span>{t("myChromeSwitch")}</span>
          </label>
          <p class="settings-meta" role="status">
            {stateText()}
          </p>
          <Show when={status()?.restartNeeded}>
            <p class="settings-meta">
              <strong>{t("myChromeRestart")}</strong>
            </p>
          </Show>
          <Show when={status()?.enabled}>
            <h4>1. {t("myChromeStep1")}</h4>
            <p class="settings-meta">{t("myChromeStep1Hint")}</p>
            <div class="settings-buttons">
              <button
                type="button"
                disabled={busy()}
                onClick={() => {
                  setError(null);
                  myChrome()
                    .openFolder()
                    .catch((cause: unknown) => setError(errorText(cause)));
                }}
              >
                {t("myChromeOpenFolder")}
              </button>
            </div>
            <h4>2. {t("myChromeStep2")}</h4>
            <p class="settings-meta">{t("myChromeStep2Hint")}</p>
            <div class="telegram-pair">
              <div class="telegram-pair-row">
                <code class="telegram-pair-code">{status()?.code}</code>
                <button type="button" class="telegram-pair-copy" onClick={() => void copyCode()}>
                  {copied() ? t("myChromeCopied") : t("myChromeCopy")}
                </button>
              </div>
            </div>
            <div class="settings-buttons">
              <button
                type="button"
                disabled={busy()}
                onClick={() => void run(() => myChrome().newCode())}
              >
                {t("myChromeNewCode")}
              </button>
            </div>
            <p class="settings-meta">{t("myChromeSafety")}</p>
          </Show>
          <Show when={error()}>
            <p class="center-view-error" role="alert">
              {error()}
            </p>
          </Show>
        </>
      )}
    </Show>
  );
}
