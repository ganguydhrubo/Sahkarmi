import { Show } from "solid-js";
import { type MessageKey, t } from "../../i18n";
import { LazyDialog as Dialog } from "../ui/LazyDialog";

/**
 * Team options (the design's quick team sheet): find a coworker, show unread chats, choose the
 * team's CEO and manage folders. In the one column these replace the always-on search row,
 * filter buttons and CEO box; each opens the same control the team list always had.
 */
export default function TeamOptionsDialog(props: {
  noCeo: boolean;
  unreadOn: boolean;
  canFolders: boolean;
  menuPin: "icons" | "list" | null;
  onMenuPin: (next: "icons" | "list" | null) => void;
  onClose: () => void;
  /** Opens the page with every feature; it has no entry of its own in the menu (A14 row 2). */
  onAllFeatures?: () => void;
  onFind: () => void;
  onUnread: () => void;
  onChooseCeo: () => void;
  onFolders: () => void;
}) {
  const row = (title: MessageKey, line: MessageKey, action: string, run: () => void) => (
    <li class="team-options-row">
      <span>
        <strong>{t(title)}</strong>
        <small>{t(line)}</small>
      </span>
      <button type="button" class="team-options-action" onClick={run}>
        {action}
      </button>
    </li>
  );
  return (
    <Dialog
      class="team-options"
      backdropClass="team-options-backdrop"
      titleId="team-options-title"
      title={t("teamOptions")}
      onClose={props.onClose}
    >
      <ul>
        {row("teamOptFind", "teamOptFindLine", t("teamOptSearch"), props.onFind)}
        {row(
          "teamOptUnread",
          "teamOptUnreadLine",
          props.unreadOn ? t("listTabAll") : t("teamOptShowUnread"),
          props.onUnread,
        )}
        {row(
          "teamOptLead",
          props.noCeo ? "ceoNoneTitle" : "teamOptLeadLine",
          t("ceoChoose"),
          props.onChooseCeo,
        )}
        <Show when={props.canFolders}>
          {row("teamOptFolders", "teamOptFoldersLine", t("teamOptManage"), props.onFolders)}
        </Show>
        <Show when={props.onAllFeatures}>
          {(open) => row("navAllFeatures", "teamOptFeaturesLine", t("teamOptOpen"), open())}
        </Show>
        {/* The left menu: follows the room unless the person pins icons or a list. */}
        {row(
          "teamOptMenu",
          "teamOptMenuLine",
          props.menuPin === "icons"
            ? t("teamOptMenuList")
            : props.menuPin === "list"
              ? t("teamOptMenuAuto")
              : t("teamOptMenuIcons"),
          () =>
            props.onMenuPin(
              props.menuPin === "icons" ? "list" : props.menuPin === "list" ? null : "icons",
            ),
        )}
      </ul>
    </Dialog>
  );
}
