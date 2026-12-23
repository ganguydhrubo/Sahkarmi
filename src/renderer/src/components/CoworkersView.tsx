import { createMemo, createSignal, For, Show } from "solid-js";
import type { CoworkerStatus } from "../../../shared/ipc";
import { crewMember, stableCrewMember } from "../crew";
import { teamLook } from "../crew-looks";
import type { BotProfile } from "../data";
import { isEmptyCoworker } from "../empty-coworkers";
import { t } from "../i18n";
import { pinnedCoworkers, togglePinnedCoworker } from "../pinned-coworkers";
import { starterPrompts } from "../starter-prompts";
import { AgentAvatar } from "./AgentAvatar";
import "./coworkers-view.css";
import { displayName, roleLine } from "../display-name";

/** The offer to clear unused coworkers is made once. */
const CLEAR_OFFER_KEY = "sahkarmi:empty-coworkers-offer";

/**
 * The Coworkers page (the design's card grid): each coworker with portrait, role and status,
 * one ready skill that fills the chat's box (never sends), Open chat and settings. The team
 * list in the left column still opens a chat in one click.
 */
export default function CoworkersView(props: {
  bots: BotProfile[];
  statuses: Record<string, CoworkerStatus | undefined>;
  /** True when the last task of this coworker was cut short. */
  stopped?: (botId: string) => boolean;
  onOpenChat: (botId: string) => void;
  /** Opens the chat with this text in its box, for the owner to change and send. */
  onSkill: (botId: string, text: string) => void;
  onSettings: (botId: string) => void;
  onNew: () => void;
  /** Deletes the coworkers that were made and never used, after the owner's click. */
  onClearEmpty?: (botIds: string[]) => Promise<void>;
}) {
  const [query, setQuery] = createSignal("");
  const shown = createMemo(() => {
    const words = query().trim().toLocaleLowerCase();
    if (!words) return props.bots;
    return props.bots.filter((bot) =>
      `${bot.name} ${bot.role} ${bot.description ?? ""}`.toLocaleLowerCase().includes(words),
    );
  });
  // Offered once, and only for more than one: a single new coworker is about to be named.
  const [offerClosed, setOfferClosed] = createSignal(localStorage.getItem(CLEAR_OFFER_KEY) === "1");
  const [clearing, setClearing] = createSignal(false);
  const empty = () => props.bots.filter(isEmptyCoworker);
  const closeOffer = () => {
    localStorage.setItem(CLEAR_OFFER_KEY, "1");
    setOfferClosed(true);
  };
  const busy = () => props.bots.filter((bot) => props.statuses[bot.id] === "working").length;
  // The band takes the colour of the face it shows (the team's kept character).
  const tint = (bot: BotProfile) =>
    (crewMember(teamLook(bot.id)) ?? crewMember(bot.avatarModel) ?? stableCrewMember(bot.id)).halo;
  const statusText = (bot: BotProfile) => {
    const status = props.statuses[bot.id] ?? "idle";
    return status === "working"
      ? t("cwWorking")
      : status === "waiting"
        ? t("homeNeedsYou")
        : status === "error"
          ? t("cwProblem")
          : props.stopped?.(bot.id)
            ? t("boardWaitStopped")
            : t("cwAvailable");
  };
  return (
    <section class="center-view coworkers-view" aria-labelledby="coworkers-title">
      <header class="coworkers-head">
        <h1 id="coworkers-title">{t("navCoworkers")}</h1>
        <button type="button" class="button-primary coworkers-new" onClick={() => props.onNew()}>
          <span aria-hidden="true">+</span>
          {t("newCoworker")}
        </button>
      </header>
      <div class="coworkers-tools">
        <input
          type="search"
          class="coworkers-search"
          placeholder={t("cwFind")}
          aria-label={t("cwFind")}
          value={query()}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
        <span class="coworkers-count">{t("cwCount", { count: String(props.bots.length) })}</span>
        <Show when={busy() > 0}>
          <span class="coworkers-count coworkers-count-busy">
            {t("cwBusyCount", { count: String(busy()) })}
          </span>
        </Show>
      </div>
      <Show when={props.onClearEmpty && !offerClosed() && empty().length > 1}>
        <p class="coworkers-empty-offer" role="status">
          <span>{t("cwEmptyOffer", { count: String(empty().length) })}</span>
          <button
            type="button"
            class="button-primary"
            disabled={clearing()}
            onClick={() => {
              setClearing(true);
              void props
                .onClearEmpty?.(empty().map((bot) => bot.id))
                .then(closeOffer)
                .catch(() => undefined)
                .finally(() => setClearing(false));
            }}
          >
            {t("cwEmptyDelete")}
          </button>
          <button type="button" class="link-button" onClick={closeOffer}>
            {t("cwEmptyKeep")}
          </button>
        </p>
      </Show>
      <ul class="coworkers-grid">
        <For each={shown()}>
          {(bot) => {
            const skill = () => starterPrompts(bot)[0];
            return (
              <li class="coworker-card" style={{ "--card-tint": tint(bot) }}>
                <div class="coworker-card-band">
                  <AgentAvatar bot={bot} />
                  <button
                    type="button"
                    class="coworker-card-pin own-look"
                    aria-pressed={pinnedCoworkers().includes(bot.id)}
                    aria-label={`${t(pinnedCoworkers().includes(bot.id) ? "railUnpin" : "railPin")}: ${bot.name}`}
                    title={t(pinnedCoworkers().includes(bot.id) ? "railUnpin" : "railPin")}
                    onClick={() => togglePinnedCoworker(bot.id)}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M7 3h6l-1 5 3 3H5l3-3zM10 11v6" />
                    </svg>
                  </button>
                </div>
                <div class="coworker-card-body">
                  <p class="coworker-card-name">
                    <strong>{displayName(bot, props.bots)}</strong>
                    <span
                      class="coworker-card-status"
                      data-status={props.statuses[bot.id] ?? "idle"}
                    >
                      {statusText(bot)}
                    </span>
                  </p>
                  <Show when={roleLine(bot)}>
                    <p class="coworker-card-role">{roleLine(bot)}</p>
                  </Show>
                  <Show when={bot.sharedBy !== undefined}>
                    <p class="coworker-card-role">
                      {bot.sharedBy
                        ? t("packSharedBy", { name: bot.sharedBy })
                        : t("packSharedNoName")}
                    </p>
                  </Show>
                  <Show when={skill()}>
                    {(text) => (
                      <button
                        type="button"
                        class="coworker-card-skill own-look"
                        title={text()}
                        onClick={() => props.onSkill(bot.id, text())}
                      >
                        <span aria-hidden="true">✦</span>
                        <span class="coworker-card-skill-text">{text()}</span>
                      </button>
                    )}
                  </Show>
                  <div class="coworker-card-actions">
                    <button
                      type="button"
                      class="coworker-card-open own-look"
                      onClick={() => props.onOpenChat(bot.id)}
                    >
                      {t("cwOpenChat")}
                      <span aria-hidden="true">→</span>
                    </button>
                    <button
                      type="button"
                      class="coworker-card-gear own-look"
                      aria-label={t("cwSettings", { name: bot.name })}
                      title={t("cwSettings", { name: bot.name })}
                      onClick={() => props.onSettings(bot.id)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2.2-1.3L14.4 3h-4l-.4 2.4a7.3 7.3 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.3 7.3 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3Z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </li>
            );
          }}
        </For>
        <li>
          <button type="button" class="coworker-card-add own-look" onClick={() => props.onNew()}>
            <span aria-hidden="true">+</span>
            {t("newCoworker")}
          </button>
        </li>
      </ul>
    </section>
  );
}
