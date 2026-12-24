import { EventEmitter } from "node:events";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import {
  type AppUpdater,
  CancellationToken,
  type ProgressInfo,
  type UpdateDownloadedEvent,
  type UpdateInfo,
} from "electron-updater";
import type { UpdateFailure, UpdateLastTry, UpdateStatus, UpdateWay } from "../shared/ipc";
import { installReason, type UpdateRecordStore, updateFailure } from "./update-outcome";

/** The part of electron-updater's AppUpdater this service drives. */
export type UpdateAdapter = Pick<
  AppUpdater,
  | "disableDifferentialDownload"
  | "allowPrerelease"
  | "autoDownload"
  | "autoInstallOnAppQuit"
  | "checkForUpdates"
  | "downloadUpdate"
  | "on"
  | "quitAndInstall"
>;

export type UpdateServiceEvents = {
  status: [UpdateStatus];
  /** What really happened, once each; the source of the usage events (A15 points 1 and 4). */
  step: [UpdateStep];
};

export type UpdateStep =
  | { step: "found" | "downloaded" | "install-started" }
  | ({ step: "failed" } & UpdateFailure)
  | {
      step: "installed" | "install-failed";
      way?: UpdateWay;
      /** Whole hours between the finished download and the try. */
      hours?: number;
      reason?: UpdateFailure["reason"];
      code?: number;
    };

/** One "Restart to update" click, kept on disk so the next start can tell whether it worked. */
export interface InstallAttempt {
  version: string;
  count: number;
  at: string;
  way?: UpdateWay;
  /** The one try at a start was used for this version. */
  atStart?: boolean;
  /** Its outcome was already counted. */
  told?: boolean;
  /** Tries before this one that no window had the time to count. */
  earlier?: Array<Pick<InstallAttempt, "version" | "at" | "way"> & { code: number | null }>;
}

export interface InstallAttemptStore {
  read(): InstallAttempt | null;
  write(attempt: InstallAttempt | null): void;
}

export interface UpdateServiceOptions {
  currentVersion: string;
  enabled: boolean;
  /** Stops coworkers and background work before the installer takes over. */
  beforeInstall: () => Promise<unknown>;
  installAttempts?: InstallAttemptStore;
  record?: UpdateRecordStore;
  origin?: UpdateStatus["origin"];
  /** The app's language, kept for the line shown when an update goes in at a start. */
  language?: () => string;
  afterFailedInstall?: () => void;
  installTimeoutMs?: number;
  unsupportedMessage?: string;
  initialCheckDelayMs?: number;
  checkIntervalMs?: number;
  stallTimeoutMs?: number;
  retryDelayMs?: number;
  autoDownload?: () => boolean;
  manualInstall?: () => Promise<boolean>;
  openDownload?: (version: string) => Promise<unknown>;
  launchInstaller?: (installer: string, version: string, mode: "restart" | "quit") => Promise<void>;
  installResult?: () => { version: string; code: number } | null;
  describeInstallFailure?: (code: number) => string;
}

type ResolvedOptions = Required<Omit<UpdateServiceOptions, OptionalOption>> &
  Pick<UpdateServiceOptions, OptionalOption>;

export const DEFAULT_CHECK_INTERVAL = 15 * 60 * 1_000;
const DEFAULT_INITIAL_CHECK_DELAY_MS = 12_000;
const DEFAULT_INSTALL_TIMEOUT_MS = 20_000;
const DEFAULT_STALL_TIMEOUT_MS = 45_000;
const DEFAULT_RETRY_DELAY_MS = 3_000;
/** Automatic download retries before the owner is asked to retry by hand. */
const AUTO_RETRY_LIMIT = 2;
const BUSY_PHASES: ReadonlySet<UpdateStatus["phase"]> = new Set([
  "checking",
  "downloading",
  "ready",
  "installing",
]);
const INSTALLING_MESSAGE =
  "Installing. Sahkarmi closes now and opens again by itself, usually within a minute (a few minutes if antivirus is checking the new files).";
/** After this many failed checks in a row the next ones wait longer (A15 point 2). */
const SLOW_AFTER_FAILURES = 3;
const SLOW_CHECKS_MS = [60 * 60 * 1_000, 6 * 60 * 60 * 1_000];
/** A check the owner did not ask for that hit a passing problem tries again this soon. */
const QUIET_RETRY_MS = 2 * 60 * 1_000;
/** After this many Restart clicks that changed nothing, the update is handed to the browser. */
const MANUAL_AFTER_FAILURES = 2;
const UNSUPPORTED_MESSAGE = "Updates are available in installed desktop builds.";
const PERMISSION_HINT =
  "choose Yes when Windows asks for permission to run the Sahkarmi installer. (Sahkarmi is free software and not yet signed, so Windows calls it an unknown publisher.)";
const READY_AFTER_FAILED_INSTALL = `The last update did not install. Click Restart again and ${PERMISSION_HINT}`;
const INSTALL_DID_NOT_START = `Click Retry update, then Restart, and ${PERMISSION_HINT} Or get the installer from https://sahkarmi.site`;
const MANUAL_INSTALL_HINT =
  "Automatic install did not work on this PC. Download the update and run the file yourself; choose Yes if Windows asks for permission. The Microsoft Store copy of Sahkarmi updates on its own.";

export function supportsInstalledUpdates(platform: NodeJS.Platform): boolean {
  return platform === "win32" || platform === "darwin";
}

export class UpdateService extends EventEmitter<UpdateServiceEvents> {
  #updater: UpdateAdapter;
  #options: ResolvedOptions;
  #status: UpdateStatus;
  #checkTimer: ReturnType<typeof setTimeout> | null = null;
  #started = false;
  #downloadToken: CancellationToken | null = null;
  #downloadTask: Promise<void> | null = null;
  #stallTimer: ReturnType<typeof setTimeout> | null = null;
  #retryTimer: ReturnType<typeof setTimeout> | null = null;
  #retryCount = 0;
  #transferred = 0;
  #stopped = false;
  #installing = false;
  #installTimer: ReturnType<typeof setTimeout> | null = null;
  /** Restart clicks on this PC that left the old version running (from installAttempts). */
  #failedInstalls = 0;
  /** Why the last install left this version running, when the helper recorded it. */
  #failureReason: string | null = null;
  /** The verified installer on disk, from update-downloaded. */
  #downloadedFile: string | null = null;
  /** Install silently when the owner quits (Sahkarmi's helper, not electron-updater's). */
  #installOnQuit = false;
  /** A background check is running: a passing network problem is not shown as an error. */
  #quietCheck = false;
  #failedChecks = 0;
  /** One event for a run of failed checks, not one for each. */
  #checkFailureTold = false;
  #found: string | null = null;

  constructor(updater: UpdateAdapter, options: UpdateServiceOptions) {
    super();
    this.#updater = updater;
    this.#options = {
      ...options,
      installTimeoutMs: options.installTimeoutMs ?? DEFAULT_INSTALL_TIMEOUT_MS,
      initialCheckDelayMs: options.initialCheckDelayMs ?? DEFAULT_INITIAL_CHECK_DELAY_MS,
      checkIntervalMs: options.checkIntervalMs ?? DEFAULT_CHECK_INTERVAL,
      stallTimeoutMs: options.stallTimeoutMs ?? DEFAULT_STALL_TIMEOUT_MS,
      retryDelayMs: options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS,
      autoDownload: options.autoDownload ?? (() => true),
      openDownload: options.openDownload ?? (async () => undefined),
    };
    this.#status = {
      phase: options.enabled ? "idle" : "unsupported",
      currentVersion: options.currentVersion,
      availableVersion: null,
      progress: null,
      checkedAt: null,
      message: options.enabled ? null : (options.unsupportedMessage ?? UNSUPPORTED_MESSAGE),
      ...(options.origin ? { origin: options.origin } : {}),
    };
  }

  start(scheduleChecks = true): void {
    if (this.#started) return;
    this.#started = true;
    const updater = this.#updater;
    // Downloads stay with this service so a stalled one can be cancelled and retried.
    updater.autoDownload = false;
    updater.autoInstallOnAppQuit = false;
    updater.allowPrerelease = false;
    this.#failedInstalls = this.#loadFailedInstalls();
    // After failed tries only the full installer is fetched, never a patched one.
    if (this.#failedInstalls > 0) updater.disableDifferentialDownload = true;
    const pending = this.#options.enabled ? pendingUpdatesDir() : null;
    if (pending) void cleanPendingUpdates(pending, this.#options.currentVersion);

    updater.on("checking-for-update", () => {
      this.#setStatus({ phase: "checking", progress: null, message: null });
    });
    updater.on("update-available", (info: UpdateInfo) => {
      this.#setStatus({
        phase: "available",
        availableVersion: info.version,
        progress: null,
        checkedAt: new Date().toISOString(),
        message: this.#failedInstalls >= MANUAL_AFTER_FAILURES ? MANUAL_INSTALL_HINT : null,
        note: this.#failedInstalls >= MANUAL_AFTER_FAILURES ? "manual" : undefined,
      });
      this.#noteFound(info.version);
    });
    updater.on("update-not-available", () => {
      this.#setStatus({
        phase: "up-to-date",
        availableVersion: null,
        progress: null,
        checkedAt: new Date().toISOString(),
        message: null,
      });
    });
    updater.on("download-progress", (info: ProgressInfo) => {
      const token = this.#downloadToken;
      if (!token || token.cancelled || this.#stopped) return;
      if (info.transferred > this.#transferred) {
        this.#transferred = info.transferred;
        this.#watchDownload();
      }
      this.#setStatus({ phase: "downloading", progress: toPercent(info.percent) });
    });
    updater.on("update-downloaded", (event: UpdateDownloadedEvent) => {
      this.#clearStallTimer();
      this.#retryCount = 0;
      this.#downloadedFile = event.downloadedFile || null;
      const mayInstallOnQuit = this.#failedInstalls === 0;
      const helperInstalls = Boolean(this.#options.launchInstaller && this.#downloadedFile);
      this.#installOnQuit = helperInstalls && mayInstallOnQuit;
      updater.autoInstallOnAppQuit = !helperInstalls && mayInstallOnQuit;
      let message: string | null = null;
      if (this.#failedInstalls > 0) {
        message = this.#failureReason
          ? `The last update did not install. ${this.#failureReason} Click Restart to try again.`
          : READY_AFTER_FAILED_INSTALL;
      }
      this.#setStatus({
        phase: "ready",
        availableVersion: event.version,
        progress: 100,
        message,
      });
      this.#noteDownloaded(event.version);
    });
    updater.on("error", (error: unknown) => {
      if (this.#installing) {
        this.#failInstall(error);
        return;
      }
      // A running download or a quiet check handles its own failure.
      if (this.#downloadToken || this.#stopped || this.#quietCheck) return;
      this.#showCheckError(error);
    });

    if (scheduleChecks && this.#options.enabled) {
      this.#scheduleCheck(this.#options.initialCheckDelayMs);
    }
  }

  getStatus(): UpdateStatus {
    const { last } = this.#readRecord();
    return { ...this.#status, ...(last ? { lastTry: last } : {}) };
  }

  async checkOnWake(): Promise<void> {
    if (this.#status.checkedAt && Date.now() - Date.parse(this.#status.checkedAt) < 60_000) return;
    await this.checkForUpdates({ quiet: true });
  }

  /**
   * Asks the update feed for a newer version. `quiet` marks a check the owner did not ask for
   * (start, timer, wake): a passing network problem then stays off the screen.
   */
  async checkForUpdates(options: { quiet?: boolean } = {}): Promise<UpdateStatus> {
    if (!this.#options.enabled || this.#stopped) return this.getStatus();
    if (BUSY_PHASES.has(this.#status.phase)) return this.getStatus();
    const quiet = options.quiet === true;
    const previous = { ...this.#status };
    if (quiet) this.#quietCheck = true;
    this.#setStatus({ phase: "checking", progress: null, message: null });
    let nextCheckIn = this.#options.checkIntervalMs;
    try {
      const result = await this.#updater.checkForUpdates();
      this.#failedChecks = 0;
      this.#checkFailureTold = false;
      if (this.#status.phase === "checking") {
        const checkedAt = new Date().toISOString();
        if (result?.isUpdateAvailable) {
          this.#setStatus({
            phase: "available",
            availableVersion: result.updateInfo.version,
            checkedAt,
          });
          this.#noteFound(result.updateInfo.version);
        } else {
          this.#setStatus({ phase: "up-to-date", availableVersion: null, checkedAt });
        }
      }
    } catch (error) {
      this.#failedChecks += 1;
      if (quiet && isPassingProblem(error)) {
        this.#setStatus({
          phase: previous.phase,
          availableVersion: previous.availableVersion,
          progress: previous.progress,
          message: previous.message,
        });
        nextCheckIn = Math.min(QUIET_RETRY_MS, this.#options.checkIntervalMs);
      } else {
        this.#showCheckError(error);
      }
      const slow = this.#failedChecks - SLOW_AFTER_FAILURES;
      if (slow >= 0) {
        nextCheckIn = Math.max(
          nextCheckIn,
          SLOW_CHECKS_MS[Math.min(slow, SLOW_CHECKS_MS.length - 1)] ?? 0,
        );
      }
    } finally {
      this.#quietCheck = false;
      this.#scheduleCheck(nextCheckIn);
    }
    if (
      this.#status.phase === "available" &&
      this.#options.autoDownload() &&
      !(await this.#needsManualInstall())
    ) {
      void this.downloadUpdate();
    }
    return this.getStatus();
  }

  async downloadUpdate(): Promise<UpdateStatus> {
    if (!this.#options.enabled || this.#stopped) return this.getStatus();
    if (this.#downloadTask) {
      await this.#downloadTask;
      return this.getStatus();
    }
    const version = this.#status.availableVersion;
    const { phase } = this.#status;
    if (!version || (phase !== "available" && phase !== "error")) return this.getStatus();

    const manyFailures = this.#failedInstalls >= MANUAL_AFTER_FAILURES;
    const manual =
      manyFailures ||
      (this.#options.manualInstall !== undefined && (await this.#needsManualInstall()));
    if (manual) {
      try {
        await this.#options.openDownload(version);
        this.#setStatus({
          phase: "available",
          note: undefined,
          message: manyFailures
            ? `Version ${version} is downloading in your browser. Open the file when it finishes. If Windows warns, choose "More info" and "Run anyway", then Yes. Sahkarmi closes and installs itself.`
            : `Version ${version} is downloading in your browser. Open it and drag Sahkarmi into Applications to replace this version. (This Mac build is not Apple-signed yet, so it cannot install updates by itself.)`,
        });
      } catch (error) {
        this.#setStatus({
          phase: "error",
          message: `Could not open the download: ${reasonOf(error)}. Get it from https://sahkarmi.site`,
        });
      }
      return this.getStatus();
    }
    // The manual-install check may have awaited: another call can have started the transfer.
    if (this.#downloadTask) {
      await this.#downloadTask;
      return this.getStatus();
    }

    if (this.#retryTimer) clearTimeout(this.#retryTimer);
    this.#retryTimer = null;
    this.#setStatus({ phase: "downloading", progress: 0, message: null });
    const token = new CancellationToken();
    this.#downloadToken = token;
    this.#transferred = 0;
    this.#watchDownload();
    const task = this.#runTransfer(token);
    this.#downloadTask = task;
    await task;
    return this.getStatus();
  }

  async #runTransfer(token: CancellationToken): Promise<void> {
    try {
      await this.#updater.downloadUpdate(token);
    } catch (error) {
      if (!this.#stopped) this.#handleDownloadFailure(error);
    } finally {
      this.#clearStallTimer();
      if (this.#downloadToken === token) {
        this.#downloadToken = null;
        this.#downloadTask = null;
      }
    }
  }

  #handleDownloadFailure(error: unknown): void {
    if (isFileInUse(error)) {
      this.#retryCount = 0;
      this.#setStatus({
        phase: "error",
        message:
          "Windows is still using the update file, so an update may be installing. Close Sahkarmi, wait a minute, then open it again.",
        failure: { ...updateFailure("download", error), reason: "file-in-use" },
      });
      this.#tellFailure();
      return;
    }
    if (this.#retryCount < AUTO_RETRY_LIMIT) {
      this.#retryCount += 1;
      // The next try fetches the full installer instead of patching blocks.
      this.#updater.disableDifferentialDownload = true;
      this.#setStatus({
        phase: "error",
        message: `Download interrupted. Retrying automatically (${this.#retryCount}/${AUTO_RETRY_LIMIT})…`,
        // Not a failure yet: it tries again by itself.
        note: "retrying",
      });
      this.#retryTimer = setTimeout(() => {
        this.#retryTimer = null;
        void this.downloadUpdate();
      }, this.#options.retryDelayMs);
      this.#retryTimer.unref?.();
      return;
    }
    this.#retryCount = 0;
    this.#setStatus({
      phase: "error",
      message: `Update download failed: ${reasonOf(error)}. Check your connection and retry, or download it from https://sahkarmi.site`,
      failure: updateFailure("download", error),
    });
    this.#tellFailure();
  }

  async #needsManualInstall(): Promise<boolean> {
    if (this.#failedInstalls >= MANUAL_AFTER_FAILURES) return true;
    return (await this.#options.manualInstall?.().catch(() => false)) ?? false;
  }

  /** Attempts recorded for a version newer than the one running never installed. */
  #loadFailedInstalls(): number {
    let result: { version: string; code: number } | null = null;
    try {
      result = this.#options.installResult?.() ?? null;
    } catch {}
    if (result && compareVersions(result.version, this.#options.currentVersion) > 0) {
      this.#failureReason =
        result.code === 0
          ? "It installed into another Sahkarmi folder than the one you opened. Open Sahkarmi from the Start menu, or reinstall it from https://sahkarmi.site."
          : (this.#options.describeInstallFailure?.(result.code) ??
            `The installer stopped with code ${result.code}.`);
    }
    const store = this.#options.installAttempts;
    if (!store) return 0;
    let attempt: InstallAttempt | null = null;
    try {
      attempt = store.read();
    } catch {
      return 0;
    }
    if (!attempt) return 0;
    const installed = compareVersions(attempt.version, this.#options.currentVersion) <= 0;
    for (const { code, ...before } of attempt.told ? [] : (attempt.earlier ?? [])) {
      this.#tellOutcome({ ...before, count: 1 }, false, code);
    }
    if (!attempt.told) {
      this.#tellOutcome(
        attempt,
        installed,
        result?.version === attempt.version ? result.code : null,
      );
    }
    if (!installed) {
      try {
        if (!attempt.told) store.write({ ...attempt, told: true });
      } catch {}
      return attempt.count;
    }
    // The attempted version (or a newer one) is running: the update installed after all.
    try {
      store.write(null);
    } catch {}
    return 0;
  }

  /** What the last try came to, said once at the next start (A15 point 4). */
  #tellOutcome(attempt: InstallAttempt, ok: boolean, code: number | null): void {
    const record = this.#readRecord();
    const from = record.downloaded;
    const took =
      from?.version === attempt.version ? Date.parse(attempt.at) - Date.parse(from.at) : Number.NaN;
    const reason = ok ? undefined : installReason(code);
    const known = code === null || ok ? {} : { code };
    const way = attempt.way ? { way: attempt.way } : {};
    const last: UpdateLastTry = {
      version: attempt.version,
      at: attempt.at,
      ok,
      ...way,
      ...(reason ? { reason } : {}),
      ...known,
    };
    this.#writeRecord({ ...record, last });
    this.emit("step", {
      step: ok ? "installed" : "install-failed",
      ...way,
      ...(Number.isFinite(took) && took >= 0 ? { hours: Math.floor(took / 3_600_000) } : {}),
      ...(reason ? { reason } : {}),
      ...known,
    });
  }

  #readRecord(): ReturnType<UpdateRecordStore["read"]> {
    try {
      return this.#options.record?.read() ?? {};
    } catch {
      return {};
    }
  }

  #writeRecord(record: ReturnType<UpdateRecordStore["read"]>): void {
    try {
      this.#options.record?.write(record);
    } catch {}
  }

  #noteFound(version: string): void {
    if (this.#found === version) return;
    this.#found = version;
    // The same update is found again at every start until it is in: it counts once.
    const record = this.#readRecord();
    if (record.found === version) return;
    this.#writeRecord({ ...record, found: version });
    this.emit("step", { step: "found" });
  }

  #noteDownloaded(version: string): void {
    const record = this.#readRecord();
    // The finished file is found again at every start: only the first time is a download.
    if (record.downloaded?.version === version) return;
    this.#writeRecord({
      ...record,
      downloaded: {
        version,
        at: new Date().toISOString(),
        language: this.#options.language?.() ?? "en",
      },
    });
    this.emit("step", { step: "downloaded" });
  }

  #tellFailure(): void {
    const { failure } = this.#status;
    if (failure) this.emit("step", { step: "failed", ...failure });
  }

  /** Windows is shutting down: an installer started now would be cut off half way. */
  leaveForNextStart(): void {
    this.#installOnQuit = false;
    this.#updater.autoInstallOnAppQuit = false;
  }

  #watchDownload(): void {
    this.#clearStallTimer();
    this.#stallTimer = setTimeout(
      () => this.#downloadToken?.cancel(),
      this.#options.stallTimeoutMs,
    );
    this.#stallTimer.unref?.();
  }

  #clearStallTimer(): void {
    if (this.#stallTimer) clearTimeout(this.#stallTimer);
    this.#stallTimer = null;
  }

  async installUpdate(): Promise<void> {
    if (this.#status.phase !== "ready") throw new Error("An update is not ready to install.");
    const version = this.#status.availableVersion ?? "";
    this.#setStatus({ phase: "installing", message: null, note: "installing" });
    this.emit("step", { step: "install-started" });
    this.#installing = true;
    try {
      this.#options.installAttempts?.write({
        version,
        count: this.#failedInstalls + 1,
        at: new Date().toISOString(),
        way: "restart-button",
        ...this.#usedStartTry(version),
      });
    } catch {}
    // The quit inside beforeInstall must not start a second install.
    this.#installOnQuit = false;
    await this.#options.beforeInstall?.();

    const file = this.#downloadedFile;
    const launch = this.#options.launchInstaller;
    if (file && launch) {
      this.#updater.autoInstallOnAppQuit = false;
      this.#setStatus({ message: INSTALLING_MESSAGE });
      try {
        await launch(file, version, "restart");
        return;
      } catch (error) {
        console.warn("Sahkarmi install helper did not start; using the updater instead", error);
      }
    }

    this.#updater.quitAndInstall(false, true);
    // An error event during quitAndInstall already reported the failure.
    if (!this.#installing) return;
    this.#installTimer = setTimeout(
      () => this.#failInstall(undefined),
      this.#options.installTimeoutMs,
    );
    this.#installTimer.unref?.();
  }

  #failInstall(error: unknown): void {
    if (!this.#installing) return;
    this.#installing = false;
    if (this.#installTimer) clearTimeout(this.#installTimer);
    this.#installTimer = null;
    this.#failedInstalls += 1;
    this.#updater.autoInstallOnAppQuit = false;
    this.#setStatus({
      phase: "error",
      progress: null,
      message: `${
        error
          ? `Could not start the installer: ${reasonOf(error)}.`
          : "The installer did not start."
      } ${INSTALL_DID_NOT_START}`,
      failure: { where: "install", reason: "install-did-not-start" },
    });
    this.#options.afterFailedInstall?.();
  }

  /** The one try at a start stays used, whatever is tried afterwards. */
  #usedStartTry(version: string): { atStart?: true } {
    try {
      const last = this.#options.installAttempts?.read();
      return last?.version === version && last.atStart ? { atStart: true } : {};
    } catch {
      return {};
    }
  }

  /**
   * The owner is closing Sahkarmi with an update ready: install it silently once the app has
   * exited. True when the helper started (it then also covers the next start's check).
   */
  async installOnQuit(): Promise<boolean> {
    if (!this.#installOnQuit || this.#status.phase !== "ready") return false;
    const file = this.#downloadedFile;
    const launch = this.#options.launchInstaller;
    if (!file || !launch) return false;
    this.#installOnQuit = false;
    const version = this.#status.availableVersion ?? "";
    try {
      this.#options.installAttempts?.write({
        version,
        count: this.#failedInstalls + 1,
        at: new Date().toISOString(),
        way: "on-quit",
        ...this.#usedStartTry(version),
      });
    } catch {}
    try {
      await launch(file, version, "quit");
      return true;
    } catch {
      return false;
    }
  }

  stop(): void {
    this.#stopped = true;
    this.#clearStallTimer();
    if (this.#retryTimer) clearTimeout(this.#retryTimer);
    this.#retryTimer = null;
    this.#downloadToken?.cancel();
    if (this.#checkTimer) clearTimeout(this.#checkTimer);
    this.#checkTimer = null;
  }

  #scheduleCheck(delayMs: number): void {
    if (this.#stopped) return;
    if (this.#checkTimer) clearTimeout(this.#checkTimer);
    this.#checkTimer = setTimeout(() => {
      this.#checkTimer = null;
      void this.checkForUpdates({ quiet: true });
    }, delayMs);
    this.#checkTimer.unref?.();
  }

  #showCheckError(error?: unknown): void {
    this.#setStatus({
      phase: "error",
      progress: null,
      checkedAt: new Date().toISOString(),
      message: `Could not check for updates: ${reasonOf(error)}. Try again.`,
      failure: updateFailure("check", error),
    });
    if (this.#checkFailureTold) return;
    this.#checkFailureTold = true;
    this.#tellFailure();
  }

  #setStatus(patch: Partial<UpdateStatus>): void {
    // A new phase starts without the last one's reason and line.
    const fresh = patch.phase ? { failure: undefined, note: undefined } : {};
    this.#status = { ...this.#status, ...fresh, ...patch };
    this.emit("status", this.getStatus());
  }
}

/** A short, user-readable reason; the full error goes to the app log through the updater logger. */
export function reasonOf(error: unknown): string {
  const text = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (
    /ENOTFOUND|EAI_AGAIN|ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|getaddrinfo/i.test(text)
  ) {
    return "no internet connection";
  }
  // GitHub's release download servers sometimes answer 502/503/504 for a while (seen 2026-11-08).
  if (/\b50[0-4]\b|Gateway Time-?out|Bad Gateway|Service Unavailable/i.test(text))
    return "GitHub's download server is not answering right now (a problem on GitHub's side), try again later";
  if (/ETIMEDOUT|ERR_TIMED_OUT|timeout/i.test(text)) return "the connection timed out";
  if (/ECONNRESET|ERR_CONNECTION|socket hang up/i.test(text))
    return "the connection was interrupted";
  if (/\b(403|429)\b|rate limit/i.test(text))
    return "GitHub is limiting requests, try again in a few minutes";
  if (/\b404\b|Cannot find .*latest/i.test(text)) return "the update files were not found";
  if (/code signature|signature|codesign/i.test(text))
    return "this build is not signed for automatic updates";
  if (/sha512 checksum mismatch/i.test(text)) return "the downloaded file was damaged";
  return "unexpected error (details are in Export diagnostics)";
}

/** No internet, a slow or broken connection, or GitHub busy: worth trying again by itself. */
function isPassingProblem(error: unknown): boolean {
  const reason = reasonOf(error);
  return (
    reason === "no internet connection" ||
    reason.startsWith("GitHub's download server is not answering") ||
    reason === "the connection timed out" ||
    reason === "the connection was interrupted" ||
    reason.startsWith("GitHub is limiting requests") ||
    // A new release shows up before the files for every platform are attached (the Mac files
    // come some minutes after the Windows ones): a quiet check just tries again later.
    reason === "the update files were not found"
  );
}

/** A whole percentage between 0 and 100; anything that is not a number reads as 0. */
function toPercent(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, Math.round(percent)));
}

type OptionalOption =
  | "launchInstaller"
  | "installResult"
  | "describeInstallFailure"
  | "beforeInstall"
  | "manualInstall"
  | "installAttempts"
  | "record"
  | "origin"
  | "language"
  | "afterFailedInstall"
  | "unsupportedMessage";

/** Keeps the last install attempt in `<dir>/update-attempt.json` (written before the app quits). */
function installWay(way: unknown): { way?: UpdateWay } {
  return way === "on-quit" || way === "on-start" || way === "restart-button" ? { way } : {};
}

function earlierTry(value: unknown): NonNullable<InstallAttempt["earlier"]> {
  if (typeof value !== "object" || value === null) return [];
  const { version, at, way, code } = value as Record<string, unknown>;
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+/.test(version)) return [];
  return [
    {
      version,
      at: typeof at === "string" ? at : "",
      ...installWay(way),
      code: typeof code === "number" ? code : null,
    },
  ];
}

export function fileInstallAttemptStore(dir: string): InstallAttemptStore {
  const file = join(dir, "update-attempt.json");
  return {
    read() {
      let parsed: unknown;
      try {
        parsed = JSON.parse(readFileSync(file, "utf8"));
      } catch {
        return null;
      }
      if (typeof parsed !== "object" || parsed === null) return null;
      const { version, count, at, way, atStart, told, earlier } = parsed as Record<string, unknown>;
      if (typeof version !== "string" || !/^\d+\.\d+\.\d+/.test(version)) return null;
      return {
        version,
        count: typeof count === "number" && count > 0 ? Math.floor(count) : 1,
        at: typeof at === "string" ? at : "",
        ...installWay(way),
        ...(atStart === true ? { atStart } : {}),
        ...(told === true ? { told } : {}),
        ...(Array.isArray(earlier) ? { earlier: earlier.flatMap(earlierTry) } : {}),
      };
    },
    write(attempt) {
      if (!attempt) {
        rmSync(file, { force: true });
        return;
      }
      mkdirSync(dir, { recursive: true });
      writeFileSync(file, JSON.stringify(attempt));
    },
  };
}

/** Where electron-updater keeps downloaded installers on Windows. */
export function pendingUpdatesDir(): string | null {
  const localAppData = process.env.LOCALAPPDATA;
  return process.platform === "win32" && localAppData
    ? join(localAppData, "sahkarmi-updater", "pending")
    : null;
}

/**
 * -1, 0 or 1, comparing "0.12.1"-style versions number by number. A pre-release ("0.42.0-rc.1")
 * comes before its release ("0.42.0"), as in semver, so a test build on this computer is
 * updated by the official release of the same number.
 */
export function compareVersions(left: string, right: string): number {
  const [leftCore = "", leftPre] = left.split("-", 2);
  const [rightCore = "", rightPre] = right.split("-", 2);
  const a = leftCore.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const b = rightCore.split(".").map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference < 0 ? -1 : 1;
  }
  if (leftPre === undefined && rightPre === undefined) return 0;
  if (leftPre === undefined) return 1;
  if (rightPre === undefined) return -1;
  const x = leftPre.split(".");
  const y = rightPre.split(".");
  for (let index = 0; index < Math.max(x.length, y.length); index += 1) {
    const p = x[index];
    const q = y[index];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const pn = /^\d+$/.test(p) ? Number(p) : null;
    const qn = /^\d+$/.test(q) ? Number(q) : null;
    if (pn !== null && qn !== null) return pn < qn ? -1 : 1;
    if (pn !== null) return -1;
    if (qn !== null) return 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

export const INSTALLER_NAME = /^Sahkarmi-(\d+\.\d+\.\d+)-x64\.exe$/i;

/**
 * Removes update files that can never be used: half-finished downloads (temp-*) and installers
 * for this version or older (they would only install the same version again). A finished
 * download of a newer version, and its update-info.json, are kept so it is not fetched again on
 * every start. Files Windows still holds (a running installer) are left alone.
 */
export async function cleanPendingUpdates(dir: string, currentVersion: string): Promise<void> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return;
  }
  const isOld = (fileName: string) => {
    const version = fileName.match(INSTALLER_NAME)?.[1];
    return version ? compareVersions(version, currentVersion) <= 0 : false;
  };
  for (const name of names) {
    let remove = name.startsWith("temp-") || isOld(name);
    if (name === "update-info.json") {
      try {
        const info = JSON.parse(await readFile(join(dir, name), "utf8")) as { fileName?: unknown };
        remove = typeof info.fileName !== "string" || isOld(info.fileName);
      } catch {
        remove = true;
      }
    }
    if (remove) await rm(join(dir, name), { force: true }).catch(() => {});
  }
}

/** True for "the file is in use" errors (a running installer holds its own file). */
export function isFileInUse(error: unknown): boolean {
  const text =
    error instanceof Error ? `${error.message} ${String(error.cause ?? "")}` : String(error);
  return /\bEPERM\b|\bEBUSY\b|operation not permitted|resource busy or locked/i.test(text);
}

/**
 * The name of a Sahkarmi installer that is running right now, from `tasklist /FO CSV /NH`
 * output. An installer that finds Sahkarmi open waits for it, so opening the app during an
 * install leaves both stuck.
 */
export function runningInstallerName(tasklistCsv: string, currentVersion: string): string | null {
  for (const line of tasklistCsv.split(/\r?\n/)) {
    const name = line.match(/^"([^"]+)"/)?.[1];
    const version = name?.match(INSTALLER_NAME)?.[1];
    // An installer for this version or an older one can only be a leftover (seen: a 0.8.0
    // installer stuck for a day), never an update this app should wait for.
    if (!name || !version || compareVersions(version, currentVersion) <= 0) continue;
    if (!hasEnded(line)) return name;
  }
  return null;
}

/**
 * A program that crashed can stay in Windows' list for good, with no thread and about 20 K of
 * memory. A running installer has several thousand K. No size in the line counts as running.
 */
function hasEnded(tasklistLine: string): boolean {
  const digits = tasklistLine.match(/"([^"]*)"\s*$/)?.[1]?.replace(/\D/g, "");
  return Boolean(digits) && Number(digits) < 64;
}
