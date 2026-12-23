import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { type MessageKey, t } from "../i18n";
import { noteLink } from "../usage-count";

const HIDDEN_KEY = "sahkarmi:support-ticker-hidden-until";
/** After the owner closes it, the strip stays away this long. */
const HIDE_DAYS = 14;

const ITEMS: Array<{ label: MessageKey; mark: string; url: string; which: string }> = [
  {
    label: "tickerSupport",
    mark: "❤",
    url: "https://github.com/sponsors/ganguydhrubo",
    which: "sponsor",
  },
  {
    label: "tickerStar",
    mark: "★",
    url: "https://github.com/ganguydhrubo/Sahkarmi",
    which: "star",
  },
  { label: "tickerFree", mark: "✦", url: "https://sahkarmi.site", which: "website" },
];

function hiddenNow(): boolean {
  try {
    return Number(window.localStorage.getItem(HIDDEN_KEY)) > Date.now();
  } catch {
    return false;
  }
}

/**
 * A thin, quiet strip under the title bar: "Support us on GitHub", "Give a star". It stands
 * still (a moving line beside the work pulled the eye), and the × puts it away for two weeks.
 */
export function SupportTicker() {
  const [hidden, setHidden] = createSignal(hiddenNow());
  // The Help panel starts lower while the strip shows. A mark on the page, not a CSS `:has` on the
  // whole window: that one is looked up again at every word a coworker writes (A7).
  const root = document.documentElement;
  createEffect(() => root.toggleAttribute("data-support-strip", !hidden()));
  onCleanup(() => root.removeAttribute("data-support-strip"));
  const open = (url: string, which: string) => {
    noteLink(which);
    void window.sahkarmi.openUrl?.(url)?.catch(() => undefined);
  };
  const run = (copy: boolean) => (
    <span class="support-ticker-run" aria-hidden={copy ? "true" : undefined}>
      <For each={ITEMS}>
        {(item) => (
          <button
            type="button"
            class="support-ticker-item"
            tabIndex={copy ? -1 : 0}
            onClick={() => open(item.url, item.which)}
          >
            <span class="support-ticker-mark" aria-hidden="true">
              {item.mark}
            </span>
            {t(item.label)}
          </button>
        )}
      </For>
    </span>
  );
  return (
    <Show when={!hidden()}>
      <section class="support-ticker" aria-label={t("railSupportGroup")}>
        <div class="support-ticker-window">
          <div class="support-ticker-track">{run(false)}</div>
        </div>
        <button
          type="button"
          class="support-ticker-agency"
          onClick={() => open("https://dhruboai.agency", "agency")}
        >
          {t("tickerCustom")}
          <strong>dhruboai.agency</strong>
          <span aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          class="support-ticker-close"
          aria-label={t("tickerHide")}
          title={t("tickerHide")}
          onClick={() => {
            try {
              window.localStorage.setItem(HIDDEN_KEY, String(Date.now() + HIDE_DAYS * 86_400_000));
            } catch {
              // Not saved: it only comes back sooner.
            }
            setHidden(true);
          }}
        >
          ×
        </button>
      </section>
    </Show>
  );
}
