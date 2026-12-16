#!/usr/bin/env node
// Starts the Sahkarmi Hands-on helper in MCP mode and checks the handshake and its six tools.
// Usage: node scripts/handson-smoke.mjs <path-to-helper> [extra args...]
// No shell, a minimal environment (no provider keys) and no model config, as Sahkarmi will run it.
import { spawn } from "node:child_process";

const EXPECTED_TOOLS = [
  "desktop_act",
  "desktop_observe",
  "overlay_annotate",
  "session_resume",
  "session_status",
  "session_stop",
];
const LIMIT_MS = 30_000;

const [binary, ...extra] = process.argv.slice(2);
if (!binary) {
  console.error("Usage: node scripts/handson-smoke.mjs <path-to-helper> [extra args...]");
  process.exit(2);
}

const KEEP = [
  "PATH",
  "SystemRoot",
  "SYSTEMROOT",
  "TEMP",
  "TMP",
  "HOME",
  "USERPROFILE",
  "LOCALAPPDATA",
  "APPDATA",
];
const env = Object.fromEntries(
  KEEP.filter((key) => process.env[key]).map((key) => [key, process.env[key]]),
);

const child = spawn(binary, ["mcp", ...extra], {
  env,
  shell: false,
  stdio: ["pipe", "pipe", "pipe"],
});
let stderr = "";
child.stderr.on("data", (chunk) => {
  stderr += chunk;
});

const pending = new Map();
let buffer = "";
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  for (let newline = buffer.indexOf("\n"); newline >= 0; newline = buffer.indexOf("\n")) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    if (!line) continue;
    const message = JSON.parse(line);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  }
});

let nextId = 1;
function request(method, params = {}) {
  const id = nextId++;
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  return new Promise((resolve) => pending.set(id, resolve));
}

function fail(reason) {
  console.error(`Hands-on smoke FAILED: ${reason}`);
  if (stderr.trim()) console.error(`helper stderr:\n${stderr.trim().slice(-2000)}`);
  child.kill();
  process.exit(1);
}

const timer = setTimeout(() => fail(`no answer within ${LIMIT_MS / 1000} s`), LIMIT_MS);
child.on("error", (error) => fail(`could not start: ${error.message}`));
child.on("exit", (code) => {
  if (pending.size > 0) fail(`helper exited early with code ${code}`);
});

const started = Date.now();
const init = await request("initialize", {
  protocolVersion: "2025-06-18",
  capabilities: {},
  clientInfo: { name: "sahkarmi-smoke", version: "0" },
});
if (init.error) fail(`initialize: ${JSON.stringify(init.error)}`);
child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);

const listed = await request("tools/list");
if (listed.error) fail(`tools/list: ${JSON.stringify(listed.error)}`);
const names = (listed.result?.tools ?? []).map((tool) => tool.name).sort();
if (JSON.stringify(names) !== JSON.stringify(EXPECTED_TOOLS)) {
  fail(`tools were ${JSON.stringify(names)}, expected ${JSON.stringify(EXPECTED_TOOLS)}`);
}

const status = await request("tools/call", { name: "session_status", arguments: {} });
if (status.error) fail(`session_status: ${JSON.stringify(status.error)}`);

clearTimeout(timer);
console.log(
  JSON.stringify(
    {
      ok: true,
      server: init.result?.serverInfo ?? null,
      protocolVersion: init.result?.protocolVersion ?? null,
      tools: names,
      sessionStatus: status.result?.content?.[0]?.text?.slice(0, 400) ?? null,
      answeredInMs: Date.now() - started,
    },
    null,
    2,
  ),
);
child.stdin.end();
child.kill();
process.exit(0);
