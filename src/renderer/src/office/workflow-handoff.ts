import type { WorkflowGraphsState } from "../../../shared/workflow-graph";

/**
 * A running workflow passes its work from one coworker step to the next. The Office shows each
 * pass as a walk from desk to desk: this finds the passes that are new since the last look.
 * Only coworker steps count; Ask me, Wait and If boxes in between are skipped over.
 */
export function workflowHandoffs(
  seen: ReadonlySet<string>,
  state: WorkflowGraphsState,
): { passes: Array<{ from: string; to: string }>; seen: Set<string> } {
  const next = new Set(seen);
  const passes: Array<{ from: string; to: string }> = [];
  for (const run of state.runs) {
    if (run.status !== "running") continue;
    const graph = state.workflows.find((workflow) => workflow.id === run.workflowId);
    if (!graph) continue;
    const botOf = (nodeId: string) =>
      graph.nodes.find((node) => node.id === nodeId && node.type === "coworker")?.botId ?? null;
    let previous: string | null = null;
    run.steps.forEach((step, index) => {
      const bot = step.type === "coworker" ? botOf(step.nodeId) : null;
      if (!bot) return;
      const key = `${run.id}:${index}`;
      if (previous && previous !== bot && !next.has(key)) passes.push({ from: previous, to: bot });
      next.add(key);
      previous = bot;
    });
  }
  return { passes, seen: next };
}
