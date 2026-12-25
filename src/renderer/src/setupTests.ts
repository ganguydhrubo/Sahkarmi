import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@solidjs/testing-library";
import { afterEach } from "vitest";
import { switchOpenDive } from "../../shared/open-dive";

// Out of the app since 0.43; its code stays tested (open-dive-off.test.tsx tests the app without).
switchOpenDive(true);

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
  // The open screen kept for a crash reload (screen-restore.ts) must not carry into the next test.
  globalThis.sessionStorage?.clear();
});

configure({ asyncUtilTimeout: 15_000 });
