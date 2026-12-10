import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import type { ApprovalRequest, PermissionPolicyState } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { ApprovalCard, type ApprovalDecide } from "./ApprovalCard";
import { EmptyState } from "./EmptyState";

export interface ApprovalsViewProps {
  approvals: ApprovalRequest[];
  bots: BotProfile[];
  onDecide: ApprovalDecide;
  onOpenCoworker: (botId: string) => void;
}

/**
 * "How much should Sahkarmi ask you?": two plain choices at the top of Approvals. Every other
 * permission setting stays where it was, in Settings > Permissions.
 */
function AskLevel() {
  const [policy, setPolicy] = createSignal<PermissionPolicyState | null>(null);
  const [error, setError] = createSignal("");
  onMount(() => {
    void window.sahkarmi?.permissions
      ?.get?.()
      .then(setPolicy)
      .catch(() => undefined);
  });
  async function choose(askLess: boolean) {
    const api = window.sahkarmi?.permissions;
    if (!api?.setAskLess) return;
    try {
      setPolicy(await api.setAskLess(askLess));
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }
  return (
    <Show when={window.sahkarmi?.permissions?.setAskLess && policy()}>
      {(current) => (
        <section class="ask-level" aria-label={t("askLevelTitle")}>
          <strong>{t("askLevelTitle")}</strong>
          <Show
            when={!current().autoMode}
            fallback={<p class="ask-level-note">{t("askLevelAuto")}</p>}
          >
            <div class="ask-level-choices">
              <button
                type="button"
                class="ask-level-choice"
                classList={{ "ask-level-on": !current().askLess }}
                aria-pressed={!current().askLess}
                onClick={() => void choose(false)}
              >
                <span>{t("askEach")}</span>
                <small>{t("askEachHint")}</small>
              </button>
              <button
                type="button"
                class="ask-level-choice"
                classList={{ "ask-level-on": current().askLess === true }}
                aria-pressed={current().askLess === true}
                onClick={() => void choose(true)}
              >
                <span>{t("askLess")}</span>
                <small>{t("askLessHint")}</small>
              </button>
            </div>
            <p class="ask-level-note">{t("askLevelMore")}</p>
          </Show>
          <Show when={error()}>
            <p class="approval-error" role="alert">
              {error()}
            </p>
          </Show>
        </section>
      )}
    </Show>
  );
}

export function ApprovalsView(props: ApprovalsViewProps) {
  const pending = createMemo(() =>
    props.approvals.filter((approval) => approval.status === "pending"),
  );
  const decided = createMemo(() =>
    props.approvals.filter((approval) => approval.status !== "pending"),
  );
  return (
    <section class="center-view approvals-view" aria-labelledby="approvals-heading">
      <header class="center-view-header window-drag">
        <h1 id="approvals-heading">{t("approvals")}</h1>
        <Show when={pending().length > 0}>
          <span class="center-view-badge center-view-badge-alert" data-count={pending().length}>
            {pending().length}
          </span>
        </Show>
      </header>
      <div class="center-view-body">
        <h2 class="center-view-subheading">{t("pending")}</h2>
        <Show
          when={pending().length > 0}
          fallback={
            <EmptyState
              lead={t("emptyApprovalsLead")}
              promise={t("emptyApprovalsPromise")}
              body={t("approvalsEmpty")}
              compact={decided().length > 0}
            />
          }
        >
          <ul class="approval-list">
            <For each={pending()}>
              {(approval) => (
                <ApprovalCard
                  approval={approval}
                  bot={props.bots.find((bot) => bot.id === approval.botId)}
                  onDecide={props.onDecide}
                  onOpenCoworker={props.onOpenCoworker}
                />
              )}
            </For>
          </ul>
        </Show>
        <AskLevel />
        <Show when={decided().length > 0}>
          <h2 class="center-view-subheading">{t("history")}</h2>
          <ul class="approval-list approval-history">
            <For each={decided()}>
              {(approval) => (
                <ApprovalCard
                  approval={approval}
                  bot={props.bots.find((bot) => bot.id === approval.botId)}
                  onDecide={props.onDecide}
                  onOpenCoworker={props.onOpenCoworker}
                />
              )}
            </For>
          </ul>
        </Show>
      </div>
    </section>
  );
}
