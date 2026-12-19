import { createSignal, type JSX, onCleanup, onMount, Show } from "solid-js";
import type { RunEvent } from "../../../shared/ipc";
import { t, tCount } from "../i18n";

const LAST_LOOK_KEY = "sahkarmi:today-last-look";
const SEEN_KEY = "sahkarmi:today-seen";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The shelf only opens expanded once more; nothing is lost.
  }
}

/** Finished turns since `since` (ISO time): how many completed and how many did not. */
export function runsSince(
  events: RunEvent[],
  since: string | null,
): { done: number; failed: number } {
  const after = since ? Date.parse(since) : Number.NaN;
  let done = 0;
  let failed = 0;
  for (const event of events) {
    const ended = Date.parse(event.startedAt) + event.durationMs;
    if (!Number.isFinite(after) || ended <= after) continue;
    if (event.outcome === "completed") done += 1;
    else if (event.outcome === "failed") failed += 1;
  }
  return { done, failed };
}

/**
 * Home's "Today" shelf (P1-3): everything since the owner last looked, in one card grammar:
 * finished work, what waits for them, the morning brief, warnings and what is new. Each card
 * hides itself when it has nothing to say; the shelf hides when all of them do. A shelf that
 * holds exactly what was shown last time opens as one folded line.
 */
export function TodayShelf(props: { onOpenActivity: () => void; children: JSX.Element }) {
  const lastLook = read(LAST_LOOK_KEY);
  const [runs, setRuns] = createSignal<{ done: number; failed: number }>({ done: 0, failed: 0 });
  const [hasContent, setHasContent] = createSignal(false);
  const [count, setCount] = createSignal(0);
  const [folded, setFolded] = createSignal(false);
  let touched = false;
  let body: HTMLDivElement | undefined;
  let signature = "";

  onMount(() => {
    void window.sahkarmi?.orchestrator
      ?.performance?.()
      .then((summary) => setRuns(runsSince(summary.recent, lastLook)))
      .catch(() => undefined);

    // The cards load on their own; the shelf follows what they actually show.
    const measure = () => {
      if (!body) return;
      // A card with nothing to say renders no element at all.
      const cards = Array.from(body.children).filter(
        (child) => child instanceof HTMLElement && !child.hidden,
      );
      const shown = cards.length > 0 || body.textContent?.trim() !== "";
      setHasContent(shown);
      setCount(cards.length);
      signature = body.textContent?.replace(/\s+/g, " ").trim() ?? "";
      if (!touched) setFolded(shown && signature !== "" && signature === read(SEEN_KEY));
    };
    const observer = new MutationObserver(measure);
    if (body) observer.observe(body, { childList: true, subtree: true, characterData: true });
    measure();
    onCleanup(() => {
      observer.disconnect();
      // Leaving Home counts as having looked: next time, only newer news opens the shelf.
      write(LAST_LOOK_KEY, new Date().toISOString());
      if (signature) write(SEEN_KEY, signature);
    });
  });

  const runsLine = () => {
    const { done, failed } = runs();
    if (done > 0 && failed > 0) {
      return t("todayRunsMixed", { done: String(done), failed: String(failed) });
    }
    if (done > 0) return tCount("todayRunsDone", done, {}, "done");
    if (failed > 0) return t("todayRunsFailed", { failed: String(failed) });
    return null;
  };

  return (
    <section
      class="today-shelf"
      classList={{ "today-shelf-empty": !hasContent(), "today-shelf-folded": folded() }}
      aria-labelledby="today-title"
      hidden={!hasContent()}
    >
      <header class="today-shelf-header">
        <h2 id="today-title">{t("todayTitle")}</h2>
        <button
          type="button"
          class="today-shelf-toggle"
          aria-expanded={!folded()}
          aria-controls="today-shelf-body"
          onClick={() => {
            touched = true;
            setFolded(!folded());
          }}
        >
          {folded() ? t("todayShow", { count: String(Math.max(count(), 1)) }) : t("todayHide")}
        </button>
      </header>
      <div id="today-shelf-body" class="today-shelf-body" ref={body} hidden={folded()}>
        <Show when={runsLine()}>
          {(line) => (
            <button type="button" class="today-card today-runs" onClick={props.onOpenActivity}>
              <span class="today-card-dot" aria-hidden="true" />
              <span>{line()}</span>
              <span class="today-card-action">{t("todayOpen")}</span>
            </button>
          )}
        </Show>
        {props.children}
      </div>
    </section>
  );
}
