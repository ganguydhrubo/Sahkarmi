import { For } from "solid-js";
import { type MessageKey, t } from "../../i18n";
import type { RightPanelMode } from "./model";

export type InspectorTab = Exclude<RightPanelMode, "none">;

const TABS: Array<{ id: InspectorTab; label: MessageKey }> = [
  { id: "browser", label: "browser" },
  { id: "settings", label: "cmdGroupCoworker" },
  { id: "files", label: "inspectorFiles" },
  { id: "schedule", label: "inspectorSchedule" },
];

/**
 * The chat's Inspector (P1-4): one right-hand panel, four tabs over the existing parts — the
 * browser, the coworker's settings, the shared files and this coworker's schedules.
 */
export function InspectorTabs(props: {
  current: InspectorTab;
  onSelect: (tab: InspectorTab) => void;
}) {
  return (
    <div class="inspector-tabs" role="tablist" aria-label={t("inspectorTabsLabel")}>
      <For each={TABS}>
        {(tab) => (
          <button
            type="button"
            role="tab"
            aria-selected={props.current === tab.id}
            classList={{ "segmented-active": props.current === tab.id }}
            data-inspector-tab={tab.id}
            title={t(tab.label)}
            onClick={() => props.current !== tab.id && props.onSelect(tab.id)}
          >
            {t(tab.label)}
          </button>
        )}
      </For>
    </div>
  );
}
