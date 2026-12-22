import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { Portal } from "solid-js/web";
import {
  ACP_AGENT_PROVIDERS,
  type AgentModelId,
  type AgentModelOption,
  type AgentProviderId,
  type AgentProviderStatus,
  type AgentStatus,
  DEFAULT_MODEL_FOR_PROVIDER,
  PROVIDER_LABELS,
  providerForModel,
} from "../../../shared/ipc";
import { allCommands, runCommand } from "../commands";
import { t } from "../i18n";
import { ProviderLogo } from "./ProviderLogo";

const FREE_OPENCODE_MODEL = /^opencode:opencode\/[^/]+-free$/;
const OWN_AI_MODEL = /^opencode:sahkarmi-[a-z0-9]{1,8}\//;

/** True for the models OpenCode offers at no cost. */
export function isFreeModel(id: string): boolean {
  return (
    id === "opencode-free" || id === "opencode:opencode/big-pickle" || FREE_OPENCODE_MODEL.test(id)
  );
}

/** True for a model served through the owner's own AI connection. */
export function isOwnAiModel(id: string): boolean {
  return OWN_AI_MODEL.test(id);
}

const FIXED_RAIL: AgentProviderId[] = ["opencode", "claude", "codex", "antigravity"];

const TOOL_NAMES: Partial<Record<AgentProviderId, string>> = {
  claude: "Claude Code",
  codex: "Codex CLI",
  antigravity: "Google Antigravity",
  opencode: "OpenCode",
};

const STATE_TEXT: Partial<Record<AgentProviderStatus["state"], string>> = {
  "sign-in-required": "Sign in required",
  "not-installed": "Not installed",
  outdated: "Update required",
  error: "Unavailable",
};

const POPOVER_MARGIN = 12;
const POPOVER_GAP = 8;
const POPOVER_MAX_WIDTH = 400;
const POPOVER_MAX_HEIGHT = 460;
const MIN_ROOM_BELOW = 320;
const EDGE_ROOM = 20;

interface ProviderModelPickerProps {
  value: AgentModelId;
  modelOptions: AgentModelOption[];
  agentStatus: AgentStatus;
  variant?: "pill" | "field";
  ariaLabel?: string;
  label?: string;
  disabled?: boolean;
  disabledReason?: string;
  onChange: (model: AgentModelId) => void;
}

interface PopoverBox {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
}

function nextFrame(run: () => void): void {
  if (typeof window.requestAnimationFrame === "function") window.requestAnimationFrame(run);
  else window.setTimeout(run, 0);
}

function ProviderMark(props: { provider: AgentProviderId; large?: boolean }) {
  return (
    <span
      class={`provider-model-mark provider-model-brand provider-model-mark-${props.provider}`}
      classList={{ "provider-model-mark-large": props.large === true }}
    >
      <ProviderLogo provider={props.provider} size={props.large ? 18 : 14} />
    </span>
  );
}

function Chevron() {
  return (
    <svg class="provider-model-chevron" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4 6l4 4 4-4"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </svg>
  );
}

function CheckMark() {
  return (
    <svg class="provider-model-check" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3.5 8.5l3 3 6-7"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </svg>
  );
}

export function ProviderModelPicker(props: ProviderModelPickerProps) {
  const refreshCommand = () => allCommands().find((command) => command.id === "app:refresh-models");
  const [refreshing, setRefreshing] = createSignal(false);
  let root: HTMLDivElement | undefined;
  let trigger: HTMLButtonElement | undefined;
  let popover: HTMLDivElement | undefined;
  let search: HTMLInputElement | undefined;
  let list: HTMLDivElement | undefined;
  const tabs = new Map<AgentProviderId, HTMLButtonElement>();

  const [isOpen, setIsOpen] = createSignal(false);
  const [shown, setShown] = createSignal<AgentProviderId>(providerForModel(props.value));
  const [query, setQuery] = createSignal("");
  const [showPaid, setShowPaid] = createSignal(false);
  const [box, setBox] = createSignal<PopoverBox | null>(null);

  const ariaLabel = () => props.ariaLabel ?? "Agent model";
  const providerName = (provider: AgentProviderId) => PROVIDER_LABELS[provider];
  const toolName = (provider: AgentProviderId) => TOOL_NAMES[provider] ?? providerName(provider);

  const modelName = (id: AgentModelId) => {
    const entry = props.modelOptions.find((item) => item.id === id);
    if (!entry) return id;
    const cleaned = entry.name.replace(/^opencode\//i, "").replace(/^[\s:\-–—]+/, "");
    return cleaned || id;
  };

  const statusOf = (provider: AgentProviderId): AgentProviderStatus => {
    const reported = props.agentStatus.providers?.find((item) => item.id === provider);
    if (reported) return reported;
    const phase = props.agentStatus.phase;
    if (phase === "starting" || phase === "restarting") {
      return { id: provider, state: "checking", version: null, message: null };
    }
    if (props.modelOptions.some((item) => providerForModel(item.id) === provider)) {
      return { id: provider, state: "available", version: null, message: null };
    }
    // Not reported yet means not checked yet, not broken: "Checking", never "unavailable"
    // (A13 point 1: AIs looked unavailable for minutes after every start).
    return { id: provider, state: "checking", version: null, message: null };
  };

  const isAvailable = (provider: AgentProviderId) => statusOf(provider).state === "available";

  const summaryOf = (provider: AgentProviderId) => {
    const status = statusOf(provider);
    if (status.state === "available") {
      return status.version
        ? `${status.version} (${toolName(provider)})`
        : `${toolName(provider)} ready`;
    }
    if (status.reason === "sign-in-ended") return t("connectSignInEnded");
    return status.message || (STATE_TEXT[status.state] ?? "Checking");
  };

  const currentProvider = () => providerForModel(props.value);

  const railProviders = createMemo<AgentProviderId[]>(() => {
    const owner = currentProvider();
    const extra = ACP_AGENT_PROVIDERS.filter(
      (provider) => provider === owner || statusOf(provider).state === "available",
    );
    return [...FIXED_RAIL, ...extra];
  });

  /**
   * The saved model is not in the AI's list right now (renamed, hidden, or the list is out of
   * date). It stays as saved and is shown as "not listed now": the picker never swaps it for
   * another model by itself (new-4).
   */
  const unlisted = () =>
    props.modelOptions.length > 0 && !props.modelOptions.some((item) => item.id === props.value);

  const visibleModels = createMemo(() => {
    const provider = shown();
    const text = query().trim().toLowerCase();
    let models = props.modelOptions.filter((item) => providerForModel(item.id) === provider);
    if (unlisted() && providerForModel(props.value) === provider) {
      models = [
        {
          id: props.value,
          name: props.value,
          description: "",
          defaultReasoningEffort: "medium",
          supportedReasoningEfforts: [],
        },
        ...models,
      ];
    }
    if (provider === "opencode" && !showPaid() && !text) {
      models = models.filter(
        (item) => isOwnAiModel(item.id) || isFreeModel(item.id) || item.id === props.value,
      );
    }
    if (text) {
      models = models.filter((item) => `${item.name} ${item.id}`.toLowerCase().includes(text));
    }
    const rank = (id: string) => (isOwnAiModel(id) ? 0 : isFreeModel(id) ? 1 : 2);
    return models
      .map((item, position) => ({ item, position }))
      .sort((a, b) => rank(a.item.id) - rank(b.item.id) || a.position - b.position)
      .map((entry) => entry.item);
  });

  const focusTarget = () => {
    const models = visibleModels();
    if (models.some((item) => item.id === props.value)) return props.value;
    return models[0]?.id ?? null;
  };

  const place = () => {
    if (!root) return;
    const rect = root.getBoundingClientRect();
    const viewWidth = window.innerWidth;
    const viewHeight = window.innerHeight;
    const width = Math.min(POPOVER_MAX_WIDTH, viewWidth - POPOVER_MARGIN * 2);
    const below = Math.max(0, viewHeight - rect.bottom - EDGE_ROOM);
    const above = Math.max(0, rect.top - EDGE_ROOM);
    const upward = below < MIN_ROOM_BELOW && above > below;
    const height = Math.min(POPOVER_MAX_HEIGHT, upward ? above : below);
    const left = Math.max(
      POPOVER_MARGIN,
      Math.min(rect.right - width, viewWidth - width - POPOVER_MARGIN),
    );
    const top = Math.max(
      POPOVER_MARGIN,
      upward ? rect.top - POPOVER_GAP - height : rect.bottom + POPOVER_GAP,
    );
    setBox({ left, top, width, maxHeight: height });
  };

  const focusModelOptions = () =>
    list?.querySelectorAll<HTMLButtonElement>(".provider-model-option");

  const openPicker = (focus: "search" | "model") => {
    if (props.disabled) return;
    setShown(currentProvider());
    setQuery("");
    setShowPaid(false);
    place();
    setIsOpen(true);
    try {
      window.sahkarmi?.agent?.probeProviders?.()?.catch(() => undefined);
    } catch {
      // Probing is best effort.
    }
    nextFrame(() => {
      if (!isOpen()) return;
      if (focus === "search") {
        search?.focus();
        return;
      }
      const target = list?.querySelector<HTMLButtonElement>('.provider-model-option[tabindex="0"]');
      (target ?? search)?.focus();
    });
  };

  const closePicker = (returnFocus = false) => {
    setIsOpen(false);
    if (returnFocus) trigger?.focus();
  };

  createEffect(() => {
    if (!isOpen()) setShown(currentProvider());
  });

  createEffect(() => {
    if (props.disabled && isOpen()) setIsOpen(false);
  });

  createEffect(() => {
    if (!isOpen()) return;
    const onOutside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (root?.contains(target) || popover?.contains(target))) return;
      setIsOpen(false);
    };
    const onMove = () => place();
    document.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", onOutside, true);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    });
  });

  const showProvider = (provider: AgentProviderId) => {
    setShown(provider);
    setQuery("");
  };

  const onTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen()) openPicker("model");
      else
        nextFrame(() =>
          list?.querySelector<HTMLButtonElement>('.provider-model-option[tabindex="0"]')?.focus(),
        );
      return;
    }
    if (event.key === "Escape" && isOpen()) {
      event.preventDefault();
      event.stopPropagation();
      closePicker();
    }
  };

  const onRailKeyDown = (event: KeyboardEvent, provider: AgentProviderId) => {
    const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
    const backward = event.key === "ArrowUp" || event.key === "ArrowLeft";
    if (!forward && !backward) return;
    event.preventDefault();
    const providers = railProviders();
    const here = providers.indexOf(provider);
    const step = forward ? 1 : -1;
    const next = providers[(here + step + providers.length) % providers.length];
    showProvider(next);
    tabs.get(next)?.focus();
  };

  const onOptionKeyDown = (event: KeyboardEvent) => {
    const buttons = [...(focusModelOptions() ?? [])];
    if (buttons.length === 0) return;
    const here = buttons.indexOf(event.currentTarget as HTMLButtonElement);
    let target: HTMLButtonElement | undefined;
    if (event.key === "Home") target = buttons[0];
    else if (event.key === "End") target = buttons[buttons.length - 1];
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!isAvailable(shown())) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      target = buttons[(here + step + buttons.length) % buttons.length];
    } else return;
    event.preventDefault();
    target?.focus();
  };

  const choose = (id: AgentModelId) => {
    if (!isAvailable(shown())) return;
    closePicker();
    props.onChange(id);
  };

  const popoverStyle = () => {
    const current = box();
    return {
      left: `${current?.left ?? 0}px`,
      top: `${current?.top ?? 0}px`,
      width: `${current?.width ?? 380}px`,
      "max-height": `${current?.maxHeight ?? POPOVER_MAX_HEIGHT}px`,
    };
  };

  return (
    <div
      ref={root}
      class="provider-model-picker"
      classList={{ "provider-model-picker-field": props.variant === "field" }}
    >
      <button
        ref={trigger}
        type="button"
        class="provider-model-trigger"
        classList={{ "provider-model-trigger-field": props.variant === "field" }}
        aria-label={`${ariaLabel()}: ${modelName(props.value)}${unlisted() ? ` (${t("modelNotListed")})` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen() ? "true" : "false"}
        disabled={props.disabled}
        title={
          props.disabled && props.disabledReason
            ? props.disabledReason
            : `${providerName(currentProvider())} · ${modelName(props.value)}`
        }
        onClick={() => (isOpen() ? closePicker() : openPicker("search"))}
        onKeyDown={onTriggerKeyDown}
      >
        <Show when={props.variant === "field"}>
          <span class="provider-model-field-label">{props.label ?? "Model"}</span>
        </Show>
        <span class="provider-model-trigger-value">
          <ProviderMark provider={currentProvider()} />
          <span class="provider-model-trigger-name">{modelName(props.value)}</span>
          <Show when={unlisted()}>
            <small class="provider-model-unlisted">{t("modelNotListed")}</small>
          </Show>
        </span>
        <Chevron />
      </button>
      <Show when={isOpen()}>
        <Portal>
          <div
            ref={popover}
            class="provider-model-popover"
            role="dialog"
            aria-label="Choose agent model"
            style={popoverStyle()}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              closePicker(true);
            }}
          >
            <div
              class="provider-model-rail"
              role="tablist"
              aria-label="Model providers"
              aria-orientation="vertical"
            >
              <For each={railProviders()}>
                {(provider) => (
                  <button
                    ref={(el) => tabs.set(provider, el)}
                    type="button"
                    role="tab"
                    class="provider-model-rail-button"
                    classList={{
                      "provider-model-rail-button-selected": shown() === provider,
                      "provider-model-rail-button-unavailable": !isAvailable(provider),
                    }}
                    aria-selected={shown() === provider ? "true" : "false"}
                    aria-controls="provider-model-panel"
                    aria-label={`${providerName(provider)}: ${summaryOf(provider)}`}
                    title={`${providerName(provider)} · ${summaryOf(provider)}`}
                    tabindex={shown() === provider ? 0 : -1}
                    onClick={() => showProvider(provider)}
                    onKeyDown={(event) => onRailKeyDown(event, provider)}
                  >
                    <ProviderMark provider={provider} large />
                  </button>
                )}
              </For>
            </div>
            <div
              id="provider-model-panel"
              class="provider-model-panel"
              role="tabpanel"
              aria-label={`${providerName(shown())} models`}
            >
              <div class="provider-model-heading">
                <strong>{providerName(shown())}</strong>
                <span>{summaryOf(shown())}</span>
              </div>
              <input
                ref={search}
                type="search"
                class="provider-model-search"
                aria-label="Search models"
                placeholder="Search models"
                value={query()}
                onInput={(event) => setQuery(event.currentTarget.value)}
              />
              <Show when={shown() === "opencode"}>
                <label class="provider-model-account-toggle">
                  <input
                    type="checkbox"
                    checked={showPaid()}
                    onChange={(event) => setShowPaid(event.currentTarget.checked)}
                  />
                  Show models requiring an account or credits
                </label>
              </Show>
              <div
                ref={list}
                class="provider-model-list"
                role="listbox"
                aria-label={`${providerName(shown())} models`}
              >
                <For each={visibleModels()}>
                  {(model) => {
                    const selected = () => model.id === props.value;
                    const isDefault = () => DEFAULT_MODEL_FOR_PROVIDER[shown()] === model.id;
                    const usable = () => isAvailable(shown());
                    return (
                      <button
                        type="button"
                        role="option"
                        class="provider-model-option"
                        classList={{ "provider-model-option-selected": selected() }}
                        aria-selected={selected() ? "true" : "false"}
                        aria-label={`${modelName(model.id)}${isDefault() ? ", default" : ""}`}
                        disabled={!usable()}
                        tabindex={usable() && focusTarget() === model.id ? 0 : -1}
                        onClick={() => choose(model.id)}
                        onKeyDown={onOptionKeyDown}
                      >
                        <span class="provider-model-option-name" title={model.id}>
                          <span>{modelName(model.id)}</span>
                          <Show when={shown() === "opencode"}>
                            <small>
                              {isOwnAiModel(model.id)
                                ? t("setOwnAi")
                                : isFreeModel(model.id)
                                  ? "Free"
                                  : "Account / credits"}
                            </small>
                          </Show>
                          <Show when={isDefault()}>
                            <small>default</small>
                          </Show>
                          <Show when={selected() && unlisted()}>
                            <small>{t("modelNotListed")}</small>
                          </Show>
                        </span>
                        <Show when={selected()}>
                          <CheckMark />
                        </Show>
                      </button>
                    );
                  }}
                </For>
                <Show when={visibleModels().length === 0}>
                  <p class="provider-model-empty">No matching models.</p>
                </Show>
              </div>
              {/* Newly released models: one click, here and in Ctrl+K (the app registers it). Inside the
                  panel: as a third column of the popover it squeezed the list to nothing. */}
              <Show when={refreshCommand()}>
                {(command) => (
                  <button
                    type="button"
                    class="provider-model-refresh"
                    disabled={refreshing()}
                    onClick={() => {
                      setRefreshing(true);
                      runCommand(command());
                      setTimeout(() => setRefreshing(false), 1500);
                    }}
                  >
                    {t("cmdRefreshModels")}
                  </button>
                )}
              </Show>
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
