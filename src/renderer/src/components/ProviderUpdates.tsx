import { createSignal, For, Show } from "solid-js";
import type {
  AgentModelOption,
  AgentProviderId,
  AgentStatus,
  AiRuntimeStatus,
  AiToolId,
  AiToolUpdate,
} from "../../../shared/ipc";
import { PROVIDER_LABELS, providerForModel } from "../../../shared/ipc";
import { formatTime } from "../app/chat-lines";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { modelWord } from "../model-words";

export interface ProviderRefresh {
  checkedAt: string;
  addedModels: number;
}

function toolNeedsUpdate(tool: AiToolUpdate): boolean {
  if (!tool.latest) return false;
  // A tool Sahkarmi could not detect is not "out of date": offering npm install for it reinstalled
  // over the owner's own copy. Only the bundled runtime may be installed from nothing.
  if (!tool.installed) return tool.id === "opencode";
  return tool.latest !== tool.installed && !tool.ready;
}

/** The AI tools with their installed version filled in from the provider status when missing. */
function knownTools(status: AgentStatus, runtime: AiRuntimeStatus | undefined): AiToolUpdate[] {
  return (runtime?.tools ?? []).map((tool) => {
    if (tool.installed) return tool;
    const provider = status.providers?.find((entry) => entry.id === tool.id);
    return provider?.version ? { ...tool, installed: provider.version } : tool;
  });
}

/** What is new for the AIs: models added by the last refreshes, and tools that can update. */
export function aiNews(
  status: AgentStatus,
  runtime: AiRuntimeStatus | undefined,
  refreshes: Partial<Record<AgentProviderId, ProviderRefresh>>,
): { addedModels: number; toolUpdates: number } {
  return {
    addedModels: Object.values(refreshes).reduce(
      (sum, refresh) => sum + (refresh?.addedModels ?? 0),
      0,
    ),
    toolUpdates: knownTools(status, runtime).filter(toolNeedsUpdate).length,
  };
}

export function ProviderUpdates(props: {
  status: AgentStatus;
  models: AgentModelOption[];
  refreshes: Partial<Record<AgentProviderId, ProviderRefresh>>;
  onRefresh: () => Promise<void>;
  runtime?: AiRuntimeStatus;
  onUpdateTool?: (toolId: AiToolId) => Promise<void>;
}) {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal(false);
  const [updating, setUpdating] = createSignal<AiToolId | null>(null);
  const [expanded, setExpanded] = createSignal(false);
  const added = () =>
    Object.values(props.refreshes).reduce((sum, refresh) => sum + (refresh?.addedModels ?? 0), 0);
  const runtime = () => props.runtime;
  const tools = () => {
    const list = runtime()?.tools ?? [];
    return list.map((tool) => {
      if (!tool.installed) {
        const matchingProvider = props.status.providers?.find((p) => p.id === tool.id);
        if (matchingProvider?.version) {
          return { ...tool, installed: matchingProvider.version };
        }
      }
      return tool;
    });
  };
  return (
    <details class="provider-updates" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>
        {modelWord("updates")}{" "}
        <Show when={added() > 0}>
          <span class="provider-update-badge">+{modelWord("models-n", { count: added() })}</span>
        </Show>
        <Show when={tools().some(toolNeedsUpdate)}>
          <span class="provider-update-badge">{t("updateBarAvailable")}</span>
        </Show>
      </summary>
      <Show when={expanded()}>
        <p>{modelWord("auto")}</p>
        <For each={props.status.providers ?? []}>
          {(provider) => (
            <div class="provider-update-row">
              <strong>{PROVIDER_LABELS[provider.id]}</strong>
              <span>
                {provider.version ? `v${provider.version}` : provider.state.replaceAll("-", " ")}
              </span>
              <small title={provider.message ?? undefined}>
                {provider.state === "available"
                  ? modelWord("models-n", {
                      count: props.models.filter(
                        (model) => providerForModel(model.id) === provider.id,
                      ).length,
                    })
                  : provider.state.replaceAll("-", " ")}
                <Show when={props.refreshes[provider.id]}>
                  {(refresh) => (
                    <>
                      {" "}
                      · {modelWord("checked", { time: formatTime(refresh().checkedAt) })}
                      <Show when={refresh().addedModels > 0}>
                        {" "}
                        · {modelWord("new-n", { count: refresh().addedModels })}
                      </Show>
                    </>
                  )}
                </Show>
              </small>
            </div>
          )}
        </For>
        <Show when={tools().length > 0}>
          <p class="provider-update-tools-title">{modelWord("versions")}</p>
          <For each={tools()}>
            {(tool) => (
              <div class="provider-update-row">
                <strong>{tool.label}</strong>
                <span>
                  {tool.installed
                    ? `v${tool.installed}`
                    : tool.id === "opencode"
                      ? t("connectNotInstalled")
                      : modelWord("not-found")}
                </span>
                <small>
                  {tool.latest
                    ? toolNeedsUpdate(tool)
                      ? modelWord("update-to", { version: tool.latest })
                      : modelWord("up-to-date", { version: tool.latest })
                    : modelWord("unknown")}
                  <Show when={tool.note}> · {tool.note}</Show>
                </small>
                <Show when={toolNeedsUpdate(tool) && props.onUpdateTool}>
                  <button
                    type="button"
                    disabled={updating() !== null}
                    onClick={async () => {
                      if (!props.onUpdateTool) return;
                      setUpdating(tool.id);
                      try {
                        await props.onUpdateTool(tool.id);
                      } finally {
                        setUpdating(null);
                      }
                    }}
                  >
                    {updating() === tool.id ? t("marketUpdating") : modelWord("update-now")}
                  </button>
                  <Show when={tool.command && !tool.managed}>
                    <small>{modelWord("or-run", { command: tool.command ?? "" })}</small>
                  </Show>
                </Show>
              </div>
            )}
          </For>
          <Show when={runtime()?.message}>
            {(message) => <p role="status">{errorText(message())}</p>}
          </Show>
          <Show when={runtime()?.phase === "updating" && typeof runtime()?.progress === "number"}>
            <p role="status">{modelWord("downloading", { percent: runtime()?.progress ?? 0 })}</p>
          </Show>
        </Show>
        <p>{modelWord("own-copy")}</p>
        <button
          type="button"
          disabled={busy()}
          onClick={async () => {
            setBusy(true);
            setError(false);
            try {
              await props.onRefresh();
            } catch {
              setError(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy() ? modelWord("refreshing") : modelWord("refresh")}
        </button>
        <Show when={error()}>
          <p role="status">{modelWord("failed")}</p>
        </Show>
      </Show>
    </details>
  );
}
