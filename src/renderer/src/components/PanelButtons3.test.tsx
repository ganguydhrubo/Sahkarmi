import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import type { JSX } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { CorrectionOffer } from "../workflow/WorkflowBlanks";
import { BrowserTidiedLine } from "./BrowserMoreTabs";
import CoworkersView from "./CoworkersView";
import { EmailGuide } from "./EmailGuide";
import FeaturesView from "./FeaturesView";
import GoalsOfTarget from "./GoalsOfTarget";
import { InterruptedTaskCard } from "./InterruptedTaskCard";
import { McpGithubConnect } from "./McpGithubConnect";
import { McpInstallCard } from "./McpInstallCard";
import { McpServerRow } from "./McpServerRow";
import { MuseGlimmerCard } from "./MuseGlimmerCard";
import { OpenSourceCredits } from "./OpenSourceCredits";
import { CoworkerPeek } from "./Peek";
import { RunNoteLine } from "./RunNoteLine";
import { McpRecommendations } from "./SkillPacks";
import { TaskChanges } from "./TaskChanges";
import TeamFromLine from "./TeamFromLine";

// Small cards whose buttons show only in a special state, and the parts that fold open.

const fn = (value?: unknown) => vi.fn(async () => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", { configurable: true, writable: true, value: api });
  return render(view);
}
/** A folded part: closed, open after a press on its line. */
async function unfold(selector = "details") {
  await waitFor(() => expect(document.querySelector(selector)).not.toBeNull());
  const part = document.querySelector(selector) as HTMLDetailsElement;
  expect(part.open).toBe(false);
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
}
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Reflect.deleteProperty(window, "sahkarmi");
});
const bot = (id: string, name: string) => ({ id, name, role: "Writer" }) as BotProfile;

it("folded parts open: credits, mail guide, task changes, a run's reason", async () => {
  show({}, () => <OpenSourceCredits credits={[]} />);
  await unfold();
  cleanup();
  show({}, () => <EmailGuide provider="gmail" />);
  await unfold();
  cleanup();
  show({ undo: { files: fn(["C:\\work\\kite.txt"]) } }, () => (
    <TaskChanges turn={{ botId: "asha", turnId: "t1" }} />
  ));
  await unfold();
  cleanup();
  const note = { kind: "failed", at: "2026-12-20T08:00:00Z", detail: "spawn kite ENOENT" };
  show({}, () => <RunNoteLine note={note as never} />);
  await unfold();
});

it("a target's goals fold open and lead to the goal", async () => {
  const open = vi.fn();
  const goal = { id: "g1", targetId: "t1", objective: "Sell kites", startedAt: "2026-12-20" };
  show({ orchestrator: { getRuns: fn([goal]), archivedGoals: fn([]) } }, () => (
    <GoalsOfTarget targetId="t1" onOpen={open} />
  ));
  await unfold();
  await press("Sell kites");
  expect(open).toHaveBeenCalledWith("g1");
});

it("the quick look closes", async () => {
  const close = vi.fn();
  show({}, () => <CoworkerPeek bot={bot("a", "Asha")} onOpenChat={vi.fn()} onClose={close} />);
  await press(t("officePeekClose"));
  expect(close).toHaveBeenCalledOnce();
});

it("the line about tidied pages goes away and stays away", async () => {
  const tidiedSeen = fn();
  show({ browser: { recentlyClosed: fn({ tabs: [], tidied: 3 }), tidiedSeen } }, () => (
    <BrowserTidiedLine onShow={vi.fn()} />
  ));
  await press(t("browserClosePage"));
  expect(tidiedSeen).toHaveBeenCalledOnce();
  expect(screen.queryByRole("status")).toBeNull();
});

it("the offer to delete unused coworkers can be left, once and for all", async () => {
  const unused = (id: string) => ({ ...bot(id, "New coworker"), role: "", preview: "" });
  const clear = fn();
  show({}, () => (
    <CoworkersView
      bots={[unused("a"), unused("b")] as never}
      statuses={{}}
      {...{ onOpenChat: vi.fn(), onSkill: vi.fn(), onSettings: vi.fn(), onNew: vi.fn() }}
      onClearEmpty={clear as never}
    />
  ));
  await press(t("cwEmptyKeep"));
  expect(screen.queryByText(t("cwEmptyKeep"))).toBeNull();
  expect(clear).not.toHaveBeenCalled();
});

it("the suggested team can be turned down", async () => {
  const dismiss = vi.fn();
  const { container } = show({}, () => <TeamFromLine onCreate={vi.fn()} onDismiss={dismiss} />);
  fireEvent.input(container.querySelector("input") as HTMLElement, {
    target: { value: "I sell kites online" },
  });
  fireEvent.submit(container.querySelector("form") as HTMLElement);
  await waitFor(() => expect(container.querySelector("button.link-button")).not.toBeNull());
  fireEvent.click(container.querySelector("button.link-button") as HTMLElement);
  expect(dismiss).toHaveBeenCalledOnce();
});

it("a task cut short is run again", async () => {
  const rerunInterrupted = fn();
  const queue = { deliveries: [{ id: "d1", text: "Draw a kite", offerRerun: true }] } as never;
  const { container } = show({ agent: { rerunInterrupted } }, () => (
    <InterruptedTaskCard botId="a" botName="Asha" queue={queue} />
  ));
  fireEvent.click(container.querySelector("button.button-primary") as HTMLElement);
  await waitFor(() =>
    expect(rerunInterrupted).toHaveBeenCalledWith({ botId: "a", deliveryId: "d1" }),
  );
});

it("a suggested server is not added on Cancel", async () => {
  const importJson = fn();
  const rec = { name: "kite", command: "npx", args: ["kite"], envKeys: [], headerKeys: [] };
  show({ mcp: { importJson } }, () => (
    <McpRecommendations skills={[{ id: "s", mcpRecommendations: [rec] }] as never} />
  ));
  await press(t("mcpRecsConnect"));
  await press(t("mcpRecsCancel"));
  expect(screen.queryByRole("button", { name: t("mcpRecsCancel") })).toBeNull();
  expect(importJson).not.toHaveBeenCalled();
});

it("a checked repository shows how it was judged and offers an adapter", async () => {
  const analysis = {
    ...{ id: "r", repo: "made/kite", url: "", commit: "abcdef123", subPath: "", kind: "not-mcp" },
    ...{ notMcp: ["http-api"], evidence: ["openapi.json"], candidates: [], cli: null },
    ...{ heavy: false, warnings: [], truncated: false },
  };
  const adapter = vi.fn();
  const { container } = show({ mcp: { analyzeGithub: fn(analysis) } }, () => (
    <McpGithubConnect
      {...{ busy: false, onServers: vi.fn(), onLegacyJson: vi.fn(), onAdapter: adapter }}
      run={(action) => void action()}
    />
  ));
  fireEvent.input(container.querySelector("input") as HTMLElement, {
    target: { value: "https://github.com/made/kite" },
  });
  const form = container.querySelector("form");
  if (form) fireEvent.submit(form);
  else fireEvent.click(container.querySelector("button") as HTMLElement);
  await waitFor(() => expect(container.querySelectorAll("details")).toHaveLength(2));
  for (const part of container.querySelectorAll("details")) {
    fireEvent.click(part.querySelector("summary") as HTMLElement);
    expect(part.open).toBe(true);
  }
  fireEvent.click(container.querySelector("details button") as HTMLElement);
  expect(adapter).toHaveBeenCalledOnce();
});

it("an install shows its log", async () => {
  const plan = {
    ...{ id: "p", kind: "server", name: "Kite", source: "npm", folder: "C:\\kite", heavy: false },
    ...{ sizeMb: null, warnings: [], steps: [] },
  };
  const job = { id: "j", state: "running", steps: [], log: "added 1 package" };
  show({ mcp: { runInstall: fn(job), installStatus: fn(job), cancelInstall: fn() } }, () => (
    <McpInstallCard plan={plan as never} onDone={vi.fn()} onServers={vi.fn()} onClose={vi.fn()} />
  ));
  await press(t("mcpxApprove"));
  await unfold();
  expect(screen.getByText("added 1 package")).toBeInTheDocument();
});

it("a server that fails offers its fix, a page to get what is missing, and the details", async () => {
  const fix = vi.fn();
  const openUrl = fn();
  const server = {
    ...{ id: "s", name: "Kite", enabled: false, transport: "stdio", command: "kite", args: [] },
    ...{ envKeys: [], headerKeys: [], needsTest: false, coworkerIds: null },
    problems: [{ kind: "missing-command", subject: "kite", link: "https://example.test/get" }],
    status: { ok: false, error: "no kite", diagnosis: { code: "unknown", fix: "edit" } },
  };
  show({ openUrl }, () => (
    <McpServerRow
      server={server as never}
      {...{ bots: [], busy: false, fixes: new Set(["edit"]) as never, onFix: fix }}
      {...{ onToggle: vi.fn(), onEdit: vi.fn(), onRemove: vi.fn(), onTest: vi.fn() }}
      onCoworkers={vi.fn()}
    />
  ));
  await press(t("mcpxGetIt"));
  expect(openUrl).toHaveBeenCalledWith("https://example.test/get");
  await unfold("li small details");
  fireEvent.click(
    (document.querySelector("li small details") as HTMLElement).parentElement?.querySelector(
      "button",
    ) as HTMLElement,
  );
  expect(fix).toHaveBeenCalledWith("edit");
});

it("the free local model's page opens when this computer can run it", async () => {
  const openUrl = fn();
  const { container } = show(
    {
      openUrl,
      getAppInfo: fn({ platform: "darwin", arch: "arm64" }),
      live: { status: fn({ hardware: { totalGb: 128, dedicatedGpu: true } }) },
    },
    () => <MuseGlimmerCard />,
  );
  await waitFor(() => expect(container.querySelector("button")).not.toBeNull());
  fireEvent.click(container.querySelector("button") as HTMLElement);
  expect(openUrl).toHaveBeenCalledWith(expect.stringMatching(/^https:/));
});

it("a correction given twice is offered for the coworker's box", async () => {
  const take = vi.fn();
  const runs = [1, 2].map(() => ({
    steps: [{ nodeId: "ask", type: "ask", result: "Use blue kites only" }],
  }));
  const { container } = show({}, () => (
    <CorrectionOffer
      runs={runs as never}
      nodes={[{ id: "bot", type: "coworker", text: "Draw" }] as never}
      edges={[{ id: "e", from: "bot", to: "ask" }] as never}
      disabled={false}
      onTake={take}
    />
  ));
  fireEvent.click(container.querySelector("button") as HTMLElement);
  expect(take).toHaveBeenCalledWith("bot", "Use blue kites only");
});

it("All features: groups narrow the list, and the tabs change it", async () => {
  const { container } = show({}, () => (
    <FeaturesView {...{ setView: vi.fn(), openSettings: vi.fn(), startLive: vi.fn() }} />
  ));
  const groups = [...container.querySelectorAll("fieldset button")] as HTMLElement[];
  const last = groups.at(-1) as HTMLElement;
  fireEvent.click(last);
  expect(last).toHaveAttribute("aria-pressed", "true");
  const tab = screen.getAllByRole("tab")[0] as HTMLElement;
  fireEvent.click(tab);
  expect(tab).toHaveAttribute("aria-selected", "true");
});
