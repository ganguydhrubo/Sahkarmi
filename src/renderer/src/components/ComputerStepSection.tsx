import { For, Show } from "solid-js";
import type { ComputerStepChoice, StepStatus } from "../../../shared/computer-step";
import { language } from "../preferences";
import { STEP_TEXT, type StepText } from "./computer-step-text";

export function stepText(): StepText {
  return STEP_TEXT[language()] ?? (STEP_TEXT.en as StepText);
}

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

/** "This computer's level limits it to 1 now.", or null when the owner's number is what runs. */
export function limitLine(status: StepStatus | null, own: number): string | null {
  if (!status || status.capNow === undefined || status.capNow >= own) return null;
  return fill(stepText().limitNow, { n: String(status.capNow) });
}

/**
 * Settings › Features: the performance level row (the light way, owner 19 Dec). Laid out like
 * the rows under it: label, the choice at the right edge, the explaining line underneath.
 */
export function ComputerStepRow(props: {
  status: StepStatus;
  onChoose: (choice: ComputerStepChoice) => void;
}) {
  const say = stepText;
  const line = () => {
    const status = props.status;
    const reason = fill(say()[status.reason], {
      gb: String(Math.round(status.reading.totalGb)),
      cores: String(status.reading.cores),
      free: String(status.reading.freeGb),
    });
    const plan =
      status.step === "light"
        ? say().planLight
        : status.step === "standard"
          ? say().planStandard
          : say().planStrong;
    const more = status.choice === "auto" && status.step !== "strong" ? ` ${say().autoMore}` : "";
    return `${say()[status.step]}: ${reason}. ${plan}${more}`;
  };
  const choices: ComputerStepChoice[] = ["auto", "light", "standard", "strong"];
  return (
    <label class="engine-setting">
      <span>{say().label}</span>
      <select
        value={props.status.choice}
        onChange={(event) => props.onChoose(event.currentTarget.value as ComputerStepChoice)}
      >
        <For each={choices}>
          {(choice) => (
            <option value={choice}>{choice === "auto" ? say().auto : say()[choice]}</option>
          )}
        </For>
      </select>
      <small class="settings-meta" data-testid="computer-step-line">
        {line()}
      </small>
    </label>
  );
}

/** The quiet line under the owner's "at the same time" number (loaded with this module). */
export function LimitNote(props: { status: StepStatus | null; own: number }) {
  return (
    <Show when={limitLine(props.status, props.own)}>
      {(line) => (
        <>
          {" "}
          <span data-testid="computer-step-limit">{line()}</span>
        </>
      )}
    </Show>
  );
}
