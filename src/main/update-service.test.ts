// @vitest-environment node

import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppUpdater, CancellationToken } from "electron-updater";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UpdateStatus } from "../shared/ipc";
import {
  cleanPendingUpdates,
  compareVersions,
  fileInstallAttemptStore,
  type InstallAttempt,
  isFileInUse,
  reasonOf,
  runningInstallerName,
  supportsInstalledUpdates,
  UpdateService,
} from "./update-service";

type Options = ConstructorParameters<typeof UpdateService>[1];

interface Stub extends EventEmitter {
  disableDifferentialDownload: boolean;
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  allowPrerelease: boolean;
  checkForUpdates: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
  downloadUpdate: ReturnType<typeof vi.fn<(token?: CancellationToken) => Promise<string[]>>>;
  quitAndInstall: ReturnType<typeof vi.fn<(silent?: boolean, forceRun?: boolean) => void>>;
}

function stubUpdater(): Stub {
  const emitter = new EventEmitter() as Stub;
  emitter.disableDifferentialDownload = false;
  emitter.autoDownload = true;
  emitter.autoInstallOnAppQuit = true;
  emitter.allowPrerelease = true;
  emitter.checkForUpdates = vi.fn(async () => null as unknown);
  emitter.downloadUpdate = vi.fn(async (_token?: CancellationToken) => [] as string[]);
  emitter.quitAndInstall = vi.fn();
  return emitter;
}

/** An updater that announces `version` on check and finishes a download at once. */
function offeringUpdater(version = "2.0.0", downloadedFile?: string): Stub {
  const stub = stubUpdater();
  stub.checkForUpdates.mockImplementation(async () => {
    stub.emit("update-available", { version });
    return null;
  });
  stub.downloadUpdate.mockImplementation(async () => {
    stub.emit("update-downloaded", { version, downloadedFile });
    return [];
  });
  return stub;
}

const live: UpdateService[] = [];

function serviceFor(stub: Stub, options: Partial<Options> = {}): UpdateService {
  const service = new UpdateService(stub as unknown as AppUpdater, {
    currentVersion: "1.0.0",
    enabled: true,
    beforeInstall: async () => undefined,
    ...options,
  });
  live.push(service);
  return service;
}

function attemptLog(initial: InstallAttempt | null = null) {
  const saved: (InstallAttempt | null)[] = [];
  let current = initial;
  return {
    saved,
    read: () => current,
    write: (next: InstallAttempt | null) => {
      current = next;
      saved.push(next);
    },
  };
}

function hangingDownload(stub: Stub): void {
  stub.downloadUpdate.mockImplementation(
    (token) =>
      new Promise<string[]>((_resolve, reject) => {
        token?.on("cancel", () => reject(new Error("cancelled")));
      }),
  );
}

// start() tidies the pending-updates folder under LOCALAPPDATA on Windows: every test points
// LOCALAPPDATA (and the home folder) at a throwaway folder so the real one is never touched.
const ENV_KEYS = ["LOCALAPPDATA", "HOME", "USERPROFILE"] as const;
const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
let sandbox = "";

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "sahkarmi-update-env-"));
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    process.env[key] = sandbox;
  }
});

afterEach(() => {
  for (const service of live.splice(0)) service.stop();
  vi.useRealTimers();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  rmSync(sandbox, { recursive: true, force: true });
});

describe("pending folder used by start()", () => {
  it.runIf(process.platform === "win32")(
    "cleans only the folder under the LOCALAPPDATA in effect, never the real one",
    async () => {
      expect(process.env.LOCALAPPDATA).toBe(sandbox);
      const pending = join(sandbox, "sahkarmi-updater", "pending");
      mkdirSync(pending, { recursive: true });
      writeFileSync(join(pending, "temp-x"), "half");
      writeFileSync(join(pending, "Sahkarmi-9.0.0-x64.exe"), "newer");
      serviceFor(stubUpdater(), { currentVersion: "1.0.0" }).start(false);
      await vi.waitFor(() => expect(existsSync(join(pending, "temp-x"))).toBe(false));
      expect(readdirSync(pending)).toEqual(["Sahkarmi-9.0.0-x64.exe"]);
    },
  );
});

describe("supportsInstalledUpdates", () => {
  it("is true only for Windows and macOS", () => {
    expect(supportsInstalledUpdates("win32")).toBe(true);
    expect(supportsInstalledUpdates("darwin")).toBe(true);
    for (const other of ["linux", "freebsd", "aix", "openbsd"] as const) {
      expect(supportsInstalledUpdates(other)).toBe(false);
    }
  });
});

describe("UpdateService initial state", () => {
  it("starts idle with empty fields when enabled, without touching the updater", () => {
    const stub = stubUpdater();
    const service = serviceFor(stub, { currentVersion: "3.4.5" });
    expect(service.getStatus()).toEqual({
      phase: "idle",
      currentVersion: "3.4.5",
      availableVersion: null,
      progress: null,
      checkedAt: null,
      message: null,
    });
    expect(stub.autoDownload).toBe(true);
    expect(stub.checkForUpdates).not.toHaveBeenCalled();
  });

  it("explains an unsupported build with the default or a given message", () => {
    expect(serviceFor(stubUpdater(), { enabled: false }).getStatus()).toMatchObject({
      phase: "unsupported",
      message: "Updates are available in installed desktop builds.",
    });
    expect(
      serviceFor(stubUpdater(), { enabled: false, unsupportedMessage: "Store copy." }).getStatus(),
    ).toMatchObject({ phase: "unsupported", message: "Store copy." });
  });

  it("hands out copies of its status", () => {
    const service = serviceFor(stubUpdater());
    const copy = service.getStatus();
    copy.phase = "error";
    expect(service.getStatus().phase).toBe("idle");
  });
});

describe("UpdateService.start", () => {
  it("takes over downloads and install-on-quit from the updater, once", () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    service.start(false);
    service.start(false);
    expect(stub.autoDownload).toBe(false);
    expect(stub.autoInstallOnAppQuit).toBe(false);
    expect(stub.allowPrerelease).toBe(false);
    expect(stub.listenerCount("update-available")).toBe(1);
    expect(stub.listenerCount("error")).toBe(1);
  });

  it("runs the first check after the start delay, then on the interval", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    const service = serviceFor(stub, { initialCheckDelayMs: 500, checkIntervalMs: 10_000 });
    service.start();
    await vi.advanceTimersByTimeAsync(499);
    expect(stub.checkForUpdates).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(2);
  });

  it("uses a 12 second start delay and a 15 minute interval by default", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    serviceFor(stub).start();
    await vi.advanceTimersByTimeAsync(11_999);
    expect(stub.checkForUpdates).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(15 * 60 * 1_000 - 1);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(2);
  });

  it("schedules nothing when asked not to, or when updates are unsupported", async () => {
    vi.useFakeTimers();
    const first = stubUpdater();
    serviceFor(first, { initialCheckDelayMs: 10 }).start(false);
    const second = stubUpdater();
    serviceFor(second, { enabled: false, initialCheckDelayMs: 10 }).start();
    await vi.advanceTimersByTimeAsync(60 * 60 * 1_000);
    expect(first.checkForUpdates).not.toHaveBeenCalled();
    expect(second.checkForUpdates).not.toHaveBeenCalled();
  });
});

describe("UpdateService reacting to updater events", () => {
  it("maps check events to phases and emits each change", () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    const seen: UpdateStatus[] = [];
    service.on("status", (status) => seen.push(status));
    service.start(false);

    stub.emit("checking-for-update");
    expect(service.getStatus()).toMatchObject({ phase: "checking", progress: null, message: null });
    stub.emit("update-available", { version: "1.2.0" });
    const available = service.getStatus();
    expect(available).toMatchObject({
      phase: "available",
      availableVersion: "1.2.0",
      progress: null,
    });
    expect(Number.isNaN(Date.parse(available.checkedAt ?? ""))).toBe(false);
    stub.emit("update-not-available", { version: "1.0.0" });
    expect(service.getStatus()).toMatchObject({
      phase: "up-to-date",
      availableVersion: null,
      message: null,
    });
    expect(seen.map((status) => status.phase)).toEqual(["checking", "available", "up-to-date"]);
    seen[0].phase = "error";
    expect(service.getStatus().phase).toBe("up-to-date");
  });

  it("shows an updater error outside of downloads and checks in plain words", () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    service.start(false);
    stub.emit("error", new Error("getaddrinfo ENOTFOUND github.com"));
    const status = service.getStatus();
    expect(status).toMatchObject({
      phase: "error",
      progress: null,
      message: "Could not check for updates: no internet connection. Try again.",
    });
    expect(status.checkedAt).not.toBeNull();
  });

  it("ignores progress that does not belong to a running download", () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    service.start(false);
    stub.emit("download-progress", { percent: 50, transferred: 10 });
    expect(service.getStatus().phase).toBe("idle");
  });

  it("rounds and clamps download progress", async () => {
    const stub = stubUpdater();
    const steps: (number | null)[] = [];
    stub.downloadUpdate.mockImplementation(async () => {
      for (const [percent, transferred] of [
        [33.6, 1],
        [-4, 2],
        [Number.NaN, 3],
        [250, 4],
      ]) {
        stub.emit("download-progress", { percent, transferred });
        steps.push(service.getStatus().progress);
      }
      return [];
    });
    const service = serviceFor(stub);
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    await service.downloadUpdate();
    expect(steps).toEqual([34, 0, 0, 100]);
  });

  it("is ready at 100% once the download is verified", async () => {
    const stub = offeringUpdater("1.5.0");
    const service = serviceFor(stub, { autoDownload: () => false });
    service.start(false);
    await service.checkForUpdates();
    expect(service.getStatus().phase).toBe("available");
    await service.downloadUpdate();
    expect(service.getStatus()).toMatchObject({
      phase: "ready",
      availableVersion: "1.5.0",
      progress: 100,
      message: null,
    });
    // Without Sahkarmi's own helper, the updater installs it when the app quits.
    expect(stub.autoInstallOnAppQuit).toBe(true);
  });
});

describe("UpdateService.checkForUpdates", () => {
  it("never contacts the provider from an unsupported build", async () => {
    const stub = stubUpdater();
    const service = serviceFor(stub, { enabled: false });
    service.start(false);
    expect((await service.checkForUpdates()).phase).toBe("unsupported");
    expect(stub.checkForUpdates).not.toHaveBeenCalled();
  });

  it("uses the check result when no event moved the phase", async () => {
    const stub = stubUpdater();
    stub.checkForUpdates
      .mockResolvedValueOnce({ isUpdateAvailable: true, updateInfo: { version: "1.9.0" } })
      .mockResolvedValueOnce(null);
    const service = serviceFor(stub, { autoDownload: () => false });
    service.start(false);
    expect(await service.checkForUpdates()).toMatchObject({
      phase: "available",
      availableVersion: "1.9.0",
    });
    const second = serviceFor(stub, { autoDownload: () => false });
    second.start(false);
    expect(await second.checkForUpdates()).toMatchObject({
      phase: "up-to-date",
      availableVersion: null,
    });
    expect(second.getStatus().checkedAt).not.toBeNull();
  });

  it("does not check again while busy with an update", async () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    service.start(false);
    stub.emit("update-downloaded", { version: "1.1.0" });
    expect((await service.checkForUpdates()).phase).toBe("ready");
    expect(stub.checkForUpdates).not.toHaveBeenCalled();
  });

  it("starts the download by itself unless the owner wants to be asked", async () => {
    const automatic = offeringUpdater();
    const first = serviceFor(automatic);
    first.start(false);
    await first.checkForUpdates();
    await vi.waitFor(() => expect(first.getStatus().phase).toBe("ready"));
    expect(automatic.downloadUpdate).toHaveBeenCalledTimes(1);

    const asking = offeringUpdater();
    const second = serviceFor(asking, { autoDownload: () => false });
    second.start(false);
    await second.checkForUpdates();
    expect(second.getStatus().phase).toBe("available");
    expect(asking.downloadUpdate).not.toHaveBeenCalled();
  });

  it("shows a failed check the owner asked for, without the raw error text", async () => {
    const stub = stubUpdater();
    stub.checkForUpdates.mockRejectedValueOnce(new Error("secret internal detail xyz"));
    const service = serviceFor(stub);
    service.start(false);
    const status = await service.checkForUpdates();
    expect(status).toMatchObject({
      phase: "error",
      message:
        "Could not check for updates: unexpected error (details are in Export diagnostics). Try again.",
    });
    expect(status.message).not.toContain("xyz");
  });

  it("keeps a background check's passing problem off the screen and retries soon", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    const timedOut = async () => {
      const error = new Error("net::ERR_TIMED_OUT");
      stub.emit("error", error);
      throw error;
    };
    stub.checkForUpdates.mockImplementationOnce(timedOut).mockImplementationOnce(async () => {
      stub.emit("update-not-available");
      return null;
    });
    const service = serviceFor(stub, { initialCheckDelayMs: 5, checkIntervalMs: 60 * 60_000 });
    const phases: string[] = [];
    service.on("status", (status) => phases.push(status.phase));
    service.start();
    await vi.advanceTimersByTimeAsync(5);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(1);
    expect(phases).not.toContain("error");
    expect(service.getStatus()).toMatchObject({ phase: "idle", message: null });
    await vi.advanceTimersByTimeAsync(2 * 60_000 - 1);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(2);
    expect(service.getStatus().phase).toBe("up-to-date");
  });

  it("retries a quiet passing problem within the interval when the interval is shorter", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    stub.checkForUpdates.mockRejectedValue(new Error("socket hang up"));
    const service = serviceFor(stub, { initialCheckDelayMs: 1, checkIntervalMs: 30_000 });
    service.start();
    await vi.advanceTimersByTimeAsync(1);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(2);
    expect(service.getStatus().phase).toBe("idle");
  });

  it("still shows a background check's lasting problem", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    stub.checkForUpdates.mockRejectedValue(new Error("code signature invalid"));
    const service = serviceFor(stub, { initialCheckDelayMs: 1 });
    service.start();
    await vi.advanceTimersByTimeAsync(1);
    expect(service.getStatus()).toMatchObject({
      phase: "error",
      message:
        "Could not check for updates: this build is not signed for automatic updates. Try again.",
    });
  });

  it("checks no more once stopped", async () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    service.start(false);
    service.stop();
    await service.checkForUpdates();
    expect(stub.checkForUpdates).not.toHaveBeenCalled();
  });
});

describe("UpdateService.downloadUpdate", () => {
  it("does nothing without an available version", async () => {
    const stub = stubUpdater();
    const service = serviceFor(stub);
    service.start(false);
    expect((await service.downloadUpdate()).phase).toBe("idle");
    expect(stub.downloadUpdate).not.toHaveBeenCalled();
  });

  it("shares one transfer between overlapping calls", async () => {
    const stub = stubUpdater();
    let finish = () => {};
    stub.downloadUpdate.mockImplementation(
      () =>
        new Promise<string[]>((resolve) => {
          finish = () => {
            stub.emit("update-downloaded", { version: "1.1.0" });
            resolve([]);
          };
        }),
    );
    const service = serviceFor(stub);
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    const first = service.downloadUpdate();
    expect(service.getStatus()).toMatchObject({ phase: "downloading", progress: 0 });
    const second = service.downloadUpdate();
    await vi.waitFor(() => expect(stub.downloadUpdate).toHaveBeenCalledTimes(1));
    finish();
    await Promise.all([first, second]);
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(1);
    expect(service.getStatus().phase).toBe("ready");
  });

  it("ignores updater error events while its own transfer is running", async () => {
    const stub = stubUpdater();
    hangingDownload(stub);
    const service = serviceFor(stub);
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    void service.downloadUpdate();
    await vi.waitFor(() => expect(stub.downloadUpdate).toHaveBeenCalled());
    stub.emit("error", new Error("ECONNRESET"));
    expect(service.getStatus().phase).toBe("downloading");
  });

  it("cancels a stalled transfer and retries with the full installer", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    stub.downloadUpdate
      .mockImplementationOnce(
        (token) =>
          new Promise<string[]>((_resolve, reject) => {
            stub.emit("download-progress", { percent: 40, transferred: 400 });
            token?.on("cancel", () => reject(new Error("cancelled")));
          }),
      )
      .mockImplementationOnce(async () => {
        stub.emit("update-downloaded", { version: "1.1.0" });
        return [];
      });
    const service = serviceFor(stub, { stallTimeoutMs: 200, retryDelayMs: 20 });
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    void service.downloadUpdate();
    await vi.advanceTimersByTimeAsync(0);
    expect(service.getStatus()).toMatchObject({ phase: "downloading", progress: 40 });
    await vi.advanceTimersByTimeAsync(200);
    expect(service.getStatus()).toMatchObject({
      phase: "error",
      message: "Download interrupted. Retrying automatically (1/2)…",
    });
    expect(stub.disableDifferentialDownload).toBe(true);
    await vi.advanceTimersByTimeAsync(20);
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(2);
    expect(service.getStatus()).toMatchObject({ phase: "ready", progress: 100 });
  });

  it("gives up after two automatic retries and accepts a manual retry", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    stub.downloadUpdate.mockRejectedValue(new Error("ETIMEDOUT"));
    const service = serviceFor(stub, { retryDelayMs: 100 });
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    await service.downloadUpdate();
    expect(service.getStatus().message).toBe("Download interrupted. Retrying automatically (1/2)…");
    await vi.advanceTimersByTimeAsync(100);
    expect(service.getStatus().message).toBe("Download interrupted. Retrying automatically (2/2)…");
    await vi.advanceTimersByTimeAsync(100);
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(3);
    expect(service.getStatus()).toMatchObject({
      phase: "error",
      message:
        "Update download failed: the connection timed out. Check your connection and retry, or download it from https://sahkarmi.site",
    });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(3);

    stub.downloadUpdate.mockImplementation(async () => {
      stub.emit("update-downloaded", { version: "1.1.0" });
      return [];
    });
    await service.downloadUpdate();
    expect(service.getStatus().phase).toBe("ready");
  });

  it("stops at once when Windows still holds the update file", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    stub.downloadUpdate.mockRejectedValue(new Error("EBUSY: resource busy or locked"));
    const service = serviceFor(stub, { retryDelayMs: 10 });
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    await service.downloadUpdate();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(1);
    expect(service.getStatus()).toMatchObject({
      phase: "error",
      message:
        "Windows is still using the update file, so an update may be installing. Close Sahkarmi, wait a minute, then open it again.",
    });
  });

  it("cancels the transfer on stop and starts no retry", async () => {
    vi.useFakeTimers();
    const stub = stubUpdater();
    hangingDownload(stub);
    const service = serviceFor(stub, { retryDelayMs: 10 });
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    const pending = service.downloadUpdate();
    await vi.advanceTimersByTimeAsync(0);
    service.stop();
    await pending;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(1);
    expect(service.getStatus().phase).toBe("downloading");
  });

  it("opens the browser download on a Mac build that cannot replace itself", async () => {
    const stub = offeringUpdater("1.3.0");
    const openDownload = vi.fn(async (_version: string) => undefined);
    const service = serviceFor(stub, { manualInstall: async () => true, openDownload });
    service.start(false);
    await service.checkForUpdates();
    expect(stub.downloadUpdate).not.toHaveBeenCalled();
    await service.downloadUpdate();
    expect(openDownload).toHaveBeenCalledWith("1.3.0");
    expect(stub.downloadUpdate).not.toHaveBeenCalled();
    expect(service.getStatus()).toMatchObject({
      phase: "available",
      availableVersion: "1.3.0",
      message:
        "Version 1.3.0 is downloading in your browser. Open it and drag Sahkarmi into Applications to replace this version. (This Mac build is not Apple-signed yet, so it cannot install updates by itself.)",
    });
  });

  it("says when the browser download could not be opened", async () => {
    const stub = stubUpdater();
    const service = serviceFor(stub, {
      manualInstall: async () => true,
      openDownload: async () => {
        throw new Error("EAI_AGAIN");
      },
    });
    service.start(false);
    stub.emit("update-available", { version: "1.3.0" });
    expect(await service.downloadUpdate()).toMatchObject({
      phase: "error",
      message:
        "Could not open the download: no internet connection. Get it from https://sahkarmi.site",
    });
  });

  it("downloads normally when the manual-install check fails", async () => {
    const stub = offeringUpdater("1.3.0");
    const service = serviceFor(stub, {
      autoDownload: () => false,
      manualInstall: async () => {
        throw new Error("cannot tell");
      },
    });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    expect(stub.downloadUpdate).toHaveBeenCalledTimes(1);
    expect(service.getStatus().phase).toBe("ready");
  });
});

describe("UpdateService.installUpdate", () => {
  it("refuses when no update is ready", async () => {
    const service = serviceFor(stubUpdater());
    service.start(false);
    await expect(service.installUpdate()).rejects.toThrow("An update is not ready to install.");
  });

  it("records the attempt, prepares, then asks the updater to install", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-01T10:00:00.000Z"));
    const stub = offeringUpdater("1.4.0");
    const order: string[] = [];
    const log = attemptLog();
    const service = serviceFor(stub, {
      autoDownload: () => false,
      installAttempts: {
        read: log.read,
        write: (next) => {
          order.push("record");
          log.write(next);
        },
      },
      beforeInstall: async () => {
        order.push("prepare");
      },
    });
    stub.quitAndInstall.mockImplementation(() => {
      order.push("install");
    });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    await service.installUpdate();
    expect(order).toEqual(["record", "prepare", "install"]);
    expect(log.saved.at(-1)).toEqual({
      version: "1.4.0",
      count: 1,
      at: "2026-05-01T10:00:00.000Z",
      way: "restart-button",
    });
    expect(stub.quitAndInstall).toHaveBeenCalledWith(false, true);
    expect(service.getStatus()).toMatchObject({ phase: "installing", message: null });
  });

  it("still installs when the attempt cannot be recorded", async () => {
    const stub = offeringUpdater();
    const service = serviceFor(stub, {
      autoDownload: () => false,
      installAttempts: {
        read: () => null,
        write: () => {
          throw new Error("disk full");
        },
      },
    });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    await service.installUpdate();
    expect(stub.quitAndInstall).toHaveBeenCalledOnce();
  });

  it("reports an installer that could not start and lets the app recover", async () => {
    const stub = offeringUpdater();
    const afterFailedInstall = vi.fn();
    const service = serviceFor(stub, { autoDownload: () => false, afterFailedInstall });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    stub.quitAndInstall.mockImplementation(() => {
      stub.emit("error", new Error("ENOTFOUND"));
    });
    await service.installUpdate();
    const status = service.getStatus();
    expect(status.phase).toBe("error");
    expect(
      status.message?.startsWith("Could not start the installer: no internet connection."),
    ).toBe(true);
    expect(status.message).toContain("https://sahkarmi.site");
    expect(stub.autoInstallOnAppQuit).toBe(false);
    expect(afterFailedInstall).toHaveBeenCalledOnce();
  });

  it("gives up waiting for an installer that never quit the app", async () => {
    vi.useFakeTimers();
    const stub = offeringUpdater();
    const service = serviceFor(stub, { autoDownload: () => false, installTimeoutMs: 3_000 });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    await service.installUpdate();
    await vi.advanceTimersByTimeAsync(2_999);
    expect(service.getStatus().phase).toBe("installing");
    await vi.advanceTimersByTimeAsync(1);
    expect(service.getStatus().phase).toBe("error");
    expect(service.getStatus().message?.startsWith("The installer did not start.")).toBe(true);
  });

  it("waits 20 seconds for the installer by default", async () => {
    vi.useFakeTimers();
    const stub = offeringUpdater();
    const service = serviceFor(stub, { autoDownload: () => false });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    await service.installUpdate();
    await vi.advanceTimersByTimeAsync(19_999);
    expect(service.getStatus().phase).toBe("installing");
    await vi.advanceTimersByTimeAsync(1);
    expect(service.getStatus().phase).toBe("error");
  });
});

describe("UpdateService with Sahkarmi's own install helper", () => {
  const file = "D:/cache/Sahkarmi-1.1.0-x64.exe";

  function withHelper(stub: Stub, options: Partial<Options> = {}) {
    const calls: [string, string, string][] = [];
    const service = serviceFor(stub, {
      installAttempts: attemptLog(),
      launchInstaller: async (installer, version, mode) => {
        calls.push([installer, version, mode]);
      },
      ...options,
    });
    service.start(false);
    return { service, calls };
  }

  it("installs through the helper on Restart and never through the updater", async () => {
    const stub = stubUpdater();
    const { service, calls } = withHelper(stub);
    stub.emit("update-downloaded", { version: "1.1.0", downloadedFile: file });
    expect(stub.autoInstallOnAppQuit).toBe(false);
    await service.installUpdate();
    expect(calls).toEqual([[file, "1.1.0", "restart"]]);
    expect(stub.quitAndInstall).not.toHaveBeenCalled();
    expect(service.getStatus().message).toBe(
      "Installing. Sahkarmi closes now and opens again by itself, usually within a minute (a few minutes if antivirus is checking the new files).",
    );
    expect(await service.installOnQuit()).toBe(false);
  });

  it("falls back to the updater when the helper fails to start", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const stub = stubUpdater();
    const { service } = withHelper(stub, {
      launchInstaller: async () => {
        throw new Error("blocked");
      },
    });
    stub.emit("update-downloaded", { version: "1.1.0", downloadedFile: file });
    await service.installUpdate();
    expect(stub.quitAndInstall).toHaveBeenCalledWith(false, true);
    warn.mockRestore();
  });

  it("uses the updater when the download has no file name", async () => {
    const stub = stubUpdater();
    const { service, calls } = withHelper(stub);
    stub.emit("update-downloaded", { version: "1.1.0" });
    expect(stub.autoInstallOnAppQuit).toBe(true);
    await service.installUpdate();
    expect(calls).toEqual([]);
    expect(stub.quitAndInstall).toHaveBeenCalledOnce();
  });

  it("asks again in plain words after an install that changed nothing", () => {
    const stub = stubUpdater();
    withHelper(stub, { installAttempts: attemptLog({ version: "1.1.0", count: 1, at: "" }) });
    stub.emit("update-downloaded", { version: "1.1.0", downloadedFile: file });
    expect(stub.autoInstallOnAppQuit).toBe(false);
  });

  it("names the reason the helper recorded for the last failed install", () => {
    const stub = stubUpdater();
    const { service } = withHelper(stub, {
      installAttempts: attemptLog({ version: "1.1.0", count: 1, at: "" }),
      installResult: () => ({ version: "1.1.0", code: 5 }),
      describeInstallFailure: (code) => `Exit ${code} explained.`,
    });
    stub.emit("update-downloaded", { version: "1.1.0", downloadedFile: file });
    expect(service.getStatus()).toMatchObject({
      phase: "ready",
      progress: 100,
      message: "The last update did not install. Exit 5 explained. Click Restart to try again.",
    });
  });
});

describe("UpdateService after failed installs on this PC", () => {
  it("explains a single failed attempt when the update is ready again", async () => {
    const stub = offeringUpdater("1.1.0");
    const service = serviceFor(stub, {
      autoDownload: () => false,
      installAttempts: attemptLog({ version: "1.1.0", count: 1, at: "" }),
    });
    service.start(false);
    await service.checkForUpdates();
    expect(service.getStatus().message).toBeNull();
    await service.downloadUpdate();
    expect(service.getStatus()).toMatchObject({
      phase: "ready",
      message:
        "The last update did not install. Click Restart again and choose Yes when Windows asks for permission to run the Sahkarmi installer. (Sahkarmi is free software and not yet signed, so Windows calls it an unknown publisher.)",
    });
    expect(stub.autoInstallOnAppQuit).toBe(false);
  });

  it("hands the update to the browser after two attempts", async () => {
    const stub = offeringUpdater("1.1.0");
    const openDownload = vi.fn(async (_version: string) => undefined);
    const service = serviceFor(stub, {
      installAttempts: attemptLog({ version: "1.1.0", count: 2, at: "" }),
      openDownload,
    });
    service.start(false);
    await service.checkForUpdates();
    expect(stub.downloadUpdate).not.toHaveBeenCalled();
    expect(service.getStatus()).toMatchObject({
      phase: "available",
      message:
        "Automatic install did not work on this PC. Download the update and run the file yourself; choose Yes if Windows asks for permission. The Microsoft Store copy of Sahkarmi updates on its own.",
    });
    await service.downloadUpdate();
    expect(openDownload).toHaveBeenCalledWith("1.1.0");
    expect(service.getStatus().message).toBe(
      'Version 1.1.0 is downloading in your browser. Open the file when it finishes. If Windows warns, choose "More info" and "Run anyway", then Yes. Sahkarmi closes and installs itself.',
    );
  });

  it("counts the next attempt after the recorded ones", async () => {
    const stub = offeringUpdater("1.1.0");
    const log = attemptLog({ version: "1.1.0", count: 1, at: "" });
    const service = serviceFor(stub, { autoDownload: () => false, installAttempts: log });
    service.start(false);
    await service.checkForUpdates();
    await service.downloadUpdate();
    await service.installUpdate();
    expect(log.saved.at(-1)).toMatchObject({ version: "1.1.0", count: 2 });
  });

  it("checks again on wake only when the last check is over a minute old", async () => {
    const stub = stubUpdater();
    stub.checkForUpdates.mockImplementation(async () => {
      stub.emit("update-not-available");
      return null;
    });
    const service = serviceFor(stub);
    service.start(false);
    await service.checkOnWake();
    await service.checkOnWake();
    expect(stub.checkForUpdates).toHaveBeenCalledTimes(1);
  });
});

it("keeps the last install attempt in a small file", () => {
  const dir = mkdtempSync(join(tmpdir(), "sahkarmi-attempt-"));
  const store = fileInstallAttemptStore(join(dir, "nested"));
  expect(store.read()).toBeNull();
  store.write({ version: "0.1.1", count: 1, at: "2026-11-03T12:00:00.000Z" });
  expect(store.read()).toEqual({ version: "0.1.1", count: 1, at: "2026-11-03T12:00:00.000Z" });
  writeFileSync(join(dir, "nested", "update-attempt.json"), "{not json");
  expect(store.read()).toBeNull();
  writeFileSync(join(dir, "nested", "update-attempt.json"), JSON.stringify({ version: 3 }));
  expect(store.read()).toBeNull();
  store.write(null);
  expect(readdirSync(join(dir, "nested"))).toEqual([]);
});

it("explains known causes in plain words", () => {
  expect(reasonOf(new Error("net::ERR_INTERNET_DISCONNECTED"))).toBe("no internet connection");
  expect(reasonOf(new Error("HttpError: 504 Gateway Time-out"))).toMatch(
    /GitHub's download server/,
  );
  expect(reasonOf(new Error("HttpError: 404 Cannot find latest.yml"))).toBe(
    "the update files were not found",
  );
  expect(reasonOf(new Error("Could not get code signature for running application"))).toBe(
    "this build is not signed for automatic updates",
  );
});

describe("pending update files", () => {
  it("keeps a finished newer download and removes half-finished or old ones", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-pending-"));
    for (const name of [
      "Sahkarmi-0.12.1-x64.exe",
      "Sahkarmi-0.12.0-x64.exe",
      "Sahkarmi-0.11.4-x64.exe",
      "temp-Sahkarmi-0.12.1-x64.exe",
    ]) {
      writeFileSync(join(dir, name), "x");
    }
    writeFileSync(
      join(dir, "update-info.json"),
      JSON.stringify({ fileName: "Sahkarmi-0.12.1-x64.exe" }),
    );
    await cleanPendingUpdates(dir, "0.12.0");
    expect(readdirSync(dir).sort()).toEqual(["Sahkarmi-0.12.1-x64.exe", "update-info.json"]);

    await cleanPendingUpdates(dir, "0.12.1");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("removes an unreadable update-info.json", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sahkarmi-pending-"));
    writeFileSync(join(dir, "update-info.json"), "{not json");
    await cleanPendingUpdates(dir, "0.12.0");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("does nothing when the folder is missing", async () => {
    await expect(
      cleanPendingUpdates(join(tmpdir(), "sahkarmi-no-such-dir"), "0.12.0"),
    ).resolves.toBeUndefined();
  });

  it("compares versions number by number", () => {
    expect(compareVersions("0.12.1", "0.12.0")).toBe(1);
    expect(compareVersions("0.9.0", "0.12.0")).toBe(-1);
    expect(compareVersions("0.12.0", "0.12.0")).toBe(0);
  });

  it("knows a file-in-use error from other errors", () => {
    expect(isFileInUse(new Error("EPERM: operation not permitted, rename"))).toBe(true);
    expect(isFileInUse(new Error("EBUSY: resource busy or locked"))).toBe(true);
    expect(isFileInUse(new Error("net::ERR_INTERNET_DISCONNECTED"))).toBe(false);
  });

  it("finds a running Sahkarmi installer in tasklist output", () => {
    const tasks = [
      '"System Idle Process","0","Services","0","8 K"',
      '"Sahkarmi.exe","2210","Console","1","180,000 K"',
      '"Sahkarmi-0.12.1-x64.exe","14456","Console","1","6,512 K"',
    ].join("\r\n");
    expect(runningInstallerName(tasks, "0.12.0")).toBe("Sahkarmi-0.12.1-x64.exe");
    expect(
      runningInstallerName('"Sahkarmi.exe","2210","Console","1","180,000 K"', "0.12.0"),
    ).toBeNull();
    expect(runningInstallerName("", "0.12.0")).toBeNull();
  });

  it("ignores a leftover installer for this version or an older one", () => {
    const stuck = '"Sahkarmi-0.8.0-x64.exe","31176","Console","1","6,512 K"';
    expect(runningInstallerName(stuck, "0.12.3")).toBeNull();
    const same = '"Sahkarmi-0.12.3-x64.exe","31176","Console","1","6,512 K"';
    expect(runningInstallerName(same, "0.12.3")).toBeNull();
  });

  it("ignores an installer that has crashed but is still in Windows' list", () => {
    // Seen 24 Dec: 0 threads and 20 K, listed for good; the app then closed itself at every start.
    const line = (memory: string) => `"Sahkarmi-0.43.0-x64.exe","27948","Console","1","${memory}"`;
    expect(runningInstallerName(line("20 K"), "0.42.9")).toBeNull();
    expect(runningInstallerName(line("0 K"), "0.42.9")).toBeNull();
    // Each language writes thousands its own way; a line without a size counts as running.
    for (const memory of ["6,512 K", "6.512 K", "6\u00a0512 Ko", "65,120 K", "N/A"])
      expect(runningInstallerName(line(memory), "0.42.9")).toBe("Sahkarmi-0.43.0-x64.exe");
  });
});

describe("compareVersions with a release candidate (laptop test build, 19 Dec)", () => {
  it("puts a pre-release before its release, so the official release updates it", () => {
    expect(compareVersions("0.42.0", "0.42.0-rc.1")).toBe(1);
    expect(compareVersions("0.42.0-rc.1", "0.42.0")).toBe(-1);
    expect(compareVersions("0.42.0-rc.1", "0.41.0")).toBe(1);
    expect(compareVersions("0.42.0-rc.2", "0.42.0-rc.10")).toBe(-1);
    expect(compareVersions("0.42.0-rc.1", "0.42.0-rc.1")).toBe(0);
    expect(compareVersions("0.42.1", "0.42.0")).toBe(1);
    expect(compareVersions("0.41.0", "0.41.0")).toBe(0);
  });
});
