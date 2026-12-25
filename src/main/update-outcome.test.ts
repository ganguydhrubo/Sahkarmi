// @vitest-environment node
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AppUpdater } from "electron-updater";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { USAGE_UPDATE_REASONS } from "../backend/usage-events";
import { updateAtStart } from "./update-at-start";
import { UPDATE_LINE, updateLineUrl } from "./update-line";
import { fileUpdateRecordStore, updateErrorClass, updateReason } from "./update-outcome";
import { fileInstallAttemptStore, UpdateService, type UpdateStep } from "./update-service";

let dir = "";
let savedLocal: string | undefined;
const live: UpdateService[] = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sahkarmi-outcome-"));
  savedLocal = process.env.LOCALAPPDATA;
  process.env.LOCALAPPDATA = dir;
});
afterEach(() => {
  for (const service of live.splice(0)) service.stop();
  vi.useRealTimers();
  if (savedLocal === undefined) delete process.env.LOCALAPPDATA;
  else process.env.LOCALAPPDATA = savedLocal;
  rmSync(dir, { recursive: true, force: true });
});

function make(version = "1.0.0", extra: object = {}) {
  const stub = Object.assign(new EventEmitter(), {
    disableDifferentialDownload: false,
    checkForUpdates: vi.fn(async (): Promise<unknown> => null),
    downloadUpdate: vi.fn(async (): Promise<string[]> => []),
    quitAndInstall: vi.fn(),
  });
  const service = new UpdateService(stub as unknown as AppUpdater, {
    currentVersion: version,
    enabled: true,
    beforeInstall: async () => undefined,
    installAttempts: fileInstallAttemptStore(dir),
    record: fileUpdateRecordStore(dir),
    ...extra,
  });
  live.push(service);
  const steps: UpdateStep[] = [];
  service.on("step", (step) => steps.push(step));
  return { stub, service, steps };
}

describe("the reason of a failed update (A15 point 1)", () => {
  it.each([
    [new Error("getaddrinfo ENOTFOUND github.com"), "no-internet"],
    [new Error("read ECONNRESET"), "no-internet"],
    [new Error("net::ERR_TIMED_OUT"), "timeout"],
    [Object.assign(new Error("502 Bad Gateway"), { statusCode: 502 }), "server-busy"],
    [new Error("HttpError: 429 rate limit"), "rate-limit"],
    [new Error("HttpError: 404"), "not-found"],
    [new Error("sha512 checksum mismatch, expected a, got b"), "checksum"],
    [new Error("not signed: code signature"), "signature"],
    [new Error("EBUSY: resource busy or locked"), "file-in-use"],
    [new Error("ENOSPC: no space left on device"), "disk-full"],
    [new Error("something else"), "other"],
  ])("reads %s", (error, reason) => {
    expect(updateReason(error)).toBe(reason);
    expect(USAGE_UPDATE_REASONS as readonly string[]).toContain(reason);
  });

  it("names the class in one short word and never the text", () => {
    expect(updateErrorClass(Object.assign(new Error("x"), { statusCode: 503 }))).toBe("http-503");
    expect(updateErrorClass(new Error("connect ECONNREFUSED C:/Users/x"))).toBe("econnrefused");
    expect(updateErrorClass(new Error("C:/Users/somebody/file is odd"))).toBeNull();
  });

  it("counts no failure for a download that works on its second try", async () => {
    vi.useFakeTimers();
    const { stub, service, steps } = make("1.0.0", { autoDownload: () => false });
    service.start(false);
    stub.emit("update-available", { version: "1.1.0" });
    stub.downloadUpdate
      .mockRejectedValueOnce(new Error("read ECONNRESET"))
      .mockImplementationOnce(async () => {
        stub.emit("update-downloaded", { version: "1.1.0" });
        return [];
      });
    await service.downloadUpdate();
    expect(service.getStatus()).toMatchObject({ phase: "error", note: "retrying" });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(service.getStatus().phase).toBe("ready");
    expect(steps.map((one) => one.step)).toEqual(["found", "downloaded"]);
  });

  it("counts the same found update once, however often the app is opened", () => {
    const seen = [1, 2].map(() => {
      const { stub, service, steps } = make("1.0.0", { autoDownload: () => false });
      service.start(false);
      stub.emit("update-available", { version: "1.1.0" });
      return steps.map((one) => one.step);
    });
    expect(seen).toEqual([["found"], []]);
  });

  it("gives one event for a feed that always fails, and checks slow down (point 2)", async () => {
    vi.useFakeTimers();
    const { stub, service, steps } = make("1.0.0", { initialCheckDelayMs: 1_000 });
    stub.checkForUpdates.mockRejectedValue(
      Object.assign(new Error("bad feed"), { code: "ERR_UPDATER_INVALID_RELEASE_FEED" }),
    );
    service.start();
    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1_000);
    // 3 at the usual pace, one after an hour, then every six hours (it was 96 a day).
    expect(stub.checkForUpdates.mock.calls.length).toBeLessThanOrEqual(8);
    expect(steps).toEqual([
      {
        step: "failed",
        where: "check",
        reason: "other",
        kind: "err-updater-invalid-release-feed",
      },
    ]);
  });
});

describe("an update that was downloaded but never installed (A15 point 3)", () => {
  const pending = () => join(dir, "pending");
  function waiting(content = "installer", hashOf = content) {
    mkdirSync(pending(), { recursive: true });
    const fileName = "Sahkarmi-1.2.0-x64.exe";
    writeFileSync(join(pending(), fileName), content);
    writeFileSync(
      join(pending(), "update-info.json"),
      JSON.stringify({ fileName, sha512: createHash("sha512").update(hashOf).digest("base64") }),
    );
    return join(pending(), fileName);
  }
  const run = (extra: object = {}) => {
    const launch = vi.fn(async () => undefined);
    const showLine = vi.fn();
    const done = updateAtStart({
      dir: pending(),
      currentVersion: "1.0.0",
      attempts: fileInstallAttemptStore(dir),
      installing: async () => false,
      launch,
      showLine,
      ...extra,
    });
    return { done, launch, showLine };
  };

  it("installs it at the next start, once", async () => {
    const file = waiting();
    const first = run();
    expect(await first.done).toBe(true);
    expect(first.launch).toHaveBeenCalledWith(file, "1.2.0");
    expect(first.showLine).toHaveBeenCalledOnce();
    // It did not go in: the app opens normally, and never tries by itself again.
    const second = run();
    expect(await second.done).toBe(false);
    expect(second.launch).not.toHaveBeenCalled();
  });

  it("keeps an installer that cannot be read for a moment, and tries it next time (F18)", async () => {
    const file = waiting();
    rmSync(file);
    // A folder in its place: there, but reading it fails with another error than "not there".
    mkdirSync(file);
    const first = run();
    expect(await first.done).toBe(false);
    expect(first.launch).not.toHaveBeenCalled();
    expect(existsSync(join(pending(), "update-info.json"))).toBe(true);
    rmSync(file, { recursive: true });
    waiting();
    expect(await run().done).toBe(true);
  });

  it("still counts the failure before it, when the next try starts before anyone was told", async () => {
    waiting();
    const attempts = fileInstallAttemptStore(dir);
    attempts.write({ version: "1.2.0", count: 2, at: "2026-12-01T10:00:00Z", way: "on-quit" });
    const result = () => ({ version: "1.2.0", code: 2 });
    expect(await run({ result }).done).toBe(true);
    const { service, steps } = make("1.2.0");
    service.start(false);
    expect(steps).toMatchObject([
      { step: "install-failed", way: "on-quit", reason: "file-in-use", code: 2 },
      { step: "installed", way: "on-start" },
    ]);
  });

  it("never runs a damaged file and lets it be fetched again", async () => {
    const file = waiting("half a file", "the whole file");
    const { done, launch } = run();
    expect(await done).toBe(false);
    expect(launch).not.toHaveBeenCalled();
    expect(existsSync(file)).toBe(false);
  });

  it("stays away after an install at closing, and helps once after two failures (point 6)", async () => {
    waiting();
    const attempts = fileInstallAttemptStore(dir);
    attempts.write({ version: "1.2.0", count: 1, at: "", way: "on-quit" });
    const result = { version: "1.2.0", code: 2 };
    const keepResult = vi.fn();
    expect(await run({ result: () => result, keepResult }).done).toBe(false);
    // Not used here, so the window can still say why.
    expect(keepResult).toHaveBeenCalledWith(result);
    attempts.write({ version: "1.2.0", count: 2, at: "", way: "restart-button" });
    expect(await run().done).toBe(true);
    expect(await run().done).toBe(false);
  });

  it("tries once when Windows restarted in the middle of an install at closing", async () => {
    waiting();
    const attempts = fileInstallAttemptStore(dir);
    attempts.write({ version: "1.2.0", count: 1, at: "", way: "on-quit" });
    expect(await run({ result: () => null }).done).toBe(true);
    expect(await run({ result: () => null }).done).toBe(false);
  });

  it("does nothing for an older installer, a running one, or an empty folder", async () => {
    expect(await run().done).toBe(false);
    waiting();
    expect(await run({ currentVersion: "1.2.0" }).done).toBe(false);
    expect(await run({ installing: async () => true }).done).toBe(false);
  });

  it("is left alone when Windows shuts down", async () => {
    const launchInstaller = vi.fn(async () => undefined);
    const { stub, service } = make("1.0.0", { launchInstaller });
    service.start(false);
    stub.emit("update-downloaded", { version: "1.2.0", downloadedFile: "C:/x.exe" });
    service.leaveForNextStart();
    expect(await service.installOnQuit()).toBe(false);
    expect(launchInstaller).not.toHaveBeenCalled();
  });

  it("says its one line in 17 languages", () => {
    expect(Object.keys(UPDATE_LINE)).toHaveLength(17);
    expect(decodeURIComponent(updateLineUrl("ar-EG"))).toContain('dir="rtl"');
    expect(decodeURIComponent(updateLineUrl("xx"))).toContain("about a minute");
  });
});

describe("what became of the last try (A15 point 4)", () => {
  async function closeWith(version: string) {
    const { stub, service } = make("1.0.0", { launchInstaller: async () => undefined });
    service.start(false);
    stub.emit("update-downloaded", { version, downloadedFile: "C:/x.exe" });
    expect(await service.installOnQuit()).toBe(true);
  }

  it("tells one installed at the next start, with its way", async () => {
    await closeWith("1.2.0");
    const next = make("1.2.0");
    next.service.start(false);
    expect(next.steps).toEqual([{ step: "installed", way: "on-quit", hours: 0 }]);
    expect(next.service.getStatus().lastTry).toMatchObject({ version: "1.2.0", ok: true });
    const later = make("1.2.0");
    later.service.start(false);
    expect(later.steps).toEqual([]);
  });

  it("tells one install-failed with the reason of the helper", async () => {
    await closeWith("1.2.0");
    const next = make("1.0.0", { installResult: () => ({ version: "1.2.0", code: 112 }) });
    next.service.start(false);
    const failed = { reason: "disk-full", code: 112, way: "on-quit" };
    expect(next.steps).toEqual([{ step: "install-failed", hours: 0, ...failed }]);
    expect(next.stub.disableDifferentialDownload).toBe(true);
    const later = make("1.0.0");
    later.service.start(false);
    expect(later.steps).toEqual([]);
    expect(later.service.getStatus().lastTry).toMatchObject({ ok: false, ...failed });
  });
});
