import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import type { JSX } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AgentStatus, AttachmentSummary, WorkspaceState } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { AppsPanel } from "./AppsPanel";
import { EmailGuide } from "./EmailGuide";
import { EngineSettingsPanel } from "./EngineSettingsPanel";
import { MemoryExtras, MemoryFields } from "./MemoryFields";
import { ModelSuggestions } from "./ModelSuggestions";
import { OwnAiSettings } from "./OwnAiSettings";
import PreviewPane from "./PreviewPane";
import { ProviderConnect } from "./ProviderConnect";
import { SkillsSettings } from "./SkillsSettings";
import { TelegramSettings } from "./TelegramSettings";
import { UsageRings } from "./UsageRings";
import { WorkspaceTeamDialog } from "./WorkspaceTeamDialog";

// Buttons that show only in a special state (a second sheet, a found AI, an ended sign-in…).

const fn = (value?: unknown) => vi.fn(async () => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", {
    configurable: true,
    writable: true,
    value: { getAppInfo: fn({ platform: "win32" }), openUrl: fn(), ...api },
  });
  return render(view);
}
beforeEach(() => vi.spyOn(window, "confirm").mockReturnValue(true));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "sahkarmi");
});

const file = (id: string, name: string) =>
  ({ id, name, size: 10, previewKind: "none" }) as unknown as AttachmentSummary;
function preview(document: unknown, more: Record<string, unknown> = {}) {
  const on = { select: vi.fn(), action: vi.fn(), open: vi.fn(), no: vi.fn() };
  const one = file("f1", "kites.xlsx");
  show({ agent: { previewDocument: fn(document) } }, () => (
    <PreviewPane
      file={one}
      files={[one]}
      newer={null}
      coworker="Asha"
      askedLink={null}
      onSelect={on.select}
      onAction={on.action}
      onOpenLink={on.open}
      onDismissLink={on.no}
      onClose={() => undefined}
      {...more}
    />
  ));
  return { ...on, one };
}

it("Preview: another sheet shows its own rows", async () => {
  preview({
    kind: "table",
    sheets: [
      { name: "May", rows: [["Kite"], ["Red"]] },
      { name: "June", rows: [["Kite"], ["Blue"]] },
    ],
  });
  fireEvent.click(await screen.findByRole("tab", { name: "June" }));
  expect(await screen.findByText("Blue")).toBeInTheDocument();
  expect(screen.queryByText("Red")).toBeNull();
});

it("Preview: a picture gets bigger and smaller", async () => {
  preview({ kind: "image", url: "sahkarmi-file://x" });
  await press(t("previewZoomIn"));
  expect(screen.getByText("125%")).toBeInTheDocument();
  await press(t("previewZoomOut"));
  await press(t("previewZoomOut"));
  expect(screen.getByText("80%")).toBeInTheDocument();
});

it("Preview: a link asks first, and a file it cannot show opens outside", async () => {
  const on = preview({ kind: "other" }, { askedLink: "https://kite.example/" });
  await press(t("previewLinkOpen"));
  expect(on.open).toHaveBeenCalledWith("https://kite.example/");
  await press(t("previewLinkNo"));
  expect(on.no).toHaveBeenCalledOnce();
  const other = (await screen.findByText(t("previewOther"))).parentElement as HTMLElement;
  const [open, reveal] = within(other).getAllByRole("button");
  fireEvent.click(open as HTMLElement);
  expect(on.action).toHaveBeenLastCalledWith(on.one, "open");
  fireEvent.click(reveal as HTMLElement);
  expect(on.action).toHaveBeenLastCalledWith(on.one, "reveal");
});

it("Skills: finds, picks and installs from a link, and trusts one after reading", async () => {
  const old = { id: "old", name: "old", reviewNeeded: true, risks: ["runs a command"] };
  const api = {
    list: fn([old]),
    previewGithub: fn({
      repo: "a/b",
      url: "https://github.com/a/b",
      skills: [
        { path: "one", name: "One", files: 1 },
        { path: "two", name: "Two", files: 1 },
      ],
    }),
    installGithub: fn([old, { id: "two", name: "Two" }]),
    markReviewed: fn([{ ...old, reviewNeeded: false }]),
  };
  show({ customSkills: api, agent: { listBots: fn([]) } }, () => <SkillsSettings />);
  await press(t("skillsMarkReviewed"));
  expect(api.markReviewed).toHaveBeenCalledWith("old");
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: t("skillsMarkReviewed") })).toBeNull(),
  );
  fireEvent.input(screen.getByPlaceholderText("https://github.com/owner/repo"), {
    target: { value: " https://github.com/a/b " },
  });
  await press(t("skillsFind"));
  expect(api.previewGithub).toHaveBeenCalledWith("https://github.com/a/b");
  const [one, two] = await screen.findAllByRole("checkbox");
  fireEvent.click(one as HTMLElement);
  fireEvent.click(two as HTMLElement);
  fireEvent.click(one as HTMLElement);
  await press(t("skillsInstall"));
  await waitFor(() =>
    expect(api.installGithub).toHaveBeenCalledWith("https://github.com/a/b", ["two"]),
  );
});

const status = (id: string, more: Record<string, unknown>) =>
  ({
    phase: "ready",
    providers: [{ id, version: null, message: null, ...more }],
  }) as unknown as AgentStatus;
function providers(agent: AgentStatus, setup: Record<string, unknown> | null) {
  const api = {
    list: fn(setup ? [setup] : []),
    onEvent: () => () => undefined,
    ...{ connect: fn(setup), check: fn(setup), disconnect: fn(setup), cancel: fn() },
  };
  show(
    {
      providerSetup: api,
      agent: { probeProviders: fn(agent) },
      aiAccounts: { list: fn({ providers: {} }) },
    },
    () => <ProviderConnect agentStatus={agent} />,
  );
  return api;
}

it("AI & models: reconnects, and disconnects only after a yes", async () => {
  const api = providers(status("claude", { state: "available" }), null);
  await press(t("connectReconnect"));
  expect(api.connect).toHaveBeenCalledWith("claude");
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  await press(t("connectDisconnect"));
  expect(api.disconnect).not.toHaveBeenCalled();
  await press(t("connectDisconnect"));
  expect(api.disconnect).toHaveBeenCalledWith("claude");
});

it("AI & models: a failed sign-in checks again, a waiting Muse one is cancelled", async () => {
  const claude = providers(status("claude", { state: "sign-in-required" }), {
    ...{ provider: "claude", phase: "failed", message: "It did not finish." },
  });
  const row = (await screen.findByText("It did not finish.")).closest("li") as HTMLElement;
  fireEvent.click(within(row).getByRole("button", { name: t("connectCheck") }));
  expect(claude.check).toHaveBeenCalledWith("claude");
  cleanup();
  const muse = providers(status("muse", { state: "sign-in-required" }), {
    ...{ provider: "muse", phase: "waiting", message: "Waiting", url: "https://meta.example" },
  });
  await press(t("cancel"));
  expect(muse.cancel).toHaveBeenCalledWith("muse");
});

it("AI & models: an AI that wants a key opens the key box", async () => {
  providers(status("claude", { state: "sign-in-required" }), {
    ...{ provider: "claude", phase: "needs-api-key", message: "It needs a key." },
  });
  const row = (await screen.findByText("It needs a key.")).closest("li") as HTMLElement;
  const before = row.querySelectorAll("input").length;
  const keys = within(row).getAllByRole("button", { name: t("connectUseKey") });
  fireEvent.click(keys.at(-1) as HTMLElement);
  await waitFor(() => expect(row.querySelectorAll("input").length).toBe(before + 1));
});

it("Model suggestions: the same plan at once, a paid one after a yes", async () => {
  const apply = vi.fn(async () => undefined);
  const agentStatus = {
    providers: ["opencode", "codex", "claude", "antigravity"].map((id) => ({
      ...{ id, state: "available" },
    })),
  } as unknown as AgentStatus;
  const bots = [
    { id: "b1", name: "Asha", role: "Accountant", model: "opencode-free" },
  ] as unknown as BotProfile[];
  const { container } = show({}, () => (
    <ModelSuggestions {...{ bots, agentStatus }} modelOptions={[]} onApply={apply} />
  ));
  const paid = container.querySelector(".suggestion-paid") as HTMLElement;
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  fireEvent.click(paid);
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(paid);
  expect(apply).toHaveBeenLastCalledWith("b1", "claude-opus-5");
  const same = container.querySelector(".suggestion-actions button:not(.suggestion-paid)");
  fireEvent.click(same as HTMLElement);
  expect(apply).toHaveBeenLastCalledWith("b1", "antigravity-default");
});

it("Usage ring: both the ring and its words open the usage page", async () => {
  const open = vi.fn();
  const limits = [{ label: "5 h", usedPercent: 86, resetsAt: null }];
  const { container } = show(
    { usage: { overview: fn({ providers: [{ provider: "codex", limits }] }) } },
    () => <UsageRings onOpenUsage={open} />,
  );
  await waitFor(() => expect(container.querySelector(".usage-ring")).not.toBeNull());
  fireEvent.click(container.querySelector(".usage-ring") as HTMLElement);
  fireEvent.click(container.querySelector(".usage-ring-label") as HTMLElement);
  expect(open).toHaveBeenCalledTimes(2);
});

it("Workspace: the suggested CEO is made CEO, and a page is taken off a coworker", async () => {
  const setCeo = fn();
  const unbind = fn();
  const workspaces = {
    ...{ activeWorkspaceId: "w1", workspaces: [{ id: "w1", name: "First", createdAt: "" }] },
  } as WorkspaceState;
  const page = { platform: "facebook", accountId: "Kite page", source: "composio" };
  const bots = [
    { id: "b1", name: "Asha", role: "Sales", workspaceId: "w1", publishingAccounts: [page] },
    { id: "b2", name: "Mitra", role: "Team Lead", workspaceId: "w1" },
  ] as unknown as BotProfile[];
  show({ approvals: { listAuthority: fn([]) }, team: { unbindPublishingAccount: unbind } }, () => (
    <WorkspaceTeamDialog
      {...{ workspaces, bots }}
      onClose={() => undefined}
      onSetCeo={setCeo as never}
      onDelete={fn() as never}
    />
  ));
  await press(t("ceoSuggest", { name: "Mitra" }));
  expect(setCeo).toHaveBeenCalledWith("w1", "b2");
  await press(t("publishingAccountsUnbind"));
  expect(unbind).toHaveBeenCalledWith("b1", "facebook", "composio");
});

it("Mail guide: opens the provider's own page", async () => {
  show({}, () => <EmailGuide provider="gmail" open />);
  await press(t("emGuideOpen", { name: "Gmail" }));
  expect(window.sahkarmi.openUrl).toHaveBeenCalledWith("https://myaccount.google.com/apppasswords");
});

it("Memory: a waiting change can be refused, and one coworker is chosen and shown", async () => {
  const act = vi.fn();
  const change = vi.fn();
  const bots = [
    { id: "b1", name: "Asha" },
    { id: "b2", name: "Mitra" },
  ];
  const { container } = show({}, () => (
    <>
      <MemoryExtras
        memory={{ more: { waiting: { content: "Blue kites" } } } as never}
        against={[]}
        onAct={act}
      />
      <MemoryFields more={{ reach: "coworker", reachId: "b2" }} bots={bots} onChange={change} />
    </>
  ));
  const no = container.querySelectorAll(".memory-waiting button")[1] as HTMLElement;
  fireEvent.click(no);
  expect(act).toHaveBeenCalledWith({ do: "reject" });
  const who = container.querySelectorAll("select")[1] as HTMLSelectElement;
  expect(who.selectedOptions[0]?.textContent).toBe("Mitra");
  fireEvent.change(who, { target: { value: "b1" } });
  expect(change).toHaveBeenCalledWith({ reach: "coworker", reachId: "b1" });
});

it("Memory limit: the warning share is kept and the suggestion is taken", async () => {
  const settings = { maxConcurrentTurns: 3, memoryLimitMb: 4096, memoryWarnPercent: 80 };
  const set = vi.fn(async (patch: object) => ({ ...settings, ...patch }));
  const resources = {
    ...{ level: "ok", appUsedMb: 900, freeMb: 2000, totalMb: 16000, systemPressure: "ok" },
    ...{ minutesToLimit: null, recommendation: { limitMb: 3072, reason: "Fits" } },
    groups: [{ label: "Sahkarmi", mb: 900, processes: 4 }],
  };
  const { container } = show(
    {
      orchestrator: {
        getEngineSettings: fn(settings),
        setEngineSettings: set,
        resourceStatus: fn(resources),
      },
      agent: {},
    },
    () => <EngineSettingsPanel />,
  );
  const warn = (await screen.findByText(t("memoryWarnLabel"))).closest("label");
  fireEvent.change(warn?.querySelector("input") as HTMLElement, { target: { value: "70" } });
  expect(set).toHaveBeenCalledWith({ memoryWarnPercent: 70 });
  await press(t("memoryUseSuggestion"));
  expect(set).toHaveBeenCalledWith({ memoryLimitMb: 3072 });
  const where = container.querySelector(".memory-groups summary") as HTMLElement;
  fireEvent.click(where);
  expect(within(where.parentElement as HTMLElement).getAllByRole("listitem")).toHaveLength(1);
});

it("Your own AI: a pasted key is tried and kept, and one found here can be added", async () => {
  const api = {
    list: fn([]),
    detect: fn([{ kind: "ollama", baseUrl: "http://127.0.0.1:11434", models: ["kite:7b"] }]),
    findModels: fn(["llama-3.3-70b-versatile"]),
    testKey: fn({ result: "works" }),
    save: fn([]),
  };
  show({ ownAi: api, agent: { listBots: fn([]) } }, () => <OwnAiSettings />);
  fireEvent.input(await screen.findByLabelText(t("ownAiQuickPlaceholder")), {
    target: { value: "gsk_madeupmadeupmadeup" },
  });
  await press(t("ownAiQuickConnect"));
  await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
  expect(api.testKey).toHaveBeenCalledWith(
    expect.objectContaining({ key: "gsk_madeupmadeupmadeup", model: "llama-3.3-70b-versatile" }),
  );
  await press(t("ownAiDetect"));
  await press(t("ownAiAddFound"));
  expect(await screen.findByDisplayValue("http://127.0.0.1:11434")).toBeInTheDocument();
});

it("Telegram: the pairing code is copied, and Disconnect clears the bot", async () => {
  const waiting = {
    ...{ configured: true, botUsername: "kite_bot", paired: false, pairingCode: "482913" },
    ...{ coworkerId: "b1", running: true, error: null, chatName: null },
  };
  const telegram = {
    status: fn(waiting),
    setToken: fn({ ...waiting, configured: false }),
  };
  const writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  show({ telegram }, () => (
    <TelegramSettings bots={[{ id: "b1", name: "Asha" }] as BotProfile[]} />
  ));
  await press(t("mdCopyCode"));
  expect(writeText).toHaveBeenCalledWith("/start 482913");
  expect(await screen.findByRole("button", { name: t("copied") })).toBeInTheDocument();
  await press(t("telegramDisconnect"));
  expect(telegram.setToken).toHaveBeenCalledWith("");
});

it("Apps: with a key, Refresh asks again and Change key opens the key box", async () => {
  const composio = {
    getStatus: fn({ configured: true, monthlyQuota: 1, catalogueSize: 0, connectedCount: 0 }),
    listApps: fn([]),
  };
  const { container } = show({ composio, agent: { listBots: fn([]) } }, () => (
    <AppsPanel query="" />
  ));
  await press(t("appsRefresh"));
  await waitFor(() => expect(composio.listApps.mock.calls.length).toBeGreaterThan(1));
  const before = container.querySelectorAll("input").length;
  await press(t("appsKeyChange"));
  await waitFor(() => expect(container.querySelectorAll("input").length).toBeGreaterThan(before));
});
