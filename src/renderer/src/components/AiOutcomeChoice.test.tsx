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
