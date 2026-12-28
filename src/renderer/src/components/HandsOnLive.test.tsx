import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import type { VoiceModelInfo, VoiceState } from "../../../shared/ipc";
import { HandsOnLive } from "./HandsOnLive";

function model(
  id: string,
  type: "dictation" | "speech",
  languages: string[],
  installed: boolean,
): VoiceModelInfo {
  return {
    id,
    type,
    group: "world",
    name: id,
    summary: "",
    licence: "",
    languages,
    sizeBytes: 150 * 1024 ** 2,
    punctuates: true,
    speakers: [],
    installed,
    phase: "idle",
    receivedBytes: 0,
    message: null,
  };
}

const STATE: VoiceState = {
  engineInstalled: true,
  engineSizeBytes: 1,
  settings: {
    dictationModel: "whisper-small",
    dictationLanguage: "fr",
    speakers: {},
    readAloud: false,
    speed: 1,
  },
  models: [
    model("english-fast", "dictation", ["en"], false),
    model("indic-bn", "dictation", ["bn"], false),
    model("indic-ta", "dictation", ["ta"], false),
    model(
      "whisper-small",
      "dictation",
      ["ar", "fr", "he", "ja", "ko", "zh", "nl", "pl", "tr", "it", "pt"],
      true,
    ),
    model("whisper-turbo", "dictation", ["auto"], false),
    model("voice-en", "speech", ["en"], false),
  ],
};

describe("Hands-on Live panel", () => {
  it("lists the app's languages alphabetically, the chosen one selected, and says when replies cannot be spoken", async () => {
    window.sahkarmi = {
      ...window.sahkarmi,
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
      },
    } as unknown as typeof window.sahkarmi;
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={() => undefined}
        busy={false}
        latestReply={null}
        onSend={async () => true}
        onClose={() => undefined}
      />
    ));
    const select = (await screen.findByLabelText("Listen in")) as HTMLSelectElement;
    // The app's languages only (owner's point 14): no Tamil, no "many languages" row; Whisper
    // small's languages each have their own row, alphabetical; French is the one chosen.
    const labels = [...select.options].map((option) => option.text.split(" · ")[0] ?? "");
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    expect(labels).toContain("French");
    expect(labels).not.toContain("Tamil");
    expect(labels.some((label) => /many/i.test(label))).toBe(false);
    expect(select.value).toBe("fr");
    // French is the voice language and has no spoken voice here: replies stay text, said plainly.
    await waitFor(() =>
      expect(screen.getByText(/No spoken voice for French yet/)).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Start Open Dive" })).toBeInTheDocument();
  });
});

const audio = vi.hoisted(() => ({ played: [] as string[], interrupts: 0, chunks: [] as string[] }));
vi.mock("../live-realtime-audio", () => ({
  RealtimeAudio: class {
    async startMic(_rate: number, onChunk: (pcm16: string) => void) {
      onChunk("MIC");
    }
    play(pcm16: string) {
      audio.played.push(pcm16);
    }
    get playing() {
      return false;
    }
    interrupt() {
      audio.interrupts += 1;
    }
    stop() {}
  },
}));

describe("Hands-on Live with the owner's own realtime key", () => {
  it("offers the saved key, streams the microphone, plays the model, obeys stop and hands tasks to the coworker", async () => {
    let emit: (event: import("../../../shared/ipc").LiveRealtimeEvent) => void = () => undefined;
    const live = {
      start: vi.fn(async () => ({})),
      stop: vi.fn(async () => ({})),
      authorize: vi.fn(async () => ({ allowed: true, reason: "" })),
      decideByVoice: vi.fn(async () => ({ decided: false, reason: "several" })),
      attachScreen: vi.fn(async () => [{ id: "frame-1" }]),
      realtimeOptions: vi.fn(async () => [
        { connectionId: "own-1", provider: "gemini", name: "My Gemini" },
      ]),
      realtimeStart: vi.fn(async () => ({ inputRate: 16_000 })),
      realtimeAudio: vi.fn(async () => undefined),
      realtimeText: vi.fn(async () => undefined),
      realtimeStop: vi.fn(async () => undefined),
      onRealtimeEvent: vi.fn((listener: typeof emit) => {
        emit = listener;
        return () => undefined;
      }),
    };
    window.sahkarmi = {
      ...window.sahkarmi,
      live,
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
      },
    } as unknown as typeof window.sahkarmi;
    const onSend = vi.fn(async () => true);
    const onStopTask = vi.fn();
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={onStopTask}
        busy={true}
        latestReply={null}
        onSend={onSend}
        onClose={() => undefined}
      />
    ));
    const picker = (await screen.findByLabelText("AI")) as HTMLSelectElement;
    expect([...picker.options].map((option) => option.text)).toEqual([
      "On this computer (free)",
      "Gemini Live · My Gemini (your key)",
    ]);
    picker.value = "own-1";
    picker.dispatchEvent(new Event("change", { bubbles: true }));
    // A provider's model needs no local voice download: Start is offered at once.
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalledWith("maya", expect.any(String)));
    const sessionId = (live.authorize.mock.calls[0] as unknown as [string, string])[1];
    expect(live.realtimeStart).toHaveBeenCalledWith("own-1", "Maya");
    expect(live.realtimeAudio).toHaveBeenCalledWith("MIC");
    emit({ type: "audio", pcm16: "SPEECH", rate: 24_000 });
    expect(audio.played).toEqual(["SPEECH"]);
    emit({ type: "transcript", role: "model", text: "Excel is open.", final: false });
    expect(await screen.findByText("Excel is open.")).toBeInTheDocument();
    emit({ type: "transcript", role: "owner", text: "Stop", final: true });
    await waitFor(() => expect(onStopTask).toHaveBeenCalled());
    expect(audio.interrupts).toBeGreaterThan(0);
    // A spoken "yes" carries this session's name and when it was said; with several requests
    // waiting it decides nothing and asks the owner to tap.
    emit({ type: "transcript", role: "owner", text: "Yes", final: true });
    await waitFor(() =>
      expect(live.decideByVoice).toHaveBeenCalledWith({
        sessionId,
        approve: true,
        heardAt: expect.any(Number),
      }),
    );
    expect(await screen.findByText("Several requests wait: tap one.")).toBeInTheDocument();
    // Talked over: the cut-off turn ends; the owner's phrase settles back to working/listening and
    // the model's next words start a fresh line instead of joining the cut-off one.
    emit({ type: "interrupted" });
    expect(await screen.findByText("Hearing you")).toBeInTheDocument();
    emit({ type: "transcript", role: "owner", text: "Never mind", final: true });
    expect(await screen.findByText("Working on it")).toBeInTheDocument();
    emit({ type: "transcript", role: "model", text: "Sure.", final: false });
    expect(await screen.findByText("Sure.")).toBeInTheDocument();
    expect(screen.queryByText(/Excel is open\.Sure\./)).toBeNull();
    emit({ type: "task", task: "Sort the sheet by Q2" });
    await waitFor(() => expect(onSend).toHaveBeenCalledWith("Sort the sheet by Q2", ["frame-1"]));
    expect(live.attachScreen).toHaveBeenCalledWith(true);
  });
});

describe("Hands-on Live: a handed-over task reports its own result", () => {
  it("never passes an older reply back to the model as the task's result", async () => {
    const { createSignal } = await import("solid-js");
    let emit: (event: import("../../../shared/ipc").LiveRealtimeEvent) => void = () => undefined;
    const live = {
      start: vi.fn(async () => ({})),
      stop: vi.fn(async () => ({})),
      authorize: vi.fn(async () => ({ allowed: true, reason: "" })),
      decideByVoice: vi.fn(async () => ({ decided: false, reason: "none" })),
      attachScreen: vi.fn(async () => []),
      realtimeOptions: vi.fn(async () => [
        { connectionId: "own-1", provider: "openai", name: "Mine" },
      ]),
      realtimeStart: vi.fn(async () => ({ inputRate: 24_000 })),
      realtimeAudio: vi.fn(async () => undefined),
      realtimeText: vi.fn(async (_text: string) => undefined),
      realtimeStop: vi.fn(async () => undefined),
      onRealtimeEvent: vi.fn((listener: typeof emit) => {
        emit = listener;
        return () => undefined;
      }),
    };
    window.sahkarmi = {
      ...window.sahkarmi,
      live,
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
      },
    } as unknown as typeof window.sahkarmi;
    const [busy, setBusy] = createSignal(false);
    const [reply, setReply] = createSignal<{ id: string; body: string } | null>({
      id: "old",
      body: "An earlier answer",
    });
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={() => undefined}
        busy={busy()}
        latestReply={reply()}
        onSend={async () => true}
        onClose={() => undefined}
      />
    ));
    const picker = (await screen.findByLabelText("AI")) as HTMLSelectElement;
    picker.value = "own-1";
    picker.dispatchEvent(new Event("change", { bubbles: true }));
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalled());
    emit({ type: "task", task: "Reply with READY" });
    // The coworker starts, then finishes; until its new reply lands, the old one is not reported.
    setBusy(true);
    setBusy(false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(live.realtimeText).not.toHaveBeenCalled();
    setReply({ id: "new", body: "READY" });
    await waitFor(() => expect(live.realtimeText).toHaveBeenCalledTimes(1));
    expect(live.realtimeText.mock.calls[0]?.[0]).toContain("READY");
    expect(live.realtimeText.mock.calls[0]?.[0]).not.toContain("An earlier answer");
  });
});

describe("Hands-on Live: Stop while it is still starting", () => {
  it("never turns back on: the waiting start opens nothing and asks for no approval", async () => {
    let finishStart: () => void = () => undefined;
    let command: (input: { id: string; type: string }) => void = () => undefined;
    const live = {
      start: vi.fn(
        () =>
          new Promise<object>((resolve) => {
            finishStart = () => resolve({});
          }),
      ),
      stop: vi.fn(async () => ({})),
      authorize: vi.fn(async () => ({ allowed: true, reason: "" })),
      realtimeOptions: vi.fn(async () => [
        { connectionId: "own-1", provider: "gemini", name: "My Gemini" },
      ]),
      realtimeStart: vi.fn(async () => ({ inputRate: 16_000 })),
      realtimeAudio: vi.fn(async () => undefined),
      realtimeStop: vi.fn(async () => undefined),
      onRealtimeEvent: vi.fn(() => () => undefined),
      onCommand: vi.fn((listener: typeof command) => {
        command = listener;
        return () => undefined;
      }),
      report: vi.fn(async () => undefined),
    };
    window.sahkarmi = {
      ...window.sahkarmi,
      live,
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
      },
    } as unknown as typeof window.sahkarmi;
    const [busy, setBusy] = createSignal(false);
    const stopTask = vi.fn();
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={stopTask}
        busy={busy()}
        latestReply={null}
        onSend={vi.fn(async () => true)}
        onClose={() => undefined}
      />
    ));
    const picker = (await screen.findByLabelText("AI")) as HTMLSelectElement;
    picker.value = "own-1";
    picker.dispatchEvent(new Event("change", { bubbles: true }));
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.start).toHaveBeenCalled());
    // Stop arrives (shortcut, panel or chat) while the main process is still starting Live.
    command({ id: "c1", type: "end" });
    await waitFor(() => expect(live.stop).toHaveBeenCalledTimes(1));
    finishStart();
    await waitFor(() => expect(live.stop).toHaveBeenCalledTimes(2));
    expect(live.realtimeStart).not.toHaveBeenCalled();
    expect(live.authorize).not.toHaveBeenCalled();
    // The design's ended card: what was released, and Restart.
    expect(screen.getByText("Session ended")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restart" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop task" })).toBeNull();

    // The talk ended but the task runs on: the card says so, as the chat's header does.
    setBusy(true);
    expect(screen.queryByText("Session ended")).toBeNull();
    expect(screen.queryByText("Stopped")).toBeNull();
    expect(screen.getByText("Talk ended. The task is still running.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop task" }));
    expect(stopTask).toHaveBeenCalledTimes(1);
  });
});

const appVoice = vi.hoisted(() => ({
  runAppCommand: vi.fn(async () => ({ done: true, line: "Opened Settings" })),
}));
vi.mock("../app-voice", () => ({
  spokenPlace: async (said: string) =>
    said.trim().toLowerCase() === "open settings"
      ? { id: "nav:settings", place: "settings" }
      : said.trim().toLowerCase() === "show approvals"
        ? { id: "go:approvals", place: "approvals" }
        : null,
  runAppCommand: appVoice.runAppCommand,
}));
const dictation = vi.hoisted(() => ({
  onText: (_text: string, _endedAt?: number) => undefined as unknown,
}));
vi.mock("../local-dictation", () => ({
  warmDictation: () => undefined,
  LocalDictation: class {
    constructor(callbacks: { onText: (text: string, endedAt?: number) => unknown }) {
      dictation.onText = callbacks.onText;
    }
    async start() {}
    stop() {}
    pause() {}
    resume() {}
    cancel() {}
  },
}));

describe("Call on this computer: the first-Call card and ask-when-unsure", () => {
  it("shows three things to say until the first phrase, then asks Sahkarmi or the app in front", async () => {
    localStorage.removeItem("sahkarmi.callTried");
    const live = {
      start: vi.fn(async () => ({})),
      stop: vi.fn(async () => ({})),
      authorize: vi.fn(async () => ({ allowed: true, reason: "" })),
      decideByVoice: vi.fn(async () => ({ decided: false, reason: "none" })),
      attachScreen: vi.fn(async () => []),
      realtimeOptions: vi.fn(async () => []),
      onRealtimeEvent: vi.fn(() => () => undefined),
      frontControl: vi.fn(async () => ({ app: "Excel", found: true })),
      instant: vi.fn(async () => ({ done: true, reason: "" })),
    };
    window.sahkarmi = {
      ...window.sahkarmi,
      live,
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
      },
    } as unknown as typeof window.sahkarmi;
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={() => undefined}
        busy={false}
        latestReply={null}
        onSend={async () => true}
        onClose={() => undefined}
      />
    ));
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalled());
    const sessionId = (live.authorize.mock.calls[0] as unknown as [string, string])[1];
    expect(await screen.findByText("Try saying")).toBeInTheDocument();
    // A window 800 px tall or less (jsdom: 768): one line with the first phrase and More.
    expect(screen.getByText("“Open Approvals”")).toBeInTheDocument();
    expect(screen.queryByText("“Click on Save”")).toBeNull();
    screen.getByRole("button", { name: "More" }).click();
    expect(await screen.findByText("“Click on Save”")).toBeInTheDocument();

    await dictation.onText("Open Settings");
    expect(await screen.findByText("Open “Settings” in Sahkarmi or in Excel?")).toBeInTheDocument();
    expect(live.frontControl).toHaveBeenCalledWith(sessionId, "settings");
    expect(appVoice.runAppCommand).not.toHaveBeenCalled();
    expect(screen.queryByText("Try saying")).toBeNull();
    expect(localStorage.getItem("sahkarmi.callTried")).toBe("1");

    // Spoken answer: the app's name clicks there, through the usual desktop checks.
    await dictation.onText("in Excel");
    await waitFor(() =>
      expect(live.instant).toHaveBeenCalledWith(sessionId, { kind: "click", name: "settings" }),
    );
    expect(appVoice.runAppCommand).not.toHaveBeenCalled();

    // Button answer: Sahkarmi's own place opens by command; nothing is clicked.
    await dictation.onText("Open Settings");
    (await screen.findByRole("button", { name: "In Sahkarmi" })).click();
    await waitFor(() => expect(appVoice.runAppCommand).toHaveBeenCalledTimes(1));
    expect((appVoice.runAppCommand.mock.calls[0] as unknown[])[0]).toBe("nav:settings");
    expect(live.instant).toHaveBeenCalledTimes(1);
  });

  function startCall(props: {
    secureWaiting?: boolean;
    onSend: (text: string, ids: string[]) => Promise<boolean>;
    team?: Array<{ id: string; name: string; role?: string }>;
    onGiveWork?: (botId: string, text: string) => Promise<boolean>;
    onStopCoworker?: (botId: string) => Promise<boolean>;
    chosen?: boolean;
    autostart?: number;
  }) {
    localStorage.setItem("sahkarmi.callTried", "1");
    const live = {
      start: vi.fn(async () => ({})),
      stop: vi.fn(async () => ({})),
      authorize: vi.fn(async () => ({ allowed: true, reason: "" })),
      decideByVoice: vi.fn(async () => ({ decided: false, reason: "none" })),
      attachScreen: vi.fn(async () => []),
      realtimeOptions: vi.fn(async () => []),
      onRealtimeEvent: vi.fn(() => () => undefined),
      frontControl: vi.fn(async () => ({ app: "Excel", found: false })),
      instant: vi.fn(async () => ({ done: false, reason: "" })),
    };
    window.sahkarmi = {
      ...window.sahkarmi,
      live,
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
      },
    } as unknown as typeof window.sahkarmi;
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={() => undefined}
        busy={false}
        latestReply={null}
        onSend={(text, ids) => props.onSend(text, ids)}
        onClose={() => undefined}
        secureWaiting={props.secureWaiting}
        team={props.team}
        onGiveWork={props.onGiveWork}
        onStopCoworker={props.onStopCoworker}
        chosen={props.chosen}
        autostart={props.autostart}
      />
    ));
    return live;
  }

  it("never makes a task of a two-word scrap: it asks, and joins it to what follows", async () => {
    const onSend = vi.fn(async (_text: string, _ids: string[]) => true);
    const live = startCall({ onSend });
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalled());
    await dictation.onText("Now login");
    expect(await screen.findByText("Did you mean: “Now login”?")).toBeInTheDocument();
    expect(onSend).not.toHaveBeenCalled();
    await dictation.onText("with the shop mail please");
    await waitFor(() =>
      expect(onSend).toHaveBeenCalledWith("Now login with the shop mail please", expect.anything()),
    );
    expect(screen.queryByText(/Did you mean/)).toBeNull();
  });

  it("gives work to a coworker by name, stops another's task, and asks when two names fit (B0)", async () => {
    const onSend = vi.fn(async (_text: string, _ids: string[]) => true);
    const onGiveWork = vi.fn(async (_botId: string, _text: string) => true);
    const onStopCoworker = vi.fn(async (_botId: string) => true);
    const live = startCall({
      onSend,
      onGiveWork,
      onStopCoworker,
      team: [
        { id: "asha", name: "Asha", role: "Support" },
        { id: "priya-s", name: "Priya", role: "Sales" },
        { id: "priya-a", name: "Priya Roy", role: "Accounts" },
      ],
    });
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalled());

    await dictation.onText("Tell Asha to send the bill to Mehta");
    await waitFor(() => expect(onGiveWork).toHaveBeenCalledWith("asha", "send the bill to Mehta"));
    expect(await screen.findByText(/Sent to Asha/)).toBeInTheDocument();

    await dictation.onText("আশার কাজ বন্ধ করো");
    await waitFor(() => expect(onStopCoworker).toHaveBeenCalledWith("asha"));
    expect(await screen.findByText(/Stopped Asha's task/)).toBeInTheDocument();
    // F16: a stop that did not go through is not told as one that did.
    onStopCoworker.mockRejectedValueOnce(new Error("no answer"));
    await dictation.onText("আশার কাজ বন্ধ করো");
    expect(await screen.findByText(/Asha's task was not stopped/)).toBeInTheDocument();

    await dictation.onText("Priya ko bolo quote bhejo");
    expect(
      await screen.findByText(/Which one: Priya \(Sales\) \/ Priya Roy \(Accounts\)/),
    ).toBeInTheDocument();
    expect(onGiveWork).toHaveBeenCalledTimes(1);
    // None of these went to this chat's own coworker.
    expect(onSend).not.toHaveBeenCalled();
  });

  it("“Show approvals” also says who asks and for what, and decides nothing (B0)", async () => {
    const live = startCall({ onSend: vi.fn(async () => true), team: [{ id: "r", name: "Riya" }] });
    const decide = vi.fn();
    const list = vi.fn(async () => [
      { id: "1", botId: "r", title: "Send the March invoice", status: "pending" },
    ]);
    window.sahkarmi = {
      ...window.sahkarmi,
      approvals: { list, decide },
    } as unknown as typeof window.sahkarmi;
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalled());
    await dictation.onText("Show approvals");
    expect(await screen.findByText(/Riya: Send the March invoice\./)).toBeInTheDocument();
    list.mockResolvedValueOnce([]);
    await dictation.onText("Show approvals");
    expect(await screen.findByText(/nothing is waiting for an answer/)).toBeInTheDocument();
    expect(decide).not.toHaveBeenCalled();
    expect(live.decideByVoice).not.toHaveBeenCalled();
  });

  it("uses, shows and sends nothing it hears while a sign-in field waits", async () => {
    const onSend = vi.fn(async (_text: string, _ids: string[]) => true);
    const live = startCall({ onSend, secureWaiting: true });
    (await screen.findByRole("button", { name: "Start Open Dive" })).click();
    await waitFor(() => expect(live.authorize).toHaveBeenCalled());
    expect(
      await screen.findByText("Type it here. Voice is not used for this field."),
    ).toBeInTheDocument();
    await dictation.onText("my address is owner at example dot com and the password is secret");
    expect(onSend).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain("example dot com");
    expect(document.body.textContent).not.toContain("secret");
  });

  it("asks nothing for the app's own commands when no coworker is chosen, and once for the PC (B0)", async () => {
    const onSend = vi.fn(async () => true);
    appVoice.runAppCommand.mockClear();
    const live = startCall({ onSend, chosen: false, autostart: 1 });
    // One press opened it: it listens by itself.
    await waitFor(() => expect(live.authorize).toHaveBeenCalledTimes(1));
    expect((live.authorize.mock.calls[0] as unknown[])[0]).toBe("");
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    await dictation.onText("open settings");
    await waitFor(() => expect(appVoice.runAppCommand).toHaveBeenCalledTimes(1));
    expect(live.authorize).toHaveBeenCalledTimes(1);
    await dictation.onText("sort this sheet by date please");
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    await dictation.onText("and make the header row bold");
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));
    expect(live.authorize).toHaveBeenCalledTimes(2);
    expect((live.authorize.mock.calls[1] as unknown[])[0]).toBe("maya");
  });
});

describe("Call: the answer reaches the person", () => {
  it("shows and reads the answer while the job goes on, and says when no voice speaks the language", async () => {
    localStorage.setItem("sahkarmi.callTried", "1");
    const speak = vi.fn(async () => null);
    window.sahkarmi = {
      ...window.sahkarmi,
      live: {
        start: vi.fn(async () => ({})),
        stop: vi.fn(async () => ({})),
        authorize: vi.fn(async () => ({ allowed: true, reason: "" })),
        attachScreen: vi.fn(async () => []),
        realtimeOptions: vi.fn(async () => []),
        onRealtimeEvent: vi.fn(() => () => undefined),
        frontControl: vi.fn(async () => ({ app: "", found: false })),
        instant: vi.fn(async () => ({ done: false, reason: "" })),
      },
      voice: {
        ...window.sahkarmi?.voice,
        getState: vi.fn(async () => STATE),
        onEvent: vi.fn(() => () => undefined),
        speak,
      },
    } as unknown as typeof window.sahkarmi;
    const [answer, setAnswer] = createSignal<{ id: string; body: string; whole: boolean } | null>({
      id: "old",
      body: "An earlier word",
      whole: true,
    });
    const onSend = vi.fn(async () => true);
    render(() => (
      <HandsOnLive
        botId="maya"
        botName="Maya"
        onStopTask={() => undefined}
        busy={true}
        latestReply={null}
        answer={answer()}
        onSend={onSend}
        onClose={() => undefined}
        autostart={1}
      />
    ));
    await screen.findByRole("button", { name: "End" });
    // Replies are to be spoken and nothing here speaks: it is said, not left silent.
    expect(await screen.findByText(/No spoken voice for|Download the spoken voice/)).toBeVisible();
    await dictation.onText("how far are you with the report");
    await waitFor(() => expect(onSend).toHaveBeenCalled());
    expect(screen.queryByText("An earlier word")).toBeNull();
    setAnswer({ id: "new", body: "Half", whole: false });
    expect(await screen.findByText("Half")).toBeVisible();
    expect(speak).not.toHaveBeenCalled();
    setAnswer({ id: "new", body: "Half of them are up.", whole: true });
    expect(await screen.findByText("Half of them are up.")).toBeVisible();
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
    expect(speak).toHaveBeenCalledWith("Half of them are up.", expect.anything(), false);
  });
});
