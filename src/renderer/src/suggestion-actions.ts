import type { Suggestion } from "../../backend/suggest/matcher";
import type { AgentTemplate } from "../../shared/agent-catalog";
import { askMarketplace } from "./marketplace-request";

/** How long the sign-in page of an app may take before the person presses "carry on" himself. */
const SIGN_IN_MS = 5 * 60_000;

/** Where a suggestion can lead; the app window gives these once. */
export interface SuggestionPlaces {
  addCoworker: (agent: AgentTemplate) => Promise<unknown>;
  openSettings: (section: string) => void;
  openConnections: () => void;
}

let places: SuggestionPlaces = {
  addCoworker: async () => undefined,
  openSettings: () => undefined,
  openConnections: () => undefined,
};

export function setSuggestionPlaces(given: SuggestionPlaces): void {
  places = given;
}

/**
 * C0b points 4 and 11: what one press on a suggestion does. Always today's own flow with its own
 * safety steps. Resolves true only when the thing is ready, so the task can go on by itself.
 */
export async function actOnSuggestion(
  found: Suggestion,
  botId: string,
  go: SuggestionPlaces = places,
  everyMs = 2_500,
): Promise<boolean | undefined> {
  const api = window.sahkarmi;
  if (found.kind === "allow") {
    const kind = found.resource;
    const items = await api.assignments.overview();
    const item = items.find((row) => row.kind === kind && row.id === found.id);
    if (!item || !kind) return undefined;
    await api.assignments.set(kind, found.id, {
      ...item.access,
      botIds: [...new Set([...item.access.botIds, botId])],
    });
    return true;
  }
  if (found.kind === "app") {
    const status = await api.composio.getStatus().catch(() => null);
    if (!status?.configured) {
      // The one key for apps is missing: its card stands on top of the app list.
      askMarketplace({ tab: "apps", query: found.name });
      go.openConnections();
      return undefined;
    }
    const { connectionId, redirectUrl } = await api.composio.connect(found.id);
    await api.openUrl(redirectUrl);
    for (let waited = 0; waited < SIGN_IN_MS; waited += everyMs) {
      await new Promise((resolve) => setTimeout(resolve, everyMs));
      const now = await api.composio.connectionStatus(connectionId).catch(() => null);
      if (now?.state === "connected") return true;
      if (now?.state === "failed") return undefined;
    }
    return undefined;
  }
  if (found.kind === "coworker") {
    const { AGENT_CATALOG } = await import("../../shared/agent-catalog");
    const agent = AGENT_CATALOG.find((item) => item.id === found.id);
    if (agent) await go.addCoworker(agent);
    return undefined;
  }
  if (found.kind === "mcp" || found.kind === "new-mcp") {
    go.openSettings("mcp");
    return undefined;
  }
  if (found.kind === "pack") {
    go.openSettings("skills");
    return undefined;
  }
  askMarketplace({
    tab: "apis",
    name: found.name,
    ...(found.link ? { link: found.link } : {}),
  });
  go.openConnections();
  return undefined;
}
