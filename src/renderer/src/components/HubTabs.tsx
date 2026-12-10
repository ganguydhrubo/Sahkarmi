import { For, Show } from "solid-js";
import { HUBS, type HubId, hubTabs } from "../hubs";
import { t } from "../i18n";
import type { CenterView } from "./Sidebar";
import "./work-switch.css";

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
                {t(tab.label)}
              </button>
            )}
          </For>
        </nav>
      </div>
    </Show>
  );
}
