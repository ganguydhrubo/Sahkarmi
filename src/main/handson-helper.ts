import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Sahkarmi Hands-on's helper program, fetched on demand so the installer stays light: only this
 * computer's build (Windows x64, Mac Apple Silicon or Mac Intel), checked against a pinned size
 * and SHA-256 before it is ever run, kept in the app's own data folder, removable in Settings.
 *
 * Where the builds are hosted is the owner's decision; until it is made, HELPER_DOWNLOADS has no
 * entries and Settings offers no download. Unpackaged test runs may name a manifest file in
 * SAHKARMI_HANDSON_MANIFEST (same shape) to exercise the whole flow against a local server.
 */
export interface HelperDownload {
  url: string;
  sha256: string;
  size: number;
}

export type HelperPlatform = "win32-x64" | "darwin-arm64" | "darwin-x64";

export const HELPER_DOWNLOADS: Partial<Record<HelperPlatform, HelperDownload>> = {};

export interface HelperStatus {
  /** This computer can run Hands-on at all. */
  supported: boolean;
  installed: boolean;
  /** Came from the download (so Settings may remove it); a bundled or development copy is not. */
  downloaded: boolean;
  /** A download is offered for this computer. */
  sizeBytes: number | null;
  phase: "idle" | "downloading" | "failed";
  receivedBytes: number;
  message: string | null;
}

export function helperPlatform(platform: NodeJS.Platform, arch: string): HelperPlatform | null {
  if (platform === "win32" && arch === "x64") return "win32-x64";
  if (platform === "darwin" && (arch === "arm64" || arch === "x64")) return `darwin-${arch}`;
  return null;
}

export function helperFileName(platform: NodeJS.Platform): string {
  return platform === "win32" ? "sahkarmi-handson.exe" : "sahkarmi-handson";
}

function isDownload(value: unknown): value is HelperDownload {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.url === "string" &&
    /^https?:\/\//.test(entry.url) &&
    typeof entry.sha256 === "string" &&
    /^[0-9a-f]{64}$/i.test(entry.sha256) &&
    typeof entry.size === "number" &&
    entry.size > 0
  );
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface HelperStoreOptions {
  userDataPath: string;
  platform?: NodeJS.Platform;
  arch?: string;
  /** A copy shipped with the app or built for development, used before any download. */
  bundledPath?: string | null;
  downloads?: Partial<Record<HelperPlatform, HelperDownload>>;
  fetch?: FetchLike;
  onChange?: (status: HelperStatus) => void;
}

export class HelperStore {
  readonly #options: HelperStoreOptions;
  readonly #platform: NodeJS.Platform;
  readonly #key: HelperPlatform | null;
  #phase: HelperStatus["phase"] = "idle";
  #received = 0;
  #message: string | null = null;
  #install: Promise<void> | null = null;

  constructor(options: HelperStoreOptions) {
    this.#options = options;
    this.#platform = options.platform ?? process.platform;
    this.#key = helperPlatform(this.#platform, options.arch ?? process.arch);
  }

  get #dir(): string {
    return join(this.#options.userDataPath, "handson", this.#key ?? "unsupported");
  }

  get #download(): HelperDownload | null {
    const entry = this.#key ? (this.#options.downloads ?? HELPER_DOWNLOADS)[this.#key] : undefined;
    return isDownload(entry) ? entry : null;
  }

  /** The downloaded copy, only when its check record matches the pinned build. */
  #downloadedPath(): string | null {
    const file = join(this.#dir, helperFileName(this.#platform));
    return existsSync(file) && existsSync(join(this.#dir, "ready.json")) ? file : null;
  }

  /** The helper to run: a bundled/development copy first, else the downloaded one. */
  path(): string | null {
    if (!this.#key) return null;
    const bundled = this.#options.bundledPath;
    if (bundled && existsSync(bundled)) return bundled;
    return this.#downloadedPath();
  }

  status(): HelperStatus {
    const bundled = this.#options.bundledPath;
    const hasBundled = Boolean(bundled && existsSync(bundled));
    const downloaded = this.#downloadedPath() !== null;
    return {
      supported: this.#key !== null,
      installed: hasBundled || downloaded,
      downloaded: downloaded && !hasBundled,
      sizeBytes: this.#download?.size ?? null,
      phase: this.#phase,
      receivedBytes: this.#received,
      message: this.#message,
    };
  }

  #emit(): void {
    this.#options.onChange?.(this.status());
  }

  install(): Promise<void> {
    this.#install ??= this.#run().finally(() => {
      this.#install = null;
    });
    return this.#install;
  }

  async #run(): Promise<void> {
    const entry = this.#download;
    if (!entry) throw new Error("Sahkarmi Hands-on is not offered for this computer yet.");
    this.#phase = "downloading";
    this.#received = 0;
    this.#message = null;
    this.#emit();
    const temp = join(this.#options.userDataPath, "handson", `download-${Date.now()}.part`);
    try {
      await mkdir(join(this.#options.userDataPath, "handson"), { recursive: true });
      const response = await (this.#options.fetch ?? fetch)(entry.url);
      if (!response.ok || !response.body) {
        throw new Error(`The download did not start (${response.status}).`);
      }
      const hash = createHash("sha256");
      const chunks: Uint8Array[] = [];
      const reader = response.body.getReader();
      let lastEmit = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        this.#received += value.byteLength;
        if (this.#received > entry.size) throw new Error("The download is larger than expected.");
        hash.update(value);
        chunks.push(value);
        if (Date.now() - lastEmit > 250) {
          lastEmit = Date.now();
          this.#emit();
        }
      }
      if (this.#received !== entry.size) throw new Error("The download was cut short.");
      // Nothing is written where it could run until every byte matches the pinned build.
      if (hash.digest("hex") !== entry.sha256.toLowerCase()) {
        throw new Error("The download did not match Sahkarmi's pinned build, so it was discarded.");
      }
      await writeFile(temp, Buffer.concat(chunks));
      await rm(this.#dir, { recursive: true, force: true });
      await mkdir(this.#dir, { recursive: true });
      const file = join(this.#dir, helperFileName(this.#platform));
      await rename(temp, file);
      if (this.#platform !== "win32") await chmod(file, 0o755);
      await writeFile(
        join(this.#dir, "ready.json"),
        JSON.stringify({ sha256: entry.sha256, size: entry.size, at: new Date().toISOString() }),
      );
      this.#phase = "idle";
    } catch (error) {
      this.#phase = "failed";
      this.#message = error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      await rm(temp, { force: true }).catch(() => undefined);
      this.#emit();
    }
  }

  /** Removes the downloaded helper (a bundled or development copy is left alone). */
  async remove(): Promise<void> {
    await rm(this.#dir, { recursive: true, force: true });
    this.#phase = "idle";
    this.#received = 0;
    this.#message = null;
    this.#emit();
  }

  /** The downloaded copy still matches its record (checked at start; a changed file is dropped). */
  async verify(): Promise<boolean> {
    const file = this.#downloadedPath();
    if (!file) return false;
    try {
      const record = JSON.parse(await readFile(join(this.#dir, "ready.json"), "utf8")) as {
        sha256?: string;
      };
      const actual = createHash("sha256")
        .update(await readFile(file))
        .digest("hex");
      if (record.sha256 && actual === record.sha256.toLowerCase()) return true;
    } catch {
      // Unreadable record: treat as changed.
    }
    await rm(this.#dir, { recursive: true, force: true });
    return false;
  }
}

/** Unpackaged test runs only: a manifest file naming local test downloads. */
export async function testManifest(
  path: string | undefined,
): Promise<Partial<Record<HelperPlatform, HelperDownload>> | undefined> {
  if (!path?.trim()) return undefined;
  try {
    return JSON.parse(await readFile(path.trim(), "utf8"));
  } catch {
    return undefined;
  }
}
