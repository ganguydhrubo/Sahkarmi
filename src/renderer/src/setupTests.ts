import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@solidjs/testing-library";
import { afterEach } from "vitest";

class InertResizeObserver implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

globalThis.ResizeObserver = InertResizeObserver;

// Keep tests away from coding agents installed on the developer's machine.
const EXTERNAL_AGENTS = [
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
const nodeProcess = (globalThis as { process?: { env: Record<string, string | undefined> } })
  .process;
if (nodeProcess) {
  for (const agent of EXTERNAL_AGENTS) {
    nodeProcess.env[`SAHKARMI_${agent.toUpperCase()}_PATH`] ??= "<not-installed-in-tests>";
  }
}

afterEach(() => {
  cleanup();
});

configure({ asyncUtilTimeout: 15_000 });
