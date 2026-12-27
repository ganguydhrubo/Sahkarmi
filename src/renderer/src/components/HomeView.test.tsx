import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { READY_JOBS } from "../../../shared/ready-jobs";
import { looksBig, wantsOneCoworker } from "../big-job";
import type { BotProfile } from "../data";
import { applyFeatures } from "../features";
import { t } from "../i18n";
import { setHomeReader, setLanguage, setTrade } from "../preferences";
import { TRADES } from "../trade-names";
import { noteStarterUsed, starterJobs, starterUseCounts } from "../trades";
import { HomeView, READY_JOB_COUNT } from "./HomeView";

// The recorder itself needs a microphone; here a stand-in hands over a finished voice note.
vi.mock("./VoiceRecorder", () => ({
  VoiceRecorder: (props: {
    onAttach: (attachments: Array<{ id: string; name: string }>, transcript: string) => void;
  }) => (
    <button
      type="button"
      onClick={() => props.onAttach([{ id: "draft-1", name: "voice-note.webm" }], "")}
    >
      fake voice note
    </button>
  ),
}));

function bot(id: string, name: string, role: string): BotProfile {
  return {
    id,
    workspaceId: "ws-1",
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

const TEAM = [
  bot("ops", "Team Operations", "Team · Operations"),
  bot("acc", "Team Accountant", "Team · Accounts"),
  bot("lead", "Team Lead", "Team · Lead"),
];

describe("ready jobs for a line of work", () => {
  beforeEach(() => window.localStorage.clear());

  it("has seven jobs for every trade, with words in English, Hindi and Bengali", () => {
    for (const trade of TRADES) {
      const english = starterJobs(trade, "en");
      const hindi = starterJobs(trade, "hi");
      const bengali = starterJobs(trade, "bn");
      expect(english).toHaveLength(7);
      for (const [index, job] of english.entries()) {
        expect(job.title.length).toBeGreaterThan(3);
        // Every job ends by asking for missing details, so nothing is made up.
        expect(job.prompt).toMatch(/Ask me for any detail you need before you start\.$/);
        expect(hindi[index].title).not.toBe(job.title);
        expect(bengali[index].title).not.toBe(job.title);
        expect(hindi[index].id).toBe(job.id);
      }
      // The other languages are in trade-job-words.ts.
      setLanguage("de");
      expect(starterJobs(trade, "de")[0].title).not.toBe(english[0].title);
      setLanguage("en");
    }
  });

  it("puts the jobs the owner uses most first", () => {
    const before = starterJobs("shop", "en").map((job) => job.id);
    noteStarterUsed("shop-stock-list");
    noteStarterUsed("shop-stock-list");
    noteStarterUsed("shop-gst-check");
    const after = starterJobs("shop", "en", starterUseCounts()).map((job) => job.id);
    expect(after.slice(0, 2)).toEqual(["shop-stock-list", "shop-gst-check"]);
    expect([...after].sort()).toEqual([...before].sort());
  });
});

describe("Home", () => {
  beforeEach(() => {
    window.localStorage.clear();
    setTrade("shop");
  });
  afterEach(() => vi.restoreAllMocks());

  function show(overrides: Partial<Parameters<typeof HomeView>[0]> = {}) {
    const onSend = vi.fn();
    const onOpenCoworker = vi.fn();
    const onOpenTeamProject = vi.fn();
    render(() => (
      <HomeView
        bots={TEAM}
        ceoBotId={null}
        pendingApprovals={0}
        onSend={onSend}
        onOpenCoworker={onOpenCoworker}
        onOpenTeamProject={onOpenTeamProject}
        onOpenApprovals={() => undefined}
        {...overrides}
      />
    ));
    return { onSend, onOpenCoworker, onOpenTeamProject };
  }

  it("mounts the season inside the existing header and restores it at expiry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 11, 18, 23, 59));
      show({ bots: TEAM.map((bot) => ({ ...bot, threadId: `t-${bot.id}` })) });
      const header = document.querySelector(".home-header");
      expect(header?.querySelector(":scope > .sb-scene")).toBeNull();
      const title = header?.querySelector("#home-title");
      const summary = header?.querySelector("p:last-of-type");
      const composer = document.querySelector("#home-ask-box");

      vi.setSystemTime(new Date(2026, 11, 19));
      window.dispatchEvent(new Event("focus"));
      await waitFor(() => expect(header?.querySelector(":scope > .sb-scene")).not.toBeNull());
      expect(header?.querySelectorAll(":scope > .sb-scene")).toHaveLength(1);

      vi.setSystemTime(new Date(2027, 0, 5));
      window.dispatchEvent(new Event("focus"));
      expect(header?.querySelector(":scope > .sb-scene")).toBeNull();
      expect(header?.querySelector("#home-title")).toBe(title);
      expect(header?.querySelector("p:last-of-type")).toBe(summary);
      expect(document.querySelector("#home-ask-box")).toBe(composer);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a new owner's welcome is not under the season banner (27 Dec)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date(2026, 11, 27));
      show({ workspaceName: "Studio" });
      expect(await screen.findByText("Welcome to Studio. Your team is ready.")).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(document.querySelector(".home-header > .sb-scene")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("welcomes the new workspace, focuses the composer, and offers a dismissible tour", async () => {
    const onStartTour = vi.fn();
    show({ workspaceName: "Studio", onStartTour });
    expect(await screen.findByText("Welcome to Studio. Your team is ready.")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: t("homeTitle") })).toHaveFocus(),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Show me around" }));
    expect(onStartTour).toHaveBeenCalledOnce();
    await fireEvent.click(screen.getByRole("button", { name: t("welcomeNotNow") }));
    expect(screen.queryByRole("button", { name: "Show me around" })).toBeNull();
  });

  it("says how many AIs are ready and how many are still being checked (A14 row 6)", () => {
    const ai = (id: "claude" | "codex" | "cursor", state: "available" | "checking") => ({
      id,
      state,
      version: null,
      message: null,
    });
    show({
      providers: [
        ai("claude", "available"),
        ai("codex", "available"),
        { ...ai("cursor", "checking"), startingSince: 1 },
        // Nobody uses it, so nothing looks at it yet (fault 53).
        { ...ai("cursor", "checking"), id: "grok" as const },
      ],
    });
    expect(screen.getByText("AIs ready: 2 · Checking: 1…")).toBeInTheDocument();
  });

  it("fills the box from a ready job, suggests the right coworker and sends on Start", async () => {
    const { onSend, onOpenCoworker } = show();
    expect(
      screen.getByRole("heading", { name: "What do you want done today?" }),
    ).toBeInTheDocument();
    // Nothing typed: Start is off and Home stays quiet about who will do the job.
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    expect(screen.queryByText("Sahkarmi suggests Team Lead.")).toBeNull();

    // Ready jobs are one click away, as in the design.
    await fireEvent.click(screen.getByRole("button", { name: "Show ready-made tasks" }));
    await fireEvent.click(screen.getByRole("button", { name: "Payment reminders" }));
    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(box.value).toContain("payment reminders");
    // "Team · Accounts" is accounts work, whatever the exact role words are.
    expect(screen.getByText("Sahkarmi suggests Team Accountant.")).toBeInTheDocument();

    await fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(onOpenCoworker).toHaveBeenCalledWith("acc"));
    expect(onSend).toHaveBeenCalledWith("acc", expect.any(String), [], {
      understandFirst: false,
      start: "starter",
    });
    expect(onSend.mock.calls[0][1]).toContain("payment reminders");
    // The job is remembered, so it comes first next time.
    expect(starterUseCounts()).toEqual({ "shop-payment-reminder": 1 });
  });

  it("lets the owner choose another coworker, and offers a team for a big job", async () => {
    const { onSend, onOpenTeamProject } = show({ ceoBotId: "ops" });
    const box = screen.getByRole("textbox");
    // With a CEO, jobs with no clear owner go to the CEO, and Home says why once a job is typed.
    expect(screen.queryByText("Sahkarmi suggests Team Operations.")).toBeNull();
    await fireEvent.input(box, { target: { value: "Please look into this for me" } });
    expect(screen.getByText("Sahkarmi suggests Team Operations.")).toBeInTheDocument();
    expect(
      screen.getByText(/It is this team's CEO, so it shares the task with the team\./),
    ).toBeInTheDocument();
    await fireEvent.input(box, {
      target: {
        value:
          "1. Check the stock list\n2. Make the Diwali price list\n3. Write three WhatsApp posts\n4. Plan the delivery days",
      },
    });
    expect(screen.getByText("This looks like a big task.")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Give it to a team" }));
    expect(onOpenTeamProject).toHaveBeenCalledWith(expect.stringContaining("Diwali price list"));

    await fireEvent.change(screen.getByRole("combobox"), { target: { value: "lead" } });
    expect(screen.getByText("Team Lead will do this.")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(onSend.mock.calls[0][0]).toBe("lead");
    // Typed words, not a ready job: the coworker's AI reads them first.
    expect(onSend.mock.calls[0][3]).toEqual({ understandFirst: true, start: "typed" });
  });

  it("gives the job to the coworker with the clearly better record, says so in one line, with Undo", async () => {
    applyFeatures([{ id: "intelligence-core", enabled: true } as never]);
    const recommend = vi.fn(async () => ({
      chosenBotId: "ops",
      confidence: "high",
      wouldApply: true,
      record: { good: 9, total: 10 },
      explanation: "technical words",
    }));
    const before = window.sahkarmi;
    Object.assign(window, { sahkarmi: { ...before, intelligence: { recommend } } });
    try {
      show();
      fireEvent.input(screen.getByRole("textbox"), { target: { value: "Check the GST invoice" } });
      const line = await screen.findByText(
        /9 of the last 10 jobs like this went well with Team Operations/,
        {},
        { timeout: 3_000 },
      );
      expect(line).toBeInTheDocument();
      expect(screen.queryByText(/technical words/)).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await waitFor(() =>
        expect(
          screen.getAllByText(/Team Accountant/i, { selector: "strong" })[0],
        ).toBeInTheDocument(),
      );
      expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    } finally {
      Object.assign(window, { sahkarmi: before });
    }
  });

  it("keeps a recorded voice note and sends it with the job", async () => {
    const { onSend } = show();
    await fireEvent.click(await screen.findByRole("button", { name: "fake voice note" }));
    // The note shows under the box, and Start works even with no typed words.
    expect(screen.getByText("voice-note.webm")).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Start" });
    expect(start).toBeEnabled();
    await fireEvent.click(start);
    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(onSend.mock.calls[0]).toEqual([
      "lead",
      "",
      ["draft-1"],
      { understandFirst: false, start: "typed" },
    ]);
  });

  it("sends a big job to a team by itself when that is switched on, unless the owner says no", async () => {
    applyFeatures([{ id: "auto-team", enabled: true }] as never);
    const onStartTeam = vi.fn();
    const { onSend } = show({ onStartTeam });
    const big =
      "1. Check the stock list\n2. Make the Diwali price list\n3. Write three WhatsApp posts\n4. Plan the delivery days";
    await fireEvent.input(screen.getByRole("textbox"), { target: { value: big } });
    expect(
      screen.getByText("This looks like a big task, so a team will do it."),
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Start with a team" }));
    await waitFor(() => expect(onStartTeam).toHaveBeenCalledWith(big));
    expect(onSend).not.toHaveBeenCalled();

    // "Use one coworker instead": the same big job goes to one coworker.
    await fireEvent.input(screen.getByRole("textbox"), { target: { value: big } });
    await fireEvent.click(screen.getByRole("button", { name: "Use one coworker instead" }));
    await fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(onStartTeam).toHaveBeenCalledTimes(1);
    applyFeatures([]);
  });

  it("knows a big job from a small one, and the words that keep it with one coworker", () => {
    expect(looksBig("Write a Diwali post")).toBe(false);
    expect(looksBig("Check stock; make the list; write the post; plan delivery")).toBe(true);
    expect(looksBig("word ".repeat(80))).toBe(true);
    expect(wantsOneCoworker("Only you: check stock; make the list")).toBe(true);
    expect(wantsOneCoworker("শুধু তুমি এই কাজটি করো")).toBe(true);
    expect(wantsOneCoworker("Please check stock")).toBe(false);
  });

  it("guides the first job, and stops once a job has been started from Home", async () => {
    const first = show();
    expect(screen.getByText("Your first task, in three steps")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: /^Try it with: / }));
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value.length).toBeGreaterThan(10);
    await fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(first.onSend).toHaveBeenCalled());
    expect(screen.queryByText("Your first task, in three steps")).not.toBeInTheDocument();
  });

  it("offers three ready jobs for the chosen work, and runs one with one click", async () => {
    const onRunReadyJob = vi.fn();
    show({ onRunReadyJob, onTrySample: vi.fn(), sampleReady: true });
    await fireEvent.click(await screen.findByRole("button", { name: "Teaching" }));
    expect(screen.getAllByText("Try it on a sample")).toHaveLength(3);
    expect(screen.queryByText("Try your first task on a sample")).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: /Make a quiz/ }));
    expect(onRunReadyJob.mock.calls[0][0]).toMatchObject({ id: "quiz", makes: "quiz.md" });
  });

  it("offers the sample job to a new owner with the team lead, and shows why it did not start", async () => {
    const onTrySample = vi.fn();
    show({ onTrySample, sampleReady: true });
    expect(screen.getByRole("heading", { name: "Try your first task on a sample" })).toBeVisible();
    expect(screen.getByText(/Team Lead reads them/)).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Run sample" }));
    expect(onTrySample).toHaveBeenCalledWith("lead");
  });

  it("hides the sample until an AI is connected", () => {
    show({ onTrySample: vi.fn(), sampleReady: false });
    expect(screen.queryByRole("button", { name: "Run sample" })).not.toBeInTheDocument();
  });

  it("hides the sample from an owner whose coworkers have already worked", () => {
    show({
      onTrySample: vi.fn(),
      sampleReady: true,
      bots: TEAM.map((item) => ({ ...item, threadId: "thread-1" })),
    });
    expect(screen.queryByRole("button", { name: "Run sample" })).not.toBeInTheDocument();
  });

  it("keeps the sample button busy while it starts, and shows a failure to retry", () => {
    show({
      onTrySample: vi.fn(),
      sampleReady: true,
      sampleBusy: true,
      sampleError: "Could not open the sample file. Try again.",
    });
    expect(screen.getByRole("button", { name: "Opening sample…" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not open the sample file.");
  });

  it("shows no guide to an owner whose coworkers have already worked", () => {
    show({ bots: TEAM.map((item) => ({ ...item, threadId: "thread-1" })) });
    expect(screen.queryByText("Your first task, in three steps")).not.toBeInTheDocument();
  });

  it("a coworker of the team beside Home opens", () => {
    const { onOpenCoworker } = show();
    const meet = document.querySelector(".home-meet button") as HTMLElement;
    fireEvent.click(meet);
    expect(onOpenCoworker).toHaveBeenCalledWith(TEAM[0]?.id);
  });

  it("says when approvals are waiting", () => {
    const onOpenApprovals = vi.fn();
    show({ pendingApprovals: 2, onOpenApprovals });
    expect(screen.getByRole("heading", { name: "Needs you" })).toBeInTheDocument();
    expect(screen.getByText(/2 approvals are waiting for you/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Review request/ }));
    expect(onOpenApprovals).toHaveBeenCalled();
  });

  describe("AI preview before Start", () => {
    const bridge = window as unknown as { sahkarmi?: unknown };
    afterEach(() => {
      bridge.sahkarmi = undefined;
    });

    it("shows what the AI understood, who will do it and its questions", async () => {
      const understand = vi.fn(async () => ({
        understood: "Make a GST invoice for Sharma Traders.",
        coworkerIds: ["acc"],
        why: "The accountant makes invoices.",
        questions: ["Which items and amounts?"],
        plan: [],
      }));
      bridge.sahkarmi = { home: { understand } };
      const { onSend } = show({ busyBotIds: ["ops"] });
      const box = screen.getByRole("textbox") as HTMLTextAreaElement;
      await fireEvent.input(box, { target: { value: "sharma traders ka kaam kar do" } });
      // Until the AI answers, the lead is suggested as before.
      expect(screen.getByText("Sahkarmi suggests Team Lead.")).toBeInTheDocument();
      await waitFor(
        () =>
          expect(screen.getByText("Make a GST invoice for Sharma Traders.")).toBeInTheDocument(),
        { timeout: 3000 },
      );
      expect(screen.getByText("Sahkarmi suggests Team Accountant.")).toBeInTheDocument();
      expect(screen.getByText("The accountant makes invoices.")).toBeInTheDocument();
      expect(understand).toHaveBeenCalledWith({
        text: "sharma traders ka kaam kar do",
        language: "English",
        team: [
          { id: "ops", name: "Team Operations", role: "Team · Operations", busy: true },
          { id: "acc", name: "Team Accountant", role: "Team · Accounts", busy: false },
          { id: "lead", name: "Team Lead", role: "Team · Lead", busy: false },
        ],
      });

      // A tapped question goes into the box for the owner to answer.
      await fireEvent.click(screen.getByRole("button", { name: "Which items and amounts?" }));
      expect(box.value).toBe("sharma traders ka kaam kar do\nWhich items and amounts? ");
      expect(screen.queryByRole("button", { name: "Which items and amounts?" })).toBeNull();

      await fireEvent.click(screen.getByRole("button", { name: "Start" }));
      await waitFor(() => expect(onSend).toHaveBeenCalled());
      expect(onSend.mock.calls[0][0]).toBe("acc");
    });

    it("never makes Start wait: it works while the AI is still reading, and when it fails", async () => {
      const understand = vi.fn(() => new Promise<null>(() => undefined));
      bridge.sahkarmi = { home: { understand } };
      const { onSend } = show();
      await fireEvent.input(screen.getByRole("textbox"), {
        target: { value: "make a GST invoice for Sharma Traders" },
      });
      await waitFor(() => expect(understand).toHaveBeenCalled(), { timeout: 3000 });
      expect(screen.getByText("Reading your words…")).toBeInTheDocument();
      const start = screen.getByRole("button", { name: "Start" });
      expect(start).toBeEnabled();
      await fireEvent.click(start);
      await waitFor(() => expect(onSend).toHaveBeenCalled());
      // The keyword pick still chose the accountant.
      expect(onSend.mock.calls[0][0]).toBe("acc");
      expect(onSend.mock.calls[0][3]).toEqual({ understandFirst: true, start: "typed" });
    });

    it("stays quiet when the owner switched the free AI reader off", async () => {
      const understand = vi.fn(async () => null);
      bridge.sahkarmi = { home: { understand } };
      setHomeReader("coworker");
      show();
      await fireEvent.input(screen.getByRole("textbox"), {
        target: { value: "make a GST invoice for Sharma Traders" },
      });
      await new Promise((resolve) => setTimeout(resolve, 1200));
      expect(understand).not.toHaveBeenCalled();
      setHomeReader("free");
    });
  });

  it("shows work to carry on first and keeps ready jobs one click away", async () => {
    show({
      bots: TEAM.map((bot, index) =>
        index === 0
          ? { ...bot, threadId: "t1", preview: "Sent the list", updatedAt: "2026-12-03" }
          : bot,
      ),
    });
    expect(
      screen.getByRole("heading", { name: "Carry on where you left off" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Payment reminders" })).toBeNull();
    await fireEvent.click(screen.getByRole("button", { name: "Show ready-made tasks" }));
    expect(screen.getByRole("button", { name: "Payment reminders" })).toBeInTheDocument();
    expect(window.localStorage.getItem("sahkarmi:home-jobs")).toBe("open");
    await fireEvent.click(screen.getByRole("button", { name: "Hide ready-made tasks" }));
    expect(screen.queryByRole("button", { name: "Payment reminders" })).toBeNull();
  });
});

describe("release news and notices are never lost (owner, 18 Dec)", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows What's new at the top of Home's side column, also during the first-job guide", async () => {
    // TEAM has no thread yet, so the first-job guide is showing. Someone updating has seen an
    // earlier version's news (a new install shows none).
    localStorage.setItem("sahkarmi_seen_release", "0.40.0");
    render(() => (
      <HomeView
        bots={TEAM}
        ceoBotId={null}
        pendingApprovals={0}
        onSend={() => undefined}
        onOpenCoworker={() => undefined}
        onOpenTeamProject={() => undefined}
        onOpenApprovals={() => undefined}
        whatsNewVersion="0.41.0"
        onOpenHeadsUp={() => undefined}
      />
    ));
    expect(
      await screen.findByLabelText(t("todayWhatsNew", { version: "0.41.0" })),
    ).toBeInTheDocument();
  });
});

it("the count beside the ready-made tasks is the real one (A14 row 6)", () => {
  expect(READY_JOB_COUNT).toBe(READY_JOBS.length);
});
