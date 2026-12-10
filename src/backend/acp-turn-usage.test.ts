import { describe, expect, it } from "vitest";
import { acpTurnTokens, ownAiProviderOf } from "./acp-turn-usage";

describe("ACP turn usage", () => {
  it("reads the token counts OpenCode puts in its session/prompt answer", () => {
    expect(
      acpTurnTokens({
        stopReason: "end_turn",
        usage: { inputTokens: 1200, outputTokens: 80, totalTokens: 1310, thoughtTokens: 30 },
      }),
    ).toEqual({ total: 1310, input: 1200, output: 80 });
  });

  it("invents nothing when the agent sends no usage or a broken one", () => {
    expect(acpTurnTokens({ stopReason: "end_turn" })).toBeNull();
    expect(acpTurnTokens({ usage: { inputTokens: 5 } })).toBeNull();
    expect(acpTurnTokens({ usage: { totalTokens: -1 } })).toBeNull();
    expect(acpTurnTokens({ usage: { totalTokens: Number.NaN } })).toBeNull();
    expect(acpTurnTokens(null)).toBeNull();
    expect(acpTurnTokens({ usage: { totalTokens: 7 } })).toEqual({
      total: 7,
      input: null,
      output: null,
    });
  });

  it("knows which own AI a model belongs to", () => {
    expect(ownAiProviderOf("opencode:sahkarmi-ab12cd34/llama-3.3-70b")).toBe("sahkarmi-ab12cd34");
    expect(ownAiProviderOf("opencode:opencode/big-pickle")).toBeNull();
    expect(ownAiProviderOf("opencode-free")).toBeNull();
    expect(ownAiProviderOf("grok:default")).toBeNull();
    expect(ownAiProviderOf(undefined)).toBeNull();
  });
});
