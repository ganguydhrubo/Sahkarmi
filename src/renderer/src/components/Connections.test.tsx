import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { applyFeatures } from "../features";
import { MarketplaceView } from "./MarketplaceView";

const none = async () => [] as never[];

it("finds a tool and a skill with one search on the All tab (A14 row 14)", async () => {
  applyFeatures([{ id: "mcp-connector-gallery", enabled: true }] as never);
  window.sahkarmi = {
    marketplace: { learnedSkills: none, installedSkills: none },
    mcp: { list: none, connectors: none, recheck: none },
    integrations: { status: async () => ({ configured: false }), listApps: none },
    agent: { listBots: none, getStatus: async () => ({ providers: [] }) },
    team: { listWorkspaces: async () => ({ workspaces: [] }) },
    apis: { list: none },
    apiIntegrations: { list: none, state: async () => ({ services: [] }) },
  } as never;
  const add = vi.fn(async () => undefined);
  render(() => (
    <MarketplaceView
      connections
      bots={[]}
      onAddAgent={add}
      onUpdateAgent={add}
      onOpenCoworker={() => undefined}
      onConfigureCoworker={() => undefined}
    />
  ));
  expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
  const box = screen.getByRole("searchbox");
  await fireEvent.input(box, { target: { value: "github" } });
  expect(await screen.findByRole("heading", { name: /GitHub/ })).toBeInTheDocument();
  // The technical forms wait on their own tab.
  expect(screen.queryByText(/Paste MCP settings/)).toBeNull();
  await fireEvent.click(screen.getByRole("tab", { name: "Tools" }));
  expect(await screen.findByText(/Paste MCP settings/)).toBeInTheDocument();
  await fireEvent.click(screen.getByRole("tab", { name: "Skills" }));
  expect(screen.queryByRole("heading", { name: /GitHub/, level: 4 })).toBeNull();
});
