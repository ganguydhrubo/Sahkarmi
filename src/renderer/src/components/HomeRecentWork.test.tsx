import { render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent, OrchestratorRun } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import HomeRecentWork from "./HomeRecentWork";

const run = (status: OrchestratorRun["status"]) =>
  ({
    id: "run-1",
    status,
    tasks: [
      {
        id: "t",
        title: "Price the kites",
        description: "",
        assignedBotId: "b",
        dependencies: [],
        evidence: [],
        status: "running",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  }) as unknown as OrchestratorRun;

afterEach(() => vi.unstubAllGlobals());

describe("recent work on Home", () => {
  it("follows a goal that is cancelled while Home is open (62)", async () => {
    let runs = [run("running")];
    let tell: (event: AgentEvent) => void = () => undefined;
    window.sahkarmi = {
      orchestrator: { getRuns: async () => runs },
      agent: {
        onEvent: (listener: typeof tell) => {
          tell = listener;
          return () => undefined;
        },
      },
    } as unknown as typeof window.sahkarmi;
    render(() => (
      <HomeRecentWork
        bots={[{ id: "b", name: "Asha" } as BotProfile]}
        queues={{}}
        approvals={[]}
        onOpenCoworker={() => undefined}
      />
    ));
    expect(await screen.findByText("Price the kites")).toBeTruthy();
    runs = [run("failed")];
    tell({ type: "orchestrator-run-updated", run: runs[0] } as AgentEvent);
    await waitFor(() => expect(screen.queryByText("Price the kites")).toBeNull());
  });
});
