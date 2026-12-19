import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { type BoardState, buildBoardCards, emptyBoardState } from "../../../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  OrchestratorRun,
  QueueSnapshot,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { AgentAvatar } from "./AgentAvatar";
import "./intelligence-overview.css";

/**
 * Insights › Intelligence, the top of the page (design intelligence.png): each coworker with the
 * work it has finished, from the same cards as the Board, and a way to "Who should do this?".
 * The detailed panel (what it knows, failure prediction, routing) follows below unchanged.
 */
export function IntelligenceOverview(props: {
  bots: BotProfile[];
  queues: Record<string, QueueSnapshot | undefined>;
  approvals: ApprovalRequest[];
  onOpenCoworker: (botId: string) => void;
  onOpenAssignments: () => void;
}) {
  const [state, setState] = createSignal<BoardState>(emptyBoardState());
  const [runs, setRuns] = createSignal<OrchestratorRun[]>([]);
  onMount(() => {
    void window.sahkarmi?.board
      ?.get()
      .then(setState)
      .catch(() => undefined);
    void window.sahkarmi?.orchestrator
      ?.getRuns()
      .then((list) => setRuns(list ?? []))
      .catch(() => undefined);
    const stop = window.sahkarmi?.agent?.onEvent?.((event: AgentEvent) => {
      if (event.type === "board-changed") setState(event.state);
    });
    onCleanup(() => {
      if (typeof stop === "function") stop();
    });
  });
  const done = createMemo(() => {
    const counts = new Map<string, number>();
    for (const card of buildBoardCards({
      botIds: props.bots.map((bot) => bot.id),
      queues: props.queues,
      runs: runs(),
      approvals: props.approvals,
      state: state(),
      now: Date.now(),
    })) {
      if (card.column === "done") counts.set(card.botId, (counts.get(card.botId) ?? 0) + 1);
    }
    return counts;
  });
  const ranked = createMemo(() =>
    [...props.bots].sort((a, b) => (done().get(b.id) ?? 0) - (done().get(a.id) ?? 0)),
  );

  return (
    <div class="intel-overview">
      <section class="intel-team" aria-labelledby="intel-team-title">
        <h2 id="intel-team-title">{t("intelTeamTitle")}</h2>
        <Show
          when={props.bots.length > 0}
          fallback={<p class="intel-team-empty">{t("intelTeamEmpty")}</p>}
        >
          <ul>
            <For each={ranked()}>
              {(bot) => (
                <li>
                  <button
                    type="button"
                    class="intel-team-row own-look"
                    onClick={() => props.onOpenCoworker(bot.id)}
                  >
                    <AgentAvatar bot={bot} />
                    <span class="intel-team-who">
                      <strong>{bot.name}</strong>
                      <Show when={bot.role}>
                        <small>{bot.role}</small>
                      </Show>
                    </span>
                    <span
                      class="intel-team-done"
                      classList={{ "intel-team-done-zero": !done().get(bot.id) }}
                    >
                      {t("intelTeamDone", { count: String(done().get(bot.id) ?? 0) })}
                    </span>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>
      <aside class="intel-who">
        <h2>{t("intelWhoTitle")}</h2>
        <p>{t("intelWhoBody")}</p>
        <button type="button" class="intel-link own-look" onClick={props.onOpenAssignments}>
          {t("intelWhoAssignments")} <span aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          class="intel-link own-look"
          onClick={() =>
            document
              .getElementById("intel-details")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
        >
          {t("intelWhoLearning")} <span aria-hidden="true">→</span>
        </button>
      </aside>
    </div>
  );
}
