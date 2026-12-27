import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { type BoardState, buildBoardCards, emptyBoardState } from "../../../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  OrchestratorRun,
  QueueSnapshot,
  WorkspaceState,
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
  /** The workspaces, the open one first in the list (A13 point 25). */
  workspaces?: WorkspaceState;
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
    let runsTimer: ReturnType<typeof setTimeout> | undefined;
    const loadRuns = () =>
      void window.sahkarmi?.orchestrator
        ?.getRuns()
        .then((list) => setRuns(list ?? []))
        .catch(() => undefined);
    loadRuns();
    const stop = window.sahkarmi?.agent?.onEvent?.((event: AgentEvent) => {
      if (event.type === "board-changed") setState(event.state);
      else if (
        event.type === "orchestrator-run-updated" ||
        event.type === "orchestrator-task-updated"
      ) {
        // A goal moved on or was cancelled: read again once it settles, as the board does (62).
        clearTimeout(runsTimer);
        runsTimer = setTimeout(loadRuns, 200);
      }
    });
    onCleanup(() => {
      clearTimeout(runsTimer);
      if (typeof stop === "function") stop();
    });
  });
  const counts = createMemo(() => {
    const counted = new Map<string, { done: number; failed: number }>();
    for (const card of buildBoardCards({
      botIds: props.bots.map((bot) => bot.id),
      queues: props.queues,
      runs: runs(),
      approvals: props.approvals,
      state: state(),
      now: Date.now(),
    })) {
      const own = counted.get(card.botId) ?? { done: 0, failed: 0 };
      if (card.column === "done") own.done += 1;
      else if (card.waitReason === "failed" || card.waitReason === "stopped") own.failed += 1;
      counted.set(card.botId, own);
    }
    return counted;
  });
  const of = (botId: string) => counts().get(botId) ?? { done: 0, failed: 0 };
  const worked = (bot: BotProfile) => of(bot.id).done + of(bot.id).failed > 0;
  /** One list for each workspace with coworkers, the open one first; most work on top. */
  const groups = createMemo(() => {
    const known = props.workspaces?.workspaces ?? [];
    const active = props.workspaces?.activeWorkspaceId;
    const first = active ?? known[0]?.id ?? "";
    const home = (bot: BotProfile) =>
      known.some((workspace) => workspace.id === bot.workspaceId) ? bot.workspaceId : first;
    const ids = known.length ? known.map((workspace) => workspace.id) : [first];
    return ids
      .sort((a, b) => Number(b === active) - Number(a === active))
      .map((id) => {
        const bots = props.bots
          .filter((bot) => home(bot) === id)
          .sort((a, b) => of(b.id).done - of(a.id).done || of(b.id).failed - of(a.id).failed);
        return {
          id,
          name: known.find((workspace) => workspace.id === id)?.name ?? "",
          busy: bots.filter(worked),
          idle: bots.filter((bot) => !worked(bot)),
        };
      })
      .filter((group) => group.busy.length + group.idle.length > 0);
  });
  const row = (bot: BotProfile) => (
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
        <span class="intel-team-counts">
          <span class="intel-team-done" classList={{ "intel-team-done-zero": !of(bot.id).done }}>
            {t("intelTeamDone", { count: String(of(bot.id).done) })}
          </span>
          <Show when={of(bot.id).failed > 0}>
            <span class="intel-team-failed">
              {t("intelTeamFailed", { count: String(of(bot.id).failed) })}
            </span>
          </Show>
        </span>
      </button>
    </li>
  );

  return (
    <div class="intel-overview">
      <section class="intel-team" aria-labelledby="intel-team-title">
        <h2 id="intel-team-title">{t("intelTeamTitle")}</h2>
        <Show
          when={props.bots.length > 0}
          fallback={<p class="intel-team-empty">{t("intelTeamEmpty")}</p>}
        >
          <For each={groups()}>
            {(group) => (
              <>
                <Show when={groups().length > 1}>
                  <h3 class="intel-team-workspace">{group.name}</h3>
                </Show>
                <Show when={group.busy.length > 0}>
                  <ul>
                    <For each={group.busy}>{row}</For>
                  </ul>
                </Show>
                <Show when={group.idle.length > 0}>
                  <details class="intel-team-idle">
                    <summary>{t("intelTeamIdle", { count: String(group.idle.length) })}</summary>
                    <ul>
                      <For each={group.idle}>{row}</For>
                    </ul>
                  </details>
                </Show>
              </>
            )}
          </For>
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
