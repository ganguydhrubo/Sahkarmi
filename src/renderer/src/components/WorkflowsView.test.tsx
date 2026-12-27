import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent } from "../../../shared/ipc";
import type {
  SaveWorkflowInput,
  WorkflowGraph,
  WorkflowGraphsState,
  WorkflowRun,
} from "../../../shared/workflow-graph";
import type { BotProfile } from "../data";
import { LEARN_KEYS, LEARN_WORDS, STEP_COUNT, STEP_WORDS } from "../learn-words";
import { REPAIR_KEYS, REPAIR_WORDS } from "../repair-words";
import { WorkflowsView } from "./WorkflowsView";

function bot(id: string, name: string, role: string): BotProfile {
  return {
    id,
    workspaceId: "ws",
    name,
    role,
    description: "",
    notifications: true,
    model: "opencode-free",
    reasoningEffort: "medium",
    threadId: null,
    accent: "neutral",
    avatarShape: "blob",
    avatarColor: "orange",
    time: "",
    preview: "",
  } as BotProfile;
}

const TEAM = [bot("asha", "Asha", "Team · Accounts"), bot("vikram", "Vikram", "Team · Sales")];

function graph(extra: Partial<WorkflowGraph> = {}): WorkflowGraph {
  return {
    id: "w1",
    name: "Morning check",
    nodes: [
      { id: "start", type: "start", x: 40, y: 40 },
      { id: "a", type: "coworker", x: 340, y: 40, botId: "asha", text: "Check the bank" },
      { id: "b", type: "coworker", x: 640, y: 40, botId: "vikram", text: "Call the customer" },
    ],
    edges: [
      { id: "e1", from: "start", to: "a" },
      { id: "e2", from: "a", to: "b" },
    ],
    start: { mode: "manual" },
    enabled: true,
    createdAt: "2026-12-10T08:00:00.000Z",
    updatedAt: "2026-12-10T08:00:00.000Z",
    lastRunAt: null,
    nextRunAt: null,
    ...extra,
  };
}

let listeners: Set<(event: AgentEvent) => void>;

function stub(initial: WorkflowGraphsState) {
  listeners = new Set();
  let state = initial;
  const api = {
    list: vi.fn(async () => state),
    save: vi.fn(async (input: SaveWorkflowInput) => {
      const saved = { ...graph(), ...input, id: input.id ?? "w-new" } as WorkflowGraph;
      state = { ...state, workflows: [saved, ...state.workflows.filter((w) => w.id !== saved.id)] };
      return saved;
    }),
    delete: vi.fn(async (id: string) => {
      state = { ...state, workflows: state.workflows.filter((w) => w.id !== id) };
      return state;
    }),
    run: vi.fn(async () => state),
    stop: vi.fn(async () => state),
    reply: vi.fn(async () => "The whole reply"),
    stepIO: vi.fn(async () => ({ input: "What came in", output: "The whole reply" })),
    test: vi.fn(async () => state),
    versions: vi.fn(async () => []),
    webhook: vi.fn(async () => ({ url: null, listening: false })),
  };
  (window as unknown as { sahkarmi: unknown }).sahkarmi = {
    workflows: api,
    agent: {
      onEvent: (listener: (event: AgentEvent) => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  };
  return api;
}

function show(props: Partial<Parameters<typeof WorkflowsView>[0]> = {}) {
  return render(() => (
    <WorkflowsView
      bots={TEAM}
      onOpenCoworker={() => undefined}
      onOpenApprovals={() => undefined}
      {...props}
    />
  ));
}

// The canvas measures boxes and the paper; jsdom has none of that, so give it quiet stand-ins.
class QuietResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  localStorage.clear();
  window.matchMedia ??= ((query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList) as typeof window.matchMedia;
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= QuietResizeObserver;
  (globalThis as { DOMMatrixReadOnly?: unknown }).DOMMatrixReadOnly ??= class {
    m22 = 1;
  };
});

afterEach(() => {
  (window as unknown as { sahkarmi?: unknown }).sahkarmi = undefined;
});

async function openMorningCheck() {
  fireEvent.click(await screen.findByRole("button", { name: /Morning check/ }));
}

describe("WorkflowsView", () => {
  it("shows a gallery of your workflows and ready-made ones, and opens one on the canvas", async () => {
    stub({ workflows: [graph()], runs: [] });
    show();
    await screen.findByRole("button", { name: /Morning check/ });
    expect(screen.getByText("Daily sales summary")).toBeTruthy();
    await openMorningCheck();
    await waitFor(() => expect(screen.getByText("Check the bank")).toBeTruthy());
    expect(screen.getAllByText(/Asha/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Ready to run/)).toBeTruthy();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Morning check");
  });

  it("a ready-made workflow fills in coworkers by role and saves before it runs", async () => {
    const api = stub({ workflows: [], runs: [] });
    show();
    const sales = (await screen.findByText("Daily sales summary")).closest("li") as HTMLElement;
    fireEvent.click(within(sales).getByRole("button", { name: "Use this" }));
    await waitFor(() => expect(screen.getAllByText(/Asha/).length).toBeGreaterThan(0));
    expect(screen.getByText("Not saved yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Run now" }));
    await waitFor(() => expect(api.run).toHaveBeenCalled());
    expect(api.save).toHaveBeenCalledBefore(api.run);
  });

  it("names what is missing and will not run until it is fixed", async () => {
    stub({ workflows: [], runs: [] });
    show();
    fireEvent.click(await screen.findByRole("button", { name: /New workflow/ }));
    expect(screen.getByText("Draw an arrow from Start to the first step.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Run now" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("opens a box's settings from the problem list, and Undo takes an edit back", async () => {
    stub({
      workflows: [
        graph({
          nodes: [
            { id: "start", type: "start", x: 40, y: 40 },
            { id: "a", type: "coworker", x: 340, y: 40, botId: "asha", text: "" },
          ],
          edges: [{ id: "e1", from: "start", to: "a" }],
        }),
      ],
      runs: [],
    });
    show();
    await openMorningCheck();
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    const field = screen.getByLabelText("What to do") as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: "Check the bank" } });
    await waitFor(() => expect(screen.getByText("Not saved yet")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Workflow settings/ }));
    expect(screen.getByText(/Ready to run/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByText("Write what to do or what to ask.")).toBeTruthy();
  });

  it("offers a failed run once more when the app it missed is connected", async () => {
    const failed = {
      ...{ id: "r1", workflowId: "w1", workflowName: "Morning check", trigger: "manual" },
      ...{ status: "failed", startedAt: "2026-12-10T09:00:00.000Z", finishedAt: null, steps: [] },
    } as unknown as WorkflowRun;
    const api = stub({ workflows: [graph()], runs: [failed] });
    let missing = true;
    const slack = { kind: "allow", id: "slack", name: "Slack", why: "named", resource: "app" };
    Object.assign((window as unknown as { sahkarmi: object }).sahkarmi, {
      suggest: { forSteps: vi.fn(async () => (missing ? [{ id: "a", found: slack }] : [])) },
      assignments: {
        overview: vi.fn(async () => [{ kind: "app", id: "slack", access: { botIds: [] } }]),
        set: vi.fn(async () => {
          missing = false;
        }),
      },
    });
    show();
    await openMorningCheck();
    const need = await screen.findByText("Still missing:", {}, { timeout: 3_000 });
    expect(document.querySelectorAll(".suggestion-chip")).toHaveLength(1);
    fireEvent.click(within(need.parentElement as HTMLElement).getByRole("button"));
    const again = await waitFor(() => {
      const chip = document.querySelector<HTMLElement>(".suggestion-chip:not(.work-needs)");
      if (!chip) throw new Error("not offered");
      return chip;
    });
    // It is only offered; nothing runs before the press.
    expect(api.run).not.toHaveBeenCalled();
    fireEvent.click(within(again).getAllByRole("button")[0] as HTMLElement);
    await waitFor(() => expect(api.run).toHaveBeenCalledTimes(1));
    expect(document.querySelector(".suggestion-chip")).toBeNull();
  });

  it("shows a running workflow on its boxes, with Stop instead of Run", async () => {
    const run: WorkflowRun = {
      id: "r1",
      workflowId: "w1",
      workflowName: "Morning check",
      trigger: "manual",
      status: "running",
      startedAt: "2026-12-10T09:00:00.000Z",
      finishedAt: null,
      steps: [
        {
          nodeId: "a",
          type: "coworker",
          label: "Asha",
          status: "done",
          startedAt: "2026-12-10T09:00:00.000Z",
          finishedAt: "2026-12-10T09:01:00.000Z",
          result: "Bank is fine",
          hasReply: true,
        },
        {
          nodeId: "b",
          type: "coworker",
          label: "Vikram",
          status: "running",
          startedAt: "2026-12-10T09:01:00.000Z",
          finishedAt: null,
          result: null,
        },
      ],
    };
    const api = stub({ workflows: [graph()], runs: [] });
    show();
    await openMorningCheck();
    for (const listener of listeners) {
      listener({
        type: "workflow-graphs-changed",
        state: { workflows: [graph()], runs: [run] },
      } as AgentEvent);
    }
    await waitFor(() => expect(screen.getByText(/1 of 3 boxes done/)).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Run now" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Stop" })[0] as HTMLElement);
    await waitFor(() => expect(api.stop).toHaveBeenCalledWith("r1"));
  });

  it("a failed run is run again from the list of runs", async () => {
    const failed = {
      ...{ id: "r1", workflowId: "w1", workflowName: "Morning check", trigger: "manual" },
      ...{ status: "failed", startedAt: "2026-12-10T09:00:00.000Z", steps: [] },
      finishedAt: "2026-12-10T09:01:00.000Z",
    } as unknown as WorkflowRun;
    const api = stub({ workflows: [graph()], runs: [failed] });
    show();
    await openMorningCheck();
    const again = await screen.findAllByRole("button", { name: "Run again" });
    fireEvent.click(again.at(-1) as HTMLElement);
    await waitFor(() => expect(api.run).toHaveBeenCalled());
  });

  it("shows how a step put itself right, and goes back to the old way on one click (F7)", async () => {
    const listeners: Array<(event: AgentEvent) => void> = [];
    const api = stub({ workflows: [graph()], runs: [] });
    (window.sahkarmi as unknown as { agent: unknown }).agent = {
      onEvent: (listener: (event: AgentEvent) => void) => {
        listeners.push(listener);
        return () => undefined;
      },
    };
    show();
    await openMorningCheck();
    const kept = graph();
    for (const node of kept.nodes) if (node.id === "a") node.way = "page";
    const at = "2026-12-10T09:00:00.000Z";
    const step = { nodeId: "a", type: "coworker", label: "Asha", startedAt: at, finishedAt: at };
    const repair = { fault: "No button Save", how: "page", checked: true, kept: true };
    const run = {
      ...{ id: "r1", workflowId: "w1", workflowName: "Morning check", trigger: "manual" },
      ...{ status: "done", startedAt: at, finishedAt: at },
      steps: [{ ...step, status: "done", result: "ok", tries: 2, repair }],
    };
    for (const listener of listeners) {
      listener({
        type: "workflow-graphs-changed",
        state: { workflows: [kept], runs: [run] },
      } as AgentEvent);
    }
    const box = document.querySelector('[data-node-id="a"]') ?? screen.getAllByText("Asha")[0];
    fireEvent.pointerDown(box as Element);
    fireEvent.click(box as Element);
    expect(await screen.findByText("Failed first: No button Save")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    await waitFor(() => expect(api.save).toHaveBeenCalled());
    const saved = api.save.mock.calls.at(-1)?.[0] as { nodes: Array<{ id: string; way?: string }> };
    expect(saved.nodes.find((node) => node.id === "a")?.way).toBeUndefined();
  });

  it("learns a job shown once: picks, notes, pauses, and opens it as a workflow (F8)", async () => {
    stub({ workflows: [], runs: [] });
    let on = false;
    const state = () => ({ on, paused: false, count: 2, last: null });
    const learn = {
      windows: vi.fn(async () => [{ pid: 1, app: "EXCEL", title: "Sales.xlsx" }]),
      pickFolder: vi.fn(async () => "C:/work"),
      pickFile: vi.fn(async () => "C:/work/next.csv"),
      start: vi.fn(async () => {
        on = true;
        return state();
      }),
      state: vi.fn(async () => state()),
      pause: vi.fn(async () => ({ ...state(), paused: true })),
      note: vi.fn(async () => state()),
      stop: vi.fn(async () => {
        on = false;
        return [
          { kind: "file", did: "used", name: "sales.csv" },
          { kind: "type", field: "Territory", value: "North" },
        ];
      }),
    };
    (window.sahkarmi as unknown as { learn: unknown }).learn = learn;
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Learn this process" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: /EXCEL/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() =>
      expect(learn.start).toHaveBeenCalledWith({
        windows: [{ pid: 1, app: "EXCEL", title: "Sales.xlsx" }],
        folder: null,
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Pause" }));
    expect(await screen.findByRole("button", { name: "Resume" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop and make the workflow" }));
    // It opens unsaved, with its changing parts ready to fill in for the next run.
    const place = (await screen.findByRole("textbox", { name: "Territory" })) as HTMLInputElement;
    expect(place.value).toBe("North");
    fireEvent.click(screen.getByRole("button", { name: "File…" }));
    await waitFor(() =>
      expect((screen.getByRole("textbox", { name: "File" }) as HTMLInputElement).value).toBe(
        "C:/work/next.csv",
      ),
    );
  });

  it("has the words of learning in 17 languages, each with its places to fill", () => {
    const places = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [all, count] of [
      [LEARN_WORDS, LEARN_KEYS.length],
      [STEP_WORDS, STEP_COUNT],
    ] as const) {
      expect(Object.keys(all)).toHaveLength(17);
      const english = all.en.split("|").map(places);
      for (const words of Object.values(all)) {
        expect(words.split("|")).toHaveLength(count);
        expect(words.split("|").map(places)).toEqual(english);
      }
    }
  });

  it("has the words of a repair in 17 languages", () => {
    expect(Object.keys(REPAIR_WORDS)).toHaveLength(17);
    for (const words of Object.values(REPAIR_WORDS)) {
      expect(words.split("|")).toHaveLength(REPAIR_KEYS.length);
      expect(words).toContain("{fault}");
    }
  });

  it("tests one box, puts earlier results into the words, and shows the keys", async () => {
    const api = stub({
      workflows: [
        graph({
          nodes: [
            { id: "start", type: "start", x: 40, y: 40 },
            { id: "a", type: "coworker", x: 340, y: 40, botId: "asha", text: "" },
          ],
          edges: [{ id: "e1", from: "start", to: "a" }],
        }),
      ],
      runs: [],
    });
    show();
    await openMorningCheck();
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous result" }));
    expect((screen.getByLabelText("What to do") as HTMLTextAreaElement).value).toBe("{{input}}");
    fireEvent.click(screen.getByRole("button", { name: "Test this box" }));
    await waitFor(() =>
      expect(api.test).toHaveBeenCalledWith({ workflowId: "w1", nodeId: "a", mode: "box" }),
    );
    expect(api.save).toHaveBeenCalledBefore(api.test);
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeTruthy();
  });

  it("deletes only after a second, plain yes", async () => {
    const api = stub({ workflows: [graph()], runs: [] });
    show();
    await openMorningCheck();
    fireEvent.click(screen.getByRole("button", { name: "Delete workflow" }));
    expect(api.delete).not.toHaveBeenCalled();
    expect(screen.getByText(/cannot be undone/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Delete workflow" })[0] as HTMLElement);
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith("w1"));
  });

  it("offers the Office | Board | Workflow switch", async () => {
    stub({ workflows: [], runs: [] });
    const openBoard = vi.fn();
    show({ onOpenBoard: openBoard, onOpenOffice: () => undefined });
    const nav = await screen.findByRole("navigation", { name: /Office/ });
    fireEvent.click(within(nav).getByRole("button", { name: "Board" }));
    expect(openBoard).toHaveBeenCalled();
    expect(
      within(nav).getByRole("button", { name: "Workflows" }).getAttribute("aria-current"),
    ).toBe("page");
  });
});
