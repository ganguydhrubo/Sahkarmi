import { createSignal, onMount, Show } from "solid-js";
import type { AgentModelId, AgentModelOption, AgentStatus } from "../../../shared/ipc";
import { language } from "../preferences";
import { ProviderModelPicker } from "./ProviderModelPicker";
import { TEAM_AI_WORDS } from "./team-ai-words";
import "./team-ai.css";

/** Settings > AI: "New coworkers use: Best fit / always this AI" (A12 point 3). */
export default function NewCoworkerAi(props: {
  modelOptions: AgentModelOption[];
  agentStatus: AgentStatus;
}) {
  const words = () => TEAM_AI_WORDS[language()] ?? TEAM_AI_WORDS.en;
  const [choice, setChoice] = createSignal<"best" | AgentModelId | null>(null);
  onMount(() => {
    void window.sahkarmi.orchestrator
      ?.getEngineSettings?.()
      .then((settings) => setChoice(settings.newCoworkerAi ?? "best"))
      .catch(() => undefined);
  });
  async function save(next: "best" | AgentModelId) {
    const before = choice();
    setChoice(next);
    await window.sahkarmi.orchestrator
      .setEngineSettings({ newCoworkerAi: next })
      .catch(() => setChoice(before));
  }
  return (
    <Show when={choice()}>
      {(now) => (
        <section class="settings-card" aria-labelledby="new-coworker-ai">
          <h2 id="new-coworker-ai">{words().newUse}</h2>
          <div class="team-ai-fill">
            <label class="settings-check">
              <input
                type="checkbox"
                checked={now() === "best"}
                onChange={(event) =>
                  void save(
                    event.currentTarget.checked
                      ? "best"
                      : (props.modelOptions[0]?.id ?? "opencode-free"),
                  )
                }
              />
              <span>{words().best}</span>
            </label>
            <Show when={now() !== "best"}>
              <ProviderModelPicker
                variant="field"
                ariaLabel={words().newUse}
                value={now() as AgentModelId}
                modelOptions={props.modelOptions}
                agentStatus={props.agentStatus}
                onChange={(model) => void save(model)}
              />
            </Show>
          </div>
        </section>
      )}
    </Show>
  );
}
