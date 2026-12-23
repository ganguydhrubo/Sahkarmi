import { createResource, For, Show } from "solid-js";
import { language } from "../preferences";
import { goalWord } from "./goal-words";

interface Line {
  id: string;
  objective: string;
  startedAt: string;
}

/** The goals that worked on a target, the archived ones too (F2 point 4). */
export default function GoalsOfTarget(props: { targetId: string; onOpen?: (id: string) => void }) {
  const [goals] = createResource(
    () => props.targetId,
    async (targetId): Promise<Line[]> => {
      const api = window.sahkarmi?.orchestrator;
      const [runs, old] = await Promise.all([
        api?.getRuns().catch(() => []) ?? [],
        api?.archivedGoals?.().catch(() => []) ?? [],
      ]);
      return [...runs, ...old].filter((goal) => goal.targetId === targetId);
    },
  );
  const day = (at: string) =>
    new Intl.DateTimeFormat(language(), { day: "numeric", month: "short" }).format(new Date(at));
  return (
    <Show when={(goals() ?? []).length > 0}>
      <details>
        <summary class="settings-meta">{goalWord("goals", { n: goals()?.length ?? 0 })}</summary>
        <ul>
          <For each={goals()}>
            {(goal) => (
              <li>
                {day(goal.startedAt)} ·{" "}
                <Show when={props.onOpen} fallback={goal.objective}>
                  {(open) => (
                    <button type="button" class="link-button" onClick={() => open()(goal.id)}>
                      {goal.objective}
                    </button>
                  )}
                </Show>
              </li>
            )}
          </For>
        </ul>
      </details>
    </Show>
  );
}
