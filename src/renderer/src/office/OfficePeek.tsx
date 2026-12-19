import { createSignal, onMount, Show } from "solid-js";
import type { ApprovalRequest } from "../../../shared/ipc";
import { AgentAvatar } from "../components/AgentAvatar";
import { ApprovalCard, type ApprovalDecide } from "../components/ApprovalCard";
import { useDismiss } from "../components/ui/floating";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import "./office.css";

export interface OfficePeekProps {
  bot: BotProfile;
  /** The same line the Office tip shows: what the coworker is doing right now. */
  state: string;
  /** A request of this coworker that waits for the owner's OK, if there is one. */
  approval: ApprovalRequest | undefined;
  onDecide: ApprovalDecide;
  onSend: (botId: string, text: string) => Promise<boolean>;
  onOpenChat: (botId: string) => void;
  onClose: () => void;
  /** Open on the left, away from a desk on the right half of the room. */
  side?: "left" | "right";
  /** Distance from the top of the Office stage, in px (level with the room). */
  top?: number;
}

/**
 * A quick look at one coworker inside the Office: what they are doing, OK or No for a waiting
 * request (the same card as in the chat and on Approvals, so the same rules apply), a short
 * message, and the way to the full chat. The Office keeps running behind it.
 */
export function OfficePeek(props: OfficePeekProps) {
  let closeButton: HTMLButtonElement | undefined;
  let card: HTMLElement | undefined;
  // The desk or list row that opened it: Esc gives focus back to it.
  const opener = document.activeElement;
  useDismiss({ surface: () => card, keep: () => opener, onClose: () => props.onClose() });

  onMount(() => {
    if (!props.approval) closeButton?.focus({ preventScroll: true });
  });

  return (
    <aside
      ref={card}
      class="office-peek"
      classList={{ "office-peek-left": props.side === "left" }}
      style={
        props.top === undefined
          ? undefined
          : { top: `${props.top}px`, "max-height": `calc(100% - ${props.top + 16}px)` }
      }
      role="dialog"
      aria-label={t("officePeekLabel", { name: props.bot.name })}
    >
      <header class="office-peek-head">
        <AgentAvatar bot={props.bot} class="office-peek-face" />
        <div class="office-peek-who">
          <strong class="office-peek-name">{props.bot.name}</strong>
          <Show when={props.bot.role}>
            <span class="office-peek-role">{props.bot.role}</span>
          </Show>
        </div>
        <button
          type="button"
          class="office-peek-close own-look"
          ref={closeButton}
          aria-label={t("officePeekClose")}
          onClick={() => props.onClose()}
        >
          ×
        </button>
      </header>
      {/* With a request open, the card below names it; the line only says the state. */}
      <p class="office-peek-state">{props.approval ? t("officeStateWaiting") : props.state}</p>
      <PeekApproval
        approval={props.approval}
        bot={props.bot}
        onDecide={props.onDecide}
        onOpenChat={props.onOpenChat}
      />
      <PeekMessage bot={props.bot} onSend={props.onSend} />
      <button
        type="button"
        class="office-peek-open own-look"
        onClick={() => props.onOpenChat(props.bot.id)}
      >
        {t("officePeekOpenChat")} →
      </button>
    </aside>
  );
}

/** OK or No for a waiting request: the same card as in the chat, so the same rules apply. */
export function PeekApproval(props: {
  approval: ApprovalRequest | undefined;
  bot: BotProfile | undefined;
  onDecide: ApprovalDecide;
  onOpenChat: (botId: string) => void;
}) {
  return (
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
  );
}

/** A short message to one coworker without leaving the page (Office quick look, Board card). */
export function PeekMessage(props: {
  bot: BotProfile;
  onSend: (botId: string, text: string) => Promise<boolean>;
}) {
  const [text, setText] = createSignal("");
  const [sending, setSending] = createSignal(false);
  const [result, setResult] = createSignal<"sent" | "failed" | null>(null);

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
    <>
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
        <button
          type="submit"
          class="office-peek-send own-look"
          disabled={sending() || !text().trim()}
        >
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
    </>
  );
}
