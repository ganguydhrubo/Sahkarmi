import { createEffect, For, Show } from "solid-js";
import type { AgentProviderId, AgentProviderState } from "../../../shared/ipc";
import { ProviderLogo } from "./ProviderLogo";

export interface ProviderPickerOption {
  id: AgentProviderId;
  name: string;
  state: AgentProviderState;
  message?: string | null;
  email?: string | null;
}

interface ProviderPickerProps {
  value: AgentProviderId | null;
  options: ProviderPickerOption[];
  ariaLabel: string;
  label?: string;
  hint?: string;
  embedded?: boolean;
  disabled?: boolean;
  allowUnavailableSelection?: boolean;
  focusFirst?: boolean;
  onChange: (provider: AgentProviderId) => void;
}

const STATUS_WORDS: Partial<Record<AgentProviderState, string>> = {
  available: "Available",
  "sign-in-required": "Sign in required",
  "not-installed": "Not installed",
  outdated: "Update required",
  error: "Unavailable",
};

function statusWord(state: AgentProviderState): string {
  return STATUS_WORDS[state] ?? "Checking";
}

export function ProviderPicker(props: ProviderPickerProps) {
  const radios = new Map<AgentProviderId, HTMLInputElement>();
  let focused = false;

  const canPick = (row: ProviderPickerOption) =>
    row.state === "available" || props.allowUnavailableSelection === true;

  createEffect(() => {
    if (focused || !props.focusFirst) return;
    const rows = props.options;
    const target =
      rows.find((row) => row.state === "available") ??
      (props.allowUnavailableSelection ? rows[0] : undefined);
    if (!target) return;
    const input = radios.get(target.id);
    if (!input) return;
    input.focus();
    focused = true;
  });

  return (
    <div
      class="provider-picker"
      classList={{
        "provider-picker-standalone": !props.embedded,
        "provider-picker-embedded": !!props.embedded,
      }}
      role="radiogroup"
      aria-label={props.ariaLabel}
    >
      <Show when={props.label}>
        <div class="provider-picker-label">{props.label}</div>
      </Show>
      <div class="provider-picker-list">
        <For each={props.options}>
          {(row) => {
            const unavailable = () => row.state !== "available";
            return (
              <label
                class="provider-picker-option"
                classList={{
                  "provider-picker-option-selected": props.value === row.id,
                  "provider-picker-option-unavailable": unavailable(),
                  "provider-picker-option-selectable-unavailable":
                    unavailable() && props.allowUnavailableSelection === true,
                }}
                title={row.message ?? undefined}
              >
                <input
                  ref={(el) => radios.set(row.id, el)}
                  type="radio"
                  name={props.ariaLabel}
                  value={row.id}
                  checked={props.value === row.id}
                  disabled={props.disabled === true || !canPick(row)}
                  onChange={() => props.onChange(row.id)}
                />
                <ProviderLogo provider={row.id} size={18} tile />
                <span class="provider-picker-identity">
                  <span class="provider-picker-name">{row.name}</span>
                  <Show when={row.email}>
                    <small class="provider-picker-email">{row.email}</small>
                  </Show>
                </span>
                <span class={`provider-picker-status provider-picker-status-${row.state}`}>
                  <i aria-hidden="true" />
                  {statusWord(row.state)}
                </span>
              </label>
            );
          }}
        </For>
      </div>
      <Show when={props.hint}>
        <p class="provider-picker-hint">{props.hint}</p>
      </Show>
    </div>
  );
}
