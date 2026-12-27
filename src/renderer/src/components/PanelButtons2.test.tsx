import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import type { JSX } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { MARKETPLACE_AGENTS } from "../../../shared/marketplace";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { BoxExtras, StartExtras } from "../workflow/WorkflowExtras";
import { MarketplaceView } from "./MarketplaceView";
import { OrchestratorView } from "./OrchestratorView";
import { RoutinesView } from "./RoutinesView";

// Buttons of team projects, the Marketplace and routines that show only in a special state.

const fn = (value?: unknown) => vi.fn(async () => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", { configurable: true, writable: true, value: api });
  return render(view);
}
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Reflect.deleteProperty(window, "sahkarmi");
});

const bots = [
  { id: "asha", name: "Asha", role: "Accountant" },
  { id: "ravi", name: "Ravi", role: "Writer" },
] as BotProfile[];

const run = (more: Record<string, unknown>) => ({
  ...{ id: "r1", objective: "Sell kites", status: "running", strategy: "multi-agent" },
  ...{ createdAt: "2026-12-20T08:00:00Z", updatedAt: "2026-12-20T08:00:00Z", tasks: [] },
  ...{
    handoffs: [],
    messages: [],
    evidence: [],
    verification: [],
    instances: [],
    plannedBy: "ceo",
  },
  ...more,
});
function team(runs: unknown[], approvals: unknown[] = []) {
  const orchestrator = {
    getRuns: fn(runs),
    ...{ pauseRun: fn(), resumeRun: fn(), cancelRun: fn(), startRun: fn({ id: "r9" }) },
  };
  const open = vi.fn();
  const models = [
    { id: "gpt-5.6-luna", name: "Luna", supportedReasoningEfforts: ["low", "high"] },
  ] as never;
  const ready = { phase: "ready", providers: [{ id: "codex", state: "available" }] } as never;
  const view = show({ orchestrator, approvals: { list: fn(approvals) }, agent: {} }, () => (
    <OrchestratorView bots={bots} onOpenCoworker={open} modelOptions={models} agentStatus={ready} />
  ));
  return { ...view, orchestrator, open };
}

it("Team project: a running one is paused, and the one who waits is opened", async () => {
  const one = run({
    objective: `${"Sell kites in every town. ".repeat(9)}`,
    instances: [{ botId: "asha", botName: "Asha", status: "working", tasks: [], role: "Sales" }],
  });
  const view = team(
    [one],
    [{ id: "a1", botId: "asha", status: "pending", title: "Send the offer" }],
  );
  await press(t("teamOpenToDecide"));
  expect(view.open).toHaveBeenCalledWith("asha");
  await press(t("marketShowMore"));
  expect(view.container.querySelector(".orch-goal-open")).not.toBeNull();
  await press(t("teamPause"));
  await waitFor(() => expect(view.orchestrator.pauseRun).toHaveBeenCalledWith("r1"));
});

it("Team project: a paused one goes on", async () => {
  const view = team([run({ status: "paused" })]);
  await press(t("teamResume"));
  await waitFor(() => expect(view.orchestrator.resumeRun).toHaveBeenCalledWith("r1"));
});

it("Team project: a ready goal fills the box and starts with the chosen effort", async () => {
  const view = team([]);
  fireEvent.click(await waitFor(() => view.container.querySelector(".orch-use") as HTMLElement));
  const box = view.container.querySelector("textarea") as HTMLTextAreaElement;
  expect(box.value).toBe(t("orchGoal1"));
  fireEvent.change(view.container.querySelector(".composer-effort select") as HTMLElement, {
    target: { value: "high" },
  });
  fireEvent.submit(box.closest("form") as HTMLFormElement);
  await waitFor(() =>
    expect(view.orchestrator.startRun).toHaveBeenCalledWith(
      expect.objectContaining({ objective: t("orchGoal1"), reasoningEffort: "high" }),
    ),
  );
});

const first = MARKETPLACE_AGENTS[0] as (typeof MARKETPLACE_AGENTS)[number];
function market(props: Record<string, unknown>, api: Record<string, unknown> = {}) {
  const on = { add: fn(), update: fn(), open: vi.fn() };
  const view = show(
    {
      marketplace: { learnedSkills: fn([]), installedSkills: fn([]), ...api },
      agent: { listBots: fn([]) },
      team: { listWorkspaces: fn({ workspaces: [] }) },
      customSkills: { list: fn([]) },
    },
    () => (
      <MarketplaceView
        bots={[]}
        onAddAgent={on.add as never}
        onUpdateAgent={on.update as never}
        onOpenCoworker={on.open}
        onConfigureCoworker={() => undefined}
        {...props}
      />
    ),
  );
  return { ...view, ...on };
}

it("Marketplace: a changed coworker is updated only after a second press", async () => {
  const mine = {
    ...{ id: "b1", name: first.name, role: first.role, description: "My own words" },
    template: { id: first.id, version: 0, briefHash: "other" },
  } as unknown as BotProfile;
  const view = market({ bots: [mine] });
  await press(t("marketUpdate"));
  const ask = await waitFor(
    () => view.container.querySelector(".marketplace-confirm") as HTMLElement,
  );
  expect(ask).not.toBeNull();
  fireEvent.click(within(ask).getByRole("button", { name: t("cancel") }));
  expect(view.container.querySelector(".marketplace-confirm")).toBeNull();
  expect(view.update).not.toHaveBeenCalled();
  await press(t("marketUpdate"));
  const again = view.container.querySelector(".marketplace-confirm") as HTMLElement;
  fireEvent.click(within(again).getByRole("button", { name: t("marketUpdate") }));
  await waitFor(() => expect(view.update).toHaveBeenCalledWith("b1", first));
});

it("Marketplace: a long search shows more, and a learned skill is kept on Cancel", async () => {
  const learned = { id: "l1", name: "Kite list", whenToUse: "Kites", author: "Asha" };
  const removeLearnedSkill = fn([]);
  const view = market(
    { connections: true },
    { learnedSkills: fn([{ ...learned, updatedAt: "", uses: 0 }]), removeLearnedSkill },
  );
  await press(`${t("marketDelete")} Kite list`);
  const ask = view.container.querySelector(".marketplace-confirm") as HTMLElement;
  fireEvent.click(within(ask).getByRole("button", { name: t("cancel") }));
  expect(view.container.querySelector(".marketplace-confirm")).toBeNull();
  expect(removeLearnedSkill).not.toHaveBeenCalled();
  cleanup();
  const all = market({});
  fireEvent.input(all.container.querySelector("input[type=search], input") as HTMLElement, {
    target: { value: "a" },
  });
  const cards = () => all.container.querySelectorAll(".marketplace-card").length;
  await waitFor(() => expect(cards()).toBeGreaterThan(0));
  const before = cards();
  await press(t("marketShowMore"));
  expect(cards()).toBeGreaterThan(before);
});

function routines(props: Record<string, unknown>, api: Record<string, unknown> = {}) {
  const onSave = fn();
  const view = show({ routines: {}, ...api }, () => (
    <RoutinesView
      state={{ routines: [], runs: [] }}
      bots={bots}
      onSave={onSave as never}
      onDelete={fn() as never}
      onSetEnabled={fn() as never}
      onRunNow={fn() as never}
      onRerunFrom={fn() as never}
      {...props}
    />
  ));
  return { ...view, onSave };
}

it("Routines: an imported file is cancelled, or made with the coworker chosen for each name", async () => {
  const preview = {
    doc: { name: "Kite day", steps: [{ by: "Seller", do: "Count kites" }] },
    suggestions: { Seller: "asha" },
    ...{ warnings: [], notes: [] },
  };
  const view = routines({}, { workflow: { readImport: fn(preview) } });
  await press(t("importWorkflow"));
  await press(t("importCancel"));
  expect(screen.queryByRole("button", { name: t("importCreate") })).toBeNull();
  await press(t("importWorkflow"));
  fireEvent.change(await screen.findByLabelText("Seller"), { target: { value: "ravi" } });
  await press(t("importCreate"));
  await waitFor(() => expect(view.onSave).toHaveBeenCalledOnce());
  const [saved] = view.onSave.mock.calls[0] as unknown as [{ name: string; steps: unknown[] }];
  expect(saved.name).toBe("Kite day");
  expect(saved.steps).toEqual([expect.objectContaining({ botId: "ravi" })]);
});

it("Routines: the empty page starts from a ready one, and a step opens the full editor", async () => {
  const empty = routines({});
  fireEvent.click(
    await waitFor(() => empty.container.querySelector(".routines-start-link") as HTMLElement),
  );
  await waitFor(() => expect(empty.container.querySelector("textarea")).not.toBeNull());
  cleanup();
  const steps = [{ id: "s1", kind: "agent", botId: "asha", instruction: "Count kites" }];
  const one = { id: "r1", name: "Daily", steps, cadence: null, enabled: true, createdAt: "" };
  const view = routines({ state: { routines: [one], runs: [] } });
  fireEvent.click(view.container.querySelector(".routine-node-edit") as HTMLElement);
  await press(t("routinePanelMore"));
  expect(view.container.querySelector(".routine-step-panel")).toBeNull();
  expect(screen.getByDisplayValue("Daily")).toBeInTheDocument();
});

it("Workflow box: the sample start text, who gets the mail and its subject are kept", () => {
  const change = vi.fn();
  const box = (node: object) =>
    show({ workflows: {} }, () => (
      <BoxExtras
        node={{ id: "n1", ...node } as never}
        {...{ nodes: [], edges: [], bots, disabled: false, lastStep: null }}
        start={{ mode: "manual" } as never}
        onChange={change}
        onTest={() => undefined}
      />
    ));
  const start = box({ type: "start" });
  fireEvent.change(start.container.querySelector("textarea") as HTMLElement, {
    target: { value: "Ten kites" },
  });
  expect(change).toHaveBeenLastCalledWith({ pinned: "Ten kites" });
  cleanup();
  box({ type: "email" });
  fireEvent.change(screen.getByLabelText(t("wfEmailToLabel")), {
    target: { value: " riya@example.com " },
  });
  expect(change).toHaveBeenLastCalledWith({ to: "riya@example.com" });
  fireEvent.change(screen.getByLabelText(t("wfEmailSubjectLabel")), { target: { value: "Kites" } });
  expect(change).toHaveBeenLastCalledWith({ subject: "Kites" });
});

it("Workflow start: the web address is copied", async () => {
  const writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  const webhook = fn({ url: "http://127.0.0.1:9/kite", key: "k" });
  show({ workflows: { webhook } }, () => (
    <StartExtras
      {...{ workflowId: "w1", name: "Kite", enabled: true, dirty: false }}
      start={{ mode: "webhook" } as never}
      onStart={() => undefined}
    />
  ));
  await press(t("wfCopy"));
  expect(writeText).toHaveBeenCalledWith("http://127.0.0.1:9/kite");
  expect(await screen.findByRole("button", { name: t("wfCopied") })).toBeInTheDocument();
});
