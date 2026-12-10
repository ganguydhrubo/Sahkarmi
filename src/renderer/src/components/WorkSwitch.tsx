import { For, Show } from "solid-js";
import { type MessageKey, t } from "../i18n";
import "./work-switch.css";

type Place = "office" | "board" | "workflow";

const LABEL: Record<Place, MessageKey> = {
  office: "navOffice",
  board: "navBoard",
  workflow: "navWorkflows",
};

/**
 * Office | Board | Workflow: three pictures of the same work, one tap apart. A place shows only
 * when it can be opened (the Office can be switched off), and the switch hides when only the
 * current page is left.
 */
export function WorkSwitch(props: {
  current: Place;
  onOpenOffice?: () => void;
  onOpenBoard?: () => void;
  onOpenWorkflow?: () => void;
}) {
  const open = (place: Place) =>
    place === "office"
      ? props.onOpenOffice
      : place === "board"
        ? props.onOpenBoard
        : props.onOpenWorkflow;
  const places = () =>
    (["office", "board", "workflow"] as Place[]).filter(
      (place) => place === props.current || open(place),
    );
  return (
    <Show when={places().length > 1}>
      <nav class="work-switch segmented" aria-label={t("workSwitchLabel")}>
        <For each={places()}>
          {(place) => (
            <button
              type="button"
              class={props.current === place ? "segmented-active" : undefined}
              aria-current={props.current === place ? "page" : undefined}
              onClick={() => props.current !== place && open(place)?.()}
            >
              {t(LABEL[place])}
            </button>
          )}
        </For>
      </nav>
    </Show>
  );
}
