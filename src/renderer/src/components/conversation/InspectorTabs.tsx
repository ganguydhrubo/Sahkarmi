import { For, Show } from "solid-js";
import { type MessageKey, t } from "../../i18n";
import type { RightPanelMode } from "./model";

export type InspectorTab = Exclude<RightPanelMode, "none">;

/** One small icon per tab: tabs never cut their names; the active one shows its name. */
const ICONS: Record<InspectorTab, string> = {
  browser:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9S14.5 18.5 12 21c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3Z",
  settings: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  files: "M3 6h6l2 2h10v11H3z",
  schedule: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  preview: "M4 4h16v16H4zM4 9h16M9 9v11",
};

const TABS: Array<{ id: InspectorTab; label: MessageKey }> = [
  { id: "browser", label: "browser" },
  { id: "settings", label: "cmdGroupCoworker" },
  { id: "files", label: "inspectorFiles" },
  { id: "schedule", label: "inspectorSchedule" },
  // What a coworker made, shown beside the chat (owner, 18 Dec).
  { id: "preview", label: "previewTab" },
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
            aria-label={t(tab.label)}
            onClick={() => props.current !== tab.id && props.onSelect(tab.id)}
          >
            <svg class="inspector-tab-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONS[tab.id]} />
            </svg>
            <Show when={props.current === tab.id}>
              <span class="inspector-tab-label">{t(tab.label)}</span>
            </Show>
          </button>
        )}
      </For>
    </div>
  );
}
