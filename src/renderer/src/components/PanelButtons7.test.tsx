import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { type JSX, Suspense } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SKILL_PACKS } from "../../../shared/skill-packs";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { noteJobDone, pendingMilestone } from "../milestones";
import { OfficePeek } from "../office/OfficePeek";
import { dismissToast, showToast } from "../toast";
import { StartExtras } from "../workflow/WorkflowExtras";
import { AccountHealth } from "./AiBackupHealth";
import { ApprovalCard } from "./ApprovalCard";
import { AttachmentCards } from "./conversation/attachments";
import DeleteWorkspaceDialog from "./DeleteWorkspaceDialog";
import { EmptyAction } from "./EmptyState";
import { HomeView } from "./HomeView";
import { InitialSetup } from "./InitialSetup";
import { IntelligenceOverview } from "./IntelligenceOverview";
import LearnCard from "./LearnCard";
import { McpServerRow } from "./McpServerRow";
import MoneyView from "./MoneyView";
import { moneyWord } from "./money-words";
import { ProviderConnect } from "./ProviderConnect";
import { ScheduleList } from "./ScheduleControls";
import { SharedFilesView } from "./SharedFilesView";
import { SkillPacks } from "./SkillPacks";
import { TeamRunStrip } from "./TeamRunStrip";
import { Toast } from "./Toast";
import { ToolCallCard, ToolGroupCard } from "./ToolCallCard";
import { MenuSwitch } from "./ui/Menu";

// What each button of these small parts really does, beyond answering the press.

const fn = (value?: unknown) => vi.fn(async (..._: unknown[]) => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", { configurable: true, writable: true, value: api });
  return render(() => <Suspense>{view()}</Suspense>);
}
const writeText = vi.fn(async (_: string) => undefined);
beforeEach(() => {
  writeText.mockClear();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "sahkarmi");
});
const asha = { id: "asha", name: "Asha", role: "Writer", workspaceId: "w1" } as BotProfile;

it("an approval is refused with the note that was written", async () => {
  const decide = fn();
  const approval = {
    ...{ id: "a1", botId: "asha", title: "Send the offer", details: "To: Mara", status: "pending" },
    ...{ createdAt: "2026-12-20T08:00:00Z", kind: "action" },
  };
  const { container } = show({ approvals: {} }, () => (
    <ApprovalCard
      approval={approval as never}
      bot={asha}
      onDecide={decide as never}
      onOpenCoworker={vi.fn()}
    />
  ));
  const fold = container.querySelector(".approval-note-fold") as HTMLDetailsElement;
  fireEvent.click(fold.querySelector("summary") as HTMLElement);
  expect(fold.open).toBe(true);
  fireEvent.input(fold.querySelector("input") as HTMLElement, { target: { value: "Too dear" } });
  await press(t("approveDont"));
  await waitFor(() => expect(decide).toHaveBeenCalledOnce());
  expect(JSON.stringify(decide.mock.calls[0])).toContain("rejected");
  expect(JSON.stringify(decide.mock.calls[0])).toContain("Too dear");
});

it("the short message is closed with ×", async () => {
  show({}, () => <Toast />);
  showToast({ text: "Kites saved" });
  await screen.findByText("Kites saved");
  await press(t("toastClose"));
  expect(screen.queryByText("Kites saved")).toBeNull();
  dismissToast();
});

it("a two-part switch gives the other value", () => {
  const change = vi.fn();
  show({}, () => (
    <MenuSwitch
      label="Size"
      value="s"
      options={[
        { value: "s", label: "Small" },
        { value: "l", label: "Large" },
      ]}
      onChange={change}
    />
  ));
  expect(screen.getByRole("radio", { name: "Small" })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("radio", { name: "Large" }));
  expect(change).toHaveBeenCalledWith("l");
});

it("who is at work is opened; the Office's small window closes", async () => {
  const open = vi.fn();
  const close = vi.fn();
  const work = { kind: "thinking", line: "Reads the bills" } as never;
  show({}, () => <TeamRunStrip workers={[{ bot: asha, work }]} onOpenCoworker={open} />);
  fireEvent.click(screen.getByTitle("Asha: Reads the bills"));
  expect(open).toHaveBeenCalledWith("asha");
  cleanup();
  show({}, () => (
    <OfficePeek
      {...{ bot: asha, state: "Free", approval: undefined, onDecide: fn() as never }}
      {...{ onSend: fn(true) as never, onOpenChat: vi.fn(), onClose: close }}
    />
  ));
  await press(t("officePeekClose"));
  expect(close).toHaveBeenCalledOnce();
});

it("a work step opens to its own words, and closes", () => {
  const tool = {
    ...{ name: "Shell", kind: "command", status: "completed" },
    ...{ input: "count kites", output: "20 kites" },
  } as never;
  const { container } = show({}, () => <ToolCallCard tool={tool} />);
  const part = container.querySelector("details") as HTMLDetailsElement;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
  expect(part).toHaveTextContent("20 kites");
  cleanup();
  const group = show({}, () => <ToolGroupCard tools={[tool, tool]} />).container;
  const all = group.querySelector("details,button") as HTMLElement;
  if (!group.querySelector(".tool-step-row")) fireEvent.click(all.querySelector("summary") ?? all);
  const row = group.querySelector(".tool-step-row") as HTMLElement;
  const closed = group.textContent;
  fireEvent.click(row);
  expect(group.textContent).toContain("20 kites");
  fireEvent.click(row);
  expect(group.textContent).toBe(closed);
});

it("a picture of the screen opens to its files", () => {
  const file = {
    ...{ id: "f1", name: "screen.png", size: 10, mimeType: "image/png", previewKind: "image" },
    ...{ previewUrl: "sahkarmi-attachment://f1", path: "" },
    origin: { kind: "screen-image", captureId: "c1", capturedAt: "2026-12-20T08:00:00Z" },
  };
  const { container } = show({ agent: {} }, () => (
    <AttachmentCards attachments={[file as never]} onPreview={vi.fn()} onAction={vi.fn()} />
  ));
  const part = container.querySelector("details.screen-snapshot") as HTMLDetailsElement;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
});

it("one skill of a pack is installed alone", async () => {
  const installPack = fn([]);
  const onSkills = vi.fn();
  const { container } = show({ customSkills: { installPack } }, () => (
    <SkillPacks skills={[]} busy={false} run={(action) => action()} onSkills={onSkills} />
  ));
  for (const button of [...container.querySelectorAll("button")]) {
    if (container.querySelector(".skill-pack-skills")) break;
    if (button.hasAttribute("aria-expanded")) fireEvent.click(button);
  }
  fireEvent.click(container.querySelector(".skill-pack-skills button") as HTMLElement);
  await waitFor(() => expect(onSkills).toHaveBeenCalledWith([]));
  const [pack, skills] = installPack.mock.calls[0] as [string, string[]];
  expect(skills).toHaveLength(1);
  expect(SKILL_PACKS.find((one) => one.id === pack)?.skills).toContain(skills[0]);
});

it("an empty page's button, a tool server's and a plan's Remove, and the way to the details", async () => {
  const act = vi.fn();
  show({}, () => <EmptyAction text="Nothing yet" label="Make one" onAction={act} />);
  await press("Make one");
  expect(act).toHaveBeenCalledOnce();
  cleanup();
  const remove = vi.fn();
  const server = {
    ...{ name: "kite", enabled: true, transport: "stdio", command: "kite", args: [], env: {} },
    ...{ status: { state: "unknown" }, botIds: null },
  };
  show({}, () => (
    <McpServerRow
      {...{ server: server as never, bots: [], busy: false, fixes: new Set() as never }}
      {...{ onToggle: vi.fn(), onEdit: vi.fn(), onTest: vi.fn(), onFix: vi.fn() }}
      {...{ onCoworkers: vi.fn(), onRemove: remove }}
    />
  ));
  await press(t("mcpRemove"));
  expect(remove).toHaveBeenCalledOnce();
  cleanup();
  const task = {
    ...{ id: "s1", botId: "asha", text: "Count kites", cadence: { kind: "hourly" } },
    ...{ enabled: true, nextRunAt: null, lastRunAt: null, lastError: null, createdAt: "" },
  };
  const gone = vi.fn();
  show({}, () => (
    <ScheduleList
      schedules={[task as never]}
      {...{ onToggle: vi.fn(), onRunNow: vi.fn(), onDelete: gone }}
    />
  ));
  await press(t("delete"));
  expect(gone).toHaveBeenCalledWith(expect.objectContaining({ id: "s1" }));
  cleanup();
  const details = document.createElement("div");
  details.id = "intel-details";
  details.scrollIntoView = vi.fn();
  document.body.append(details);
  const { container } = show({}, () => (
    <IntelligenceOverview
      {...{ bots: [asha], queues: {}, approvals: [], onOpenCoworker: vi.fn() }}
      workspaces={{ activeWorkspaceId: "w1", workspaces: [] }}
      onOpenAssignments={vi.fn()}
    />
  ));
  fireEvent.click([...container.querySelectorAll(".intel-link")].at(-1) as HTMLElement);
  expect(details.scrollIntoView).toHaveBeenCalledOnce();
  details.remove();
});

it("a workspace is deleted with its coworkers sent where the person chose", async () => {
  const remove = fn();
  const workspaces = {
    activeWorkspaceId: "w1",
    workspaces: ["w1", "w2", "w3"].map((id) => ({ id, name: `Shop ${id}`, createdAt: "" })),
  };
  show({}, () => (
    <DeleteWorkspaceDialog
      {...{ workspaceId: "w1", workspaces, onClose: vi.fn(), onDelete: remove as never }}
    />
  ));
  fireEvent.change(document.querySelector("select") as HTMLElement, { target: { value: "w3" } });
  const last = () => [...document.querySelectorAll('[role="dialog"] button')].at(-1) as HTMLElement;
  fireEvent.click(last());
  expect(remove).not.toHaveBeenCalled();
  await press(t("deleteWorkspaceConfirm"));
  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith({ workspaceId: "w1", moveCoworkersTo: "w3" }),
  );
});

it("a workflow's web address is copied", async () => {
  show({ workflows: { webhook: fn({ url: "http://127.0.0.1:1/hook" }) } }, () => (
    <StartExtras
      {...{ start: { mode: "webhook" } as never, workflowId: "w", name: "Kites" }}
      {...{ enabled: true, dirty: false, onStart: vi.fn() }}
    />
  ));
  const line = (await screen.findByLabelText(t("wfWebhookAddress"))).parentElement as HTMLElement;
  fireEvent.click(within(line).getByRole("button"));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("http://127.0.0.1:1/hook"));
});

it("Money: an unclear file's kind and side are chosen or it is left out; a file opens", async () => {
  const table = {
    ...{ name: "One", sheet: null, kind: "invoice", side: "sale", sure: false, rows: 1 },
    ...{ headings: ["A"], map: { party: 0 }, sample: [["Mara"]], remembered: false },
  };
  const odd = { file: "C:\\a\\odd.csv", hash: "h", problem: null, tables: [table] };
  const mine = { ...{ id: "s", file: "C:\\a\\bills.xlsx", hash: "h", addedAt: "" }, tables: [] };
  const open = fn();
  const take = fn({ added: 1, known: 0, skipped: 0 });
  const records = {
    ...{ sources: fn([{ ...mine, sample: false, skipped: 0 }]), same: fn([]), open, take },
    ...{ leaks: fn({ findings: [], missing: [], totals: [] }), pick: fn([odd]) },
    leakSettings: fn({ pricePercent: "0.5", coins: "1" }),
  };
  show({ business: { records } }, () => <MoneyView workspaceId="w1" onAsk={fn(true) as never} />);
  fireEvent.click(await screen.findByRole("tab", { name: "Your files" }));
  await press("bills.xlsx");
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith({ workspaceId: "w1", file: "C:\\a\\bills.xlsx" }),
  );
  const card = async () =>
    (await screen.findByRole("heading", { name: "odd.csv" })).closest("section") as HTMLElement;
  await press("Add files");
  fireEvent.click(within(await card()).getByRole("button", { name: moneyWord("leave-out") }));
  expect(screen.queryByRole("heading", { name: "odd.csv" })).toBeNull();
  expect(take).not.toHaveBeenCalled();
  await press("Add files");
  const [kind, side] = (await card()).querySelectorAll("select");
  fireEvent.change(kind as HTMLElement, { target: { value: "order" } });
  fireEvent.change(side as HTMLElement, { target: { value: "purchase" } });
  fireEvent.click(within(await card()).getByRole("button", { name: "Add files" }));
  await waitFor(() => expect(take).toHaveBeenCalledOnce());
  expect(take.mock.calls[0]?.[0]).toMatchObject({
    choices: [{ kind: "order", side: "purchase" }],
  });
});

const team = (extra: object) =>
  ({
    ...{ phase: "ready", cliVersion: null, auth: null, message: null, fullAccess: true },
    capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
    ...extra,
  }) as never;

it("AI health: a broken AI is looked at, a signed-out one signs in, a full one gets a backup", async () => {
  const providerSetup = { connect: fn(), check: fn() };
  const backup = vi.fn();
  const worker = (id: string, model: string) => ({ ...asha, id, model }) as BotProfile;
  const later = new Date(Date.now() + 3_600_000).toISOString();
  show(
    {
      providerSetup,
      ...{ usage: { overview: fn(null) } },
      orchestrator: { getEngineSettings: fn({ backupOrder: [] }) },
    },
    () => (
      <AccountHealth
        agentStatus={team({
          providers: [
            { id: "codex", state: "sign-in-required", version: "1", message: null },
            {
              id: "opencode",
              state: "available",
              version: "1",
              message: null,
              limitedUntil: later,
            },
          ],
        })}
        bots={[worker("a", "gpt-5.6-luna"), worker("b", "opencode:default")]}
        onShowBackup={backup}
      />
    ),
  );
  // The usage and the backup order come in first; the rows are drawn anew with them.
  await screen.findByRole("button", { name: new RegExp(t("healthFixBackup")) });
  await new Promise((done) => setTimeout(done, 20));
  await press(new RegExp(t("healthFixSignIn")));
  await waitFor(() => expect(providerSetup.connect).toHaveBeenCalledWith("codex"));
  await press(new RegExp(t("healthFixBackup")));
  expect(backup).toHaveBeenCalledOnce();
});

it("the free AI is looked at again from its card", async () => {
  const free = { provider: "opencode", phase: "idle", message: null, url: null };
  const check = fn(free);
  const status = team({
    providers: [{ id: "opencode", state: "not-installed", version: null, message: null }],
  });
  show(
    {
      ...{
        openUrl: fn(),
        getAppInfo: fn({ platform: "win32" }),
        agent: { probeProviders: fn(status) },
      },
      aiAccounts: { list: fn({ providers: {} }) },
      providerSetup: { list: fn([free]), onEvent: () => () => undefined, check },
    },
    () => <ProviderConnect agentStatus={status} />,
  );
  await press(t("connectCheck"));
  await waitFor(() => expect(check).toHaveBeenCalledWith("opencode"));
});

it("first start: all other AIs are one press away, and the language can be changed", async () => {
  const status = team({
    providers: [{ id: "opencode", state: "available", version: "1", message: null }],
  });
  window.localStorage.setItem("sahkarmi:language", "en");
  const { container } = show(
    {
      ...{ agent: { probeProviders: fn(status) }, getAppInfo: fn({ platform: "win32" }) },
      ...{ aiAccounts: { list: fn({ providers: {} }) }, getMacPermissions: fn(null) },
      providerSetup: { list: fn([]), onEvent: () => () => undefined },
    },
    () => (
      <InitialSetup
        state={{ completed: false, preferredProvider: null }}
        {...{ agentStatus: status, platform: "win32" as const, onSave: vi.fn() }}
      />
    ),
  );
  const dialogs = () => document.querySelectorAll('[role="dialog"]').length;
  const before = dialogs();
  fireEvent.click(container.ownerDocument.querySelector(".first-run-ai-more") as HTMLElement);
  await waitFor(() => expect(dialogs()).toBeGreaterThan(before));
  cleanup();
  show({ agent: { probeProviders: fn(status) }, getMacPermissions: fn(null) }, () => (
    <InitialSetup
      state={{ completed: false, preferredProvider: null }}
      {...{ agentStatus: status, platform: "win32" as const, onSave: vi.fn() }}
    />
  ));
  await press(t("startLanguageChange"));
  expect(screen.getAllByText("हिन्दी").length).toBeGreaterThan(0);
  window.localStorage.clear();
});

it("Home: a milestone is put away for good, and one of the last coworkers opens", async () => {
  const open = vi.fn();
  noteJobDone();
  const last = {
    ...{ ...asha, threadId: "t", preview: "I counted the kites", updatedAt: "2026-12-20" },
    model: "opencode:default",
  };
  show({}, () => (
    <HomeView
      {...{ bots: [last as never], ceoBotId: null, pendingApprovals: 0, onOpenCoworker: open }}
      {...{ onSend: vi.fn(), onOpenTeamProject: vi.fn(), onOpenApprovals: vi.fn() }}
    />
  ));
  await waitFor(() => expect(document.querySelector(".milestone-line")).not.toBeNull());
  fireEvent.click(document.querySelector(".milestone-line button") as HTMLElement);
  expect(document.querySelector(".milestone-line")).toBeNull();
  expect(pendingMilestone()).toBeNull();
  fireEvent.click(document.querySelector(".home-recent-row") as HTMLElement);
  expect(open).toHaveBeenCalledWith("asha");
  window.localStorage.clear();
});

it("a press that the app refuses says so: teaching a job, and the waiting list", async () => {
  const no = vi.fn(async () => Promise.reject(new Error("made-up fault")));
  const on = { on: true, paused: false, count: 1 };
  const learn = { state: fn(on), windows: fn([]), note: no, pause: no, stop: no };
  const { container } = show({ learn }, () => (
    <LearnCard botId="asha" onLearned={vi.fn()} onClose={vi.fn()} />
  ));
  const box = await screen.findByRole("textbox");
  fireEvent.input(box, { target: { value: "Check the sum" } });
  fireEvent.submit(box.closest("form") as HTMLElement);
  expect(await screen.findByRole("alert")).toHaveTextContent("made-up fault");
  await waitFor(() => expect(box).toHaveValue("Check the sum"));
  fireEvent.click(container.querySelector(".button-primary") as HTMLElement);
  await waitFor(() => expect(no).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole("alert")).toHaveTextContent("made-up fault");
});

it("the folder address in the chat's file list says Copied", async () => {
  const list = fn({ root: "C:\\Sahkarmi\\Shared", directory: "", entries: [] });
  show({ files: { list } }, () => <SharedFilesView compact />);
  const copy = await screen.findByRole("button", { name: t("routineWebhookCopy") });
  // Nothing to copy until the folder has been read.
  expect(copy).toBeDisabled();
  await waitFor(() => expect(copy).toBeEnabled());
  await press(t("routineWebhookCopy"));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("C:\\Sahkarmi\\Shared"));
  expect(await screen.findByRole("button", { name: t("routineWebhookCopied") })).toBeVisible();
});
