import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { LiveCommand, LiveHubState } from "../../../shared/ipc";
import "./handson-panel.css";
import { t } from "../i18n";
import { lt } from "./live-text";

/**
 * The small Hands-on panel on top of other apps. Only a view of the Live session in the main
 * window: it shows the state the main process holds (dropping older numbers) and sends commands
 * there, never acting on its own. Its picture is kept out of screen captures by the window.
 */
export default function HandsOnPanel() {
  const [state, setState] = createSignal<LiveHubState | null>(null);
  const accept = (next: LiveHubState) => {
    const current = state();
    if (!current || next.seq >= current.seq) setState(next);
  };
  onMount(() => {
    document.title = "Sahkarmi Hands-on";
    const stop = window.sahkarmi.live?.onHubState?.(accept);
    // A panel that opens or reloads asks for the whole state first.
    void window.sahkarmi.live
      ?.hubState?.()
      .then(accept)
      .catch(() => undefined);
    onCleanup(() => stop?.());
  });
  const send = (type: LiveCommand["type"]) =>
    void window.sahkarmi.live
      ?.command?.({ id: crypto.randomUUID(), type, botId: state()?.botId ?? undefined })
      .catch(() => undefined);
  const phaseText = () => {
    const phase = state()?.phase ?? "off";
    if (phase === "listening") return lt("lvListening");
    if (phase === "hearing") return lt("lvHearing");
    if (phase === "thinking") return lt("lvThinking");
    if (phase === "speaking") return lt("lvSpeaking");
    if (phase === "preparing" || phase === "authorizing") return lt("lvPreparing");
    return "";
  };

  return (
    <section class="handson-panel" aria-label={t("lvTitle")} data-phase={state()?.phase ?? "off"}>
      <header class="handson-panel-head">
        <span class="handson-panel-dot" aria-hidden="true" />
        <strong>{state()?.botName ?? "Sahkarmi"}</strong>
        <span class="handson-panel-phase" role="status">
          {phaseText()}
        </span>
        <button
          type="button"
          class="handson-panel-end"
          aria-label={lt("lvStop")}
          title={lt("lvStop")}
          onClick={() => send("end")}
        >
          ×
        </button>
      </header>
      <p class="handson-panel-line" aria-live="polite">
        {state()?.problem || state()?.heard || " "}
      </p>
      <p class="handson-panel-line handson-panel-doing">{state()?.doing || " "}</p>
      <div class="handson-panel-actions">
        <button
          type="button"
          aria-pressed={state()?.micPaused === true}
          onClick={() => send(state()?.micPaused ? "unmute" : "mute")}
        >
          {state()?.micPaused ? lt("lvUnmute") : lt("lvMute")}
        </button>
        <Show when={state()?.phase !== "off"}>
          <button type="button" class="handson-panel-stop" onClick={() => send("stop")}>
            {lt("lvPanelStop")}
          </button>
        </Show>
        <button type="button" onClick={() => send("open-chat")}>
          {lt("lvOpenChat")}
        </button>
      </div>
    </section>
  );
}
