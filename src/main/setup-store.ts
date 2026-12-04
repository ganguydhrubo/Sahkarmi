import { readFile, writeFile } from "node:fs/promises";
import { type AgentProviderId, type AppSetupState, isAgentProvider } from "../shared/ipc";

const FORMAT_VERSION = 2;

function notCompleted(): AppSetupState {
  return { completed: false, preferredProvider: null };
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as NodeJS.ErrnoException).code === "ENOENT"
  );
}

function stateFromStored(value: unknown): AppSetupState {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return notCompleted();
  }
  const record = value as Record<string, unknown>;
  if (
    record.version !== FORMAT_VERSION ||
    !isAgentProvider(record.preferredProvider) ||
    typeof record.completedAt !== "string"
  ) {
    return notCompleted();
  }
  return { completed: true, preferredProvider: record.preferredProvider };
}

/** Read the first-run setup file. Missing or unreadable content means setup is not done. */
export async function readSetupState(path: string): Promise<AppSetupState> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    if (isMissingFile(error)) return notCompleted();
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return notCompleted();
  }
  return stateFromStored(parsed);
}

/** Record that setup finished with the given provider (compact v2 JSON, owner-only file). */
export async function writeSetupState(
  path: string,
  preferredProvider: AgentProviderId,
): Promise<AppSetupState> {
  const stored = {
    version: FORMAT_VERSION,
    preferredProvider,
    completedAt: new Date().toISOString(),
  };
  await writeFile(path, `${JSON.stringify(stored)}\n`, { encoding: "utf8", mode: 0o600 });
  return { completed: true, preferredProvider };
}
