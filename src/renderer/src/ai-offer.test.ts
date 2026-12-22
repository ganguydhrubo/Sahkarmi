import { describe, expect, it } from "vitest";
import type { AgentProviderStatus } from "../../shared/ipc";
import { aiOfferFor, orderAfterChoice } from "./ai-offer";

const row = (id: string, state: string) =>
  ({ id, state, version: "1", message: null }) as unknown as AgentProviderStatus;

describe("C0: an AI to carry on when the free AI's limit is reached", () => {
  it("offers an AI that is installed and signed in first", () => {
    expect(
      aiOfferFor(
        [
          row("opencode", "available"),
          row("claude", "sign-in-required"),
          row("codex", "available"),
        ],
        "opencode",
      ),
    ).toEqual({ kind: "ready", provider: "codex" });
  });

  it("offers a sign-in when the AI is installed but signed out", () => {
    expect(
      aiOfferFor([row("opencode", "available"), row("claude", "sign-in-required")], "opencode"),
    ).toEqual({ kind: "sign-in", provider: "claude" });
  });

  it("offers nothing new when no AI program is on this PC, and never the same AI or the free one", () => {
    expect(
      aiOfferFor([row("opencode", "available"), row("codex", "not-installed")], "opencode"),
    ).toBeNull();
    expect(aiOfferFor([row("codex", "available")], "codex")).toBeNull();
    expect(aiOfferFor(undefined, "opencode")).toBeNull();
  });
});

describe("C0: the choice is remembered as the free AI's backup", () => {
  it("puts the chosen AI right after the free AI, or first, once", () => {
    expect(orderAfterChoice([], "codex")).toEqual(["codex"]);
    expect(orderAfterChoice(["claude"], "codex")).toEqual(["codex", "claude"]);
    expect(orderAfterChoice(["claude", "opencode", "antigravity"], "codex")).toEqual([
      "claude",
      "opencode",
      "codex",
      "antigravity",
    ]);
    expect(orderAfterChoice(["codex", "opencode"], "codex")).toEqual(["opencode", "codex"]);
  });
});
