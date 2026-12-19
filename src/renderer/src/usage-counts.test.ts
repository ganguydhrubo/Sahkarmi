import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  countMoment,
  countPaneMode,
  countPreview,
  countScreenTime,
  countViewChange,
  countVoiceCommand,
} from "./usage-counts";

const note = vi.fn(async (_kind: string, _value: unknown) => undefined);
let saved: unknown;

beforeEach(() => {
  note.mockClear();
  saved = (window as unknown as { sahkarmi?: unknown }).sahkarmi;
  (window as unknown as { sahkarmi: unknown }).sahkarmi = { usageSignals: { note } };
  // A visit left open by an earlier test ends here, before counting starts.
  countScreenTime(null);
  note.mockClear();
});
afterEach(() => {
  (window as unknown as { sahkarmi: unknown }).sahkarmi = saved;
});

const sent = () => note.mock.calls.map(([kind, value]) => `${kind}:${String(value)}`);

describe("window usage counts", () => {
  it("a view change counts the view, its feature, and the time on the screen before", () => {
    countScreenTime(null, 0);
    countViewChange("schedules");
    countScreenTime("board", 1_000);
    countScreenTime("chat", 31_000);
    expect(sent()).toEqual([
      "count:view.schedules",
      "count:used.schedules",
      "count:time.board.10s-1m",
    ]);
  });

  it("the preview counts the file kind only, never the name", () => {
    countPreview("C:\\Users\\anita\\Salary 2026.xlsx");
    expect(sent()).toEqual(["count:preview.excel", "count:pane.preview"]);
    expect(JSON.stringify(note.mock.calls)).not.toContain("Salary");
  });

  it("free text in an id makes no count at all", () => {
    countVoiceCommand("open-board", "look", "done");
    countVoiceCommand("Pay Ramesh 5000", "critical", "asked");
    countMoment("new-year-2027", "clicked");
    countMoment("https://evil.example/", "shown");
    countViewChange("C:\\secret");
    expect(sent()).toEqual([
      "count:voice.open-board.look.done",
      "count:moment.new-year-2027.clicked",
    ]);
  });

  it("pane modes map to the five tabs; a closed pane counts nothing", () => {
    for (const mode of ["browser", "settings", "files", "schedule", "preview", "none", "x"]) {
      countPaneMode(mode);
    }
    expect(sent()).toEqual([
      "count:pane.browser",
      "count:pane.coworker",
      "count:pane.files",
      "count:pane.schedule",
      "count:pane.preview",
    ]);
  });

  it("never throws when the bridge is missing", () => {
    (window as unknown as { sahkarmi: unknown }).sahkarmi = undefined;
    expect(() => countViewChange("home")).not.toThrow();
  });
});
