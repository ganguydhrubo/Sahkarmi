import { createSignal, For, onMount, Show } from "solid-js";
import type { ComputerStepChoice, StepVerdict } from "../../../shared/computer-step";
import { loadComputerStep } from "../light-way";
import { language } from "../preferences";
import { STEP_TEXT, type StepText } from "./computer-step-text";

/**
 * Settings › Features, "This computer": the step Sahkarmi picked at start, why in one line, what
 * it means, and the owner's override (the light way, owner 19 Dec).
 */
export function ComputerStepSection() {
  const say = (): StepText => STEP_TEXT[language()] ?? (STEP_TEXT.en as StepText);
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
  const [verdict, setVerdict] = createSignal<StepVerdict | null>(null);
  const read = () =>
    window.sahkarmi?.orchestrator
      ?.computerStep?.()
      .then(setVerdict)
      .catch(() => undefined);
  onMount(() => void read());

  const reasonLine = (current: StepVerdict) => {
    const values = {
      gb: String(Math.round(current.reading.totalGb)),
      cores: String(current.reading.cores),
      free: String(current.reading.freeGb),
    };
    return fill(say()[current.reason], values);
  };
  const plan = (current: StepVerdict) =>
    current.step === "light"
      ? say().planLight
      : current.step === "standard"
        ? say().planStandard
        : say().planStrong;

  async function choose(choice: ComputerStepChoice) {
    await window.sahkarmi.orchestrator.setEngineSettings({ computerStep: choice });
    await read();
    await loadComputerStep();
  }

  const choices: ComputerStepChoice[] = ["auto", "light", "standard", "strong"];
  return (
    <Show when={verdict()}>
      {(current) => (
        <section class="settings-section computer-step" aria-labelledby="computer-step-title">
          <h3 id="computer-step-title">{say().title}</h3>
          <p class="settings-meta" data-testid="computer-step-line">
            <strong>{say()[current().step]}</strong>: {reasonLine(current())}. {plan(current())}
          </p>
          <label>
            {say().choose}
            <select
              value={current().choice}
              onChange={(event) => void choose(event.currentTarget.value as ComputerStepChoice)}
            >
              <For each={choices}>
                {(choice) => (
                  <option value={choice}>{choice === "auto" ? say().auto : say()[choice]}</option>
                )}
              </For>
            </select>
          </label>
        </section>
      )}
    </Show>
  );
}

export default ComputerStepSection;
