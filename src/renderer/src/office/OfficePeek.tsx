import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { ApprovalRequest } from "../../../shared/ipc";
import { ApprovalCard, type ApprovalsViewProps } from "../components/ApprovalsView";
import type { BotProfile } from "../data";
import { t } from "../i18n";

export interface OfficePeekProps {
  bot: BotProfile;
  /** The same line the Office tip shows: what the coworker is doing right now. */
  state: string;
  /** A request of this coworker that waits for the owner's OK, if there is one. */
  approval: ApprovalRequest | undefined;
  onDecide: ApprovalsViewProps["onDecide"];
  onSend: (botId: string, text: string) => Promise<boolean>;
  onOpenChat: (botId: string) => void;
  onClose: () => void;
}

/**
 * A quick look at one coworker inside the Office: what they are doing, OK or No for a waiting
 * request (the same card as in the chat and on Approvals, so the same rules apply), a short
 * message, and the way to the full chat. The Office keeps running behind it.
 */
export function OfficePeek(props: OfficePeekProps) {
  const [text, setText] = createSignal("");
  const [sending, setSending] = createSignal(false);
  const [result, setResult] = createSignal<"sent" | "failed" | null>(null);
  let closeButton: HTMLButtonElement | undefined;

  onMount(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") props.onClose();
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => window.removeEventListener("keydown", onKey));
    if (!props.approval) closeButton?.focus({ preventScroll: true });
  });

  async function send(event: Event) {
    event.preventDefault();
    const body = text().trim();
    if (!body || sending()) return;
    setSending(true);
    setResult(null);
    try {
      const ok = await props.onSend(props.bot.id, body);
      setResult(ok ? "sent" : "failed");
      if (ok) setText("");
    } catch {
      setResult("failed");
    } finally {
      setSending(false);
    }
  }

  return (
    <aside
      class="office-peek"
      role="dialog"
      aria-label={t("officePeekLabel", { name: props.bot.name })}
    >
      <header class="office-peek-head">
        <div>
          <strong class="office-peek-name">{props.bot.name}</strong>
          <Show when={props.bot.role}>
            <span class="office-peek-role">{props.bot.role}</span>
          </Show>
        </div>
        <button
          type="button"
          class="office-peek-close"
          ref={closeButton}
          aria-label={t("officePeekClose")}
          onClick={() => props.onClose()}
        >
          ×
        </button>
      </header>
      <p class="office-peek-state">{props.state}</p>
      <Show when={props.approval}>
        {(approval) => (
          <ul class="approval-list office-peek-approval">
            <ApprovalCard
              approval={approval()}
              bot={props.bot}
              onDecide={props.onDecide}
              onOpenCoworker={(botId) => props.onOpenChat(botId)}
              inline
            />
          </ul>
        )}
      </Show>
      <form class="office-peek-form" onSubmit={send}>
        <textarea
          class="office-peek-input"
          rows={2}
          value={text()}
          placeholder={t("officePeekMessage", { name: props.bot.name })}
          aria-label={t("officePeekMessage", { name: props.bot.name })}
          onInput={(event) => {
            setText(event.currentTarget.value);
            setResult(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) void send(event);
          }}
        />
        <button type="submit" class="office-peek-send" disabled={sending() || !text().trim()}>
          {t("officePeekSend")}
        </button>
      </form>
      <Show when={result()}>
        {(state) => (
          <p
            class="office-peek-result"
            classList={{ "office-peek-result-failed": state() === "failed" }}
            role="status"
          >
            {state() === "sent"
              ? t("officePeekSent", { name: props.bot.name })
              : t("officePeekSendFailed")}
          </p>
        )}
      </Show>
      <button type="button" class="office-peek-open" onClick={() => props.onOpenChat(props.bot.id)}>
        {t("officePeekOpenChat")} →
      </button>
    </aside>
  );
}
