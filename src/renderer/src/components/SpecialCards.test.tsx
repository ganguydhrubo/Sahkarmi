import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../i18n";
import { AiAccounts } from "./AiAccounts";
import { BackupOrder } from "./AiBackupHealth";
import { BrowserPermissionCards } from "./BrowserPermissionCard";
import DiveHelperOffer from "./DiveHelperOffer";
import { EmailSettings } from "./EmailSettings";
import { GeminiAccounts } from "./GeminiAccounts";
import { MorningBriefCard, RoutineOfferCard } from "./HabitCards";
import HandsOnEngineRow from "./HandsOnEngineRow";
import LearnCard from "./LearnCard";
import { McpGithubConnect } from "./McpGithubConnect";
import { McpInstallCard } from "./McpInstallCard";
import { MuseRowNote } from "./MuseRowNote";
import { ProOffer } from "./ProOffer";
import { RunNoteLine } from "./RunNoteLine";
import { ShareLine, SiteNotesCard } from "./SiteNotesCard";
import { TeachPanel } from "./TeachPanel";
import { TryThisCard } from "./TryThisCard";
import { WelcomeCard } from "./WelcomeCard";

/**
 * Cards that show only in a special moment (a page asks for the camera, a repository is read, a
 * phone is paired …): every button and field is used, and what it does is checked.
 */
const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
const give = (api: Record<string, unknown>) => {
  bridge.sahkarmi = api;
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const find = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const type = (box: Element, value: string) => fireEvent.input(box, { target: { value } });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const BOTS = [
  { id: "asha", name: "Asha" },
  { id: "vikram", name: "Vikram" },
] as never[];

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  bridge.sahkarmi = before;
});

describe("cards of a special moment", () => {
  it("a web page's request is blocked, allowed once or always", () => {
    const onAnswer = vi.fn();
    render(() => (
      <BrowserPermissionCards
        asks={[
          {
            id: "p1",
            site: "https://www.meet.example",
            kinds: ["camera"],
            coworkerName: "Asha",
          } as never,
        ]}
        onAnswer={onAnswer}
      />
    ));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("meet.example");
    press(t("bpBlock"));
    press(t("bpAllowAlways"));
    press(t("bpAllowOnce"));
    expect(onAnswer.mock.calls).toEqual([
      ["p1", "block"],
      ["p1", "always"],
      ["p1", "once"],
    ]);
  });

  it("the owner's mailbox: connects, chooses who answers and who reads, goes back, disconnects", async () => {
    let status: Record<string, unknown> = { configured: false };
    const answer = (change: Record<string, unknown>) =>
      vi.fn(async () => {
        status = { ...status, ...change };
        return status;
      });
    const save = vi.fn(async (_input: unknown) => {
      status = { configured: true, connected: true, address: "me@shop.example", readers: "none" };
      return status;
    });
    const setCoworker = vi.fn(async (id: string) => {
      status = { ...status, coworkerId: id || null };
      return status;
    });
    const remove = answer({ configured: false });
    const setReaders = vi.fn(async (readers: string) => {
      status = { ...status, readers };
      return status;
    });
    const openUrl = vi.fn(async () => undefined);
    give({ email: { status: async () => status, save, setCoworker, setReaders, remove }, openUrl });
    const view = render(() => <EmailSettings bots={BOTS} />);
    await screen.findByLabelText(t("emailAddress"));
    fireEvent.click(view.container.querySelector(".email-app-password-how button") as Element);
    expect(openUrl).toHaveBeenCalledTimes(1);
    type(screen.getByLabelText(t("emailAddress")), "me@shop.example");
    fireEvent.change(screen.getByLabelText(t("emailProvider")), { target: { value: "" } });
    const [imap, smtp] = [t("emailImap"), t("emailSmtp")].map((name) =>
      screen.getByLabelText(name),
    );
    const ports = screen.getAllByLabelText(t("emailPort"));
    type(imap as Element, "imap.shop.example");
    type(ports[0] as Element, "994");
    type(smtp as Element, "smtp.shop.example");
    type(ports[1] as Element, "587");
    type(screen.getByLabelText(t("emailPassword")), "made up");
    press(t("emailConnect"));
    expect(save).toHaveBeenCalledWith({
      address: "me@shop.example",
      password: "made up",
      imapHost: "imap.shop.example",
      imapPort: 994,
      smtpHost: "smtp.shop.example",
      smtpPort: 587,
    });
    const who = await screen.findByLabelText(t("emailCoworker"));
    fireEvent.change(who, { target: { value: "vikram" } });
    await tick();
    // Back to "the CEO, or the first coworker" is a choice too (66).
    fireEvent.change(who, { target: { value: "" } });
    await tick();
    expect(setCoworker.mock.calls).toEqual([["vikram"], [""]]);
    fireEvent.change(screen.getByLabelText(new RegExp(t("emailReaders"))), {
      target: { value: "all" },
    });
    await tick();
    expect(setReaders).toHaveBeenCalledWith("all");
    press(t("emailRemove"));
    expect(await screen.findByLabelText(t("emailPassword"))).toHaveValue("");
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("Google accounts for Gemini: sign in, use, remove, add", async () => {
    const accounts = [
      { id: "default", active: true, signedIn: true, email: "a@x.example" },
      { id: "two", active: false, signedIn: true, email: "b@x.example" },
      { id: "three", active: false, signedIn: false },
    ];
    const act = () => vi.fn(async (_id?: string) => ({ accounts }));
    const api = { list: act(), signIn: act(), use: act(), remove: act(), add: act() };
    give({ geminiAccounts: api });
    render(() => <GeminiAccounts busy={false} />);
    await find(t("geminiAccountSignIn"));
    await find(t("geminiAccountUse"));
    fireEvent.click(
      screen.getAllByRole("button", { name: t("geminiAccountRemove") })[0] as Element,
    );
    await find(t("geminiAccountAdd"));
    await tick();
    expect(api.signIn).toHaveBeenCalledWith("three");
    expect(api.use).toHaveBeenCalledWith("two");
    expect(api.remove).toHaveBeenCalledWith("two");
    expect(api.add).toHaveBeenCalledTimes(1);
  });

  it("saved accounts of one AI: use, remove, add; a No changes nothing", async () => {
    const claude = {
      adding: false,
      accounts: [
        { id: "one", active: true, email: "a@x.example" },
        { id: "two", active: false, email: "b@x.example" },
      ],
    };
    const act = () => vi.fn(async (..._ids: string[]) => ({ providers: { claude } }));
    const api = { list: act(), use: act(), remove: act(), add: act() };
    give({ aiAccounts: api });
    render(() => <AiAccounts provider="claude" busy={false} />);
    await find(t("aiAccountsUse"));
    await tick();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    press(t("aiAccountsRemove"));
    expect(api.remove).not.toHaveBeenCalled();
    press(t("aiAccountsRemove"));
    await tick();
    press(t("aiAccountsAdd"));
    await tick();
    expect(api.use).toHaveBeenCalledWith("claude", "two");
    expect(api.remove).toHaveBeenCalledWith("claude", "two");
    expect(api.add).toHaveBeenCalledWith("claude");
  });

  it("the backup order: suggested, moved, one out, one in, off", async () => {
    let backupOrder: string[] = [];
    const setEngineSettings = vi.fn(async (change: { backupOrder: string[] }) => {
      backupOrder = change.backupOrder;
      return { backupOrder };
    });
    give({ orchestrator: { getEngineSettings: async () => ({ backupOrder }), setEngineSettings } });
    const providers = ["claude", "codex"].map((id) => ({ id, state: "available" }));
    const view = render(() => <BackupOrder agentStatus={{ providers } as never} />);
    await find(t("backupUseSuggested"));
    await tick();
    const first = [...backupOrder];
    expect(first).toHaveLength(2);
    const step = async (mark: string, index = 0) => {
      const found = [...view.container.querySelectorAll("button")].filter(
        (button) => button.textContent?.trim().startsWith(mark) && !button.disabled,
      );
      fireEvent.click(found[index] as Element);
      await tick();
    };
    await step("↓");
    expect(backupOrder).toEqual([...first].reverse());
    await step("↑");
    expect(backupOrder).toEqual(first);
    await step("×");
    expect(backupOrder).toEqual([first[1]]);
    await step("+");
    expect(backupOrder).toEqual([first[1], first[0]]);
    press(t("backupTurnOff"));
    await tick();
    expect(backupOrder).toEqual([]);
  });

  it("an offer to do a task again: phone off, saved, paused, opened, put away", async () => {
    const onSave = vi.fn(async () => ({ id: "s1", nextRunAt: "2027-01-02T09:00:00.000Z" }));
    const [onPause, onOpenSchedules, onNotNow, onNever] = [
      vi.fn(async () => undefined),
      vi.fn(),
      vi.fn(),
      vi.fn(),
    ];
    render(() => (
      <RoutineOfferCard
        botName="Asha"
        phoneReady
        onSave={onSave}
        onPause={onPause}
        onOpenSchedules={onOpenSchedules}
        onNotNow={onNotNow}
        onNever={onNever}
      />
    ));
    press(t("offerNever"));
    press(t("offerNotNow"));
    expect(onNever).toHaveBeenCalledTimes(1);
    expect(onNotNow).toHaveBeenCalledTimes(1);
    press(t("offerWeekly"));
    fireEvent.click(screen.getByRole("checkbox"));
    press(t("offerSave"));
    await find(t("offerPause"));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kind: "weekly" }), false);
    expect(await screen.findByText(t("offerPaused"))).toBeInTheDocument();
    expect(onPause).toHaveBeenCalledWith("s1");
    press(t("offerOpenSchedules"));
    expect(onOpenSchedules).toHaveBeenCalledTimes(1);
    press(t("briefDismiss"));
    expect(onNotNow).toHaveBeenCalledTimes(2);
  });

  it("the morning brief's buttons open their places", () => {
    const calls = {
      onOpenApprovals: vi.fn(),
      onOpenSchedules: vi.fn(),
      onDismiss: vi.fn(),
      onOpen: vi.fn(),
    };
    render(() => (
      <MorningBriefCard
        brief={{ ran: [], failed: ["Bills"], waiting: 2, next: null } as never}
        {...calls}
      />
    ));
    press(t("briefAnswer"));
    // "For today" lines open their own places: the waiting answers, and what did not finish.
    for (const line of document.querySelectorAll(".morning-brief-today + ul button")) {
      fireEvent.click(line);
    }
    press(t("briefSchedules"));
    press(t("briefDismiss"));
    expect(calls.onOpenApprovals).toHaveBeenCalledTimes(2);
    expect(calls.onOpenSchedules).toHaveBeenCalledTimes(2);
    expect(calls.onDismiss).toHaveBeenCalledTimes(1);
  });

  it("the faster helper: downloaded with its engine, chosen, removed; the shortcut is set by keys", async () => {
    const helper = { supported: true, sizeBytes: 9_000_000, phase: "idle" };
    const permissions = {
      get: vi.fn(async () => ({ handsOnHelper: helper })),
      installHandsOn: vi.fn(async () => ({ handsOnAvailable: true })),
      setDesktopEngine: vi.fn(async (desktopEngine: string) => ({ desktopEngine })),
      removeHandsOn: vi.fn(async () => ({})),
    };
    give({ permissions });
    const run = async (action: () => Promise<unknown>) => void (await action());
    const row = (state: Record<string, unknown>) => (
      <HandsOnEngineRow
        state={state as never}
        setPolicy={() => undefined}
        run={run as never}
        runShown={((_change: unknown, action: () => Promise<unknown>) => run(action)) as never}
      />
    );
    const first = render(() => row({ handsOnHelper: helper }));
    fireEvent.click(first.container.querySelector("button") as Element);
    await vi.waitFor(() => expect(permissions.installHandsOn).toHaveBeenCalledTimes(1));
    first.unmount();
    render(() => row({ handsOnAvailable: true, handsOnHelper: { ...helper, downloaded: true } }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "handson" } });
    expect(permissions.setDesktopEngine).toHaveBeenCalledWith("handson");
    fireEvent.click(screen.getByRole("button"));
    expect(permissions.removeHandsOn).toHaveBeenCalledTimes(1);
    cleanup();
    // The same helper, offered once at the first work on this computer.
    const offer = render(() => <DiveHelperOffer />);
    await vi.waitFor(() => expect(offer.container.querySelectorAll("button")).toHaveLength(2));
    fireEvent.click(offer.container.querySelectorAll("button")[0] as Element);
    await vi.waitFor(() => expect(permissions.setDesktopEngine).toHaveBeenCalledTimes(2));
    fireEvent.click(offer.container.querySelectorAll("button")[1] as Element);
    expect(offer.container.querySelector("button")).toBeNull();
    offer.unmount();
    expect(render(() => <DiveHelperOffer />).container.querySelector("button")).toBeNull();
  });

  it("a process is learned: programs, folder, a word, pause, stop makes a workflow", async () => {
    let state = { on: false, paused: false, count: 0 };
    const learn = {
      state: vi.fn(async () => state),
      windows: async () => [{ pid: 7, app: "Editor", title: "Bills" }],
      pickFolder: vi.fn(async () => "C:\\Bills"),
      start: vi.fn(async (_input: unknown) => {
        state = { on: true, paused: false, count: 0 };
        return state;
      }),
      note: vi.fn(async (_text: string) => state),
      pause: vi.fn(async (paused: boolean) => {
        state = { ...state, paused };
        return state;
      }),
      stop: vi.fn(async () => {
        state = { on: false, paused: false, count: 0 };
        return [];
      }),
    };
    give({ learn });
    const onClose = vi.fn();
    const view = render(() => <LearnCard botId="asha" onLearned={vi.fn()} onClose={onClose} />);
    const buttons = () => [...view.container.querySelectorAll("button")];
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(buttons()[0] as Element);
    expect(await screen.findByText("C:\\Bills")).toBeInTheDocument();
    press("✕");
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(view.container.querySelector(".button-primary") as Element);
    const box = await screen.findByRole("textbox");
    expect(learn.start).toHaveBeenCalledWith({
      windows: [{ pid: 7, app: "Editor", title: "Bills" }],
      folder: "C:\\Bills",
    });
    type(box, "Now I check the sum");
    fireEvent.submit(box.closest("form") as Element);
    expect(learn.note).toHaveBeenCalledWith("Now I check the sum");
    fireEvent.click(buttons().at(-1) as Element);
    await tick();
    fireEvent.click(buttons().at(-1) as Element);
    await tick();
    expect(learn.pause.mock.calls).toEqual([[true], [false]]);
    fireEvent.click(view.container.querySelector(".button-primary") as Element);
    // Nothing was noted, and the card says so instead of making an empty workflow.
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("a task is taught in the browser: cancelled, then corrected, saved and another begun", async () => {
    const add = vi.fn(async (_text: string) => undefined);
    const teachStop = vi.fn(async () => [{ kind: "click", label: "Download" }]);
    give({
      browser: { teachStart: vi.fn(async () => true), teachCount: async () => 1, teachStop },
      customSkills: { add },
    });
    render(() => <TeachPanel />);
    const start = new RegExp(t("teachStart"));
    press(start);
    await find(t("teachCancel"));
    await find(start);
    await find(t("teachStop"));
    await find(t("teachDiscard"));
    press(start);
    await find(t("teachStop"));
    type(await screen.findByLabelText(t("teachName")), "Get the bill");
    type(screen.getByLabelText(t("teachWhen")), "At month end");
    type(screen.getByLabelText(t("teachSteps")), "Open the page\nPress Download");
    press(t("teachSave"));
    await find(t("teachAnother"));
    const saved = String(add.mock.calls[0]?.[0]);
    for (const word of ["Get the bill", "At month end", "Press Download"])
      expect(saved).toContain(word);
    expect(screen.getByRole("button", { name: start })).toBeInTheDocument();
  });

  it("notes, questions and the Pro page of the website: each answer goes out as a number", async () => {
    let notes = [{ id: "n1", text: "New guide", link: "https://sahkarmi.example/guide" }];
    const siteNotes = {
      get: vi.fn(async () => view()),
      view: vi.fn(async () => view()),
      note: vi.fn(async (_id: string, what: string) => {
        if (what === "hidden") notes = [];
      }),
      answer: vi.fn(async () => undefined),
      skip: vi.fn(async () => undefined),
      pro: vi.fn(async () => undefined),
      waitlist: vi.fn(async (_email: string) => ({ ok: true })),
    };
    const view = () => ({
      notes,
      questions: [
        { id: "q1", text: "Which shop?", choices: ["Small", "Large"] },
        { id: "q2", text: "Which day?", choices: ["Today"] },
      ],
      pro: {
        title: "Pro",
        lines: ["More"],
        features: ["Phone", "Team"],
        prices: ["Low", "High"],
        waitlist: true,
        buttons: [{ id: "b1", text: "Read more", link: "https://sahkarmi.example/pro" }],
      },
    });
    const openUrl = vi.fn(async () => undefined);
    give({
      siteNotes,
      openUrl,
      usageCount: { shareLink: async () => "https://sahkarmi.example/s" },
    });
    const card = render(() => <SiteNotesCard screen="home" />);
    await find("→");
    expect(openUrl).toHaveBeenCalledWith("https://sahkarmi.example/guide");
    press(t("noteHide"));
    await vi.waitFor(() => expect(screen.queryByText("New guide")).toBeNull());
    press("Large");
    press(t("questionSkip"));
    expect(siteNotes.answer).toHaveBeenCalledWith("q1", 1);
    expect(siteNotes.skip).toHaveBeenCalledWith("q2");
    expect(screen.getByText(t("questionThanks"))).toBeInTheDocument();
    card.unmount();
    render(() => <ProOffer from="settings" />);
    await find("Team");
    press("High");
    press("Read more");
    type(screen.getByRole("textbox"), "me@shop.example");
    fireEvent.submit(screen.getByRole("textbox").closest("form") as Element);
    expect(await screen.findByText(t("waitlistDone"))).toBeInTheDocument();
    expect(siteNotes.pro).toHaveBeenCalledWith("vote", 1);
    expect(siteNotes.pro).toHaveBeenCalledWith("price", 1);
    expect(siteNotes.pro).toHaveBeenCalledWith("button", "b1");
    expect(siteNotes.waitlist).toHaveBeenCalledWith("me@shop.example");
    cleanup();
    const writeText = vi.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(() => <ShareLine place="about" />);
    await find(t("shareSahkarmi"));
    expect(writeText).toHaveBeenCalledWith("https://sahkarmi.example/s");
  });

  it("Meta Muse is missing: install, or by hand with Meta's own command copied where the clipboard refuses", async () => {
    const openUrl = vi.fn(async () => undefined);
    give({ openUrl, getAppInfo: async () => ({ platform: "win32" }) });
    // The clipboard refuses: the older way copies, and "Copied" is true (67).
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn(async () => Promise.reject(new Error("not in front"))) },
    });
    const older = vi.fn(() => true);
    Object.assign(document, { execCommand: older });
    const onInstall = vi.fn();
    const view = render(() => (
      <MuseRowNote part="missing" state={{ installable: true } as never} onInstall={onInstall} />
    ));
    fireEvent.click(view.container.querySelector("button.button-primary") as Element);
    expect(onInstall).toHaveBeenCalledTimes(1);
    fireEvent.click(view.container.querySelector("details button.button-secondary") as Element);
    expect(openUrl).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(view.container.querySelector(".muse-copy")).not.toBeNull());
    fireEvent.click(view.container.querySelector(".muse-copy") as Element);
    await vi.waitFor(() => expect(older).toHaveBeenCalledWith("copy"));
  });

  it("a repository is read: added as a server, installed, used as a skill, wrapped", async () => {
    const candidate = (id: string) => ({
      id,
      label: `Way ${id}`,
      server: { transport: "stdio", command: "npx", args: [id] },
      evidence: [],
      placeholders: [],
      needs: [],
      install: true,
      requiredEnv: [{ name: "SHOP_KEY", isRequired: true, isSecret: false, description: "" }],
    });
    const found = {
      id: "a1",
      repo: "shop/kites",
      commit: "abcdef123",
      notMcp: [],
      warnings: [],
      evidence: ["package.json"],
    };
    let result: unknown = {
      ...found,
      kind: "mcp-stdio",
      candidates: [candidate("one"), candidate("two")],
    };
    const mcp = {
      analyzeGithub: vi.fn(async (_url: string) => result),
      addCandidate: vi.fn(async (..._input: unknown[]) => []),
    };
    give({ mcp });
    const calls = {
      onServers: vi.fn(),
      onLegacyJson: vi.fn(),
      onInstall: vi.fn(),
      onSkillRoute: vi.fn(),
      onAdapter: vi.fn(),
    };
    render(() => <McpGithubConnect busy={false} run={(action) => void action()} {...calls} />);
    const read = async () => {
      type(screen.getByPlaceholderText(/github\.com/), "https://github.com/shop/kites");
      press(t("mcpFromGithub"));
      await tick();
    };
    await read();
    fireEvent.click(screen.getAllByRole("radio")[1] as Element);
    type(screen.getByLabelText(t("mcpName")), "kites");
    type(screen.getByLabelText(/SHOP_KEY/), "made up");
    press(t("mcpxInstallForMe"));
    expect(calls.onInstall).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: "two" }),
      "kites",
      { SHOP_KEY: "made up" },
    );
    press(t("mcpxAddCandidate"));
    await tick();
    expect(mcp.addCandidate).toHaveBeenCalledWith("a1", "two", "kites", { SHOP_KEY: "made up" });
    expect(calls.onServers).toHaveBeenCalledWith([], "kites");
    result = { ...found, kind: "not-mcp", notMcp: ["cli", "http-api"], cli: true, candidates: [] };
    await read();
    press(t("mcpxUseAsSkill"));
    expect(calls.onSkillRoute).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText(t("mcpxAdapterAdd")));
    expect(calls.onAdapter).toHaveBeenCalledWith(expect.anything(), "kites-api");
  });

  it("an install is refused, approved, cancelled, and a finished skill opens its key page", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const job = { id: "j1", state: "running", steps: [], log: "" };
    let now: Record<string, unknown> = job;
    const mcp = {
      runInstall: vi.fn(async (_id: string) => job),
      installStatus: async () => now,
      cancelInstall: vi.fn(async (_id: string) => undefined),
    };
    const openUrl = vi.fn(async () => undefined);
    give({ mcp, openUrl });
    const [onClose, onDone] = [vi.fn(), vi.fn()];
    render(() => (
      <McpInstallCard
        plan={
          {
            id: "p1",
            kind: "skill",
            name: "Pictures",
            source: "x",
            folder: "y",
            warnings: [],
            steps: [],
          } as never
        }
        onDone={onDone}
        onServers={vi.fn()}
        onClose={onClose}
      />
    ));
    press(t("mcpCancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
    press(t("mcpxApprove"));
    await vi.waitFor(() =>
      expect(screen.queryByRole("button", { name: t("mcpxApprove") })).toBeNull(),
    );
    press(t("mcpCancel"));
    expect(mcp.cancelInstall).toHaveBeenCalledWith("j1");
    now = { ...job, state: "done" };
    await vi.advanceTimersByTimeAsync(1_100);
    await find(t("mcpxGetPexels"));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(openUrl).toHaveBeenCalledTimes(1);
  });

  it("the first card of an empty chat, a try-this line and a late run each do what they say", () => {
    const calls = {
      onStart: vi.fn(),
      onTrySample: vi.fn(),
      onConnect: vi.fn(),
      onExplore: vi.fn(),
      onDismiss: vi.fn(),
    };
    const welcome = render(() => <WelcomeCard agentReady {...calls} />);
    press(t("welcomeTrySample"));
    press(t("welcomeStart"));
    press(t("welcomeExplore"));
    press(t("welcomeNotNow"));
    welcome.unmount();
    render(() => <WelcomeCard agentReady={false} {...calls} />);
    press(t("welcomeConnect"));
    for (const call of Object.values(calls)) expect(call).toHaveBeenCalledTimes(1);
    cleanup();
    const [onTry, onOpenAll] = [vi.fn(), vi.fn()];
    const card = render(() => <TryThisCard onTry={onTry} onOpenAll={onOpenAll} />);
    fireEvent.click(card.container.querySelector(".home-try-go") as Element);
    fireEvent.click(card.container.querySelector(".home-try-all") as Element);
    expect(onTry).toHaveBeenCalledTimes(1);
    expect(onOpenAll).toHaveBeenCalledTimes(1);
    fireEvent.click(card.container.querySelector(".home-try-close") as Element);
    expect(card.container.querySelector(".home-try")).toBeNull();
    cleanup();
    const line = render(() => (
      <RunNoteLine
        note={
          {
            kind: "failed",
            at: "2026-12-27T09:00:00.000Z",
            detail: "The engine left: code 9",
          } as never
        }
      />
    ));
    const more = line.container.querySelector("summary");
    if (more) fireEvent.click(more);
    expect(within(line.container).getByText(/./, { selector: ".run-note" })).toBeInTheDocument();
  });
});
