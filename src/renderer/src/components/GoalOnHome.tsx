import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { AgentEvent, OrchestratorRun } from "../../../shared/ipc";
import GoalCard from "./GoalCard";

/** The one goal Home shows: the newest that is going on, or that has a question left. */
const shownGoal = (runs: OrchestratorRun[], workspaceId?: string) =>
  runs.find(
    (run) =>
      (run.goal || run.unplanned) &&
      (!workspaceId || run.workspaceId === workspaceId) &&
      ((run.status !== "completed" && run.status !== "failed") ||
        run.made?.some((made) => made.answer === null)),
  );

export default function GoalOnHome(props: {
  workspaceId?: string;
  onOpen: (runId: string) => void;
}) {
  const [runs, setRuns] = createSignal<OrchestratorRun[]>([]);
  const load = () =>
    void window.sahkarmi?.orchestrator
      ?.getRuns()
      .then((list) => setRuns(list ?? []))
      .catch(() => undefined);
  onMount(() => {
    load();
    const stop = window.sahkarmi?.agent?.onEvent?.((event: AgentEvent) => {
      if (event.type === "orchestrator-run-updated" || event.type === "orchestrator-task-updated") {
        load();
      }
    });
    onCleanup(() => {
      if (typeof stop === "function") stop();
    });
  });
  return (
    <Show when={shownGoal(runs(), props.workspaceId)}>
      {(run) => <GoalCard run={run()} onOpen={props.onOpen} onChanged={load} />}
    </Show>
  );
}
