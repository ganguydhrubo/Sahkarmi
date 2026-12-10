import { createSignal, onMount, Show } from "solid-js";
import type { BoardSummary } from "../../../shared/board";
import { t } from "../i18n";
import "./board-home.css";

/**
 * Home's morning line: "Yesterday your team finished N tasks, M wait for your OK", one tap into
 * the Board. Read once when Home opens (no timer); hidden when there is nothing to say.
 */
export function HomeBoardSummary(props: { onOpen: () => void }) {
  const [summary, setSummary] = createSignal<BoardSummary | null>(null);
  onMount(() => {
    void window.sahkarmi.board
      ?.summary()
      .then((next) => setSummary(next))
      .catch(() => undefined);
  });
  const text = () => {
    const now = summary();
    if (!now || (now.finishedYesterday <= 0 && now.waiting <= 0)) return null;
    const done = String(now.finishedYesterday);
    const waiting = String(now.waiting);
    if (now.finishedYesterday > 0 && now.waiting > 0) return t("boardHomeBoth", { done, waiting });
    return now.finishedYesterday > 0
      ? t("boardHomeDone", { done })
      : t("boardHomeWaiting", { waiting });
  };
  return (
    <Show when={text()}>
      {(line) => (
        <button type="button" class="home-board-summary" onClick={props.onOpen}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3.5 4h3.6v12H3.5zM8.2 4h3.6v7.5H8.2zM12.9 4h3.6v9.8h-3.6z" />
          </svg>
          <span>{line()}</span>
          <span class="home-board-summary-open">{t("boardHomeOpen")}</span>
        </button>
      )}
    </Show>
  );
}
