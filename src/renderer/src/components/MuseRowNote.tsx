import { createResource, createSignal, Show } from "solid-js";
import type { ProviderSetupState } from "../../../shared/ipc";
import {
  MUSE_DOCS_URL,
  MUSE_INSTALL_UNIX,
  MUSE_INSTALL_WINDOWS,
} from "../../../shared/muse-install";
import { t } from "../i18n";
import { language } from "../preferences";
import { rememberSettingsSection } from "../settings-section";
import "./muse-code.css";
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
    await navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  const command = () => (platform() === "win32" ? MUSE_INSTALL_WINDOWS : MUSE_INSTALL_UNIX);
  if (props.part === "missing") {
    // Muse Code is not on this computer (owner, 19 Dec): what it is, Meta's page, Meta's own
    // command with Copy (never run here), three steps, and the API-key road.
    return (
      <div class="muse-missing">
        <p>{say().missingWhat}</p>
        {/* The person's click is the consent; the line says what will happen before it. */}
        <Show
          when={props.state?.installable && props.onInstall && props.state.phase !== "installing"}
        >
          <p class="settings-meta">{say().installConsent}</p>
          <button type="button" class="button-primary" onClick={() => props.onInstall?.()}>
            {say().installConnect}
          </button>
        </Show>
        {/* One main button: Meta's page is the main step only where Sahkarmi cannot install. */}
        <button
          type="button"
          class={
            props.state?.installable && props.onInstall ? "button-secondary" : "button-primary"
          }
          onClick={() => void window.sahkarmi.openUrl(MUSE_DOCS_URL)}
        >
          {say().openInstall}
        </button>
        <Show when={platform()}>
          <p class="settings-meta">{say().ownCommand}</p>
          <p class="muse-signin-code">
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
        <button type="button" class="link-button" onClick={() => rememberSettingsSection("ownai")}>
          {say().useKey}
        </button>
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
