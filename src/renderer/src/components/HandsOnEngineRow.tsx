import { createSignal, onMount, Show } from "solid-js";
import type {
  DesktopEngine,
  HandsOnShortcutState,
  PermissionPolicyState,
} from "../../../shared/ipc";
import { openDiveOn } from "../../../shared/open-dive";
import { errorText } from "../failure-note";
import { sizeLabel } from "../live-voice";
import { appNote } from "./app-note-words";
import { lt } from "./live-text";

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
  // The shortcut that opens Hands-on from any app (main process: handson-shortcut.ts).
  const [shortcut, setShortcut] = createSignal<HandsOnShortcutState | null>(null);
  const [recording, setRecording] = createSignal(false);
  onMount(() => {
    if (!openDiveOn()) return;
    void window.sahkarmi.live
      ?.shortcut?.()
      .then(setShortcut)
      .catch(() => undefined);
  });
  async function saveShortcut(change: { accelerator?: string; enabled?: boolean }) {
    try {
      const saved = await window.sahkarmi.live?.setShortcut?.(change);
      if (saved) setShortcut(saved);
    } catch (error) {
      const current = shortcut();
      if (current)
        setShortcut({
          ...current,
          problem: errorText(error),
        });
    }
  }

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
            <strong>{lt("hoHandsOn")}</strong>
            <small>{props.state.handsOnHelper?.message ?? lt("hoHint")}</small>
          </span>
          <Show when={props.state.handsOnHelper?.sizeBytes}>
            <button
              type="button"
              disabled={props.state.handsOnHelper?.phase === "downloading"}
              onClick={() => void getHandsOn()}
            >
              {props.state.handsOnHelper?.phase === "downloading"
                ? lt("hoGetting", {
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
                : lt("hoGet", {
                    size: sizeLabel(props.state.handsOnHelper?.sizeBytes ?? 0),
                  })}
            </button>
          </Show>
        </div>
      </Show>
      <Show when={props.state.handsOnAvailable}>
        <label class="desktop-engine-choice">
          <span>
            <strong>{lt("hoEngineTitle")}</strong>
            <small>{lt("hoHint")}</small>
          </span>
          <select
            aria-label={lt("hoEngineTitle")}
            value={props.state.desktopEngine ?? "standard"}
            onChange={(event) => {
              const engine = event.currentTarget.value as DesktopEngine;
              void props.runShown(
                (current) => ({ ...current, desktopEngine: engine }),
                () => window.sahkarmi.permissions.setDesktopEngine(engine),
              );
            }}
          >
            <option value="standard">{lt("hoStandard")}</option>
            <option value="handson">{lt("hoHandsOn")}</option>
          </select>
        </label>
        <Show when={props.state.handsOnHelper?.downloaded}>
          <button
            type="button"
            class="button-quiet"
            onClick={() => props.run(() => window.sahkarmi.permissions.removeHandsOn())}
          >
            {lt("hoRemove")}
          </button>
        </Show>
      </Show>
      <Show when={shortcut()}>
        {(current) => (
          <div class="desktop-engine-choice">
            <span>
              <strong>{lt("hoShortcut")}</strong>
              <small>
                {(current().problem ? appNote(current().problem ?? "") : null) ??
                  lt("hoShortcutHint", { stop: keysLabel(current().stopAccelerator) })}
              </small>
            </span>
            <label>
              <input
                type="checkbox"
                checked={current().enabled}
                onChange={(event) => void saveShortcut({ enabled: event.currentTarget.checked })}
              />{" "}
              {lt("hoShortcutOn")}
            </label>
            <button
              type="button"
              aria-label={`${lt("hoShortcut")}: ${keysLabel(current().accelerator)}. ${lt("hoShortcutChange")}`}
              onClick={() => setRecording(true)}
              onKeyDown={(event) => {
                if (!recording()) return;
                event.preventDefault();
                if (event.key === "Escape") {
                  setRecording(false);
                  return;
                }
                const accelerator = acceleratorOf(event);
                if (accelerator) {
                  setRecording(false);
                  void saveShortcut({ accelerator, enabled: true });
                }
              }}
              onBlur={() => setRecording(false)}
            >
              {recording() ? lt("hoShortcutPress") : keysLabel(current().accelerator)}
            </button>
          </div>
        )}
      </Show>
    </>
  );
}

/** Electron's name for the pressed keys (one key with at least one modifier), or null. */
function acceleratorOf(event: KeyboardEvent): string | null {
  if (["Control", "Alt", "Shift", "Meta"].includes(event.key)) return null;
  const parts = [
    event.ctrlKey ? "Control" : "",
    event.altKey ? "Alt" : "",
    event.shiftKey ? "Shift" : "",
    event.metaKey ? "Command" : "",
  ].filter(Boolean);
  if (parts.length === 0) return null;
  const key = event.code.startsWith("Key")
    ? event.code.slice(3)
    : event.code.startsWith("Digit")
      ? event.code.slice(5)
      : event.key === " "
        ? "Space"
        : event.key.length === 1
          ? event.key.toUpperCase()
          : event.key;
  return [...parts, key].join("+");
}

/** Keys as people read them: Ctrl+Alt+Space, ⌘+⌥+Space. */
function keysLabel(accelerator: string): string {
  const mac = document.documentElement.dataset.platform === "darwin";
  return accelerator
    .replace("Control", "Ctrl")
    .replace("Command", mac ? "⌘" : "Cmd")
    .replace("Alt", mac ? "⌥" : "Alt");
}
