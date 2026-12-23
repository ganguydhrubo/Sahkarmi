import { afterEach, describe, expect, it, vi } from "vitest";
import type { Suggestion } from "../../backend/suggest/matcher";
import { takeMarketplaceRequest } from "./marketplace-request";
import { actOnSuggestion } from "./suggestion-actions";

const go = { addCoworker: vi.fn(), openSettings: vi.fn(), openConnections: vi.fn() };
const offer = (part: Partial<Suggestion>): Suggestion => ({
  kind: "app",
  id: "slack",
  name: "Slack",
  why: "named",
  needsKey: false,
  ...part,
});
function bridge(value: unknown) {
  (window as unknown as { sahkarmi: unknown }).sahkarmi = value;
}
afterEach(() => vi.clearAllMocks());

describe("C0b: one press on a suggestion", () => {
  it("opens the sign-in page of an app and is ready only once it is connected", async () => {
    const openUrl = vi.fn(async () => undefined);
    const states = ["connecting", "connecting", "connected"];
    bridge({
      openUrl,
      composio: {
        getStatus: async () => ({ configured: true }),
        connect: async () => ({ connectionId: "c1", redirectUrl: "https://example.com/in" }),
        connectionStatus: vi.fn(async () => ({ state: states.shift() })),
      },
    });
    expect(await actOnSuggestion(offer({}), "b1", go, 1)).toBe(true);
    expect(openUrl).toHaveBeenCalledWith("https://example.com/in");
    expect(states).toEqual([]);
  });

  it("shows the key card first when the one key for apps is missing", async () => {
    bridge({ composio: { getStatus: async () => ({ configured: false }) } });
    expect(await actOnSuggestion(offer({}), "b1", go, 1)).toBeUndefined();
    expect(go.openConnections).toHaveBeenCalled();
    expect(takeMarketplaceRequest()).toEqual({ tab: "apps", query: "Slack" });
    expect(takeMarketplaceRequest()).toBeNull();
  });

  it("lets this one coworker use the owner's API and keeps everyone who had it", async () => {
    const set = vi.fn(async () => undefined);
    const access = { everyone: false, ceo: false, botIds: ["b9"], workspaceIds: [], providers: [] };
    bridge({
      assignments: { overview: async () => [{ kind: "api", id: "api-1", access }], set },
    });
    const allow = offer({ kind: "allow", id: "api-1", resource: "api" });
    expect(await actOnSuggestion(allow, "b1", go)).toBe(true);
    expect(set).toHaveBeenCalledWith("api", "api-1", { ...access, botIds: ["b9", "b1"] });
  });

  it("fills the name of an API that is not added yet", async () => {
    bridge({});
    await actOnSuggestion(offer({ kind: "new-api", id: "x", name: "Prokerala" }), "b1", go);
    expect(takeMarketplaceRequest()).toEqual({ tab: "apis", name: "Prokerala" });
  });
});
