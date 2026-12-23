import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { PermissionPolicyState } from "../../../shared/ipc";
import { sizeLabel } from "../live-voice";
import { lt } from "./live-text";

const CLOSED = "sahkarmi.diveHelperClosed";

/**
 * Open Dive's first work on this PC: the faster helper is not here yet, so it is offered once,
 * with one button and its progress (B1 point 4). Closing it, or a download that fails, changes
 * nothing: the standard way goes on working.
 */
export default function DiveHelperOffer() {
  const [state, setState] = createSignal<PermissionPolicyState | null>(null);
  const [closed, setClosed] = createSignal(localStorage.getItem(CLOSED) === "1");
  const [failed, setFailed] = createSignal(false);
  let poll: ReturnType<typeof setInterval> | undefined;
  const read = () =>
    window.sahkarmi.permissions
      ?.get()
      .then(setState)
      .catch(() => undefined);
  onMount(() => void read());
  onCleanup(() => clearInterval(poll));
  const helper = () => state()?.handsOnHelper;
  const offered = () =>
    !closed() && !state()?.handsOnAvailable && helper()?.supported && helper()?.sizeBytes
      ? helper()
      : null;
  const close = () => {
    localStorage.setItem(CLOSED, "1");
    setClosed(true);
  };
  async function get() {
    setFailed(false);
    poll = setInterval(read, 500);
    try {
      await window.sahkarmi.permissions.installHandsOn();
      setState(await window.sahkarmi.permissions.setDesktopEngine("handson"));
    } catch {
      setFailed(true);
    } finally {
      clearInterval(poll);
      await read();
    }
  }
  return (
    <Show when={offered()}>
      {(now) => (
        <div class="handson-card-ask" aria-live="polite">
          <p>{failed() ? lt("lvHelperFailed") : lt("lvHelperOffer")}</p>
          <div>
            <button
              type="button"
              class="handson-card-button own-look"
              disabled={now().phase === "downloading"}
              onClick={() => void get()}
            >
              {now().phase === "downloading"
                ? lt("hoGetting", {
                    percent: String(
                      Math.min(
                        99,
                        Math.round(((now().receivedBytes ?? 0) / (now().sizeBytes || 1)) * 100),
                      ),
                    ),
                  })
                : lt("hoGet", { size: sizeLabel(now().sizeBytes ?? 0) })}
            </button>
            <button type="button" class="handson-card-button own-look" onClick={close}>
              {lt("lvNotNow")}
            </button>
          </div>
        </div>
      )}
    </Show>
  );
}
