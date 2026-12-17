import { render, screen, waitFor } from "@solidjs/testing-library";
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
    dictationModel: "fr",
    dictationLanguage: "",
    speakers: {},
    readAloud: false,
    speed: 1,
  },
  models: [
    model("zh", "dictation", ["zh"], false),
    model("bn", "dictation", ["bn"], false),
    model("fr", "dictation", ["fr"], true),
    model("many", "dictation", ["auto"], false),
    model("voice-en", "speech", ["en"], false),
  ],
};

describe("Hands-on Live panel", () => {
  it("lists every voice by language, downloaded first then alphabetical, and says when replies cannot be spoken", async () => {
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
    const labels = [...select.options].map((option) => option.text.split(" · ")[0]);
    expect(labels[0]).toBe("French");
    expect(labels.slice(1)).toEqual(
      [...labels.slice(1)].sort((a, b) => (a ?? "").localeCompare(b ?? "")),
    );
    // French is the voice language and has no spoken voice here: replies stay text, said plainly.
    await waitFor(() =>
      expect(screen.getByText(/No spoken voice for French yet/)).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Start Live" })).toBeInTheDocument();
  });
});
