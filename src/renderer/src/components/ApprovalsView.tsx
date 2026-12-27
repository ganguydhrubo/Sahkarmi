import { createMemo, createSignal, For, Match, onMount, Show, Switch } from "solid-js";
import type { ApprovalRequest, PermissionPolicyState } from "../../../shared/ipc";
import { PHONE_COMMANDS } from "../../../shared/phone-commands";
import { copyText } from "../clipboard";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { type MessageKey, t } from "../i18n";
import { needsYouTotal, type OwnerAsk } from "../owner-asks";
import { pressFailed } from "../press-failed";
import { ApprovalCard, type ApprovalDecide } from "./ApprovalCard";
import { EmptyState } from "./EmptyState";
import LapsedApprovals from "./LapsedApprovals";
import { CoworkerPeek } from "./Peek";
import { PermissionsSettings } from "./PermissionsSettings";
import "./approvals-tabs.css";

type ApprovalsTab = "waiting" | "history" | "ask" | "phone";
const TABS: Array<[ApprovalsTab, MessageKey]> = [
  ["waiting", "apTabWaiting"],
  ["history", "apTabHistory"],
  ["ask", "setPermissions"],
  ["phone", "apTabPhone"],
];

/** "From your phone": every Telegram command, each with a Copy button. */
function PhoneCommands() {
  const [copied, setCopied] = createSignal<string | null>(null);
  return (
    <section class="phone-commands">
      <p class="ask-level-note">{t("apPhoneIntro")}</p>
      <ul>
        <For each={PHONE_COMMANDS}>
          {(entry) => (
            <li>
              <code>{entry.usage}</code>
              <span>{t(entry.key as MessageKey)}</span>
              <button
                type="button"
                class="link-button"
                onClick={() => {
                  const text = entry.usage.split(" ")[0] ?? entry.usage;
                  void copyText(text)
                    .then(() => {
                      setCopied(entry.usage);
                      setTimeout(() => setCopied(null), 1500);
                    })
                    .catch(pressFailed);
                }}
              >
                {copied() === entry.usage ? t("apPhoneCopied") : t("apPhoneCopy")}
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

export interface ApprovalsViewProps {
  approvals: ApprovalRequest[];
  /** Sign-ins, take-overs and questions: answered in the coworker's chat. */
  asks?: OwnerAsk[];
  bots: BotProfile[];
  onDecide: ApprovalDecide;
  onOpenCoworker: (botId: string) => void;
  /** With it, a coworker's name opens a quick look first; "Open chat" still goes to the chat. */
  onSendMessage?: (botId: string, text: string) => Promise<boolean>;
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
      setError(errorText(cause));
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
  const total = () => needsYouTotal(props.approvals, props.asks ?? []);
  const decided = createMemo(() =>
    props.approvals.filter((approval) => approval.status !== "pending"),
  );
  const [tab, setTab] = createSignal<ApprovalsTab>("waiting");
  const [peekId, setPeekId] = createSignal<string | null>(null);
  const [failed, setFailed] = createSignal("");
  const reportError = (cause: unknown) => setFailed(errorText(cause));
  const takeOverPage = async (tabId?: string) => {
    const browser = window.sahkarmi.browser;
    // The page may be closed by now; the browser is the owner's all the same.
    if (tabId) await browser.activate(tabId).catch(() => undefined);
    await browser.takeOver();
  };
  const peekBot = () => props.bots.find((bot) => bot.id === peekId());
  const card = (approval: ApprovalRequest) => (
    <ApprovalCard
      approval={approval}
      bot={props.bots.find((bot) => bot.id === approval.botId)}
      onDecide={props.onDecide}
      onOpenCoworker={(botId) => setPeekId(botId)}
    />
  );
  const onTabKey = (event: KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const index = TABS.findIndex(([id]) => id === tab());
    const step = event.key === "ArrowRight" ? 1 : TABS.length - 1;
    const next = TABS[(index + step) % TABS.length]?.[0] ?? "waiting";
    setTab(next);
    document.getElementById(`approvals-tab-${next}`)?.focus();
  };
  return (
    <section class="center-view approvals-view" aria-labelledby="approvals-heading">
      <header class="center-view-header window-drag">
        <h1 id="approvals-heading">{t("approvals")}</h1>
        <Show when={total() > 0}>
          <span class="center-view-badge center-view-badge-alert" data-count={total()}>
            {total()}
          </span>
        </Show>
      </header>
      <Show when={failed()}>
        <p class="approval-error" role="alert">
          {failed()}
        </p>
      </Show>
      <div class="center-view-body">
        <div class="approvals-tabs" role="tablist" aria-label={t("approvals")} onKeyDown={onTabKey}>
          <For each={TABS}>
            {([id, label]) => (
              <button
                type="button"
                role="tab"
                id={`approvals-tab-${id}`}
                aria-selected={tab() === id}
                aria-controls="approvals-panel"
                tabIndex={tab() === id ? 0 : -1}
                classList={{ "approvals-tab-on": tab() === id }}
                onClick={() => setTab(id)}
              >
                {t(label)}
                <Show when={id === "waiting" && total() > 0}>
                  <span class="approvals-tab-count">{total()}</span>
                </Show>
              </button>
            )}
          </For>
        </div>
        <div id="approvals-panel" role="tabpanel" aria-labelledby={`approvals-tab-${tab()}`}>
          <Switch>
            <Match when={tab() === "waiting"}>
              <LapsedApprovals
                approvals={props.approvals}
                bots={props.bots}
                onAskAgain={(botId, text) => props.onSendMessage?.(botId, text)}
              />
              <Show
                when={total() > 0}
                fallback={
                  <EmptyState
                    lead={t("emptyApprovalsLead")}
                    promise={t("emptyApprovalsPromise")}
                    body={t("approvalsEmpty")}
                  />
                }
              >
                <ul class="approval-list">
                  <For each={props.asks ?? []}>
                    {(ask) => (
                      <li class="approval-card approval-ask">
                        <span class="approval-ask-text">
                          <strong>{props.bots.find((bot) => bot.id === ask.botId)?.name}</strong>
                          <span>{ask.title}</span>
                        </span>
                        <Show
                          when={ask.takeover}
                          fallback={
                            <button
                              type="button"
                              class="button-primary"
                              onClick={() => props.onOpenCoworker(ask.botId)}
                            >
                              {ask.signIn ? t("geminiAccountSignIn") : t("boardOpenChat")}
                            </button>
                          }
                        >
                          {(takeover) => (
                            <>
                              <button
                                type="button"
                                class="button-primary"
                                onClick={() => {
                                  props.onOpenCoworker(ask.botId);
                                  void takeOverPage(takeover().tabId).catch(reportError);
                                }}
                              >
                                {t("takeOver")}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void window.sahkarmi.browser
                                    .handBack(null, ask.botId)
                                    .catch(reportError)
                                }
                              >
                                {t("takeoverDone")}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void window.sahkarmi.browser
                                    .declineTakeover(null, ask.botId)
                                    .catch(reportError)
                                }
                              >
                                {t("takeoverDecline")}
                              </button>
                            </>
                          )}
                        </Show>
                      </li>
                    )}
                  </For>
                  <For each={pending()}>{card}</For>
                </ul>
              </Show>
            </Match>
            <Match when={tab() === "history"}>
              <Show
                when={decided().length > 0}
                fallback={<p class="ask-level-note">{t("apHistoryEmpty")}</p>}
              >
                <ul class="approval-list approval-history">
                  <For each={decided()}>{card}</For>
                </ul>
              </Show>
            </Match>
            <Match when={tab() === "ask"}>
              {/* The three-way choice of A11 G2 replaces the older two-way one. */}
              <Show when={!window.sahkarmi?.permissions?.setAskStyle}>
                <AskLevel />
              </Show>
              <PermissionsSettings bots={props.bots} />
            </Match>
            <Match when={tab() === "phone"}>
              <PhoneCommands />
            </Match>
          </Switch>
        </div>
        <Show when={peekBot()}>
          {(bot) => (
            <CoworkerPeek
              bot={bot()}
              onSend={props.onSendMessage}
              onOpenChat={(botId) => {
                setPeekId(null);
                props.onOpenCoworker(botId);
              }}
              onClose={() => setPeekId(null)}
            />
          )}
        </Show>
      </div>
    </section>
  );
}
