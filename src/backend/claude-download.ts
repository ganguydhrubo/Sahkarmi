import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { chmod, mkdir, readdir, rename, rm, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { managedToolBinary } from "./cli";

/**
 * A7b stage 2: Claude's own program, fetched when a person connects Claude and this copy of
 * Sahkarmi carries none. Usual packages carry it, so nothing here runs; the smaller package is
 * made with SAHKARMI_CLAUDE_ON_DEMAND=1 (scripts/after-pack.cjs), never for the Microsoft Store.
 *
 * The same archive the package manager puts into the usual build: the version and the checksums
 * are those of bun.lock (a test keeps them equal), so a changed file is never run.
 */
export const CLAUDE_PROGRAM_VERSION = "0.3.228";
export const CLAUDE_PROGRAM_PINS: Readonly<Record<string, string>> = {
  "darwin-arm64":
    "sha512-HuCsV3/5XuYYaWuCbksX+e0JkDDUG/AlFJ8wKhDL3PBW/3hHNd6xBYx88kEWk1Z6B1GLxwHht9624lcmscpsyw==",
  "darwin-x64":
    "sha512-jSUYY5Nd3efvbLZPU+i0tRBaFXskHu8M+4LMGBEw6A0PaklZ3YfGvKlTOWtJGRw6vMc6LzfOFts024xPNm6OrQ==",
  "linux-arm64":
    "sha512-0Wjv6TiWwGlBZINAmNJX07jN359jKwB/4Sr/uWgQkdjuVIOhe/M8ydk7JL2EPqCsbiW1lc15NjE5MWpZiYqooA==",
  "linux-x64":
    "sha512-LmGplObceqMOu5mlrlhTZL/VSrEWdZagF0Bl8awglMu6WeQcNe7StORYkCznZ0BuzV4CwuC3ipV4q8Jrs66wSg==",
  "win32-arm64":
    "sha512-mNS5yIMz/OXSQiDErb84jA8AKBFSlS9RSZ0qn2qyGkxplUx7kVmIDg/KnwOwHmygpzmH4UmR6OCaLXGohupqNA==",
  "win32-x64":
    "sha512-DYT3HvdS64Pq0IRvgW3RDO31yjYp5yiUKoKaZolTpLKfALpG5LI/osfnKlya68PZ/bSST1FNAfW9I0EtCnaQ4w==",
};

/** Room for the archive and the unpacked program together. */
const NEEDED_BYTES = 700 * 1024 * 1024;

export interface ClaudeDownloadOptions {
  /** <userData>/runtime: the program lands in claude/<version>/, where the app looks for it. */
  runtimeDirectory: string;
  extract: (archive: string, directory: string) => Promise<void>;
  onProgress: (step: { percent: number | null; doneMb: number; totalMb: number | null }) => void;
  fetchImpl?: typeof fetch;
  platform?: NodeJS.Platform;
  arch?: string;
  /** Tests give their own small archive's checksum. */
  pins?: Readonly<Record<string, string>>;
  /** No byte for this long ends the try; what came is kept for the next one. */
  stalledMs?: number;
}

const mb = (bytes: number) => Math.round(bytes / (1024 * 1024));

async function checksum(file: string): Promise<string> {
  const hash = createHash("sha512");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return `sha512-${hash.digest("base64")}`;
}

/** Fetches, checks and unpacks the program; a broken download goes on from where it stopped. */
export async function downloadClaude(options: ClaudeDownloadOptions): Promise<string> {
  const platform = options.platform ?? process.platform;
  const target = `${platform}-${options.arch ?? process.arch}`;
  const pin = (options.pins ?? CLAUDE_PROGRAM_PINS)[target];
  if (!pin) throw new Error(`Claude is not available for this computer (${target}).`);
  const root = join(options.runtimeDirectory, "claude");
  const folder = join(root, CLAUDE_PROGRAM_VERSION);
  const program = managedToolBinary("claude", folder, platform);
  if (await stat(program).catch(() => null)) return program;
  await mkdir(root, { recursive: true });
  const space = await statfs(root).catch(() => null);
  if (space && space.bavail * space.bsize < NEEDED_BYTES) {
    throw new Error(
      "Not enough free disk space: Claude's program needs about 700 MB. Free some space and press Connect again.",
    );
  }
  // Named by its checksum, so half a file of an older version is never continued.
  const part = join(
    root,
    `download-${createHash("sha256").update(pin).digest("hex").slice(0, 16)}.part`,
  );
  await fetchInto(part, target, options);
  if ((await checksum(part)) !== pin) {
    await rm(part, { force: true });
    throw new Error("Claude's download was damaged and was not used. Press Connect to try again.");
  }
  const work = join(root, `unpack-${Date.now()}`);
  try {
    await mkdir(work, { recursive: true });
    await options.extract(part, work);
    const unpacked = managedToolBinary("claude", join(work, "package"), platform);
    if (!(await stat(unpacked).catch(() => null))) {
      throw new Error(
        "Claude was downloaded but its program is missing. Press Connect to try again.",
      );
    }
    if (platform !== "win32") await chmod(unpacked, 0o755);
    await rm(folder, { recursive: true, force: true });
    await rename(join(work, "package"), folder);
    await rm(part, { force: true });
    return program;
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => undefined);
    await dropOldParts(root, part);
  }
}

async function dropOldParts(root: string, current: string): Promise<void> {
  for (const name of await readdir(root).catch(() => [] as string[])) {
    const path = join(root, name);
    if (/^download-[0-9a-f]{16}\.part$/.test(name) && path !== current) {
      await rm(path, { force: true }).catch(() => undefined);
    }
  }
}

async function fetchInto(part: string, target: string, options: ClaudeDownloadOptions) {
  const name = `claude-agent-sdk-${target}`;
  const url = `https://registry.npmjs.org/@anthropic-ai/${name}/-/${name}-${CLAUDE_PROGRAM_VERSION}.tgz`;
  const have = (await stat(part).catch(() => null))?.size ?? 0;
  const stop = new AbortController();
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => stop.abort(), options.stalledMs ?? 60_000);
  };
  alive();
  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      headers: have > 0 ? { range: `bytes=${have}-` } : {},
      signal: stop.signal,
    });
    // 416: everything is here already. The checksum decides.
    if (have > 0 && response.status === 416) return;
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
    // A server that sends the whole file again starts the file anew.
    const from = response.status === 206 ? have : 0;
    const length = Number(response.headers.get("content-length")) || 0;
    const total = length ? from + length : null;
    let done = from;
    let last = -1;
    const body = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
    body.on("data", (chunk: Buffer) => {
      alive();
      done += chunk.length;
      const percent = total ? Math.floor((done / total) * 100) : null;
      if (percent === null || percent === last) return;
      last = percent;
      options.onProgress({ percent, doneMb: mb(done), totalMb: total ? mb(total) : null });
    });
    await pipeline(body, createWriteStream(part, { flags: from > 0 ? "a" : "w" }));
  } catch (error) {
    throw new Error(
      `Claude's program could not be downloaded (${error instanceof Error ? error.message : String(error)}). Check your internet and press Connect: it goes on from where it stopped.`,
    );
  } finally {
    clearTimeout(quiet);
  }
}
