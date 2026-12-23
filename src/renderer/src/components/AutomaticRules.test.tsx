import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AutomaticRule } from "../../../shared/automatic-rules";
import type { BotProfile } from "../data";
import AutomaticRules from "./AutomaticRules";
import { RULE_LANGUAGES, RULE_WORD_COUNT, rawRuleWords } from "./rule-words";

const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
let stored: AutomaticRule[];
let save: ReturnType<typeof vi.fn>;

beforeEach(() => {
  stored = [];
  save = vi.fn(async (rule: AutomaticRule) => {
    stored = [...stored.filter((item) => item.id !== rule.id), rule];
    return stored;
  });
  bridge.sahkarmi = {
    rules: {
      list: async () => stored,
      save,
      delete: vi.fn(async () => undefined),
    },
    routines: { pickFolder: async () => "C:\\inbox" },
  };
});
afterEach(() => {
  cleanup();
  bridge.sahkarmi = before;
});

const show = () =>
  render(() => (
    <AutomaticRules
      workspaceId="w1"
      bots={[{ id: "riya", name: "Riya", workspaceId: "w1" }] as BotProfile[]}
      routines={[]}
    />
  ));

describe("Automatic rules panel", () => {
  it("has every word in all 17 languages", () => {
    expect(RULE_LANGUAGES).toHaveLength(17);
    for (const code of RULE_LANGUAGES) {
      const words = rawRuleWords(code);
      expect(words.length, code).toBe(RULE_WORD_COUNT);
      expect(
        words.every((word) => word.trim()),
        code,
      ).toBe(true);
    }
  });

  it("adds a ready rule in two clicks", async () => {
    show();
    await fireEvent.click(
      await screen.findByRole("button", { name: "Check every message before it goes out" }),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0]).toMatchObject({
      workspaceId: "w1",
      botId: null,
      when: { kind: "before", action: "send" },
      act: { kind: "tell" },
      enabled: true,
    });
    expect(await screen.findByText("Before a message goes out → Tell the coworker")).toBeTruthy();
  });

  it("keeps only the answers that fit, and saves a command only once it was allowed", async () => {
    show();
    await fireEvent.click(await screen.findByRole("button", { name: "+ Add a rule" }));
    await fireEvent.input(screen.getByLabelText("Name"), { target: { value: "Totals" } });
    await fireEvent.change(screen.getByLabelText("When"), { target: { value: "file" } });
    const then = screen.getByLabelText("Then") as HTMLSelectElement;
    expect([...then.options].map((option) => option.value)).toEqual(["tell", "notify", "check"]);
    await fireEvent.click(screen.getByRole("button", { name: "Choose a folder" }));
    await screen.findByRole("button", { name: "C:\\inbox" });
    await fireEvent.change(then, { target: { value: "check" } });
    const command = screen.getByLabelText(/^Command/);
    await fireEvent.input(command, { target: { value: "node totals.js" } });
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    await fireEvent.click(screen.getByLabelText("I have read this command and allow it"));
    expect(button).toBeEnabled();
    // Another command is another question.
    await fireEvent.input(command, { target: { value: "node other.js" } });
    expect(button).toBeDisabled();
    await fireEvent.click(screen.getByLabelText("I have read this command and allow it"));
    await fireEvent.click(button);
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].act).toEqual({
      kind: "check",
      command: "node other.js",
      approved: "node other.js",
    });
  });
});
