import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BotProfile } from "../data";
import WhoFits from "./WhoFits";

const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
const bots = [
  { id: "asha", name: "Asha" },
  { id: "riya", name: "Riya" },
] as BotProfile[];
const answer = {
  chosenBotId: "riya",
  confidence: "high",
  record: { good: 9, total: 10 },
  wouldApply: true,
};
let forSteps: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  forSteps = vi.fn(async () => [
    {
      id: "task",
      found: { kind: "app", id: "slack", name: "Slack", why: "named", needsKey: false },
    },
  ]);
  bridge.sahkarmi = {
    intelligence: { recommend: vi.fn(async () => answer) },
    suggest: { forSteps },
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  bridge.sahkarmi = before;
});

function show(chosen: boolean) {
  const [botId, setBotId] = createSignal("asha");
  render(() => (
    <WhoFits
      text="Make the invoice and post it to Slack"
      bots={bots}
      botId={botId()}
      chosen={chosen}
      onPick={setBotId}
    />
  ));
  return botId;
}

describe("who should get this task", () => {
  it("fills in the one with the best record, says why, and names what is missing", async () => {
    const botId = show(false);
    await vi.advanceTimersByTimeAsync(1_200);
    expect(botId()).toBe("riya");
    expect(screen.getByText("9 of the last 10 jobs like this went well with Riya.")).toBeVisible();
    expect(screen.getByText("Slack")).toBeVisible();
    expect(forSteps.mock.lastCall?.[0].steps[0].botId).toBe("riya");
  });

  it("leaves a coworker the person picked", async () => {
    const botId = show(true);
    await vi.advanceTimersByTimeAsync(1_200);
    expect(botId()).toBe("asha");
    expect(screen.queryByText(/jobs like this/)).toBeNull();
  });
});
