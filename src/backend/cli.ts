import { execFile } from "node:child_process";
import { constants, existsSync, readdirSync } from "node:fs";
import { access, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, extname, join, resolve, win32 } from "node:path";
import { promisify } from "node:util";
import { runOffThread } from "./off-thread";

const runProgram = promisify(execFile);
export const MINIMUM_CODEX_VERSION = "0.144.1";
/** How long a PATH lookup may take, and how much output it may print. */
const LOOKUP_TIMEOUT_MS = 5_000;
const OUTPUT_LIMIT_BYTES = 64 * 1024;

export interface CodexCliInfo {
  executable: string;
  version: string;
}

export interface ClaudeCliInfo {
  executable: string;
  version: string;
}

/** Any ACP agent found on this machine or set up by Sahkarmi (OpenCode, Google Antigravity). */
export interface AcpCliInfo {
  executable: string;
  version: string;
  bundled: boolean;
}

export type CliErrorCode = "missing" | "invalid" | "outdated";

/** A problem with an AI tool's command-line program (Codex, Claude, OpenCode, Antigravity). */
export class CodexCliError extends Error {
  readonly code: CliErrorCode;

  constructor(message: string, code: CliErrorCode) {
    super(message);
    this.name = "CodexCliError";
    this.code = code;
  }
}

let toolsDirectory: string | null = null;
let runtimeDirectory: string | null = null;

/** Where Sahkarmi keeps AI tools it downloaded itself (userData/tools). Set once at startup. */
export function setToolsDirectory(directory: string): void {
  toolsDirectory = directory;
}

let versionCacheFile: string | null = null;
let versionCache: Map<string, { stamp: string; stdout: string }> | null = null;
let versionCacheWrite: Promise<void> = Promise.resolve();

/**
 * Where the `--version` answers are remembered (userData), keyed by the executable's path,
 * size and time. Each start used to run `--version` of every AI tool, which for a 200 MB
 * single-file binary took seconds; an unchanged file now gives the remembered answer.
 */
export function setCliVersionCache(path: string | null): void {
  versionCacheFile = path;
  versionCache = null;
}

async function loadVersionCache(): Promise<Map<string, { stamp: string; stdout: string }>> {
  if (versionCache) return versionCache;
  const cache = new Map<string, { stamp: string; stdout: string }>();
  if (versionCacheFile) {
    try {
      const parsed = JSON.parse(await readFile(versionCacheFile, "utf8")) as unknown;
      const entries =
        parsed && typeof parsed === "object" && "entries" in parsed
          ? (parsed as { entries: unknown }).entries
          : null;
      if (entries && typeof entries === "object") {
        for (const [path, value] of Object.entries(entries)) {
          if (
            value &&
            typeof value === "object" &&
            typeof (value as { stamp?: unknown }).stamp === "string" &&
            typeof (value as { stdout?: unknown }).stdout === "string"
          ) {
            cache.set(path, value as { stamp: string; stdout: string });
          }
        }
      }
    } catch {
      // No cache yet, or an unreadable one: versions are read again.
    }
  }
  versionCache = cache;
  return cache;
}

function saveVersionCache(cache: Map<string, { stamp: string; stdout: string }>): void {
  const file = versionCacheFile;
  if (!file) return;
  const body = JSON.stringify({ version: 1, entries: Object.fromEntries(cache) });
  versionCacheWrite = versionCacheWrite
    .then(async () => {
      await mkdir(dirname(file), { recursive: true });
      const temporary = `${file}.${process.pid}.tmp`;
      await writeFile(temporary, body, "utf8");
      await rename(temporary, file);
    })
    .catch(() => undefined);
}

async function fileStamp(path: string): Promise<string | null> {
  try {
    const info = await stat(path);
    return info.isFile() ? `${info.size}|${info.mtimeMs}` : null;
  } catch {
    return null;
  }
}

/**
 * `--version` of a CLI, remembered while the file stays the same. Only for real executables:
 * an npm shim (.cmd) or script stays byte-identical when the package behind it is updated.
 */
export async function cachedCliVersion(candidate: string): Promise<string> {
  if (!isBinaryExecutable(candidate)) return readCliVersion(candidate);
  const stamp = await fileStamp(candidate);
  const cache = await loadVersionCache();
  const known = stamp ? cache.get(candidate) : undefined;
  if (known && known.stamp === stamp) return known.stdout;
  const stdout = await readCliVersion(candidate);
  if (stamp) {
    cache.set(candidate, { stamp, stdout });
    // Copies that were removed or replaced since drop out over time.
    if (cache.size > 64) cache.delete(cache.keys().next().value as string);
    saveVersionCache(cache);
  }
  return stdout;
}

function isBinaryExecutable(path: string): boolean {
  const extension = extname(path).toLowerCase();
  return process.platform === "win32" ? extension === ".exe" : extension === "";
}

/** Waits for the version cache file to be written (tests). */
export function flushCliVersionCache(): Promise<void> {
  return versionCacheWrite;
}

/** Where Sahkarmi keeps a newer OpenCode runtime it downloaded itself. Set once at startup. */
export function setRuntimeDirectory(directory: string): void {
  runtimeDirectory = directory;
}

/**
 * A newer OpenCode runtime that Sahkarmi downloaded and verified: <runtime>/opencode/<version>/.
 * The newest version wins, so an update takes over from the copy inside the installer.
 */
export function managedOpenCodePaths(platform: NodeJS.Platform = process.platform): string[] {
  if (!runtimeDirectory) return [];
  const root = join(runtimeDirectory, "opencode");
  if (!existsSync(root)) return [];
  const versions = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+\.\d+\.\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareVersionStrings);
  const newest = versions.at(-1);
  if (!newest) return [];
  const binary = platform === "win32" ? "opencode.exe" : "opencode";
  const path = join(root, newest, binary);
  return existsSync(path) ? [path] : [];
}

/**
 * A downloaded Google Antigravity runtime: <runtime>/antigravity/<version>/agy_acp_server(.exe).
 */
export function managedAntigravityPaths(platform: NodeJS.Platform = process.platform): string[] {
  if (!runtimeDirectory) return [];
  const root = join(runtimeDirectory, "antigravity");
  if (!existsSync(root)) return [];
  const versions = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(compareVersionStrings);
  const newest = versions.at(-1);
  if (!newest) return [];
  const binary = platform === "win32" ? "agy_acp_server.exe" : "agy_acp_server";
  const path = join(root, newest, binary);
  return existsSync(path) ? [path] : [];
}

function compareVersionStrings(left: string, right: string): number {
  const leftParts = left.split(".").map(Number);
  const rightParts = right.split(".").map(Number);
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Where a downloaded copy keeps its program inside its version folder. */
export function managedToolBinary(
  tool: "claude" | "codex",
  versionFolder: string,
  platform: NodeJS.Platform = process.platform,
): string {
  const suffix = platform === "win32" ? ".exe" : "";
  return tool === "claude"
    ? join(versionFolder, `claude${suffix}`)
    : join(versionFolder, "bin", `codex${suffix}`);
}

/**
 * The newest Claude Code or Codex that Sahkarmi downloaded itself: <runtime>/<tool>/<version>/.
 * Every version has its own folder, so an update never replaces a program that is running.
 */
export function managedRuntimeBinary(
  tool: "claude" | "codex",
  platform: NodeJS.Platform = process.platform,
): string | null {
  if (!runtimeDirectory) return null;
  const root = join(runtimeDirectory, tool);
  if (!existsSync(root)) return null;
  const versions = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+\.\d+\.\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareVersionStrings)
    .reverse();
  for (const version of versions) {
    const binary = managedToolBinary(tool, join(root, version), platform);
    if (existsSync(binary)) return binary;
  }
  return null;
}

/** Sahkarmi's own copy when it is newer than the one found on this computer. */
async function newerManagedCopy(
  found: { executable: string; version: string } | null,
  managed: string | null,
  parseVersion: (stdout: string) => string,
): Promise<{ executable: string; version: string } | null> {
  if (!managed || managed === found?.executable) return null;
  try {
    const version = parseVersion(await cachedCliVersion(managed));
    return !found || compareVersionStrings(version, found.version) > 0
      ? { executable: managed, version }
      : null;
  } catch {
    return null;
  }
}

/** Codex downloaded by the Connect button: <tools>/codex/bin/codex(.exe). */
export function managedCodexPath(platform: NodeJS.Platform = process.platform): string | null {
  if (!toolsDirectory) return null;
  return join(toolsDirectory, "codex", "bin", platform === "win32" ? "codex.exe" : "codex");
}

/**
 * Claude Code ships inside Sahkarmi with the Claude Agent SDK (one native binary per platform).
 * Packaged builds unpack it from the asar archive so it can run.
 */
export function bundledClaudePaths(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
  resourcesPath: string | undefined = (process as { resourcesPath?: string }).resourcesPath,
): string[] {
  const binary = platform === "win32" ? "claude.exe" : "claude";
  const packageDir = join("node_modules", "@anthropic-ai", `claude-agent-sdk-${platform}-${arch}`);
  const paths: string[] = [];
  if (resourcesPath) paths.push(join(resourcesPath, "app.asar.unpacked", packageDir, binary));
  paths.push(resolve(packageDir, binary));
  return paths;
}

export async function resolveCodexCli(): Promise<CodexCliInfo> {
  const override = process.env.SAHKARMI_CODEX_PATH?.trim();
  const candidates = await collectCandidates("codex", override);
  let downloadedCopy: string | null = null;
  if (!override) {
    const connectCopy = managedCodexPath();
    if (connectCopy) candidates.push(connectCopy);
    downloadedCopy = managedRuntimeBinary("codex");
  }

  const problems: CodexCliError[] = [];
  let found: CodexCliInfo | null = null;
  for (const candidate of candidates) {
    if (!(await isExecutable(candidate))) continue;
    try {
      const version = parseCodexVersion(await cachedCliVersion(candidate));
      if (!meetsMinimumCodexVersion(version)) {
        problems.push(
          new CodexCliError(
            `Codex CLI ${version} is too old. Sahkarmi requires ${MINIMUM_CODEX_VERSION} or newer.`,
            "outdated",
          ),
        );
        continue;
      }
      found = { executable: candidate, version };
      break;
    } catch (error) {
      problems.push(
        error instanceof CodexCliError
          ? error
          : new CodexCliError("Codex CLI was found but could not be started.", "invalid"),
      );
    }
  }

  const newer = await newerManagedCopy(found, downloadedCopy, parseCodexVersion);
  if (newer) return newer;
  if (found) return found;
  const outdated = problems.find((problem) => problem.code === "outdated");
  if (outdated) throw outdated;
  if (problems.length > 0) {
    throw new CodexCliError(
      "Codex CLI was found but could not be started. Run `codex --version` in a new terminal.",
      "invalid",
    );
  }
  throw new CodexCliError(
    "Codex CLI was not found. Install Codex, run `codex login`, then restart Sahkarmi.",
    "missing",
  );
}

/**
 * The Claude SDK starts the CLI directly, without a shell, and Windows refuses to start a
 * .cmd or .bat that way ("spawn EINVAL"). `where claude` lists the npm claude.cmd before
 * claude.exe, so real executables and the bundled binary go first and scripts go last.
 */
export function orderClaudeCandidates(
  found: string[],
  bundled: string[],
  platform: NodeJS.Platform = process.platform,
): string[] {
  if (platform !== "win32") return [...found, ...bundled];
  const isScript = (path: string) => [".cmd", ".bat"].includes(extname(path).toLowerCase());
  return [
    ...new Set([...found.filter((path) => !isScript(path)), ...bundled, ...found.filter(isScript)]),
  ];
}

export async function resolveClaudeCli(
  bundled: string[] = bundledClaudePaths(),
): Promise<ClaudeCliInfo> {
  const override = process.env.SAHKARMI_CLAUDE_PATH?.trim();
  const candidates = override
    ? [override]
    : orderClaudeCandidates(await collectCandidates("claude", undefined), bundled);
  const downloadedCopy = override ? null : managedRuntimeBinary("claude");

  let sawExecutable = false;
  let found: ClaudeCliInfo | null = null;
  for (const candidate of candidates) {
    if (!(await isExecutable(candidate))) continue;
    sawExecutable = true;
    try {
      found = {
        executable: candidate,
        version: parseClaudeVersion(await cachedCliVersion(candidate)),
      };
      break;
    } catch {
      // Try the next candidate.
    }
  }

  const newer = await newerManagedCopy(found, downloadedCopy, parseClaudeVersion);
  if (newer) return newer;
  if (found) return found;
  if (sawExecutable) {
    throw new CodexCliError(
      "Claude CLI was found but could not be started. Run `claude --version` in a new terminal.",
      "invalid",
    );
  }
  throw new CodexCliError(
    "Claude CLI was not found. Install Claude Code, run `claude auth login`, then restart Sahkarmi.",
    "missing",
  );
}

/**
 * Google's Antigravity ACP server (agy_acp_server), downloaded by the Connect button into
 * <runtime>/antigravity/<version>/. The Antigravity IDE itself is not an agent server and is never used.
 */
export async function resolveAntigravityCli(): Promise<AcpCliInfo> {
  const override = process.env.SAHKARMI_ANTIGRAVITY_PATH?.trim();
  const managed = override ? [] : managedAntigravityPaths();
  const candidates = override
    ? [override]
    : [...managed, ...(await collectCandidates("agy_acp_server", undefined))];
  for (const candidate of candidates) {
    if (!(await isExecutable(candidate))) continue;
    return {
      executable: candidate,
      version: antigravityVersionOf(candidate),
      bundled: managed.includes(candidate),
    };
  }
  throw new CodexCliError(
    "Google Antigravity is not set up yet. Use Connect to set it up.",
    "missing",
  );
}

/** The version folder a managed agy_acp_server sits in, or "unknown" for a copy found on PATH. */
function antigravityVersionOf(executable: string): string {
  const parent = basename(dirname(executable));
  return /^\d+\.\d+\.\d+$/.test(parent) ? parent : "unknown";
}

/**
 * OpenCode ships inside Sahkarmi (resources/bin) so free models work with no install.
 * A runtime that Sahkarmi downloaded itself is newer than the copy in the installer and wins.
 * A user-installed `opencode` on PATH is used only when no bundled copy exists.
 */
export async function resolveOpenCodeCli(
  bundledCandidates: string[] = bundledOpenCodePaths(),
): Promise<AcpCliInfo> {
  const override = process.env.SAHKARMI_OPENCODE_PATH?.trim();
  const managed = override ? [] : managedOpenCodePaths();
  const bundled = override ? [] : bundledCandidates;
  const candidates = override
    ? [override]
    : [...managed, ...bundled, ...(await collectCandidates("opencode", undefined))];
  for (const candidate of candidates) {
    if (!(await isExecutable(candidate))) continue;
    try {
      return {
        executable: candidate,
        version: parseSemver(await cachedCliVersion(candidate), "OpenCode"),
        bundled: managed.includes(candidate) || bundled.includes(candidate),
      };
    } catch {
      // Try the next executable candidate.
    }
  }
  throw new CodexCliError(
    "OpenCode was not found. Reinstall Sahkarmi, or install it with `npm install -g opencode-ai`.",
    "missing",
  );
}

export function bundledOpenCodePaths(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
  resourcesPath: string | undefined = (process as { resourcesPath?: string }).resourcesPath,
): string[] {
  const binary = platform === "win32" ? "opencode.exe" : "opencode";
  const builderOs = platform === "darwin" ? "mac" : platform === "win32" ? "win" : "linux";
  const paths: string[] = [];
  if (resourcesPath) paths.push(join(resourcesPath, "bin", binary));
  // Development checkout: `bun run fetch:opencode` downloads it here.
  paths.push(resolve("build", "opencode", `${builderOs}-${arch}`, binary));
  return paths;
}

function parseSemver(output: string, label: string): string {
  const match = output.match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) throw new CodexCliError(`Unable to read the ${label} version.`, "invalid");
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function parseCodexVersion(output: string): string {
  const version = firstVersion(output, /(?:codex-cli\s+)?(\d+)\.(\d+)\.(\d+)/i);
  if (!version) throw new CodexCliError("Unable to read the Codex CLI version.", "invalid");
  return version;
}

/** The first x.y.z the pattern finds, with leading zeros dropped from each number. */
function firstVersion(output: string, pattern: RegExp): string | null {
  const match = pattern.exec(output);
  if (!match) return null;
  return [match[1], match[2], match[3]].map((part) => String(Number(part))).join(".");
}

export function parseClaudeVersion(output: string): string {
  const version = firstVersion(output, /(\d+)\.(\d+)\.(\d+)(?:\s+\(Claude Code\))?/i);
  if (!version) throw new CodexCliError("Unable to read the Claude CLI version.", "invalid");
  return version;
}

function meetsMinimumCodexVersion(version: string): boolean {
  const have = version.split(".").map(Number);
  const need = MINIMUM_CODEX_VERSION.split(".").map(Number);
  for (let index = 0; index < need.length; index += 1) {
    const difference = (have[index] ?? 0) - (need[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return true;
}

/**
 * Places a command may live: a configured path alone, or what the system PATH lookup finds
 * followed by the usual install folders. Each path appears once.
 */
async function collectCandidates(
  command: string,
  configuredPath: string | undefined,
): Promise<string[]> {
  const configured = configuredPath?.trim();
  if (configured) return [configured];

  const paths: string[] = [];
  if (process.platform === "win32") {
    try {
      const { stdout } = await runProgram("where.exe", [command], {
        timeout: LOOKUP_TIMEOUT_MS,
        maxBuffer: OUTPUT_LIMIT_BYTES,
        windowsHide: true,
      });
      for (const line of stdout.split(/\r?\n/)) {
        const path = line.trim();
        if (path) paths.push(path);
      }
    } catch {
      // Not on PATH: the usual install folders below still count.
    }
    paths.push(...windowsFallbackPaths(command));
  } else {
    try {
      // Packaged macOS apps get a narrow PATH; the login shell knows where tools were installed.
      const { stdout } = await runProgram("/bin/zsh", ["-lic", `command -v ${command}`], {
        timeout: LOOKUP_TIMEOUT_MS,
        maxBuffer: OUTPUT_LIMIT_BYTES,
      });
      const path = stdout.trim();
      if (path) paths.push(path);
    } catch {
      // Not found by the shell: the usual install folders below still count.
    }
    paths.push(...posixFallbackPaths(command));
  }
  return [...new Set(paths)];
}

/** Folders Windows installers and package managers usually put a command in, most likely first. */
export function windowsFallbackPaths(
  command: string,
  userHome: string = homedir(),
  environment: NodeJS.ProcessEnv = process.env,
): string[] {
  const roaming = environment.APPDATA?.trim() || null;
  const local = environment.LOCALAPPDATA?.trim() || null;
  const paths: string[] = [];
  if (local && command === "codex") {
    paths.push(win32.join(local, "Programs", "OpenAI", "Codex", "bin", "codex.exe"));
  }
  if (local && command === "claude") {
    paths.push(win32.join(local, "Microsoft", "WinGet", "Links", "claude.exe"));
  }
  if (roaming) paths.push(win32.join(roaming, "npm", `${command}.cmd`));
  paths.push(
    win32.join(userHome, ".local", "bin", `${command}.exe`),
    win32.join(userHome, ".bun", "bin", `${command}.exe`),
    win32.join(userHome, ".bun", "bin", `${command}.cmd`),
  );
  if (local) {
    paths.push(
      win32.join(local, "pnpm", `${command}.exe`),
      win32.join(local, "pnpm", `${command}.cmd`),
    );
  }
  return paths;
}

function posixFallbackPaths(command: string): string[] {
  const home = homedir();
  const paths = [join(home, ".local", "bin", command)];
  if (command === "claude") paths.push(join(home, ".claude", "local", "claude"));
  if (command === "opencode") paths.push(join(home, ".opencode", "bin", "opencode"));
  paths.push(
    join(home, ".npm-global", "bin", command),
    join(home, ".bun", "bin", command),
    join("/opt/homebrew/bin", command),
    join("/usr/local/bin", command),
  );
  return paths;
}

/**
 * `--version` of a 200 MB single-file binary (OpenCode, Google's agent) can take well over
 * 5 s on a cold or busy disk; a short timeout made a working runtime look "not installed".
 */
const CLI_VERSION_TIMEOUT_MS = 25_000;

/** The standard output of `<candidate> --version`; rejects when it cannot run or fails. */
async function readCliVersion(candidate: string): Promise<string> {
  const limits = {
    timeout: CLI_VERSION_TIMEOUT_MS,
    maxBuffer: OUTPUT_LIMIT_BYTES,
    windowsHide: true,
  };
  const isScript = [".cmd", ".bat"].includes(extname(candidate).toLowerCase());
  if (process.platform === "win32" && isScript) {
    // A .cmd or .bat only runs through the command processor. The whole line is quoted once
    // more for `/s`, and `%` is doubled so cmd does not read it as a variable.
    const shell = process.env.ComSpec?.trim() || "cmd.exe";
    const line = `""${candidate.replace(/%/g, "%%")}" --version"`;
    const stdout = await runOffThread(shell, ["/d", "/s", "/c", line], {
      ...limits,
      windowsVerbatimArguments: true,
    });
    return stdout;
  }
  const stdout = await runOffThread(candidate, ["--version"], limits);
  return stdout;
}

async function isExecutable(path: string): Promise<boolean> {
  try {
    await access(path, process.platform === "win32" ? constants.F_OK : constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
