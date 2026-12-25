import { For, type JSX, Show } from "solid-js";
import { HUBS, type HubId, hubTabs } from "../hubs";
import { t } from "../i18n";
import type { CenterView } from "./Sidebar";
import "./work-switch.css";

/** One small line icon per tab, as in the design (decorative: the label names the tab). */
export const TAB_ICON: Partial<Record<CenterView, string>> = {
  board: "M4 4h16v16H4zM9 4v12M15 4v8",
  office: "M4 20V6l8-3v17M12 9h8v11M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2",
  orchestrator:
    "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20a6 6 0 0 1 12 0M17 11a2.5 2.5 0 1 0 0-5M21 19a5 5 0 0 0-3.5-4.8",
  workflows: "M4 4h6v6H4zM14 14h6v6h-6zM7 10v4a3 3 0 0 0 3 3h4",
  tasks: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  schedules: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  routines: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  knowledge: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5",
  memory:
    "M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 0V7a3 3 0 0 0-3-3ZM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 0",
  files: "M3 6h6l2 2h10v11H3z",
  marketplace: "M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6",
  business: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  money: "M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM6.5 12h.01M17.5 12h.01",
  activity: "M3 12h4l3-8 4 16 3-8h4",
  usage: "M4 20V10M10 20V4M16 20v-6M22 20H2",
  intelligence: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3Z",
};

function TabIcon(props: { view: CenterView }): JSX.Element {
  return (
    <Show when={TAB_ICON[props.view]}>
      {(path) => (
        <svg class="hub-tab-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d={path()} />
        </svg>
      )}
    </Show>
  );
}

/**
 * The tab bar of a Simple-rail hub (Work › Board · Office · Team project · Workflows · Tasks):
 * the WorkSwitch look, over the existing screens. Hidden when the hub has a single tab.
 */
export function HubTabs(props: {
  hub: HubId;
  current: CenterView;
  onSelect: (view: CenterView) => void;
  /** Pointer or focus on a tab: start loading that screen (P1-10). */
  onPrefetch?: (view: CenterView) => void;
}) {
  const label = () => t(HUBS.find((hub) => hub.id === props.hub)?.label ?? "hubWork");
  return (
    <Show when={hubTabs(props.hub).length > 1}>
      <div class="hub-tabs window-drag">
        <nav
          class="work-switch segmented no-drag"
          aria-label={t("hubTabsLabel", { hub: label() })}
          data-hub-tabs={props.hub}
        >
          <For each={hubTabs(props.hub)}>
            {(tab) => (
              <button
                type="button"
                class={props.current === tab.view ? "segmented-active" : undefined}
                aria-current={props.current === tab.view ? "page" : undefined}
                data-hub-tab={tab.view}
                onPointerEnter={() => props.onPrefetch?.(tab.view)}
                onFocus={() => props.onPrefetch?.(tab.view)}
                onClick={() => props.current !== tab.view && props.onSelect(tab.view)}
              >
                <TabIcon view={tab.view} />
                {t(tab.label)}
              </button>
            )}
          </For>
        </nav>
      </div>
    </Show>
  );
}
