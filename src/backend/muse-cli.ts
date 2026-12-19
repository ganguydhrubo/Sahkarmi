import { execFile } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, join, win32 } from "node:path";
import { promisify } from "node:util";
import { type AcpCliInfo, CodexCliError } from "./cli";
import { envForProvider } from "./secret-store";

const execFileAsync = promisify(execFile);

/**
 * Meta Muse route 2: Meta's own `muse` program (Muse Code), driven over Meta's Muse Session
 * Protocol (`muse serve`, JSON-RPC 2.0 over stdio, one message per line). Every fact here is from
 * Meta's pages, read on 19 Dec 2026: dev.meta.ai/docs/muse-code (+ /auth, /permissions,
 * /configuration) and Meta's SDK documentation (meta-models.github.io/muse-code-sdk/1.5:
 * guides/msp-wire, guides/msp-concepts, guides/host-operations and the generated reference).
 * Sahkarmi never installs Muse Code and never signs in for the person: it starts the official
 * program, and the person signs in on Meta's own page.
 */

export const MUSE_COMMAND = "muse";
/** Meta's one-line installer for Windows (dev.meta.ai/docs/muse-code); shown, never run. */
export const MUSE_INSTALL_WINDOWS = "irm https://dev.meta.ai/install.ps1 | iex";
export const MUSE_INSTALL_UNIX = "curl -fsSL https://dev.meta.ai/install.sh | bash";
export const MUSE_DOCS_URL = "https://dev.meta.ai/docs/muse-code";

/**
 * Switches that turn Muse Code's own guardrails off. They are never passed: Sahkarmi's gate and
 * Muse's sandbox both stay on (owner's rule for this route).
 */
export const FORBIDDEN_MUSE_ARGS: readonly string[] = [
  "--yolo",
  "--disable-sandbox",
  "--disable-approval",
  "--approval-judge",
];

export interface MuseServeOptions {
  /**
   * The sign-in host: no shell, no file writes (`--disable-shell --disable-write`), so nothing a
   * model asks for can act while the person signs in.
   */
  signInOnly?: boolean;
  /**
   * Muse Code lets file writes inside the session's own folders through without asking, in every
   * approval mode (dev.meta.ai/docs/muse-code/permissions). When the owner's levels say such a
   * write must be asked about, the host starts with `--disable-write`, so writes cannot happen
   * behind Sahkarmi's gate.
   */
  writesNeedApproval?: boolean;
}

/** The arguments of `muse serve`. Never a switch that turns approval or the sandbox off. */
export function museServeArgs(options: MuseServeOptions = {}): string[] {
  const args = ["serve"];
  if (options.signInOnly) args.push("--disable-shell", "--disable-write");
  else if (options.writesNeedApproval) args.push("--disable-write");
  assertSafeMuseArgs(args);
  return args;
}

export function assertSafeMuseArgs(args: readonly string[]): void {
  for (const arg of args) {
    const name = arg.split("=", 1)[0] ?? arg;
    if (FORBIDDEN_MUSE_ARGS.includes(name)) {
      throw new Error(`Sahkarmi never starts Muse Code with ${name}.`);
    }
    // `-c permissions.*` is refused by Muse itself; Sahkarmi sends no `-c` at all.
    if (arg === "-c" || arg === "--config") throw new Error("Sahkarmi sends no Muse settings.");
  }
}

/**
 * The child's environment: only Muse's own variables, no other provider's key. Muse checks
 * META_API_KEY first, then a stored key, then the browser sign-in (dev.meta.ai/docs/muse-code/auth),
 * so an inherited key would hide the person's own sign-in: it is removed. Auto-update stays off
 * so the program does not change under a running coworker.
 */
export function museChildEnv(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const env = envForProvider("muse", base);
  for (const name of Object.keys(env)) {
    if (name.toUpperCase() === "META_API_KEY") delete env[name];
  }
  env.MUSE_NO_AUTO_UPDATE = "1";
  return env;
}

/**
 * Where Muse Code keeps its sign-in. NOT documented by Meta: the host guide names the settings
 * folder (~/.config/muse/, moved by XDG_CONFIG_HOME, anchored by HOME) and the data folder
 * (~/.local/share/muse/, XDG_DATA_HOME), but not the credential file, and it may be the system's
 * key store instead. Everything that swaps accounts goes through this one function, so the first
 * real Muse sign-in can correct it in one place. Needs one real Muse account to prove.
 */
export const MUSE_CREDENTIAL_FILE = "credentials.json";

export function museCredentialPath(env: NodeJS.ProcessEnv = process.env, home = homedir()): string {
  const anchor = env.HOME?.trim() || home;
  const config = env.XDG_CONFIG_HOME?.trim() || join(anchor, ".config");
  return join(config, "muse", MUSE_CREDENTIAL_FILE);
}

/** Lines Muse writes to stderr may name the account or carry a key: both are hidden in logs. */
export function scrubMuseText(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[account]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [hidden]")
    .replace(/\bLLM_[\w-]+/g, "[key]")
    .replace(/\b(?:sk|pk|rk|ya29|eyJ)[\w.-]{12,}/g, "[key]")
    .replace(/\b(token|key|secret|password|code)(\s*[=:]\s*)\S+/gi, "$1$2[hidden]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[hidden]");
}

export type MuseLookup =
  | { kind: "found"; executable: string }
  | { kind: "shim-only"; shim: string }
  | { kind: "missing" };

export interface MuseLookupOptions {
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  home?: string;
  exists?: (path: string) => Promise<boolean>;
  readText?: (path: string) => Promise<string | null>;
}

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

/** Folders a per-user install may use besides PATH (Meta only says "on your path"). */
function extraMuseFolders(platform: NodeJS.Platform, home: string, env: NodeJS.ProcessEnv) {
  if (platform !== "win32")
    return [join(home, ".local", "bin"), "/usr/local/bin", "/opt/homebrew/bin"];
  const localAppData = env.LOCALAPPDATA ?? win32.join(home, "AppData", "Local");
  return [win32.join(home, ".local", "bin"), win32.join(localAppData, "Programs", "muse", "bin")];
}

/**
 * Finds the real `muse` program. On Windows a `.cmd`/`.bat` shim needs special quoting and was
 * seen failing to start, so only a real `muse.exe` is started: a shim is read for the program it
 * calls, and when it names none Sahkarmi says so plainly instead of a broken start.
 */
export async function findMuse(options: MuseLookupOptions = {}): Promise<MuseLookup> {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const home = options.home ?? homedir();
  const has = options.exists ?? exists;
  const readText = options.readText ?? ((path: string) => readFile(path, "utf8").catch(() => null));
  const windows = platform === "win32";
  const joinPath = windows ? win32.join : join;
  const override = env.SAHKARMI_MUSE_PATH?.trim();
  const candidates: string[] = [];
  if (override) candidates.push(override);
  else {
    const folders = [
      ...(env.PATH ?? env.Path ?? "").split(windows ? ";" : delimiter),
      ...extraMuseFolders(platform, home, env),
    ].filter(Boolean);
    for (const folder of folders) {
      if (windows) {
        for (const extension of [".exe", ".cmd", ".bat"]) {
          candidates.push(joinPath(folder, `${MUSE_COMMAND}${extension}`));
        }
      } else candidates.push(joinPath(folder, MUSE_COMMAND));
    }
  }
  let shim: string | null = null;
  for (const candidate of candidates) {
    if (!(await has(candidate))) continue;
    // A script path only ever comes from the test/development override (see museLaunch).
    const runnable = candidate === override ? /\.(?:exe|c?js|mjs)$/i : /\.exe$/i;
    if (!windows || runnable.test(candidate)) return { kind: "found", executable: candidate };
    if (/\.(?:cmd|bat)$/i.test(candidate)) {
      const target = shimTarget(await readText(candidate), win32.dirname(candidate));
      if (target && (await has(target))) return { kind: "found", executable: target };
      shim ??= candidate;
    }
  }
  return shim ? { kind: "shim-only", shim } : { kind: "missing" };
}

/** The `.exe` a Windows shim starts, read from its text (`%~dp0` is the shim's folder). */
export function shimTarget(text: string | null, folder: string): string | null {
  if (!text) return null;
  const match = /"?((?:%~dp0|%dp0%)\\?[^"\r\n]*?\.exe|[A-Za-z]:\\[^"\r\n]*?\.exe)"?/i.exec(text);
  const raw = match?.[1];
  if (!raw) return null;
  const relativePart = raw.replace(/^(?:%~dp0|%dp0%)\\?/i, "");
  const path =
    relativePart === raw && win32.isAbsolute(raw) ? raw : win32.resolve(folder, relativePart);
  return /\.exe$/i.test(path) ? path : null;
}

export const MUSE_NOT_INSTALLED =
  "Muse Code is not installed on this computer. Install it yourself from Meta's page (dev.meta.ai/docs/muse-code), then click Connect again.";
export const MUSE_SHIM_ONLY =
  "Muse Code is installed here only as a script launcher, which Sahkarmi cannot start safely on Windows. Install it with Meta's own installer from dev.meta.ai/docs/muse-code (it puts muse.exe on your path), then click Connect again.";

/** The program and its version, or a plain message when it cannot be started. */
export async function resolveMuseCli(options: MuseLookupOptions = {}): Promise<AcpCliInfo> {
  const found = await findMuse(options);
  if (found.kind === "missing") throw new CodexCliError(MUSE_NOT_INSTALLED, "missing");
  if (found.kind === "shim-only") throw new CodexCliError(MUSE_SHIM_ONLY, "invalid");
  let version = "installed";
  if (!options.exists) {
    try {
      const launch = museLaunch(found.executable, ["--version"]);
      const { stdout } = await execFileAsync(launch.command, launch.args, {
        timeout: 10_000,
        windowsHide: true,
        env: museChildEnv(options.env ?? process.env),
      });
      version = /\d+\.\d+(?:\.\d+)?/.exec(stdout)?.[0] ?? version;
    } catch {
      // Being found is enough; the handshake reports the server version.
    }
  }
  return { executable: found.executable, version, bundled: false };
}

/**
 * How the program is started: directly, never through a shell. A script path (tests and
 * development only, through SAHKARMI_MUSE_PATH) runs under this Node.
 */
export function museLaunch(
  executable: string,
  args: string[],
): { command: string; args: string[] } {
  if (/\.(?:c|m)?js$/i.test(executable)) {
    return { command: process.execPath, args: [executable, ...args] };
  }
  if (/\.(?:cmd|bat|ps1)$/i.test(executable)) throw new Error(MUSE_SHIM_ONLY);
  return { command: executable, args };
}
