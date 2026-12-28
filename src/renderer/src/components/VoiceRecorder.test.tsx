import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const world = vi.hoisted(() => ({
  installed: false,
  micError: null as null | string,
  calls: [] as string[],
  say: (_text: string) => undefined as unknown,
  busy: (_busy: boolean) => undefined as unknown,
  stopLocal: async () => undefined as unknown,
}));

vi.mock("../voice-recorder", async (original) => ({
  ...(await original<typeof import("../voice-recorder")>()),
  VoiceRecorderController: class {
    stream = null;
    async start() {
      world.calls.push("start");
      if (world.micError) throw Object.assign(new Error("no"), { name: world.micError });
    }
    pause = () => world.calls.push("pause");
    resume = () => world.calls.push("resume");
    dispose = () => world.calls.push("dispose");
    stop = async () => ({ blob: new Blob(["tone"], { type: "audio/ogg" }), durationMs: 2_000 });
  },
}));
vi.mock("../local-dictation", () => ({
  warmDictation: () => world.calls.push("warm"),
  LocalDictation: class {
    constructor(on: { onText: (text: string) => void; onBusy: (busy: boolean) => void }) {
      world.say = on.onText;
      world.busy = on.onBusy;
    }
    start = async () => undefined;
    pause = () => world.calls.push("local-pause");
    resume = () => world.calls.push("local-resume");
    cancel = () => world.calls.push("local-cancel");
    stop = () => world.stopLocal();
  },
}));
vi.mock("../voice-store", async () => {
  const { voiceModelForLanguage } = await import("../../../shared/voice-languages");
  const id = voiceModelForLanguage("en");
  return {
    cleanVoiceError: (error: unknown) => String(error),
    loadVoiceState: () => undefined,
    localDictationReady: () => world.installed,
    voiceState: () => ({
      engineInstalled: false,
      engineSizeBytes: 10 * 1_000_000,
      models: [
        {
          id,
          name: "English",
          type: "dictation",
          installed: world.installed,
          sizeBytes: 90 * 1_000_000,
          phase: null,
        },
      ],
      settings: { dictationModel: world.installed ? id : null, dictationLanguage: "en" },
    }),
  };
});
const installVoiceModel = vi.fn(async () => null as string | null);
vi.mock("../voice-download", () => ({ installVoiceModel }));

const { VoiceRecorder } = await import("./VoiceRecorder");

let setSettings: ReturnType<typeof vi.fn>;
let importData: ReturnType<typeof vi.fn>;
const onAttach = vi.fn();
const onError = vi.fn();
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const press = async (name: string | RegExp) => fireEvent.click(await button(name));

beforeEach(() => {
  world.micError = null;
  world.calls = [];
  world.stopLocal = async () => undefined;
  window.localStorage.setItem("sahkarmi.voice.spoken", "en");
  setSettings = vi.fn(async () => undefined);
  importData = vi.fn(async () => [{ id: "a1", name: "voice-note.ogg" }]);
  URL.createObjectURL = vi.fn(() => "blob:tone");
  URL.revokeObjectURL = vi.fn();
  Object.assign(window, { sahkarmi: { voice: { setSettings }, agent: { importData } } });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
  Reflect.deleteProperty(window, "sahkarmi");
});

function show(installed: boolean) {
  world.installed = installed;
  render(() => (
    <div class="composer">
      <textarea aria-label="Message" />
      <VoiceRecorder onAttach={onAttach} onError={onError} />
    </div>
  ));
}

/** Opens the older voice note, without the on-PC model. */
async function note() {
  await press("Record a voice note");
  await press("Record a voice note instead");
}

describe("the voice note", () => {
  beforeEach(() => show(false));

  it("offers the free model first; Download asks for that model and Cancel closes", async () => {
    await press("Record a voice note");
    // 90 MB model and 10 MB engine.
    await press(/^Download.*100 MB/);
    await waitFor(() => expect(installVoiceModel).toHaveBeenCalledOnce());
    expect(world.calls).not.toContain("start");
    await press("Cancel");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Record a voice note instead" })).toBeNull(),
    );
  });

  it("pauses, goes on, stops, takes typed words and is attached with them", async () => {
    await note();
    await press("Pause");
    expect(world.calls).toContain("pause");
    await press("Resume");
    expect(world.calls).toContain("resume");
    await press("Stop");
    const words = await screen.findByPlaceholderText("What should they do with this?");
    fireEvent.input(words, { target: { value: "Write this down" } });
    await press("Attach to message");
    await waitFor(() =>
      expect(onAttach).toHaveBeenCalledWith(
        [{ id: "a1", name: "voice-note.ogg" }],
        "Write this down",
      ),
    );
    const [file] = importData.mock.calls[0]?.[0] ?? [];
    expect(file.name).toMatch(/^voice-note-.*\.ogg$/);
    expect(file.bytes.length).toBe(4);
    expect(screen.queryByRole("button", { name: "Attach to message" })).toBeNull();
  });

  it("sends only the words, or throws the note away", async () => {
    await note();
    await press("Stop");
    fireEvent.input(await screen.findByPlaceholderText("What should they do with this?"), {
      target: { value: "Only words" },
    });
    await press("Use text only");
    expect(onAttach).toHaveBeenCalledWith([], "Only words");
    onAttach.mockClear();
    await note();
    await press("Stop");
    await press("Discard");
    expect(onAttach).not.toHaveBeenCalled();
    expect(importData).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Discard" })).toBeNull());
  });

  it("says why the microphone did not start, and Try again asks again", async () => {
    world.micError = "NotAllowedError";
    await note();
    // The microphone is allowed now: the note that was asked for starts, not the download offer.
    world.micError = null;
    await press("Try again");
    expect(await button("Stop")).toBeInTheDocument();
    expect(world.calls.filter((call) => call === "start")).toHaveLength(2);
  });
});

describe("speaking into the message box", () => {
  beforeEach(() => show(true));

  it("pauses, goes on, and Done puts the words in the message", async () => {
    await press("Record a voice note");
    await press("Pause");
    expect(world.calls).toContain("local-pause");
    await press("Resume");
    expect(world.calls).toContain("local-resume");
    world.say("Send the bill");
    // The last words arrive while Done is finishing.
    world.stopLocal = async () => world.say("to Riya");
    await press("Done");
    await waitFor(() => expect(onAttach).toHaveBeenCalledWith([], "Send the bill to Riya"));
    expect(onError).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText("Message")).toHaveFocus());
  });

  it("loads the voice engine at the press, and says when it is writing", async () => {
    await press("Record a voice note");
    // From cold the engine needs 5 to 9 seconds: it must not wait for the first phrase.
    expect(world.calls.indexOf("warm")).toBeGreaterThanOrEqual(0);
    expect(world.calls.indexOf("warm")).toBeLessThan(world.calls.indexOf("start"));
    await button("Pause");
    world.busy(true);
    expect(await screen.findByText("Writing what you said…")).toBeInTheDocument();
  });

  it("Done with nothing said tells so; Cancel keeps nothing", async () => {
    await press("Record a voice note");
    await press("Done");
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(onAttach).not.toHaveBeenCalled();
    await press("Record a voice note");
    world.say("Forget this");
    await press("Cancel");
    expect(world.calls).toContain("local-cancel");
    expect(onAttach).not.toHaveBeenCalled();
  });

  it("a refused microphone can be tried again from the message box", async () => {
    world.micError = "NotAllowedError";
    await press("Record a voice note");
    world.micError = null;
    await press("Try again");
    expect(await button("Pause")).toBeInTheDocument();
  });

  it("another spoken language that is not here yet is offered, and the choice is kept", async () => {
    await press("Record a voice note");
    fireEvent.change(await screen.findByLabelText("I will speak in"), { target: { value: "fr" } });
    await waitFor(() => expect(setSettings).toHaveBeenCalledWith({ dictationLanguage: "fr" }));
    expect(window.localStorage.getItem("sahkarmi.voice.spoken")).toBe("fr");
  });
});
