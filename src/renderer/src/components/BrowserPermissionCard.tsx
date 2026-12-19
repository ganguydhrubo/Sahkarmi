import { For, Show } from "solid-js";
import type { BrowserPermissionAsk, BrowserPermissionKind } from "../../../shared/ipc";
import { type MessageKey, t } from "../i18n";
import "./browser-permission.css";
import { LazyDialog as Dialog } from "./ui/LazyDialog";

export const KIND_TEXT: Record<BrowserPermissionKind, MessageKey> = {
  microphone: "bpMicrophone",
  camera: "bpCamera",
  screen: "bpScreen",
  notifications: "bpNotifications",
};

export function plainSite(site: string): string {
  try {
    return new URL(site).host.replace(/^www\./, "");
  } catch {
    return site;
  }
}

/**
 * A web page (a call in WhatsApp Web, Meet or Zoom, a coworker's tab or a pop-up) wants the
 * microphone, camera, screen or notifications. It sits at the bottom left, beside the coworker
 * list, which the browser panel never covers.
 */
export function BrowserPermissionCards(props: {
  asks: BrowserPermissionAsk[];
  onAnswer: (id: string, decision: "once" | "always" | "block") => void;
}) {
  return (
    <Show when={props.asks.length > 0}>
      <div class="bp-stack">
        <For each={props.asks}>
          {(ask) => (
            <Dialog
              modal={false}
              role="alertdialog"
              class="bp-card"
              title={t("bpWants", { site: plainSite(ask.site) })}
              stay
              onClose={() => props.onAnswer(ask.id, "block")}
              foot={
                <>
                  <button
                    type="button"
                    class="dlg-btn bp-block"
                    onClick={() => props.onAnswer(ask.id, "block")}
                  >
                    {t("bpBlock")}
                  </button>
                  <button
                    type="button"
                    class="dlg-btn"
                    onClick={() => props.onAnswer(ask.id, "always")}
                  >
                    {t("bpAllowAlways")}
                  </button>
                  <button
                    type="button"
                    class="dlg-main"
                    data-autofocus
                    onClick={() => props.onAnswer(ask.id, "once")}
                  >
                    {t("bpAllowOnce")}
                  </button>
                </>
              }
            >
              <ul class="bp-kinds">
                <For each={ask.kinds}>{(kind) => <li>{t(KIND_TEXT[kind])}</li>}</For>
              </ul>
              <Show when={ask.coworkerName}>
                {(name) => <p class="bp-note">{t("bpFromCoworker", { name: name() })}</p>}
              </Show>
              <p class="bp-note">{t("bpHint")}</p>
            </Dialog>
          )}
        </For>
      </div>
    </Show>
  );
}
