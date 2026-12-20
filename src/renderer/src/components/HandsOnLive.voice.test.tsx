import { render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { VoiceModelInfo, VoiceState } from "../../../shared/ipc";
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

function showOff(state: VoiceState) {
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

  it("says before the call when the voice on this computer cannot hear the app's language", async () => {
    setLanguage("bn");
    try {
      const view = showOff(voices("english-fast"));
      await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/শুধু/));
      expect(screen.getByRole("status")).toHaveTextContent(/বাংলা/);
      expect(screen.queryAllByRole("radio")).toHaveLength(0);
      view.unmount();
    } finally {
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
