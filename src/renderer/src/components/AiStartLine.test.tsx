import { render } from "solid-js/web";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentProviderStatus } from "../../../shared/ipc";
import { AiStartLine, readyInstead } from "./AiStartLine";

const row = (
  id: AgentProviderStatus["id"],
  state: AgentProviderStatus["state"],
  more: Partial<AgentProviderStatus> = {},
): AgentProviderStatus => ({ id, state, version: null, message: null, ...more });

describe("AiStartLine (A17)", () => {
  let host: HTMLDivElement;
  let dispose: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.append(host);
  });
  afterEach(() => {
    dispose?.();
    host.remove();
    vi.useRealTimers();
  });
  const show = (providers: AgentProviderStatus[], onAnswerWith = vi.fn()) => {
    dispose = render(
      () => (
        <AiStartLine
          waiting
          provider="claude"
          ownModel={false}
          providers={providers}
          nameOf={(id) => (id === "claude" ? "Claude" : "Codex")}
          onAnswerWith={onAnswerWith}
        />
      ),
      host,
    );
    return onAnswerWith;
  };

  it("says which AI starts and about how long, then that it signs in", () => {
    show([row("claude", "checking", { startingSince: Date.now(), usualStartMs: 20_000 })]);
    expect(host.textContent).toBe("Starting Claude… about 20 seconds");
    dispose();
    show([row("claude", "checking", { startStage: "sign-in" })]);
    expect(host.textContent).toBe("Claude is signing in…");
  });

  it("with no other AI ready it says so and opens the choice (C1)", () => {
    const onChoose = vi.fn();
    dispose = render(
      () => (
        <AiStartLine
          waiting
          provider="opencode"
          ownModel={false}
          providers={[row("opencode", "checking")]}
          nameOf={() => "Free AI"}
          onAnswerWith={vi.fn()}
          onChoose={onChoose}
        />
      ),
      host,
    );
    expect(host.querySelector("button")).toBeNull();
    vi.advanceTimersByTime(21_000);
    expect(host.textContent).toContain("You can connect another AI and go on.");
    host.querySelector("button")?.click();
    expect(onChoose).toHaveBeenCalledTimes(1);
  });

  it("offers a ready AI after 20 seconds, and moves nothing until it is pressed", () => {
    const answerWith = show([row("claude", "checking"), row("codex", "available")]);
    vi.advanceTimersByTime(19_000);
    expect(host.querySelector("button")).toBeNull();
    vi.advanceTimersByTime(2_000);
    expect(host.textContent).toContain("Claude is still starting.");
    expect(answerWith).not.toHaveBeenCalled();
    host.querySelector("button")?.click();
    expect(answerWith).toHaveBeenCalledWith("codex");
  });

  it("never offers an outside AI for one on this PC, nor a charged one for a free one", () => {
    const ready = [row("codex", "available"), row("claude", "available")];
    expect(readyInstead("openmodel", false, ready)).toBeNull();
    expect(readyInstead("codex", true, ready)).toBeNull();
    expect(readyInstead("opencode", false, ready)).toBeNull();
    expect(readyInstead("antigravity", false, [...ready, row("opencode", "available")])).toBe(
      "opencode",
    );
  });
});
