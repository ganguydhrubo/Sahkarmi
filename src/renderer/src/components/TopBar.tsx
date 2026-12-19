import { For, Show } from "solid-js";
import { HUBS, hubOf } from "../hubs";
import { type MessageKey, t } from "../i18n";
import type { CenterView } from "./Sidebar";

/** Stroke icons of the places, the same drawings as the All features page. */
const PLACE_ICON: Record<string, string> = {
  home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z",
  coworker:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 3.5a4 4 0 0 1 0 7.3m2 4a5 5 0 0 1 4 5V21",
  work: "M4 6h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Zm4 0V4q0-1 1-1h6q1 0 1 1v2M2 10q10 6 20 0m-10 2v3",
  automate: "M13 2 4 14h7l-1 8 10-13h-8Z",
  library: "M4 3v18M9 3v18M14 5l6 16",
  insights: "M3 3v18h19M8 16v-5m5 5V5m5 11V9",
  approvals: "M12 2q4 3 9 4 0 13-9 16Q3 19 3 6q5-1 9-4Zm-4 10 3 3 5-6",
  features: "M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2.2-1.3L14.4 3h-4l-.4 2.4a7.3 7.3 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.3 7.3 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z",
};

const PLACE_LABEL: Partial<Record<CenterView, MessageKey>> = {
  home: "navHome",
  coworker: "navCoworkers",
  approvals: "approvals",
  features: "navAllFeatures",
  settings: "settings",
};

function Icon(props: { path: string; class?: string }) {
  return (
    <svg
      class={props.class}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={props.path} />
    </svg>
  );
}

/**
 * The bar over every screen (the design's top bar): where you are, and three things always in
 * reach: Hands-on, what needs you, and how work went. Each button calls what already exists.
 */
export function TopBar(props: {
  view: CenterView;
  /** The open chat's coworker, shown after "Coworkers". */
  botName?: string;
  /** Help is open over the screen: the bar says Help. */
  helpOpen?: boolean;
  /** Requests waiting for the owner: the bell's dot and what it opens. */
  waiting: number;
  onOpenPlace: (view: CenterView) => void;
  onHandsOn: () => void;
}) {
  const hub = () => hubOf(props.view);
  const crumbs = (): Array<{ label: string; view?: CenterView }> => {
    if (props.helpOpen) return [{ label: t("helpButton") }];
    const inHub = hub();
    if (inHub) {
      const entry = HUBS.find((item) => item.id === inHub);
      const tab = entry?.tabs.find((item) => item.view === props.view);
      return [
        { label: t(entry?.label ?? "hubWork"), view: inHub },
        ...(tab ? [{ label: t(tab.label) }] : []),
      ];
    }
    const key = PLACE_LABEL[props.view];
    const first = { label: key ? t(key) : "", view: props.view };
    if (props.view === "coworker" && props.botName) return [first, { label: props.botName }];
    return key ? [first] : [];
  };
  const iconKey = () => (props.helpOpen ? "help" : (hub() ?? props.view));
  return (
    <header class="app-top-bar window-drag">
      <nav class="app-top-crumbs no-drag" aria-label={t("topWhere")}>
        <Show when={PLACE_ICON[iconKey()]}>
          {(path) => <Icon path={path()} class="app-top-place" />}
        </Show>
        <ol>
          <For each={crumbs()}>
            {(crumb, index) => (
              <li>
                <Show when={index() > 0}>
                  <span class="app-top-sep" aria-hidden="true">
                    ›
                  </span>
                </Show>
                <Show
                  when={crumb.view && index() < crumbs().length - 1}
                  fallback={
                    <span aria-current={index() === crumbs().length - 1 ? "page" : undefined}>
                      {crumb.label}
                    </span>
                  }
                >
                  <button
                    type="button"
                    class="app-top-crumb"
                    onClick={() => crumb.view && props.onOpenPlace(crumb.view)}
                  >
                    {crumb.label}
                  </button>
                </Show>
              </li>
            )}
          </For>
        </ol>
      </nav>
      <div class="app-top-actions no-drag">
        <button
          type="button"
          class="app-top-handson"
          title={t("topHandsOnHint")}
          aria-label={`${t("topHandsOn")}: ${t("topHandsOnHint")}`}
          onClick={() => props.onHandsOn()}
        >
          <Icon path="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
          <span>{t("topHandsOn")}</span>
        </button>
        <button
          type="button"
          class="app-top-icon"
          aria-label={
            props.waiting > 0
              ? t("topNoticesWaiting", { count: String(props.waiting) })
              : t("topNotices")
          }
          title={t("topNotices")}
          onClick={() => props.onOpenPlace(props.waiting > 0 ? "approvals" : "activity")}
        >
          <Icon path="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9m4.3 13a1.9 1.9 0 0 0 3.4 0" />
          <Show when={props.waiting > 0}>
            <span class="app-top-dot" aria-hidden="true" />
          </Show>
        </button>
        <button
          type="button"
          class="app-top-icon"
          aria-label={t("hubInsights")}
          title={t("hubInsights")}
          onClick={() => props.onOpenPlace("insights")}
        >
          <Icon path={PLACE_ICON.insights} />
        </button>
      </div>
    </header>
  );
}
