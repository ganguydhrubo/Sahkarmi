import { createResource, createSignal, Show } from "solid-js";
import type { ProviderSetupState } from "../../../shared/ipc";
import { language } from "../preferences";
import "./muse-code.css";
import { museCodeText } from "./muse-code-text";

/**
 * Meta Muse route 2, under the Meta Muse row in Settings › AI & models: one line always (the
 * card line), the sign-in route's Beta badge with the honest line on what Muse does without
 * asking, and the Windows and business notes behind one closed link. While the person signs in,
 * the code to enter on Meta's page with Copy. Sahkarmi never signs in for them.
 */
export function MuseRowNote(props: { state?: ProviderSetupState; part?: "note" | "code" }) {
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
