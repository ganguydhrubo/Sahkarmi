import { For, Show } from "solid-js";
import { format } from "../../activity-hinglish";
import { vocab } from "../../activity-vocab";
import { ChevronIcon, ThinkingIcon } from "./icons";

/** The coworker's thinking steps, folded under one summary line. */
export function ThinkingDisclosure(props: { items: string[]; streaming: boolean }) {
  const label = () => vocab().LABELS.thinking;
  return (
    <article class="thinking-entry">
      <details class="thinking-disclosure">
        <summary aria-label={`${label()}: details dekhein`}>
          <span class="thinking-mark" aria-hidden="true">
            <ThinkingIcon />
          </span>
          <span>{label()}</span>
          <Show when={props.streaming}>
            <span class="thinking-live-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </Show>
          <Show when={!props.streaming && props.items.length > 1}>
            <small>{format(vocab().LABELS.thinkingSteps, { count: props.items.length })}</small>
          </Show>
          <span class="thinking-chevron" aria-hidden="true">
            <ChevronIcon />
          </span>
        </summary>
        <div class="thinking-details">
          <For each={props.items}>{(item) => <p>{item}</p>}</For>
        </div>
      </details>
    </article>
  );
}
