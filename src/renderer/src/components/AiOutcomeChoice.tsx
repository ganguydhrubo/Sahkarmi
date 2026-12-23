import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import {
  type AgentModelId,
  type AgentModelOption,
  type AgentProviderId,
  type AgentStatus,
  type PerformanceSummary,
  providerForModel,
  type UsageOverview,
} from "../../../shared/ipc";
import { type MessageKey, t } from "../i18n";
import { PAID_PROVIDERS, PROFILE_MODELS } from "../model-profiles";

export type AiOutcome = "quick" | "careful" | "free";

const FREE_MODELS: AgentModelId[] = ["opencode-free", "antigravity-default"];

/**
 * The model behind each plain choice, from the AIs that are connected: Quick and Careful use
 * the owner's paid plan, Free uses a free AI. Null when nothing connected can serve a choice.
 */
export function outcomeModels(
  available: AgentProviderId[],
  modelOptions: Pick<AgentModelOption, "id">[],
): Record<AiOutcome, AgentModelId | null> {
  const offered = (model: AgentModelId) =>
    available.includes(providerForModel(model)) &&
    (modelOptions.length === 0 || modelOptions.some((option) => option.id === model));
  const paid = (model: AgentModelId) => PAID_PROVIDERS.includes(providerForModel(model));
  return {
    quick: PROFILE_MODELS.quick.find((model) => paid(model) && offered(model)) ?? null,
    careful: PROFILE_MODELS.analysis.find((model) => paid(model) && offered(model)) ?? null,
    free: FREE_MODELS.find(offered) ?? null,
  };
}

/**
 * What the comparison shows, kept for the whole session so the picker opens at once with the
 * last numbers and refreshes them quietly behind.
 */
const [facts, setFacts] = createSignal<{
  performance: PerformanceSummary | null;
  usage: UsageOverview | null;
}>({ performance: null, usage: null });
let factsAt = 0;
function refreshFacts() {
  if (Date.now() - factsAt < 60_000) return;
  factsAt = Date.now();
  const api = window.sahkarmi;
  void Promise.all([
    api?.orchestrator?.performance?.().catch(() => null) ?? null,
    api?.usage?.overview?.().catch(() => null) ?? null,
  ]).then(([performance, usage]) => setFacts({ performance, usage }));
}

/** "usually answers in 12 s · 40% left": only what is known, from at least 3 finished tasks. */
export function choiceFacts(
  model: AgentModelId | null,
  performance: PerformanceSummary | null,
  usage: UsageOverview | null,
): string {
  if (!model) return "";
  const parts: string[] = [];
  const row = performance?.byModel.find((entry) => entry.key === model);
  if (row && row.completed >= 3 && row.medianDurationMs > 0) {
    const seconds = Math.max(1, Math.round(row.medianDurationMs / 1000));
    const time =
      seconds < 60
        ? t("receiptSeconds", { count: String(seconds) })
        : t("receiptMinutes", { count: String(Math.round(seconds / 60)) });
    parts.push(t("aiUsuallyIn", { time }));
  }
  const provider = providerForModel(model);
  const used = (usage?.providers.find((entry) => entry.provider === provider)?.limits ?? [])
    .map((limit) => limit.usedPercent)
    .filter((value): value is number => typeof value === "number");
  if (used.length > 0) {
    const left = Math.max(0, Math.round(100 - Math.max(...used)));
    parts.push(t("aiLimitLeft", { percent: String(left) }));
  }
  return parts.join(" · ");
}

const CHOICES: Array<{ id: AiOutcome; label: MessageKey; hint: MessageKey }> = [
  { id: "quick", label: "aiQuick", hint: "aiQuickHint" },
  { id: "careful", label: "aiCareful", hint: "aiCarefulHint" },
  { id: "free", label: "aiFree", hint: "aiFreeHint" },
];

/**
 * "How should it work?": Quick, Careful or Free. Owners choose by result; the exact model names
 * stay in the picker beside it. A choice with no connected AI behind it says what to connect.
 */
export function AiOutcomeChoice(props: {
  value: AgentModelId;
  modelOptions: AgentModelOption[];
  agentStatus: AgentStatus;
  disabled?: boolean;
  onChange: (model: AgentModelId) => void;
}) {
  const models = createMemo(() =>
    outcomeModels(
      (props.agentStatus.providers ?? [])
        .filter((provider) => provider.state === "available")
        .map((provider) => provider.id),
      props.modelOptions,
    ),
  );
  onMount(refreshFacts);
  // One small menu, as in the design ("Free ▾"): the three choices open under it.
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  const closeOutside = (event: PointerEvent) => {
    if (open() && root && !root.contains(event.target as Node)) setOpen(false);
  };
  onMount(() => document.addEventListener("pointerdown", closeOutside));
  onCleanup(() => document.removeEventListener("pointerdown", closeOutside));
  const current = () => CHOICES.find((choice) => models()[choice.id] === props.value);
  /** The choice, or the exact AI picked by name: a chip states, it does not ask (R2 item 7). */
  const shown = () => {
    const choice = current();
    if (choice) return t(choice.label);
    return props.modelOptions.find((option) => option.id === props.value)?.name ?? "";
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape closes the menu from any of its buttons
    <div
      class="ai-outcome-menu"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open()) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        class="ai-outcome-current own-look"
        aria-haspopup="true"
        aria-expanded={open()}
        aria-label={`${t("aiChoiceLabel")}: ${shown()}`}
        disabled={props.disabled}
        onClick={() => setOpen((value) => !value)}
      >
        {shown() || t("aiChoiceLabel")}
        <span aria-hidden="true">▾</span>
      </button>
      <Show when={open()}>
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: a click on a choice closes the menu; each choice is a button */}
        <fieldset class="ai-outcome" aria-label={t("aiChoiceLabel")} onClick={() => setOpen(false)}>
          <For each={CHOICES}>
            {(choice) => {
              const model = () => models()[choice.id];
              const on = () => model() !== null && model() === props.value;
              return (
                <button
                  type="button"
                  class="ai-outcome-choice"
                  classList={{ "ai-outcome-on": on() }}
                  aria-pressed={on()}
                  disabled={props.disabled || model() === null}
                  title={model() === null ? t("aiChoiceNeedsPaid") : t(choice.hint)}
                  onClick={() => {
                    const next = model();
                    if (next && next !== props.value) props.onChange(next);
                  }}
                >
                  {t(choice.label)}
                  <Show when={choiceFacts(model(), facts().performance, facts().usage)}>
                    {(line) => <small class="ai-outcome-facts">{line()}</small>}
                  </Show>
                </button>
              );
            }}
          </For>
        </fieldset>
      </Show>
    </div>
  );
}
