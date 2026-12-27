import {
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  on,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import {
  PERMISSION_CATEGORIES,
  type PermissionAuditEntry,
  type PermissionCategory,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import { createLoad, Loaded } from "../load";
import { speechLocale } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";
import "./activity-view.css";
import { detailNote } from "./detail-words";
import { EmptyAction } from "./EmptyState";
import { permissionCategoryLabel } from "./PermissionsSettings";

const DECISION_LABELS: Record<PermissionAuditEntry["decision"], MessageKey> = {
  allowed: "decisionAllowed",
  denied: "decisionDenied",
  approved: "approved",
  rejected: "rejected",
  "timed-out": "decisionTimedOut",
};

/** The permission audit log: what coworkers tried, and what the policy or the owner decided. */
export function ActivityView(props: {
  bots: BotProfile[];
  /** The team's recent work (design activity.png), above the permission log. */
  work?: JSX.Element;
}) {
  const [entries, setEntries] = createSignal<PermissionAuditEntry[]>([]);
  const [category, setCategory] = createSignal<PermissionCategory | "">("");
  const [onlyBlocked, setOnlyBlocked] = createSignal(false);

  const reading = createLoad(async () => setEntries(await window.sahkarmi.permissions.audit()));
  const load = () => reading.run();
  onMount(() => void load());

  const visible = createMemo(() =>
    entries().filter(
      (entry) =>
        (!category() || entry.category === category()) &&
        (!onlyBlocked() || ["denied", "rejected", "timed-out"].includes(entry.decision)),
    ),
  );

  // A long log draws in steps: the first rows at once, more as the list scrolls into view.
  const STEP = 150;
  const [shown, setShown] = createSignal(STEP);
  createEffect(on([category, onlyBlocked], () => setShown(STEP), { defer: true }));
  const rows = createMemo(() => visible().slice(0, shown()));
  const when = createMemo(
    () => new Intl.DateTimeFormat(speechLocale(), { dateStyle: "short", timeStyle: "short" }),
  );
  const names = createMemo(() => new Map(props.bots.map((bot) => [bot.id, bot.name])));
  let observer: IntersectionObserver | undefined;
  const watchEnd = (element: HTMLElement) => {
    if (typeof IntersectionObserver === "undefined") return;
    observer?.disconnect();
    observer = new IntersectionObserver((seen) => {
      if (seen.some((entry) => entry.isIntersecting)) setShown((count) => count + STEP);
    });
    observer.observe(element);
  };
  onCleanup(() => observer?.disconnect());

  function exportCsv() {
    const header = [
      "time",
      "coworker",
      "provider",
      "category",
      "action",
      "level",
      "decision",
      "reason",
    ];
    const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const rows = visible().map((entry) =>
      [
        entry.at,
        props.bots.find((bot) => bot.id === entry.botId)?.name ?? entry.botId ?? "",
        entry.provider,
        entry.category,
        entry.action,
        entry.level,
        entry.decision,
        entry.reason,
      ]
        .map(quote)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `sahkarmi-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function clear() {
    if (!window.confirm(t("activityClearConfirm"))) return;
    await window.sahkarmi.permissions.clearAudit();
    await load();
  }

  /** Refresh and Export belong to the permission log: beside its heading when work is shown. */
  const logActions = () => (
    <div class="center-view-actions">
      <button type="button" onClick={() => void load()}>
        {t("usageRefresh")}
      </button>
      <button type="button" disabled={visible().length === 0} onClick={exportCsv}>
        {t("activityExport")}
      </button>
    </div>
  );

  return (
    <section class="center-view activity-view" aria-labelledby="activity-heading">
      <header class="center-view-header window-drag">
        <h1 id="activity-heading">{t("navActivity")}</h1>
        <Show when={!props.work}>{logActions()}</Show>
      </header>
      <div class="center-view-body">
        <Show when={props.work}>
          <div class="activity-work">{props.work}</div>
        </Show>
        {/* Inside Insights the log sits in a section card, like every Settings section. */}
        <div classList={{ "settings-card": Boolean(props.work), "activity-log-card": true }}>
          <Show when={props.work}>
            <div class="activity-log-head">
              <h2 class="activity-log-title">{t("activityLogTitle")}</h2>
              {logActions()}
            </div>
          </Show>
          <p class="center-view-intro">{t("activityIntro")}</p>
          <div class="activity-filters">
            <label>
              <span>{t("activityCategory")}</span>
              <select
                value={category()}
                onChange={(event) =>
                  setCategory(event.currentTarget.value as PermissionCategory | "")
                }
              >
                <option value="">{t("activityAll")}</option>
                <For each={PERMISSION_CATEGORIES}>
                  {(value) => <option value={value}>{permissionCategoryLabel(value)}</option>}
                </For>
              </select>
            </label>
            <label class="activity-check">
              <input
                type="checkbox"
                checked={onlyBlocked()}
                onChange={(event) => setOnlyBlocked(event.currentTarget.checked)}
              />
              <span>{t("activityBlockedOnly")}</span>
            </label>
          </div>
          <Show
            when={visible().length > 0}
            fallback={
              <Loaded load={reading}>
                <Show
                  when={category() || onlyBlocked()}
                  fallback={<p class="center-view-empty">{t("activityEmpty")}</p>}
                >
                  <EmptyAction
                    text={t("activityEmpty")}
                    label={t("emptyActShowAll")}
                    onAction={() => {
                      setCategory("");
                      setOnlyBlocked(false);
                    }}
                  />
                </Show>
              </Loaded>
            }
          >
            {/* The design's rows: what the coworker did in plain words, who and when, the kind of
              action, and the decision. The AI runtime is in the row's tooltip, not on screen. */}
            <ul class="activity-list" aria-label={t("activityAction")}>
              <For each={rows()}>
                {(entry) => {
                  const bot = () => props.bots.find((candidate) => candidate.id === entry.botId);
                  return (
                    <li
                      class="activity-row"
                      title={[detailNote(entry.reason), entry.provider].filter(Boolean).join(" · ")}
                    >
                      <AgentAvatar bot={bot()} seed={entry.botId ?? "app"} />
                      <span class="activity-row-copy">
                        <strong>{entry.action}</strong>
                        <small>
                          {[
                            (entry.botId && names().get(entry.botId)) || "",
                            when().format(new Date(entry.at)),
                            permissionCategoryLabel(entry.category),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      <span class={`activity-decision activity-decision-${entry.decision}`}>
                        {t(DECISION_LABELS[entry.decision])}
                      </span>
                    </li>
                  );
                }}
              </For>
            </ul>
            <Show when={rows().length < visible().length}>
              <button
                type="button"
                class="link-button activity-more"
                ref={watchEnd}
                onClick={() => setShown((count) => count + STEP)}
              >
                {t("activityShowMore", { count: String(visible().length - rows().length) })}
              </button>
            </Show>
          </Show>
          <div class="settings-buttons">
            <button
              type="button"
              class="button-danger-quiet"
              disabled={entries().length === 0}
              onClick={() => void clear()}
            >
              {t("activityClear")}
            </button>
          </div>
          <p class="settings-meta">{t("activityPrivacy")}</p>
        </div>
      </div>
    </section>
  );
}
