import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import type { JSX } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MARKETPLACE_AGENTS } from "../../../shared/marketplace";
import { connectorsFor } from "../../../shared/mcp-presets";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { BoxExtras, StepIO } from "../workflow/WorkflowExtras";
import { AppsPanel } from "./AppsPanel";
import AutomaticRules from "./AutomaticRules";
import { MarketplaceView } from "./MarketplaceView";
import { McpConnectorGallery } from "./McpConnectorGallery";
import { OrchestratorView } from "./OrchestratorView";
import { OwnAiSettings } from "./OwnAiSettings";
import PackSheet from "./PackSheet";
import { PerformanceView } from "./PerformanceView";
import { ProviderConnect } from "./ProviderConnect";
import { RoutinesView } from "./RoutinesView";

// What each button of these panels really does, beyond answering the press.

const fn = (value?: unknown) => vi.fn(async (..._: unknown[]) => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", { configurable: true, writable: true, value: api });
  return render(view);
}
const writeText = vi.fn(async (_: string) => undefined);
beforeEach(() => {
  window.localStorage.clear();
  writeText.mockClear();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "sahkarmi");
});
const bots = [
  { id: "asha", name: "Asha", role: "Accountant", workspaceId: "w1" },
  { id: "ravi", name: "Ravi", role: "Writer", workspaceId: "w1" },
] as BotProfile[];

it("a rule is switched off, changed, left as it was, and removed", async () => {
  const rule = {
    ...{ id: "r1", name: "Tell me", workspaceId: "w1", botId: "asha", enabled: true },
    ...{ when: { kind: "ai-switched" }, act: { kind: "tell", text: "Old words" } },
  };
  const save = vi.fn(async (next: Record<string, unknown>) => [next]);
  const remove = fn();
  const { container } = show({ rules: { list: fn([rule]), save, delete: remove } }, () => (
    <AutomaticRules workspaceId="w1" bots={bots} routines={[]} />
  ));
  await screen.findByText("Tell me");
  const list = () => container.querySelector(".automatic-rules-list li") as HTMLElement;
  fireEvent.click(list().querySelector("input") as HTMLElement);
  await waitFor(() => expect(save).toHaveBeenCalledWith({ ...rule, enabled: false }));
  const [edit] = within(list()).getAllByRole("button");
  fireEvent.click(edit as HTMLElement);
  const form = () => container.querySelector("form") as HTMLFormElement;
  fireEvent.input(form().querySelector("textarea") as HTMLElement, { target: { value: "Never" } });
  fireEvent.click([...form().querySelectorAll('button[type="button"]')].at(-1) as HTMLElement);
  expect(container.querySelector("form")).toBeNull();
  expect(save).toHaveBeenCalledOnce();
  fireEvent.click(within(list()).getAllByRole("button")[0] as HTMLElement);
  expect(form().querySelector("textarea")).toHaveValue("Old words");
  fireEvent.input(form().querySelector("textarea") as HTMLElement, { target: { value: "New" } });
  fireEvent.change(form().querySelector("select") as HTMLElement, { target: { value: "ravi" } });
  fireEvent.submit(form());
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[1]?.[0]).toMatchObject({
    ...{ id: "r1", botId: "ravi", act: { kind: "tell", text: "New" } },
  });
  fireEvent.click(within(list()).getAllByRole("button").at(-1) as HTMLElement);
  await waitFor(() => expect(remove).toHaveBeenCalledWith("r1"));
  expect(container.querySelector(".automatic-rules-list li")).toBeNull();
});

it("an own AI is changed, its key forgotten, left as it was, and deleted", async () => {
  const saved = {
    ...{ id: "c1", name: "Kite AI", kind: "openai-compatible", baseUrl: "http://127.0.0.1:9/v1" },
    ...{ models: ["m-a"], hasKey: true, providerId: "sahkarmi-c1", createdAt: "" },
  };
  const ownAi = {
    ...{ list: fn([saved]), save: fn([saved]), remove: fn([]), detect: fn([]) },
    findModels: fn(["m-a", "m-b"]),
    testKey: fn({ result: "key-ok", status: 200, models: [] }),
  };
  const { container } = show({ ownAi }, () => <OwnAiSettings />);
  await press(t("ownAiEdit"));
  fireEvent.input(screen.getByLabelText(t("ownAiName")), { target: { value: "Never" } });
  await press(t("ownAiCancel"));
  expect(ownAi.save).not.toHaveBeenCalled();
  await press(t("ownAiEdit"));
  fireEvent.input(screen.getByLabelText(t("ownAiName")), { target: { value: "Kite 2" } });
  fireEvent.input(screen.getByLabelText(t("ownAiAddress")), {
    target: { value: "http://127.0.0.1:8/v1" },
  });
  fireEvent.click(screen.getByLabelText(t("ownAiKeyClear")));
  await press(t("ownAiFindModels"));
  await waitFor(() => expect(ownAi.findModels).toHaveBeenCalledOnce());
  const pick = await screen.findByLabelText(t("ownAiModelPick"));
  fireEvent.change(pick, { target: { value: [...pick.querySelectorAll("option")].at(-1)?.value } });
  fireEvent.input(screen.getByLabelText(t("ownAiModelType")), { target: { value: "m-own" } });
  await press(t("ownAiModelAdd"));
  expect(container.querySelector(".own-ai-model-tags")).toHaveTextContent("m-own");
  const form = container.querySelector("form");
  if (form) fireEvent.submit(form);
  else await press(t("save"));
  await waitFor(() => expect(ownAi.save).toHaveBeenCalledOnce());
  expect(ownAi.save.mock.calls[0]?.[0]).toMatchObject({
    ...{ id: "c1", name: "Kite 2", baseUrl: "http://127.0.0.1:8/v1", clearKey: true },
    models: expect.arrayContaining(["m-a", "m-own"]),
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await press(t("ownAiDelete"));
  await waitFor(() => expect(ownAi.remove).toHaveBeenCalledWith("c1"));
  expect(await screen.findByText(t("ownAiEmpty"))).toBeInTheDocument();
});

it("an AI's key: page to get one, left out, saved; its sign-in page opens again", async () => {
  const state = { provider: "antigravity", phase: "idle", message: null, url: null };
  const setApiKey = fn(state);
  const check = fn(state);
  const openUrl = fn();
  const status = {
    ...{ phase: "ready", cliVersion: null, auth: null, message: null, fullAccess: true },
    providers: [{ id: "antigravity", state: "sign-in-required", version: "1", message: null }],
    capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
  };
  const waiting = { ...state, provider: "codex", phase: "waiting", url: "https://example.test/in" };
  show(
    {
      openUrl,
      ...{ getAppInfo: fn({ platform: "win32" }), agent: { probeProviders: fn(status) } },
      aiAccounts: { list: fn({ providers: {} }) },
      providerSetup: {
        ...{ list: fn([state, waiting]), onEvent: () => () => undefined, connect: fn(state) },
        ...{ check, setApiKey },
      },
    },
    () => <ProviderConnect agentStatus={status as never} />,
  );
  await press(t("connectOpenAgain"));
  expect(openUrl).toHaveBeenLastCalledWith("https://example.test/in");
  const row = () =>
    [...document.querySelectorAll<HTMLElement>(".provider-row")].find((one) =>
      /Gemini|Antigravity/.test(one.textContent ?? ""),
    ) as HTMLElement;
  const use = () => within(row()).getByRole("button", { name: t("connectUseKey") });
  fireEvent.click(use());
  fireEvent.click(within(row()).getByRole("button", { name: t("connectGetFreeKey") }));
  expect(openUrl).toHaveBeenLastCalledWith(expect.stringMatching(/^https:/));
  fireEvent.click(within(row()).getByRole("button", { name: t("cancel") }));
  expect(setApiKey).not.toHaveBeenCalled();
  fireEvent.click(use());
  const form = row().querySelector("form") as HTMLFormElement;
  fireEvent.input(form.querySelector("input") as HTMLElement, { target: { value: " made-up " } });
  fireEvent.submit(form);
  await waitFor(() => expect(setApiKey).toHaveBeenCalledWith("antigravity", "made-up"));
  await waitFor(() => expect(row().querySelector("form")).toBeNull());
});

it("apps: the key page opens from both places and the help folds open", async () => {
  const openUrl = fn();
  const none = { configured: false, apiKeyMasked: null, connectedCount: 0, catalogueSize: 0 };
  show({ openUrl, composio: { getStatus: fn(none), listApps: fn([]) } }, () => (
    <AppsPanel query="" />
  ));
  if (!screen.queryByRole("button", { name: t("appsGuideOpenKeys") })) await press(t("appsAddKey"));
  for (const name of [t("appsGuideOpenKeys"), t("appsOpenComposio")]) {
    openUrl.mockClear();
    await press(name);
    expect(openUrl).toHaveBeenCalledWith(expect.stringMatching(/^https:.*composio/));
  }
  const help = document.querySelector(".apps-guide-trouble") as HTMLDetailsElement;
  fireEvent.click(help.querySelector("summary") as HTMLElement);
  expect(help.open).toBe(true);
});

it("ready-made connectors: looked at again, a missing part's page, named, added, left", async () => {
  const openUrl = fn();
  const missing = [{ requirement: "node", link: "https://example.test/node", minVersion: 20 }];
  const checks = [{ id: connectorsFor(undefined)[0]?.id, missing, addedAs: null }];
  const connectors = fn(checks);
  const addConnector = fn([]);
  const onServers = vi.fn();
  const run = (action: () => Promise<void>) => void action();
  const { container } = show({ openUrl, mcp: { connectors, addConnector } }, () => (
    <McpConnectorGallery busy={false} run={run} onServers={onServers} />
  ));
  await press(t("mcpxRecheck"));
  await waitFor(() => expect(connectors).toHaveBeenCalled());
  await press(t("mcpcGetIt"));
  expect(openUrl).toHaveBeenCalledWith("https://example.test/node");
  const card = () =>
    [...container.querySelectorAll<HTMLElement>(".mcp-card")].find(
      (one) => !one.querySelector(".extension-warning"),
    ) as HTMLElement;
  const add = () => fireEvent.click(within(card()).getByText(t("mcpcAdd")));
  add();
  fireEvent.click(within(card()).getByText(t("mcpCancel")));
  expect(addConnector).not.toHaveBeenCalled();
  add();
  fireEvent.input(card().querySelector(".extension-form input") as HTMLElement, {
    target: { value: "kite-tool" },
  });
  fireEvent.click(within(card()).getByText(t("mcpcAddOff")));
  await waitFor(() => expect(onServers).toHaveBeenCalledWith([], "kite-tool"));
  expect(addConnector).toHaveBeenCalledWith(expect.any(String), "kite-tool", {});
});

it("shared coworkers: a part folds open; after saving, and on Cancel, the sheet closes", async () => {
  const pack = {
    ...{ format: "sahkarmi.pack", version: 1, madeBy: null, routines: [], rules: [], apps: [] },
    coworkers: [{ name: "Lena", role: "Desk", instructions: "Be kind.", ways: [] }],
    skills: [{ name: "Tone", text: "Be brief" }],
  };
  const close = vi.fn();
  const save = fn("C:\\x\\Lena.sahkarmi");
  const open = () =>
    show({ packs: { draft: fn(pack), save, add: fn() } }, () => (
      <PackSheet
        source={{ kind: "coworker", botId: "b" }}
        workspace={{ id: "w1", name: "Shop" }}
        onAdded={vi.fn()}
        onClose={close}
      />
    ));
  open();
  await screen.findByText("Be brief");
  const part = document.querySelector("details") as HTMLDetailsElement;
  const was = part.open;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(!was);
  await press("Cancel");
  expect(close).toHaveBeenCalledOnce();
  expect(save).not.toHaveBeenCalled();
  await press("Save the file");
  await screen.findByText("Saved. Send the file any way you like.");
  fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1) as HTMLElement);
  expect(close).toHaveBeenCalledTimes(2);
});

it("results of a chosen time are asked for, read again, and an advice shows its tasks", async () => {
  const none = { given: 0, done: 0, failed: 0, open: 0, outside: 0 };
  const report = {
    ...{ total: { ...none, given: 4, done: 4 }, before: none, lines: [] },
    advice: [
      {
        ...{ say: "other-ai", name: "Asha", kind: "", from: "claude", to: "codex" },
        ...{ fromRate: 0.5, toRate: 0.9, tasks: ["2026-12-20T08:00:00Z"] },
      },
    ],
  };
  const performanceReport = fn(report);
  const { container } = show({ orchestrator: { performanceReport } }, () => (
    <PerformanceView workspaceId="w1" />
  ));
  await press("Chosen period").catch(async () => {
    fireEvent.click(container.querySelectorAll(".performance-period button")[3] as HTMLElement);
  });
  const [from, to] = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
  fireEvent.change(from as HTMLElement, { target: { value: "2026-12-01" } });
  fireEvent.change(to as HTMLElement, { target: { value: "2026-12-05" } });
  await waitFor(() =>
    expect(performanceReport).toHaveBeenLastCalledWith({
      ...{ workspaceId: "w1", from: "2026-12-01", to: "2026-12-05" },
    }),
  );
  const times = performanceReport.mock.calls.length;
  await press(t("performanceRefresh"));
  await waitFor(() => expect(performanceReport).toHaveBeenCalledTimes(times + 1));
  const part = container.querySelector(".performance-advice details") as HTMLDetailsElement;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
});

it("Marketplace: an added coworker is opened, and its settings from its page", async () => {
  const agent = MARKETPLACE_AGENTS[0] as (typeof MARKETPLACE_AGENTS)[number];
  const mine = {
    ...agent,
    id: "mine",
    description: "Kites",
    template: { id: agent.id, version: 999, briefHash: "" },
  };
  const open = vi.fn();
  const configure = vi.fn();
  const { container } = show(
    {
      marketplace: { learnedSkills: fn([]), installedSkills: fn([]) },
      ...{ agent: { listBots: fn([]) }, team: { listWorkspaces: fn({ workspaces: [] }) } },
      customSkills: { list: fn([]) },
    },
    () => (
      <MarketplaceView
        bots={[mine as never]}
        {...{ onAddAgent: fn() as never, onUpdateAgent: fn() as never }}
        onOpenCoworker={open}
        onConfigureCoworker={configure}
      />
    ),
  );
  const tab = screen.getAllByRole("tab")[0] as HTMLElement;
  fireEvent.click(tab);
  expect(tab).toHaveAttribute("aria-selected", "true");
  await press(`${t("marketOpen")} ${agent.name}`);
  expect(open).toHaveBeenCalledWith("mine");
  const card = screen
    .getByRole("button", { name: `${t("marketOpen")} ${agent.name}` })
    .closest("li") as HTMLElement;
  fireEvent.click(within(card).getByRole("button", { name: new RegExp(t("marketDetails")) }));
  fireEvent.click(await screen.findByRole("button", { name: t("marketConfigure") }));
  expect(configure).toHaveBeenCalledWith("mine");
  expect(container.querySelector(".marketplace-detail")).toBeNull();
});

it("Team project: another one is picked, its report copied, a running one cancelled", async () => {
  const run = (id: string, more: object) => ({
    ...{ id, objective: `Goal ${id}`, status: "completed", strategy: "multi-agent", tasks: [] },
    ...{ createdAt: "2026-12-20T08:00:00Z", updatedAt: "2026-12-20T08:00:00Z", instances: [] },
    ...{ handoffs: [], messages: [], evidence: [], verification: [], plannedBy: "ceo" },
    ...more,
  });
  const cancelRun = fn();
  const runs = [run("one", { report: "All kites sold" }), run("two", { status: "running" })];
  const { container } = show(
    {
      orchestrator: { getRuns: fn(runs), cancelRun, startRun: fn(), pauseRun: fn() },
      approvals: { list: fn([]) },
      agent: { listBots: fn([]), onEvent: () => () => undefined },
    },
    () => (
      <OrchestratorView
        {...({
          workspaceId: "w1",
          bots,
          approvals: [],
          onOpenCoworker: vi.fn(),
        } as object as never)}
      />
    ),
  );
  await waitFor(() => expect(container.querySelector(".orch-run-head")).not.toBeNull());
  const pick = (goal: string) =>
    fireEvent.click(
      [...container.querySelectorAll(".orch-run-head")]
        .find((one) => one.parentElement?.textContent?.includes(goal))
        ?.closest("button") as HTMLElement,
    );
  pick("Goal one");
  await press(t("teamCopyReport"));
  expect(writeText).toHaveBeenCalledWith("All kites sold");
  pick("Goal two");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await press(t("teamCancel"));
  await waitFor(() => expect(cancelRun).toHaveBeenCalledWith("two"));
  const modes = [...container.querySelectorAll<HTMLElement>(".orch-mode")];
  fireEvent.click(modes.at(-1) as HTMLElement);
  expect(modes.at(-1)).toHaveAttribute("aria-checked", "true");
});

it("Routine: a step's coworker beside the flow, and its result sent to Telegram, are saved", async () => {
  const step = (id: string, kind: string, words: string) => ({
    ...{ id, kind, botId: "asha", instruction: words },
  });
  const routine = {
    ...{ id: "r1", name: "Daily", cadence: null, enabled: true, createdAt: "2026-12-10T08:00Z" },
    steps: [
      step("s1", "condition", "Rain?"),
      step("s2", "agent", "Write"),
      step("s3", "output", "Send"),
    ],
  };
  const save = vi.fn(async (_: Record<string, unknown>) => undefined);
  const { container } = show({ routines: {} }, () => (
    <RoutinesView
      state={{ routines: [routine], runs: [] } as never}
      bots={bots}
      onSave={save as never}
      {...{ onDelete: fn() as never, onSetEnabled: fn() as never, onRunNow: fn() as never }}
      onRerunFrom={fn() as never}
    />
  ));
  const panel = () => container.querySelector(".routine-step-panel") as HTMLElement;
  const last = () =>
    fireEvent.click([...container.querySelectorAll(".routine-node-edit")].at(-2) as HTMLElement);
  last();
  fireEvent.click(within(panel()).getByRole("button", { name: t("close") }));
  expect(panel()).toBeNull();
  last();
  fireEvent.change(panel().querySelector("select") as HTMLElement, { target: { value: "ravi" } });
  fireEvent.click(within(panel()).getByRole("button", { name: t("save") }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(JSON.stringify(save.mock.calls[0]?.[0])).toContain('"botId":"ravi"');
  if (!panel()) last();
  await press(t("routinePanelMore"));
  const box = container.ownerDocument;
  const jump = [...box.querySelectorAll("select")].find((one) =>
    [...one.options].some((option) => option.value === "s3"),
  ) as HTMLSelectElement;
  fireEvent.change(jump, { target: { value: "s3" } });
  fireEvent.click(screen.getAllByLabelText(t("routineOutputTelegram")).at(-1) as HTMLElement);
  fireEvent.click(screen.getByLabelText(t("routineEnabled")));
  fireEvent.submit(container.querySelector("form.routine-editor") as HTMLElement);
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[1]?.[0]).toMatchObject({
    enabled: false,
    steps: [{ onNo: { action: "jump", stepId: "s3" } }, {}, { output: { kind: "telegram" } }],
  });
});

it("Workflow box: what to do on a fault and the sample fold open; so do input and output", async () => {
  const { container } = show({ workflows: {} }, () => (
    <BoxExtras
      node={{ id: "n1", type: "coworker", text: "" } as never}
      {...{ nodes: [], edges: [], bots, disabled: false, lastStep: null }}
      {...{ start: { mode: "manual" } as never, onChange: vi.fn(), onTest: vi.fn() }}
    />
  ));
  const flip = (root: HTMLElement) => {
    const parts = [...root.querySelectorAll("details")];
    for (const part of parts) {
      const was = part.open;
      fireEvent.click(part.querySelector("summary") as HTMLElement);
      expect(part.open).toBe(!was);
    }
    return parts.length;
  };
  expect(flip(container)).toBeGreaterThanOrEqual(2);
  cleanup();
  const io = show({ workflows: { stepIO: fn({ input: "In", output: "Out" }) } }, () => (
    <StepIO runId="r" index={0} />
  ));
  expect(flip(io.container)).toBe(2);
});
