import type { AgentProviderId, AgentStatus, AiRuntimeStatus, AiToolUpdate } from "../../shared/ipc";

export interface ProviderRefresh {
  checkedAt: string;
  addedModels: number;
}

export function toolNeedsUpdate(tool: AiToolUpdate): boolean {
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
