import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";

describe("choiceFacts", () => {
  it("names the usual answer time and the limit left, only when known", async () => {
    const { choiceFacts } = await import("./AiOutcomeChoice");
    const performance = {
      since: null,
      totalTurns: 5,
      byCoworker: [],
      byModel: [
        {
          key: "opencode-free",
          turns: 5,
          completed: 5,
          failed: 0,
          medianDurationMs: 12_400,
          averageTools: 1,
        },
      ],
      recent: [],
    };
    expect(choiceFacts("opencode-free", performance, null)).toBe("usually 12 s");
    expect(choiceFacts(null, performance, null)).toBe("");
    expect(choiceFacts("opencode-free", { ...performance, byModel: [] }, null)).toBe("");
  });
});

it("names the exact AI when none of the three choices is on (R2 item 7)", async () => {
  const { AiOutcomeChoice } = await import("./AiOutcomeChoice");
  window.sahkarmi = {} as never;
  render(() => (
    <AiOutcomeChoice
      value={"some-model" as never}
      modelOptions={[{ id: "some-model", name: "Some Model 5" } as never]}
      agentStatus={{ providers: [] } as never}
      onChange={() => undefined}
    />
  ));
  expect(screen.getByRole("button", { name: /Some Model 5/ }).textContent).toContain(
    "Some Model 5",
  );
});

it("never repeats the name the picker beside it shows, and still names one of the three choices", async () => {
  const { AiOutcomeChoice } = await import("./AiOutcomeChoice");
  const { ProviderModelPicker } = await import("./ProviderModelPicker");
  const { outcomeModels } = await import("../outcome-models");
  window.sahkarmi = {} as never;
  const options = [
    { id: "some-model", name: "Some Model 5" },
    { id: "opencode-free", name: "Free model" },
  ] as never;
  const agentStatus = { providers: [{ id: "opencode", state: "available" }] } as never;
  const row = (value: string) =>
    render(() => (
      <>
        <AiOutcomeChoice
          value={value as never}
          modelOptions={options}
          agentStatus={agentStatus}
          nameBeside
          onChange={() => undefined}
        />
        <div data-testid="picker">
          <ProviderModelPicker
            value={value as never}
            modelOptions={options}
            agentStatus={agentStatus}
            onChange={() => undefined}
          />
        </div>
      </>
    ));
  const exact = row("some-model");
  const chip = screen.getByRole("button", { name: "How should it work?: Your pick" });
  expect(chip.textContent).toBe("Your pick▾");
  expect(screen.getByTestId("picker").textContent).toContain("Some Model 5");
  expect(chip.textContent).not.toContain("Some Model 5");
  exact.unmount();

  const free = outcomeModels(["opencode"], options).free;
  expect(free).not.toBeNull();
  row(free as string);
  expect(screen.getByRole("button", { name: "How should it work?: Free" })).toBeInTheDocument();
});
