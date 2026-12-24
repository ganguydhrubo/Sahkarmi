import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/** Files and folders that show the owner (or a finished install) already uses this folder. */
const OWN_SETUP = ["package.json", "package-lock.json", "plugin", "plugins", "tool", "tools"];

/**
 * On a computer that never ran it, OpenCode installs its plugin library from npm by itself, inside
 * its own process: for a minute or more it kept one core busy, took 1 GB of memory and answered
 * nothing, so a new user's first task failed. Sahkarmi uses no OpenCode plugins. OpenCode skips
 * the install when `node_modules` exists and the lock file names the library, so that is what this
 * writes. A real `npm install` there later reads the same lock and installs the library properly.
 */
export async function skipOpenCodePluginInstall(
  home = homedir(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  const folder = join(env.XDG_CONFIG_HOME || join(home, ".config"), "opencode");
  if (OWN_SETUP.some((name) => existsSync(join(folder, name)))) return false;
  try {
    await mkdir(join(folder, "node_modules"), { recursive: true });
    const lock = {
      name: "opencode",
      lockfileVersion: 3,
      packages: { "": { dependencies: { "@opencode-ai/plugin": "*" } } },
    };
    await writeFile(join(folder, "package-lock.json"), `${JSON.stringify(lock, null, 2)}\n`);
    return true;
  } catch {
    // Without the note OpenCode only starts slowly, as before.
    return false;
  }
}
