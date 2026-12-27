import { createHash, randomUUID } from "node:crypto";
import { chmodSync, existsSync } from "node:fs";
import { type FileHandle, mkdir, open, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createInflateRaw } from "node:zlib";

/** Unpacked in pieces of this size: thousands of small ones hold the app when they are freed. */
const PIECE = 1024 * 1024;

/**
 * Google's official Antigravity ACP server (Agent Client Protocol over stdio), published at
 * https://dl.google.com/agy-extensions/releases/<os>/agy-acp-server-<version>-<os>-<arch>.zip.
 * Each archive holds agy_acp_server(.exe) and localharness_external(.exe). Sahkarmi downloads
 * the one for this computer when the owner clicks Connect, verifies it against the pinned
 * SHA-256 below, and unpacks it into <runtime>/antigravity/<version>/.
 */
export const ANTIGRAVITY_VERSION = "1.4.2";
export const ANTIGRAVITY_TERMS_URL = "https://antigravity.google/terms";

export interface AntigravityPlatformPin {
  url: string;
  sha256: string;
  executableName: string;
}

function releaseUrl(os: "windows" | "macos" | "linux", target: string): string {
  return `https://dl.google.com/agy-extensions/releases/${os}/agy-acp-server-${ANTIGRAVITY_VERSION}-${target}.zip`;
}

export const ANTIGRAVITY_PINS: Record<string, AntigravityPlatformPin> = {
  "win32-x64": {
    url: releaseUrl("windows", "windows-x86_64"),
    sha256: "03685e7bff689425b2916b5ece2d47a14f940263d27cfab2ec2bee544c041c38",
    executableName: "agy_acp_server.exe",
  },
  "darwin-arm64": {
    url: releaseUrl("macos", "darwin-arm64"),
    sha256: "4b6577fb0d84a6490c866efac8061d6c6ef01210b61ead9a1eecb30a2c8c15bc",
    executableName: "agy_acp_server",
  },
  "linux-x64": {
    url: releaseUrl("linux", "linux-x86_64"),
    sha256: "599e5c0fcd3d290d07c11350df8b1071225d03dedf0981a8840d9fd760584440",
    executableName: "agy_acp_server",
  },
};

/** The executable the pinned archive for this computer unpacks to, or null when unsupported. */
export function managedAntigravityExecutable(
  runtimeDirectory: string,
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string | null {
  const pin = ANTIGRAVITY_PINS[`${platform}-${arch}`];
  return pin
    ? join(runtimeDirectory, "antigravity", ANTIGRAVITY_VERSION, pin.executableName)
    : null;
}

/**
 * Extracts a ZIP archive into the target directory (stored and deflated entries), from file to
 * file: 235 MB kept in memory held the whole app for 12 s or more (58). Sizes come from the
 * central directory, so archives written with data descriptors also unpack.
 */
export async function unzipFile(archive: string, targetDir: string): Promise<string[]> {
  const extractedFiles: string[] = [];
  const zip = await open(archive, "r");
  try {
    for (const entry of await readCentralDirectory(zip)) {
      const header = await readAt(zip, entry.localHeaderOffset, 30);
      if (header.readUInt32LE(0) !== 0x04034b50) {
        throw new Error("The archive is damaged (bad local file header).");
      }
      const filePath = join(targetDir, ...safeEntryPath(entry.fileName));
      if (entry.fileName.endsWith("/")) {
        await mkdir(filePath, { recursive: true });
        continue;
      }
      if (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) {
        throw new Error(`Unsupported ZIP compression method: ${entry.compressionMethod}`);
      }
      await mkdir(join(filePath, ".."), { recursive: true });
      const start =
        entry.localHeaderOffset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
      if (entry.compressedSize === 0) {
        await writeFile(filePath, "");
      } else {
        const packed = zip.createReadStream({
          start,
          end: start + entry.compressedSize - 1,
          autoClose: false,
          highWaterMark: PIECE,
        });
        const out = await open(filePath, "w");
        const file = out.createWriteStream({ highWaterMark: PIECE });
        if (entry.compressionMethod === 0) await pipeline(packed, file);
        else await pipeline(packed, createInflateRaw({ chunkSize: PIECE }), file);
      }
      if (process.platform !== "win32") chmodSync(filePath, 0o755);
      extractedFiles.push(filePath);
    }
  } finally {
    await zip.close();
  }
  return extractedFiles;
}

/** The same for an archive already in memory: it is put beside the target folder first. */
export async function unzipBuffer(buffer: Buffer, targetDir: string): Promise<string[]> {
  const archive = `${targetDir}.${randomUUID()}.zip`;
  try {
    await writeFile(archive, buffer);
    return await unzipFile(archive, targetDir);
  } finally {
    await rm(archive, { force: true }).catch(() => undefined);
  }
}

async function readAt(zip: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await zip.read(buffer, 0, length, position);
  if (bytesRead < length) throw new Error("The archive is damaged (it ends too early).");
  return buffer;
}

interface ZipEntry {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  localHeaderOffset: number;
}

async function readCentralDirectory(zip: FileHandle): Promise<ZipEntry[]> {
  // End of central directory record (0x06054b50): within the last 64 KB plus its 22 fixed bytes.
  const { size } = await zip.stat();
  const tail = await readAt(zip, Math.max(0, size - 65_557), Math.min(size, 65_557));
  let eocd = -1;
  for (let offset = tail.length - 22; offset >= 0; offset -= 1) {
    if (tail.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new Error("The archive is damaged (no central directory).");
  const count = tail.readUInt16LE(eocd + 10);
  const buffer = await readAt(zip, tail.readUInt32LE(eocd + 16), tail.readUInt32LE(eocd + 12));
  let offset = 0;
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("The archive is damaged (bad central directory entry).");
    }
    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const fileNameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const fileName = buffer.toString("utf8", offset + 46, offset + 46 + fileNameLength);
    entries.push({ fileName, compressionMethod, compressedSize, localHeaderOffset });
    offset += 46 + fileNameLength + extraLength + commentLength;
  }
  return entries;
}

/** Archive paths are untrusted: no absolute paths and no ".." escaping the target folder. */
function safeEntryPath(fileName: string): string[] {
  const parts = fileName.split(/[\\/]+/).filter((part) => part && part !== ".");
  if (parts.some((part) => part === "..") || /^[a-zA-Z]:/.test(fileName)) {
    throw new Error(`The archive contains an unsafe path: ${fileName}`);
  }
  return parts;
}

export interface DownloadAntigravityOptions {
  runtimeDirectory: string;
  termsAccepted: boolean;
  platform?: NodeJS.Platform;
  arch?: string;
  /** How long the line may be silent (tests). */
  silentMs?: number;
  fetchImpl?: typeof fetch;
  onProgress?: (progress: number) => void;
}

/** No new piece for this long: the download is over, and the next Connect starts a new one (R8). */
const SILENT_DOWNLOAD_MS = 60_000;

/** The answer of `work`, or an error in plain words when it stays away for too long. */
async function beforeSilence<T>(work: Promise<T>, ms: number, stop: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const silent = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new Error(
          "The Google Antigravity download stopped: nothing more came. Check your connection and press Connect again.",
        ),
      );
      stop();
    }, ms);
  });
  try {
    return await Promise.race([work, silent]);
  } finally {
    clearTimeout(timer);
  }
}

/** One download for each folder: a second press of Connect waits for the first (58). */
const underWay = new Map<string, Promise<string>>();

/**
 * Downloads Google's Antigravity ACP server for this computer, verifies the pinned SHA-256 and
 * unpacks it. Returns the path of agy_acp_server. Does nothing when that version is already there.
 */
export async function downloadAntigravity(options: DownloadAntigravityOptions): Promise<string> {
  if (!options.termsAccepted) {
    throw new Error(
      `You must accept Google Antigravity's terms (${ANTIGRAVITY_TERMS_URL}) before downloading.`,
    );
  }
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const key = `${platform}-${arch}`;
  const pin = ANTIGRAVITY_PINS[key];
  if (!pin) throw new Error(`Google Antigravity is not available for ${key}.`);

  const targetDir = join(options.runtimeDirectory, "antigravity", ANTIGRAVITY_VERSION);
  const executablePath = join(targetDir, pin.executableName);
  if (existsSync(executablePath)) return executablePath;

  const running = underWay.get(targetDir);
  if (running) return running;
  const job = fetchAndUnpack(options, pin, targetDir, executablePath).finally(() =>
    underWay.delete(targetDir),
  );
  underWay.set(targetDir, job);
  return job;
}

async function fetchAndUnpack(
  options: DownloadAntigravityOptions,
  pin: AntigravityPlatformPin,
  targetDir: string,
  executablePath: string,
): Promise<string> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const ms = options.silentMs ?? SILENT_DOWNLOAD_MS;
  const line = new AbortController();
  const stop = () => line.abort();
  const response = await beforeSilence(fetchImpl(pin.url, { signal: line.signal }), ms, stop);
  if (!response.ok || !response.body) {
    throw new Error(`Could not download Google Antigravity (${response.status}).`);
  }
  const total = Number(response.headers.get("content-length")) || 0;
  const hash = createHash("sha256");
  let received = 0;
  let lastProgress = -1;
  const work = `${targetDir}.download-${Date.now()}`;
  const archive = `${work}.zip`;
  try {
    await mkdir(join(targetDir, ".."), { recursive: true });
    const saved = await open(archive, "w");
    try {
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await beforeSilence(reader.read(), ms, stop);
        if (done) break;
        hash.update(value);
        await saved.writeFile(value);
        received += value.length;
        const progress = total ? Math.min(99, Math.floor((received / total) * 100)) : null;
        if (progress !== null && progress !== lastProgress) {
          lastProgress = progress;
          options.onProgress?.(progress);
        }
      }
    } finally {
      await saved.close();
    }
    if (hash.digest("hex") !== pin.sha256) {
      throw new Error(
        "The Google Antigravity download did not match its checksum (SHA-256 mismatch). Check your connection and try again.",
      );
    }
    await mkdir(work, { recursive: true });
    try {
      await unzipFile(archive, work);
      if (!existsSync(join(work, pin.executableName))) {
        throw new Error(`the archive does not contain ${pin.executableName}`);
      }
      await rm(targetDir, { recursive: true, force: true });
      await rename(work, targetDir);
    } catch (error) {
      throw new Error(
        `Could not unpack Google Antigravity: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  } finally {
    await rm(archive, { force: true }).catch(() => undefined);
    await rm(work, { recursive: true, force: true }).catch(() => undefined);
  }
  options.onProgress?.(100);
  return executablePath;
}
