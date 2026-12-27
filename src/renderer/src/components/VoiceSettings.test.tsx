import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { VoiceModelInfo, VoiceState } from "../../../shared/ipc";
import { t } from "../i18n";
import { VoiceSettings } from "./VoiceSettings";

const speakText = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../voice-store", async (load) => ({
  ...(await load<typeof import("../voice-store")>()),
  speakText,
}));

// Settings > Voice, with made-up voice packs: nothing is downloaded and nothing is played.

const model = (id: string, more: Partial<VoiceModelInfo> = {}): VoiceModelInfo => ({
  ...{ id, type: "dictation", group: "world", name: id, summary: "", licence: "MIT" },
  ...{ languages: ["en"], sizeBytes: 1_000_000, punctuates: true, speakers: [] },
  ...{ installed: false, phase: "idle", receivedBytes: 0, message: null },
  ...more,
});
let latest: VoiceState;
let tell: (state: VoiceState) => void = () => undefined;
const state = (models: VoiceModelInfo[], settings: object = {}): VoiceState => ({
  engineInstalled: true,
  engineSizeBytes: 1,
  settings: {
    ...{ dictationModel: null, dictationLanguage: "", speakers: {}, readAloud: false, speed: 1 },
    ...settings,
  } as VoiceState["settings"],
  models,
});
const api = {
  getState: vi.fn(async () => state([])),
  install: vi.fn(async (_id: string) => undefined),
  cancel: vi.fn(async (_id: string) => undefined),
  remove: vi.fn(async (_id: string) => undefined),
  setSettings: vi.fn(async (_patch: object) => latest),
  onEvent: (listener: (next: VoiceState) => void) => {
    tell = (next) => {
      latest = next;
      listener(next);
    };
    return () => undefined;
  },
};
beforeAll(() => {
  Object.defineProperty(window, "sahkarmi", {
    configurable: true,
    writable: true,
    value: { voice: api },
  });
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const open = async (models: VoiceModelInfo[], settings: object = {}) => {
  render(() => <VoiceSettings />);
  await waitFor(() => expect(api.onEvent).toBeDefined());
  await Promise.resolve();
  tell(state(models, settings));
};
const press = (name: string) =>
  fireEvent.click(screen.getAllByRole("button", { name })[0] as HTMLElement);

const kite = (more: Partial<VoiceModelInfo> = {}) =>
  model("kite", { type: "speech", group: "speech", name: "Kite voice", ...more });

it("downloads, and cancels a running download", async () => {
  await open([kite()]);
  press(t("voiceDownload"));
  await waitFor(() => expect(api.install).toHaveBeenCalledWith("kite"));
  tell(state([kite({ phase: "downloading", receivedBytes: 5 })]));
  press(t("cancel"));
  await waitFor(() => expect(api.cancel).toHaveBeenCalledWith("kite"));
});

it("a failed download is tried again, and says why it failed", async () => {
  await open([kite({ phase: "failed", message: "No internet" })]);
  expect(screen.getByRole("alert")).toHaveTextContent("No internet");
  press(t("voiceTryAgain"));
  await waitFor(() => expect(api.install).toHaveBeenCalledWith("kite"));
});

it("a voice is tried, its speaker chosen, and it is removed only after a yes", async () => {
  const speakers = [
    { id: 0, name: "One", languages: ["en"] },
    { id: 7, name: "Two", languages: ["en"] },
  ];
  await open([kite({ installed: true, speakers })]);
  press(t("voiceTry"));
  await waitFor(() => expect(speakText).toHaveBeenCalledWith("try-kite", expect.any(String)));
  const group = screen.getByRole("group", { name: t("voiceChooseVoice") });
  fireEvent.click(within(group).getByRole("button", { name: "Two" }));
  await waitFor(() => expect(api.setSettings).toHaveBeenCalledWith({ speakers: { en: 7 } }));
  const sure = vi.spyOn(window, "confirm").mockReturnValue(false);
  press(t("voiceRemove"));
  expect(api.remove).not.toHaveBeenCalled();
  sure.mockReturnValue(true);
  press(t("voiceRemove"));
  await waitFor(() => expect(api.remove).toHaveBeenCalledWith("kite"));
  sure.mockRestore();
});

it("reading replies aloud is switched on once a voice is here", async () => {
  await open([kite({ installed: true })]);
  fireEvent.click(screen.getByRole("switch", { name: t("voiceReadAloudToggle") }));
  await waitFor(() => expect(api.setSettings).toHaveBeenCalledWith({ readAloud: true }));
});

it("a model from an earlier version is used again, and its language chosen", async () => {
  const old = model("whisper-turbo", { installed: true, languages: ["auto"], name: "Turbo" });
  await open([old]);
  press(t("voiceUse"));
  await waitFor(() =>
    expect(api.setSettings).toHaveBeenCalledWith({ dictationModel: "whisper-turbo" }),
  );
  tell(state([old], { dictationModel: "whisper-turbo" }));
  fireEvent.change(screen.getByRole("combobox", { name: t("voiceWhisperLanguage") }), {
    target: { value: "hi" },
  });
  await waitFor(() =>
    expect(api.setSettings).toHaveBeenLastCalledWith({ dictationLanguage: "hi" }),
  );
});
