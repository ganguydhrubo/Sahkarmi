import { cp, mkdir, readdir, rename } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/** Sahkarmi's own Claude sign-in lives here, apart from the owner's Claude Code sign-in. */
export const CLAUDE_ACCOUNT_DIR = "claude-account";

/** Claude keeps a session's transcript under projects/<cwd with separators as dashes>. */
const SAHKARMI_PROJECT = /-Sahkarmi-Coworkers-/i;

/**
 * Gives every Claude process Sahkarmi starts (sign-in, sign-in check, coworker sessions, model
 * list) its own config folder through CLAUDE_CONFIG_DIR. Sharing ~/.claude with Claude Code
 * meant one .credentials.json for two accounts: whichever signed in or refreshed last won, so
 * Sahkarmi kept flipping to "sign-in required" and queued every message to a Claude coworker.
 *
 * Existing coworker transcripts move into the new folder once, so their chats still resume.
 * An owner-set CLAUDE_CONFIG_DIR is kept as it is.
 */
export async function useOwnClaudeAccount(
  userData: string,
  home = homedir(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const preset = env.CLAUDE_CONFIG_DIR?.trim();
  if (preset) return preset;
  const dir = join(userData, CLAUDE_ACCOUNT_DIR);
  const projects = join(dir, "projects");
  await mkdir(projects, { recursive: true });
  const oldProjects = join(home, ".claude", "projects");
  const moved = new Set(await readdir(projects).catch(() => [] as string[]));
  for (const name of await readdir(oldProjects).catch(() => [] as string[])) {
    if (!SAHKARMI_PROJECT.test(name) || moved.has(name)) continue;
    const from = join(oldProjects, name);
    const to = join(projects, name);
    // Same drive, so a rename is instant. Windows can hold a just-written file for a moment
    // (a virus scan): try the rename a few times; a file that stays locked (Claude still
    // running) falls back to a copy.
    if (!(await renameSoon(from, to))) {
      await cp(from, to, { recursive: true, errorOnExist: false }).catch(() => undefined);
    }
  }
  env.CLAUDE_CONFIG_DIR = dir;
  return dir;
}

/** A rename, tried up to three times 50 ms apart; true when it moved. */
async function renameSoon(from: string, to: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await rename(from, to);
      return true;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  return false;
}
