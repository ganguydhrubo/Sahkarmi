import { getConfig, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";

const AGENT_IDS = [
  "cursor",
  "copilot",
  "kimi",
  "cline",
  "qwen",
  "grok",
  "droid",
  "qoder",
  "goose",
  "vibe",
  "kiro",
  "openmodel",
];

describe("vitest setup", () => {
  it("adds the jest-dom matchers to expect", () => {
    document.body.innerHTML = '<p class="note" data-x="1">Hello</p>';
    const note = document.querySelector("p");
    expect(note).toBeInTheDocument();
    expect(note).toHaveClass("note");
    expect(note).toHaveAttribute("data-x", "1");
    expect(note).toHaveTextContent("Hello");
    document.body.innerHTML = "";
  });

  it("provides an inert ResizeObserver", () => {
    const callback = vi.fn();
    const observer = new ResizeObserver(callback);
    const element = document.createElement("div");
    expect(observer.observe(element)).toBeUndefined();
    expect(observer.unobserve(element)).toBeUndefined();
    expect(observer.disconnect()).toBeUndefined();
    expect(callback).not.toHaveBeenCalled();
  });

  it("points every external agent path at a placeholder so none is started", () => {
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process
      ?.env;
    expect(env).toBeDefined();
    for (const id of AGENT_IDS) {
      expect(env?.[`SAHKARMI_${id.toUpperCase()}_PATH`]).toBe("<not-installed-in-tests>");
    }
  });

  it("lets async queries wait up to 15 seconds", () => {
    expect(getConfig().asyncUtilTimeout).toBe(15_000);
  });

  it("renders something for the cleanup check", () => {
    render(() => <span>left behind?</span>);
    expect(screen.getByText("left behind?")).toBeInTheDocument();
  });

  it("unmounts what the previous test rendered", () => {
    expect(screen.queryByText("left behind?")).toBeNull();
  });
});
