import { createSignal, For, Show } from "solid-js";
import type { ToolCallSummary } from "../../../shared/ipc";
import { vocab } from "../activity-vocab";
import { helpersOf } from "../helper-runs";
import { language } from "../preferences";
import { helperWord } from "./helper-words";
import { formatToolDisplay } from "./ToolCallCard";

/** One line for each helper of a coworker: what it does now; its answer opens (A11 G3). */
export default function HelperLines(props: { tools: ToolCallSummary[]; botId?: string }) {
  const helpers = () => helpersOf(props.tools, props.botId);
  const working = () =>
    helpers().filter((helper) => helper.state === "working" || helper.state === "waiting").length;
  const [open, setOpen] = createSignal<number | null>(null);
  return (
    <Show when={helpers().length > 0}>
      <section class="tool-group-drawer helper-lines">
        <p class="tool-card-label" role="status">
          {working() > 0
            ? helperWord(language(), "working", working())
            : helperWord(language(), "finished", helpers().length)}
        </p>
        <For each={helpers()}>
          {(helper, index) => {
            const ended = () => helper.state === "done" || helper.state === "failed";
            const now = () => {
              if (helper.state === "waiting") return helperWord(language(), "waiting");
              if (!helper.doing) return "";
              return formatToolDisplay({ ...helper.doing, status: "running", output: null }).title;
            };
            return (
              <div class="tool-group-step">
                <button
                  type="button"
                  class="tool-step-row"
                  disabled={!helper.answer}
                  aria-expanded={open() === index()}
                  onClick={() => setOpen(open() === index() ? null : index())}
                >
                  <span class="tool-step-title" dir="auto" title={helper.title}>
                    {helper.title}
                  </span>
                  <span class="tool-step-subtitle" dir="auto">
                    {now()}
                  </span>
                  <span
                    class={`tool-step-status tool-step-status-${
                      helper.state === "done" ? "completed" : ended() ? "failed" : "running"
                    }`}
                  >
                    <Show when={helper.state === "working"}>
                      <i class="tool-card-spinner" aria-hidden="true" />
                    </Show>
                    <Show when={ended()}>
                      {helper.state === "done"
                        ? vocab().LABELS.toolDone
                        : vocab().LABELS.toolFailed}
                    </Show>
                  </span>
                </button>
                <Show when={open() === index() && helper.answer}>
                  <div class="tool-step-details">
                    <pre dir="auto">{helper.answer}</pre>
                  </div>
                </Show>
              </div>
            );
          }}
        </For>
      </section>
    </Show>
  );
}
