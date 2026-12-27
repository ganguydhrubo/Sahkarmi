import { createResource, createSignal, Show } from "solid-js";
import type { ProviderSetupState } from "../../../shared/ipc";
import {
  MUSE_DOCS_URL,
  MUSE_INSTALL_UNIX,
  MUSE_INSTALL_WINDOWS,
  MUSE_NOT_INSTALLED,
  MUSE_SHIM_ONLY,
} from "../../../shared/muse-install";
import { copyText } from "../clipboard";
import { t } from "../i18n";
import { language } from "../preferences";
import { rememberSettingsSection } from "../settings-section";
import "./muse-code.css";
import { pressFailed } from "../press-failed";
import { museCodeText } from "./muse-code-text";

/**
 * Meta Muse route 2, under the Meta Muse row in Settings › AI & models: one line always (the
 * card line), the sign-in route's Beta badge with the honest line on what Muse does without
 * asking, and the Windows and business notes behind one closed link. While the person signs in,
 * the code to enter on Meta's page with Copy. Sahkarmi never signs in for them.
 */
export function MuseRowNote(props: {
  state?: ProviderSetupState;
  part?: "note" | "code" | "missing";
  /** "Install and connect": only offered where Sahkarmi may get Muse Code (not the Store). */
  onInstall?: () => void;
}) {
  const say = () => museCodeText(language());
  const [platform] = createResource(async () => {
    const info = await window.sahkarmi.getAppInfo().catch(() => null);
    return info?.platform ?? null;
  });
  const [copied, setCopied] = createSignal(false);
  async function copy(code: string) {
    try {
      await copyText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      pressFailed(error);
    }
  }
  const command = () => (platform() === "win32" ? MUSE_INSTALL_WINDOWS : MUSE_INSTALL_UNIX);
  if (props.part === "missing") {
    // Muse Code is not on this computer (owner, 19 Dec; reviewer, 20 Dec). First look: what it
    // is, what the button will do, one button. Installing and a failed install show here too,
    // on the same left edge; Meta's page, Meta's own command and the three steps fold under
    // "Install it yourself instead" (open where Sahkarmi may not install: the Store build).
    const canInstall = () => Boolean(props.state?.installable && props.onInstall);
    const installing = () => props.state?.phase === "installing";
    const failed = () =>
      props.state?.phase === "failed" &&
      props.state.message &&
      props.state.message !== MUSE_NOT_INSTALLED &&
      props.state.message !== MUSE_SHIM_ONLY
        ? props.state.message
        : null;
    const byHand = () => (
      <>
        <button
          type="button"
          class={canInstall() ? "button-secondary" : "button-primary"}
          onClick={() => void window.sahkarmi.openUrl(MUSE_DOCS_URL).catch(pressFailed)}
        >
          {say().openInstall}
        </button>
        <Show when={platform()}>
          <p class="settings-meta">{say().ownCommand}</p>
          <p class="muse-signin-code muse-command">
            <code>{command()}</code>
            <button type="button" class="muse-copy" onClick={() => void copy(command())}>
              {copied() ? say().copied : say().copy}
            </button>
          </p>
        </Show>
        <ol class="muse-steps">
          <li>{say().step1}</li>
          <li>{say().step2}</li>
          <li>{say().step3.replace("{check}", t("connectCheck"))}</li>
        </ol>
      </>
    );
    return (
      <div class="muse-missing" classList={{ "muse-missing-failed": Boolean(failed()) }}>
        <Show
          when={!installing()}
          fallback={
            <div class="muse-installing" role="status">
              <p>{props.state?.message}</p>
              <span class="muse-bar" role="progressbar" aria-label={t("connectInstalling")} />
            </div>
          }
        >
          <Show when={failed()}>
            {(reason) => (
              <p class="muse-failed" role="alert">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.5" />
                </svg>
                {reason()}
              </p>
            )}
          </Show>
          <p>{say().missingWhat}</p>
          <Show when={canInstall()} fallback={byHand()}>
            <p class="settings-meta">{say().installConsent}</p>
            <button type="button" class="button-primary" onClick={() => props.onInstall?.()}>
              {failed() ? say().tryAgain : say().installConnect}
            </button>
            <details class="muse-by-hand">
              <summary>{say().installYourself}</summary>
              {byHand()}
            </details>
          </Show>
          <button
            type="button"
            class="link-button"
            onClick={() => rememberSettingsSection("ownai")}
          >
            {say().useKey}
          </button>
        </Show>
      </div>
    );
  }
  return (
    <Show
      when={props.part === "code"}
      fallback={
        <div class="muse-row-note">
          <p class="settings-meta">
            <span class="muse-beta">{say().beta}</span> {say().card}
          </p>
          <p class="settings-meta">{say().readsWrites}</p>
          <details class="muse-notes">
            <summary>{say().notes}</summary>
            <Show when={platform() === "win32"}>
              <p class="settings-meta">{say().windowsShort}</p>
            </Show>
            <p class="settings-meta">{say().businessShort}</p>
          </details>
        </div>
      }
    >
      <Show when={props.state?.phase === "waiting" && props.state?.userCode}>
        {(code) => (
          <p class="muse-signin-code">
            <span>{say().code}</span>
            <code>{code()}</code>
            <button type="button" class="muse-copy" onClick={() => void copy(code())}>
              {copied() ? say().copied : say().copy}
            </button>
          </p>
        )}
      </Show>
    </Show>
  );
}

export default MuseRowNote;
