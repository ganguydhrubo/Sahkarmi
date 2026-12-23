import { createSignal, For, Show } from "solid-js";
import type { BotMessage, BotProfile } from "../../data";
import { t } from "../../i18n";
import { AgentAvatar } from "../AgentAvatar";
import { MenuSurface } from "../ui/Menu";

export function ExchangeAgentAvatar(props: { bot: BotProfile | undefined }) {
  return <AgentAvatar bot={props.bot} class="exchange-agent-avatar" />;
}

/**
 * One line in the chat for a message passed between coworkers: who sent it or who got it, when,
 * and its raw words folded away.
 */
export function ExchangeSystemRow(props: {
  message: BotMessage;
  bots: BotProfile[];
  onSelectAgent: (botId: string) => void;
}) {
  const [listOpen, setListOpen] = createSignal(false);
  const [wordsOpen, setWordsOpen] = createSignal(false);
  let trigger: HTMLButtonElement | undefined;

  const lookup = (id: string | undefined) =>
    id ? props.bots.find((candidate) => candidate.id === id) : undefined;
  const ariaName = (id: string | undefined) => lookup(id)?.name || id || "agent";
  const shownName = (id: string | undefined) => lookup(id)?.name || id || "Agent";

  const outgoing = () => props.message.exchange?.direction === "outgoing";
  const senderId = () => props.message.exchange?.senderBotId;
  const recipientIds = () => props.message.exchange?.recipientBotIds ?? [];
  const words = () => props.message.body.trim();
  /** The hand-over did not work: the line must not read as if it had (A20). */
  const notReached = () =>
    props.message.exchange?.deliveries.some((delivery) => delivery.status === "failed");

  const pick = (id: string) => {
    setListOpen(false);
    props.onSelectAgent(id);
  };

  return (
    <div class="exchange-system-row">
      <Show
        when={outgoing()}
        fallback={
          <>
            <span class="exchange-system-label">{t("exchangeFrom")}</span>
            <button
              type="button"
              class="exchange-agent-trigger exchange-agent-trigger-incoming"
              aria-label={`Open exchange with ${ariaName(senderId())}`}
              onClick={() => {
                const id = senderId();
                if (id) props.onSelectAgent(id);
              }}
            >
              <ExchangeAgentAvatar bot={lookup(senderId())} />
              <span>{shownName(senderId())}</span>
            </button>
          </>
        }
      >
        <span class="exchange-system-label">{t("exchangeTo")}</span>
        <Show
          when={recipientIds().length === 1}
          fallback={
            <div class="exchange-agent-picker">
              <button
                ref={trigger}
                type="button"
                class="exchange-agent-trigger exchange-agent-trigger-outgoing"
                aria-haspopup="menu"
                aria-expanded={listOpen()}
                aria-label={`${recipientIds().length} agents, show list`}
                onClick={() => setListOpen((open) => !open)}
              >
                <span class="exchange-avatar-stack" aria-hidden="true">
                  <For each={recipientIds().slice(0, 3)}>
                    {(id) => <ExchangeAgentAvatar bot={lookup(id)} />}
                  </For>
                </span>
                <span>{`${recipientIds().length} agents`}</span>
              </button>
              <Show when={listOpen()}>
                <MenuSurface
                  class="exchange-agent-menu"
                  anchor={() => trigger}
                  keep={() => trigger}
                  onClose={() => setListOpen(false)}
                >
                  <For each={recipientIds()}>
                    {(id) => (
                      <button
                        type="button"
                        role="menuitem"
                        class="sk-item exchange-agent-menu-item own-look"
                        onClick={() => pick(id)}
                      >
                        <ExchangeAgentAvatar bot={lookup(id)} />
                        <span>{lookup(id)?.name || id}</span>
                      </button>
                    )}
                  </For>
                </MenuSurface>
              </Show>
            </div>
          }
        >
          <button
            type="button"
            class="exchange-agent-trigger exchange-agent-trigger-single"
            aria-label={`Open exchange with ${ariaName(recipientIds()[0])}`}
            title={shownName(recipientIds()[0])}
            onClick={() => {
              const id = recipientIds()[0];
              if (id) pick(id);
            }}
          >
            <ExchangeAgentAvatar bot={lookup(recipientIds()[0])} />
            <span>{shownName(recipientIds()[0])}</span>
          </button>
        </Show>
      </Show>
      <Show when={outgoing() && notReached()}>
        <span class="exchange-system-label exchange-failed">{t("taskFailed")}</span>
      </Show>
      <time dateTime={props.message.time}>{props.message.time}</time>
      <Show when={words()}>
        <button
          type="button"
          class="exchange-preview-toggle"
          aria-expanded={wordsOpen()}
          onClick={() => setWordsOpen((open) => !open)}
        >
          {wordsOpen() ? t("exchangeHide") : t("exchangeShow")}
        </button>
        <Show when={wordsOpen()}>
          <p class="exchange-preview-text">{words()}</p>
        </Show>
      </Show>
    </div>
  );
}
