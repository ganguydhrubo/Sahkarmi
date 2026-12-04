import { rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

// macOS profile location only; on Windows this script finds nothing to reset.
const devProfile = join(homedir(), "Library", "Application Support", "Sahkarmi Dev");

async function profileExists(): Promise<boolean> {
  try {
    await stat(devProfile);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

if (await profileExists()) {
  await rm(devProfile, { recursive: true, force: true });
  console.log("Sahkarmi dev state reset.");
  console.log("Agent workspaces and CLI sessions were not changed.");
} else {
  console.log(`No Sahkarmi dev state found at ${devProfile}.`);
}
