import { createResource, Show } from "solid-js";
import type { ProviderSetupState } from "../../../shared/ipc";
import { language } from "../preferences";
import "./muse-code.css";
import { museCodeText } from "./muse-code-text";

/**
 * Meta Muse route 2, under the Meta Muse row in Settings › AI & models: the card line, Meta's own
 * Windows notes, and while the person signs in, the code to enter on Meta's page. Sahkarmi never
 * signs in for them.
 */
export function MuseRowNote(props: { state?: ProviderSetupState; part?: "note" | "code" }) {
  const say = () => museCodeText(language());
  const [platform] = createResource(async () => {
    const info = await window.sahkarmi.getAppInfo().catch(() => null);
    return info?.platform ?? null;
  });
  return (
    <Show
      when={props.part === "code"}
      fallback={
        <div class="muse-row-note">
          <p class="settings-meta">{say().card}</p>
          <Show when={platform() === "win32"}>
            <p class="settings-meta">{say().windows}</p>
          </Show>
          <p class="settings-meta">{say().business}</p>
        </div>
      }
    >
      <Show when={props.state?.phase === "waiting" && props.state?.userCode}>
        {(code) => (
          <p class="muse-signin-code">
            <span>{say().code}</span>
            <code>{code()}</code>
          </p>
        )}
      </Show>
    </Show>
  );
}

export default MuseRowNote;
