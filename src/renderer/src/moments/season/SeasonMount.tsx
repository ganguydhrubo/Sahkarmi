import { createEffect, createSignal, onCleanup, onMount, Show, Suspense } from "solid-js";
import { dismissalKey, seasonPhaseFor } from "./calendar";
import { SeasonBanner } from "./index";
import { nextSeasonCheck } from "./season-gate";

function dismissed(): boolean {
  try {
    return localStorage.getItem(dismissalKey) === "1";
  } catch {
    return false;
  }
}

/** A small clock gate; the scene bundle is fetched only while this season is active. */
export function SeasonMount(props: { lang: string; note?: string }) {
  const [date, setDate] = createSignal(new Date());
  const [closed, setClosed] = createSignal(dismissed());
  const sync = () => setDate(new Date());

  createEffect(() => {
    if (closed()) return;
    const delay = nextSeasonCheck(date());
    if (delay === null) return;
    // At most an hour: a clock or time-zone change while the window stays focused is seen within
    // the hour (one timer, never faster).
    const timer = window.setTimeout(sync, Math.min(delay, 60 * 60_000));
    onCleanup(() => window.clearTimeout(timer));
  });

  onMount(() => {
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    onCleanup(() => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
    });
  });

  return (
    <Show when={!closed() && seasonPhaseFor(date())}>
      <Suspense fallback={null}>
        <SeasonBanner
          lang={props.lang}
          dir={/^(ar|he)(-|$)/i.test(props.lang) ? "rtl" : "ltr"}
          visible={true}
          note={props.note}
          onClose={() => setClosed(true)}
        />
      </Suspense>
    </Show>
  );
}

export default SeasonMount;
