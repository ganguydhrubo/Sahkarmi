import { describe, expect, it } from "vitest";
import {
  RECOVERY_PAGE_URL,
  RELOAD_AFTER_CRASH_URL,
  RESTART_AFTER_CRASH_URL,
  recoveryAction,
  safeRendererUrl,
  WindowCrashRecovery,
} from "./window-crash-recovery";

const rendererUrl = "sahkarmi-app://app/index.html";

describe("window crash recovery", () => {
  it("preserves the screen once, then opens Home and finally shows recovery", () => {
    const loaded: string[] = [];
    const window = {
      isDestroyed: () => false,
      loadURL: async (url: string) => {
        loaded.push(url);
      },
    };
    const guard = new WindowCrashRecovery(window, rendererUrl, () => 100);
    for (let count = 0; count < 4; count++) guard.stopped();
    expect(loaded).toEqual([
      rendererUrl,
      safeRendererUrl(rendererUrl),
      safeRendererUrl(rendererUrl),
      RECOVERY_PAGE_URL,
    ]);
  });

  it("forgets stops older than five minutes", () => {
    const loaded: string[] = [];
    let now = 100;
    const guard = new WindowCrashRecovery(
      {
        isDestroyed: () => false,
        loadURL: async (url: string) => {
          loaded.push(url);
        },
      },
      rendererUrl,
      () => now,
    );
    guard.stopped();
    now += 5 * 60_000 + 1;
    guard.stopped();
    expect(loaded).toEqual([rendererUrl, rendererUrl]);
  });

  it("does not load into a destroyed window", () => {
    const loaded: string[] = [];
    const guard = new WindowCrashRecovery(
      {
        isDestroyed: () => true,
        loadURL: async (url: string) => {
          loaded.push(url);
        },
      },
      rendererUrl,
    );
    guard.stopped();
    guard.retry();
    void guard.showRecovery();
    expect(loaded).toEqual([]);
  });

  it("retry clears the stop count and opens Home", () => {
    const loaded: string[] = [];
    const guard = new WindowCrashRecovery(
      {
        isDestroyed: () => false,
        loadURL: async (url: string) => {
          loaded.push(url);
        },
      },
      rendererUrl,
      () => 100,
    );
    for (let count = 0; count < 4; count++) guard.stopped();
    guard.retry();
    guard.stopped();
    expect(loaded.slice(-2)).toEqual([safeRendererUrl(rendererUrl), rendererUrl]);
  });

  it("shows recovery when a reload fails", async () => {
    const loaded: string[] = [];
    const guard = new WindowCrashRecovery(
      {
        isDestroyed: () => false,
        loadURL: async (url: string) => {
          loaded.push(url);
          if (url !== RECOVERY_PAGE_URL) throw new Error("load failed");
        },
      },
      rendererUrl,
    );
    guard.stopped();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(loaded.at(-1)).toBe(RECOVERY_PAGE_URL);
  });

  it("accepts its own two links only while showing the recovery page", () => {
    const html = decodeURIComponent(RECOVERY_PAGE_URL.split(",")[1] ?? "");
    expect(html).toContain(`href="${RELOAD_AFTER_CRASH_URL}"`);
    expect(html).toContain(`href="${RESTART_AFTER_CRASH_URL}"`);
    expect(recoveryAction(RECOVERY_PAGE_URL, RELOAD_AFTER_CRASH_URL, RECOVERY_PAGE_URL)).toBe(
      "reload",
    );
    expect(recoveryAction(RECOVERY_PAGE_URL, RESTART_AFTER_CRASH_URL, RECOVERY_PAGE_URL)).toBe(
      "restart",
    );
    expect(recoveryAction(rendererUrl, RESTART_AFTER_CRASH_URL, RECOVERY_PAGE_URL)).toBeNull();
  });
});
