import { createSignal, Show } from "solid-js";
import { t } from "../i18n";
import { pressFailed } from "../press-failed";

/** Puts idle pages and idle AI programs to rest and says how many (A7 point 4, A9 point 1). */
export function FreeMemory(props: { onDone?: () => void }) {
  const [rested, setRested] = createSignal<number | null>(null);
  const [busy, setBusy] = createSignal(false);
  async function free() {
    if (busy()) return;
    setBusy(true);
    try {
      setRested((await window.sahkarmi.orchestrator.freeMemory?.()) ?? 0);
      props.onDone?.();
    } catch (cause) {
      pressFailed(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" class="link-button" disabled={busy()} onClick={() => void free()}>
        {t("memFree")}
      </button>
      <Show when={rested() !== null}>
        {" "}
        <span role="status">
          {rested() ? t("memFreed", { count: String(rested()) }) : t("memFreedNone")}
        </span>
      </Show>
    </>
  );
}
