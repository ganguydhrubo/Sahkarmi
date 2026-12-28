import { createMemo, createResource, createSignal, For, onMount, Show } from "solid-js";
import type { BrowserTab } from "../../../shared/ipc";
import { t } from "../i18n";
import "./browser-more-tabs.css";

/** "https://www.mail.example.com/x" → "mail.example.com". */
function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** A long list is searched, not scrolled: this many rows are drawn at most. */
const SHOWN_ROWS = 60;

/**
 * Pages that are not in the tab strip (A13 point 33: 173 tabs were in one row): those asleep, and
 * "Recently closed". It takes its own place above the page, because the page is drawn over
 * anything that floats.
 */
export function BrowserMoreTabs(props: {
  botId: string | null;
  tabs: BrowserTab[];
  /** Every open page: a search finds the ones in the strip too. */
  allTabs?: BrowserTab[];
  onOpen: (tabId: string) => void;
  onReopen: (url: string) => void;
}) {
  const [search, setSearch] = createSignal("");
  const [closed] = createResource(
    () => ({ botId: props.botId }),
    async ({ botId }) =>
      (await window.sahkarmi.browser.recentlyClosed?.(botId).catch(() => null))?.tabs ?? [],
  );
  let input: HTMLInputElement | undefined;
  onMount(() => input?.focus({ preventScroll: true }));
  const found = <Row extends { title: string; url: string }>(rows: readonly Row[]) => {
    const words = search().trim().toLowerCase();
    return rows
      .filter((row) => !words || `${row.title} ${row.url}`.toLowerCase().includes(words))
      .slice(0, SHOWN_ROWS);
  };
  const open = createMemo(() =>
    found(search().trim() ? (props.allTabs ?? props.tabs) : props.tabs),
  );
  const gone = createMemo(() => found(closed() ?? []));
  return (
    <section class="browser-more" aria-label={t("browserMoreTabs")}>
      <input
        ref={(element) => (input = element)}
        type="search"
        class="browser-more-search"
        value={search()}
        placeholder={t("browserFindTab")}
        aria-label={t("browserFindTab")}
        onInput={(event) => setSearch(event.currentTarget.value)}
      />
      <div class="browser-more-list">
        <For each={open()}>
          {(tab) => (
            <button
              type="button"
              class="browser-more-row"
              title={tab.url}
              onClick={() => props.onOpen(tab.id)}
            >
              <span class="browser-more-title">{tab.title || siteOf(tab.url)}</span>
              <span class="browser-more-site">{siteOf(tab.url)}</span>
            </button>
          )}
        </For>
        <Show when={gone().length > 0}>
          <h3 class="browser-more-heading">{t("browserClosedList")}</h3>
          <For each={gone()}>
            {(tab) => (
              <button
                type="button"
                class="browser-more-row"
                title={tab.url}
                onClick={() => props.onReopen(tab.url)}
              >
                <span class="browser-more-title">{tab.title || siteOf(tab.url)}</span>
                <span class="browser-more-site">{siteOf(tab.url)}</span>
              </button>
            )}
          </For>
        </Show>
        <Show when={!closed.loading && open().length === 0 && gone().length === 0}>
          <p class="browser-more-none">{t("browserNoTabFound")}</p>
        </Show>
      </div>
    </section>
  );
}

/** One line after the first start tidied old tabs; it is shown once and asks nothing. */
export function BrowserTidiedLine(props: { onShow: () => void }) {
  const [count, setCount] = createSignal(0);
  onMount(() => {
    void window.sahkarmi.browser
      .recentlyClosed?.(null)
      .then((state) => setCount(state.tidied))
      .catch(() => undefined);
  });
  const seen = () => {
    setCount(0);
    void window.sahkarmi.browser.tidiedSeen?.().catch(() => undefined);
  };
  return (
    <Show when={count() > 0}>
      <p class="browser-tidied" role="status">
        <span>{t("browserTidied", { count: String(count()) })}</span>
        <button
          type="button"
          onClick={() => {
            seen();
            props.onShow();
          }}
        >
          {t("browserTidiedShow")}
        </button>
        <button type="button" aria-label={t("browserClosePage")} onClick={seen}>
          ×
        </button>
      </p>
    </Show>
  );
}
