import { t } from "../i18n";
import "./work-switch.css";

/** Office | Board: two pictures of the same work, one tap apart. */
export function WorkSwitch(props: {
  current: "office" | "board";
  onOpenOffice: () => void;
  onOpenBoard: () => void;
}) {
  return (
    <nav class="work-switch segmented" aria-label={t("workSwitchLabel")}>
      <button
        type="button"
        class={props.current === "office" ? "segmented-active" : undefined}
        aria-current={props.current === "office" ? "page" : undefined}
        onClick={() => props.current !== "office" && props.onOpenOffice()}
      >
        {t("navOffice")}
      </button>
      <button
        type="button"
        class={props.current === "board" ? "segmented-active" : undefined}
        aria-current={props.current === "board" ? "page" : undefined}
        onClick={() => props.current !== "board" && props.onOpenBoard()}
      >
        {t("navBoard")}
      </button>
    </nav>
  );
}
