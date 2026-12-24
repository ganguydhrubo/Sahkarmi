import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { VoiceModelInfo, VoiceState } from "../../../shared/ipc";
import { t } from "../i18n";
import { setSpokenLanguage } from "../live-voice";
import { setLanguage } from "../preferences";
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

// The voice store loads once per module and then follows the voice events: each test pushes its
// state through that event, as the main process would.
let push: (state: VoiceState) => void = () => undefined;
const voices = (installed: string | null): VoiceState => ({
  engineInstalled: true,
  engineSizeBytes: 1,
  settings: {
    dictationModel: installed ?? "",
    dictationLanguage: "",
    speakers: {},
    readAloud: false,
    speed: 1,
  },
  models: [
    model("english-fast", "dictation", ["en"], installed === "english-fast"),
    model("hinglish-swift", "dictation", ["hi-en"], false),
    model("indic-bn", "dictation", ["bn"], installed === "indic-bn"),
    model("whisper-turbo", "dictation", ["auto"], false),
  ],
});

function showOff(state: VoiceState, autostart?: number) {
  window.sahkarmi = {
    ...window.sahkarmi,
    voice: {
      ...window.sahkarmi?.voice,
      getState: vi.fn(async () => state),
      onEvent: vi.fn((listener: (next: VoiceState) => void) => {
        push = listener;
        return () => undefined;
      }),
    },
  } as unknown as typeof window.sahkarmi;
  const view = render(() => (
    <HandsOnLive
      botId="maya"
      botName="Maya"
      onStopTask={() => undefined}
      busy={false}
      latestReply={null}
      onSend={async () => true}
      onClose={() => undefined}
      autostart={autostart}
    />
  ));
  push(state);
  return view;
}

describe("Call: the voice that hears the person", () => {
  it("asks a first-time caller what they will speak: the app language's own voice, then English", async () => {
    setLanguage("bn");
    try {
      const view = showOff(voices(null));
      // No Hinglish and no many-language choice any more (owner's point 14).
      await waitFor(() => expect(screen.getAllByRole("radio")).toHaveLength(2));
      const radios = screen.getAllByRole("radio") as HTMLInputElement[];
      expect(radios[0]?.checked).toBe(true);
      expect(radios[0]?.closest("label")?.textContent).toContain("বাংলা");
      expect(screen.queryByRole("status")).toBeNull();
      view.unmount();
    } finally {
      setLanguage("en");
    }
  });

  it("asks once what the person speaks when the voice here does not hear the app's language", async () => {
    setLanguage("bn");
    setSpokenLanguage(null);
    try {
      const view = showOff(voices("english-fast"));
      // A question, not a warning: the app's language is only a guess (owner, 22 Dec).
      await waitFor(() => expect(screen.getAllByRole("radio")).toHaveLength(2));
      const radios = screen.getAllByRole("radio") as HTMLInputElement[];
      expect(radios.some((radio) => radio.checked)).toBe(false);
      const labels = radios.map((radio) => radio.closest("label")?.textContent ?? "");
      expect(labels[0]).toContain("ইংরেজি");
      expect(labels[1]).toContain("বাংলা");
      // Each size once (it read "175 MB (175 MB)").
      for (const label of labels) expect(label.match(/MB/g)).toHaveLength(1);
      expect(screen.queryByRole("status")).toBeNull();

      fireEvent.click(radios[0] as HTMLInputElement);
      await waitFor(() => expect(screen.queryAllByRole("radio")).toHaveLength(0));
      expect(window.localStorage.getItem("sahkarmi:spoken-language")).toBe("en");
      view.unmount();

      // Asked once: the next Call does not ask again.
      const again = showOff(voices("english-fast"));
      await waitFor(() => expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0));
      expect(screen.queryAllByRole("radio")).toHaveLength(0);
      again.unmount();
    } finally {
      setSpokenLanguage(null);
      setLanguage("en");
    }
  });

  it("says nothing when the voice hears the app's language", async () => {
    setLanguage("bn");
    try {
      const view = showOff(voices("indic-bn"));
      await waitFor(() => expect(screen.getAllByRole("combobox").length).toBeGreaterThan(0));
      expect(screen.queryByRole("status")).toBeNull();
      view.unmount();
    } finally {
      setLanguage("en");
    }
  });
});

describe("no microphone (A20)", () => {
  it.each([
    ["NotFoundError", "Requested device not found", "voiceNoMic"],
    ["NotAllowedError", "Permission denied", "voiceMicDenied"],
  ] as const)("says %s in the app's words, never the browser's", async (name, raw, key) => {
    setLanguage("en");
    const held = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    const getUserMedia = vi.fn(() => Promise.reject(new DOMException(raw, name)));
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    showOff(voices("english-fast"), 1);
    push(voices("english-fast"));
    expect((await screen.findByRole("alert")).textContent?.trim()).toBe(t(key));
    expect(getUserMedia).toHaveBeenCalled();
    expect(screen.queryByText(new RegExp(raw))).toBeNull();
    // It stays after the start gave up; "Session ended" does not take its place.
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.getByRole("alert")).toHaveTextContent(t(key));
    expect(screen.queryByText("Session ended")).toBeNull();
    if (held) Object.defineProperty(navigator, "mediaDevices", held);
    else Reflect.deleteProperty(navigator, "mediaDevices");
  });
});
