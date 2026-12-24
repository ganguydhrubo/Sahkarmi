import { createSignal, For, onMount, Show } from "solid-js";
import type { ApprovalCategory, ApprovalProvenance, ApprovalRequest } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { type MessageKey, t } from "../i18n";
import { lapsedNote } from "../lapsed-words";
import { language, speechLocale } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";

const CATEGORY_LABELS: Record<ApprovalCategory, MessageKey> = {
  payment: "categoryPayment",
  message: "categoryMessage",
  submission: "categorySubmission",
  data: "categoryData",
  other: "categoryOther",
};

export type ApprovalDecide = (
  approvalId: string,
  decision: "approved" | "rejected",
  note: string,
) => Promise<void>;

/** "Where this request came from", in the owner's language. Labels are shown as plain text. */
export function provenanceText(provenance: ApprovalProvenance | undefined): string | null {
  if (!provenance) return null;
  const name = provenance.label ?? "";
  switch (provenance.kind) {
    case "owner":
      return t("provenanceOwner");
    case "remote":
      return t("provenanceRemote");
    case "routine":
      return t("provenanceRoutine");
    case "schedule":
      return t("provenanceSchedule");
    case "team-run":
      return t("provenanceTeamRun");
    case "coworker":
      return name ? t("provenanceCoworkerNamed", { name }) : t("provenanceCoworker");
    case "system":
      return t("provenanceSystem");
    case "web":
      return t("provenanceWeb", { name: name || "?" });
    case "app":
      return t("provenanceApp", { name: name || "?" });
    case "file":
      return t("provenanceFile", { name: name || "?" });
    default:
      return null;
  }
}

/**
 * The one approval card, used on the Approvals page, in the chat dock and in the Office quick
 * look, so a request reads the same everywhere. Order: the plain title, who asks, where the
 * request came from and why, the risk colour on the card's edge, Allow once / Do not allow,
 * then Details (folded). The OS notification and the Telegram/email messages lead with the same
 * `approval.title`, which the backend writes in approval-wording.ts.
 */
export function ApprovalCard(props: {
  approval: ApprovalRequest;
  bot: BotProfile | undefined;
  onDecide: ApprovalDecide;
  onOpenCoworker: (botId: string) => void;
  /** In the chat: take focus when nothing else has it, so Enter approves and Esc rejects. */
  inline?: boolean;
}) {
  const [note, setNote] = createSignal("");
  // After three "Allow" answers for this coworker and kind of step, "Always allow" is offered
  // (never for money, messages, posting, deleting, accounts, forms, installing or commands).
  const [alwaysOffered, setAlwaysOffered] = createSignal(false);
  onMount(() => {
    const category = props.approval.permissionCategory;
    if (!category || props.approval.status !== "pending") return;
    void window.sahkarmi?.permissions
      ?.alwaysOffered?.(props.approval.botId, category)
      .then(setAlwaysOffered)
      .catch(() => undefined);
  });
  async function allowAlways() {
    const category = props.approval.permissionCategory;
    if (!category) return;
    try {
      await window.sahkarmi.permissions.allowAlways(props.approval.botId, category);
    } catch {
      setAlwaysOffered(false);
      return;
    }
    await decide("approved");
  }
  let approveButton: HTMLButtonElement | undefined;
  onMount(() => {
    // Money, messages, posting, forms and other high-risk steps never get a ready Enter:
    // the owner reads the card and presses Allow once on purpose.
    if (!props.inline || !pending() || isHighRisk(props.approval)) return;
    const active = document.activeElement;
    const typing =
      active instanceof HTMLElement &&
      (active.isContentEditable ||
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement) &&
      (active.textContent?.trim() || (active as HTMLInputElement).value?.trim());
    if (!typing) approveButton?.focus({ preventScroll: true });
  });
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const pending = () => props.approval.status === "pending";
  // Details stay folded until the owner opens them; a decided request is then one line.
  const [open, setOpen] = createSignal(false);
  const lines = () => detailLines(props.approval.details ?? "");
  // A waiting request always shows its first two lines: what it wants to do, and why.
  const shownLines = () => (open() ? lines() : pending() ? lines().slice(0, 2) : []);
  const hasMore = () =>
    lines().length > 2 ||
    (!pending() && Boolean(props.approval.technical)) ||
    (!pending() && (lines().length > 0 || Boolean(provenanceText(props.approval.provenance))));

  async function decide(decision: "approved" | "rejected") {
    if (busy()) return;
    setBusy(true);
    setError(null);
    try {
      await props.onDecide(props.approval.id, decision, note());
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li
      class={`approval-card approval-card-${props.approval.status}`}
      classList={{ "approval-risk-high": isHighRisk(props.approval) }}
      data-risk={riskOf(props.approval)}
      onKeyDown={(event) => {
        if (!props.inline || !pending() || event.defaultPrevented) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          void decide("rejected");
        } else if (
          event.key === "Enter" &&
          event.target instanceof HTMLInputElement &&
          !isHighRisk(props.approval)
        ) {
          // Typing a note and pressing Enter approves with it (never for a high-risk step).
          event.preventDefault();
          void decide("approved");
        }
      }}
    >
      {/* The design's head (approve.png): the coworker's face, the request, one grey line. */}
      <div class="approval-card-top">
        <button
          type="button"
          class="approval-coworker own-look"
          aria-label={props.bot?.name ?? props.approval.botId}
          title={props.bot?.name ?? props.approval.botId}
          onClick={() => props.onOpenCoworker(props.approval.botId)}
          disabled={!props.bot}
        >
          <AgentAvatar bot={props.bot} />
          <span class="sr-only">{props.bot?.name ?? props.approval.botId}</span>
        </button>
        <div class="approval-card-titles">
          <h3>
            {props.approval.title}
            <Show when={props.approval.amount}>
              <span class="approval-amount">{props.approval.amount}</span>
            </Show>
          </h3>
          <div class="approval-card-head">
            <span class="approval-who">
              {props.bot?.name ?? props.approval.botId}
              <Show when={props.bot?.role}> · {props.bot?.role}</Show>
            </span>
            {/* S-19: the risk is said in words (with the edge), never by a red Allow button. */}
            <Show when={isHighRisk(props.approval)}>
              <span class="approval-risk-label">{t("approvalHighRisk")}</span>
            </Show>
            {/* An unknown category (an older or newer file) shows no empty chip. */}
            <Show
              when={props.approval.category !== "other" && CATEGORY_LABELS[props.approval.category]}
            >
              <span class={`approval-category approval-category-${props.approval.category}`}>
                {t(CATEGORY_LABELS[props.approval.category])}
              </span>
            </Show>
            <Show when={props.approval.kind === "permission" && pending()}>
              <span class="approval-kind" title={t("approvalPausedHint")}>
                {t("approvalPaused")}
              </span>
            </Show>
            <time datetime={props.approval.createdAt}>{formatWhen(props.approval.createdAt)}</time>
          </div>
        </div>
      </div>
      <Show when={(pending() || open()) && provenanceText(props.approval.provenance)}>
        {(text) => (
          <p class="approval-provenance">
            <span>{t("provenanceLabel")}</span> {text()}
          </p>
        )}
      </Show>
      <Show when={shownLines().length > 0}>
        <div class="approval-details">
          <For each={shownLines()}>
            {(line) => (
              <p>
                <Show when={line.label}>
                  <strong>{line.label}</strong>{" "}
                </Show>
                {line.text}
              </p>
            )}
          </For>
        </div>
      </Show>
      {/* What a waiting request will run, word for word, above its buttons: nobody is asked to
          allow something they cannot read (owner, 19 Dec). Long text scrolls in its own box. */}
      <Show when={pending() && props.approval.technical}>
        {(technical) => (
          <div class="approval-command">
            <span>{t("approvalTechnical")}</span>
            <pre tabindex="0">{technical()}</pre>
          </div>
        )}
      </Show>
      <Show when={pending() && props.approval.routedToBotId}>
        <p class="approval-routed">{t("approvalRouted")}</p>
      </Show>
      <Show
        when={pending()}
        fallback={
          <p class="approval-outcome">
            <span class={`approval-outcome-pill approval-outcome-${props.approval.status}`}>
              {props.approval.status === "approved"
                ? t("approved")
                : props.approval.status === "expired"
                  ? t("expired")
                  : t("rejected")}
            </span>
            <Show when={props.approval.decidedBy?.startsWith("coworker:")}>
              <span>{t("approvalDecidedByCoworker")}</span>
            </Show>
            <Show when={props.approval.status !== "expired"} fallback={<span>{lapsedNote()}</span>}>
              <Show when={props.approval.note}>{(value) => <span>“{value()}”</span>}</Show>
            </Show>
          </p>
        }
      >
        {/* The note is folded away (design approve.png); a typed note keeps it open. */}
        <details class="approval-note-fold" open={note().length > 0 || props.inline}>
          <summary>{t("approvalAddNote")}</summary>
          <label class="approval-note">
            <span class="sr-only">{t("addNote")}</span>
            <input
              value={note()}
              placeholder={t("addNote")}
              onInput={(event) => setNote(event.currentTarget.value)}
            />
          </label>
        </details>
        <div class="approval-actions">
          <button
            type="button"
            class="approval-no"
            disabled={busy()}
            onClick={() => void decide("rejected")}
          >
            {t("approveDont")}
          </button>
          <button
            ref={approveButton}
            type="button"
            class="button-primary approval-yes"
            disabled={busy()}
            onClick={() => void decide("approved")}
          >
            {t("approveOnce")}
          </button>
          <Show when={alwaysOffered()}>
            <button
              type="button"
              class="approval-always"
              disabled={busy()}
              title={t("alwaysAllowHint")}
              onClick={() => void allowAlways()}
            >
              {t("alwaysAllow")}
            </button>
          </Show>
        </div>
        <Show when={alwaysOffered()}>
          <p class="approval-once-hint">{t("alwaysAllowHint")}</p>
        </Show>
        <p class="approval-once-hint">
          {t(
            props.approval.permissionCategory === "desktop_control"
              ? "approvalDesktopHint"
              : "approvalOnceHint",
          )}
        </p>
        <Show when={props.inline && !isHighRisk(props.approval)}>
          <p class="approval-keys">{t("approvalKeys")}</p>
        </Show>
        <Show when={error()}>
          <p class="approval-error" role="alert">
            {error()}
          </p>
        </Show>
      </Show>
      <Show when={hasMore()}>
        <button
          type="button"
          class="approval-toggle"
          aria-expanded={open()}
          onClick={() => setOpen(!open())}
        >
          {open() ? t("showLess") : t("marketDetails")}
        </button>
      </Show>
      <Show when={open() && !pending() && props.approval.technical}>
        {(technical) => (
          <details class="approval-technical">
            <summary>{t("approvalTechnical")}</summary>
            <pre>{technical()}</pre>
          </details>
        )}
      </Show>
    </li>
  );
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  // In the app's language, like every other date (not the computer's own locale).
  return new Intl.DateTimeFormat(speechLocale(language()), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

const HIGH_RISK_PERMISSIONS = new Set([
  "file_delete",
  "external_messages",
  "publication",
  "business_actions",
  "payments",
  "account_settings",
  "official_forms",
]);

/** Money, outside messages, publishing and deleting get a red edge so they never look routine. */
function isHighRisk(approval: ApprovalRequest): boolean {
  if (approval.riskLevel === "high") return true;
  if (approval.kind === "permission") {
    return HIGH_RISK_PERMISSIONS.has(approval.permissionCategory ?? "");
  }
  return ["payment", "message", "submission"].includes(approval.category);
}

/** The card's risk band: the stored level, or high for the kinds that get the red edge. */
function riskOf(approval: ApprovalRequest): "low" | "medium" | "high" {
  return isHighRisk(approval) ? "high" : (approval.riskLevel ?? "medium");
}

/**
 * The plain card text, one line each, with its short label ("Why:", "Is this normal?") in bold
 * so an owner can scan it instead of reading a block.
 */
export function detailLines(details: string): Array<{ label: string | null; text: string }> {
  return details
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^([^:?.]{2,28}[:?])\s+(.+)$/u.exec(line);
      return match
        ? { label: match[1] ?? null, text: match[2] ?? "" }
        : { label: null, text: line };
    });
}
