import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bundledOpenCodePaths } from "./cli";

/**
 * Sahkarmi's tools for an AI program that takes tool servers only as a program to start (stdio),
 * not over local HTTP (A11 G5.2). The AI starts this small script; it passes each line to
 * Sahkarmi's own local server and the answer back. It runs in the free AI's program that already
 * ships with the app, so nothing more is downloaded.
 */
export const TOOL_BRIDGE_SCRIPT = `const url = process.env.SAHKARMI_TOOL_URL;
let rest = "", open = 0, ended = false;
const done = () => { if (ended && open === 0) process.exit(0); };
async function pass(line) {
  let id;
  try { id = JSON.parse(line).id; } catch { return; }
  open += 1;
  try {
    // No time limit: a tool may wait for the owner's yes.
    const answer = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: line, timeout: false });
    const text = (await answer.text()).trim();
    if (text) process.stdout.write(text + "\\n");
    else if (id !== undefined && id !== null) throw new Error("empty");
  } catch {
    if (id !== undefined && id !== null)
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32000, message: "Sahkarmi did not answer." } }) + "\\n");
  }
  open -= 1;
  done();
}
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  rest += chunk;
  const lines = rest.split("\\n");
  rest = lines.pop();
  for (const line of lines) if (line.trim()) void pass(line);
});
process.stdin.on("end", () => { ended = true; done(); });
`;

/** The program that runs the bridge, or null when this copy of the app has none. */
export function toolBridgeProgram(): string | null {
  const set = process.env.SAHKARMI_TOOL_BRIDGE;
  if (set !== undefined) return set || null;
  return bundledOpenCodePaths().find((path) => existsSync(path)) ?? null;
}

/** The tool server to name to the AI (ACP's stdio form), or null without a program for it. */
export function bridgedToolServer(dir: string, name: string, url: string): object | null {
  const command = toolBridgeProgram();
  if (!command) return null;
  mkdirSync(dir, { recursive: true });
  const script = join(dir, "tool-bridge.mjs");
  // Our own empty settings file: without it the program would read (and run!) a bunfig.toml that
  // lies in the coworker's folder.
  const settings = join(dir, "tool-bridge.toml");
  writeFileSync(script, TOOL_BRIDGE_SCRIPT, { mode: 0o600 });
  writeFileSync(settings, "", { mode: 0o600 });
  return {
    name,
    command,
    args: [`--config=${settings}`, "--no-env-file", script],
    env: [
      { name: "BUN_BE_BUN", value: "1" },
      { name: "SAHKARMI_TOOL_URL", value: url },
    ],
  };
}
