// Proves a packaged Sahkarmi sends its usage batch: starts the built app with the usage relay
// pointed at a small server on this machine and waits for one "usage_events" batch that says
// the expected system ("darwin" on a Mac runner, "win32" on the Windows control).
//
// SAHKARMI_USAGE_RELAY_STRICT=1 keeps the same start-up check a released copy runs (packaged,
// named Sahkarmi, a supported system), so a check that skips one system fails here.
// Nothing leaves the machine: the relay address is 127.0.0.1 and the profile is a temp folder.
//
//   bun scripts/usage-relay-smoke.ts <app executable> <darwin|win32>
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [appArg, expectedOs] = process.argv.slice(2);
if (!appArg || (expectedOs !== "darwin" && expectedOs !== "win32")) {
  console.error("Usage: bun scripts/usage-relay-smoke.ts <app executable> <darwin|win32>");
  process.exit(2);
}
const executable = resolve(appArg);
const WAIT_MS = Number(process.env.USAGE_SMOKE_WAIT_MS) || 180_000;

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      text += chunk;
    });
    request.on("end", () => done(text));
    request.on("error", fail);
  });
}

function stop(child: ChildProcess): Promise<void> {
  return new Promise((done) => {
    if (child.exitCode !== null || child.pid === undefined) return done();
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      done();
    }, 10_000);
    child.once("exit", () => {
      clearTimeout(timer);
      done();
    });
    if (process.platform === "win32") {
      execFile("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"], () => undefined);
    } else {
      child.kill("SIGTERM");
    }
  });
}

const seen: string[] = [];
let resolveBatch: (batch: Record<string, unknown>) => void = () => undefined;
const batchArrived = new Promise<Record<string, unknown>>((done) => {
  resolveBatch = done;
});

const server = createServer(async (request, response) => {
  const text = request.method === "POST" ? await readBody(request) : "";
  response.writeHead(200, { "content-type": "application/json" });
  response.end('{"ok":true}');
  if (!text) return;
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    seen.push(String(data.event));
    console.log(`relay got: ${String(data.event)} (${Buffer.byteLength(text)} bytes)`);
    if (data.event === "usage_events") resolveBatch(data);
  } catch {
    seen.push("not json");
  }
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const port = (server.address() as AddressInfo).port;

const profile = await mkdtemp(join(tmpdir(), "sahkarmi-usage-smoke-"));
const child = spawn(executable, [`--user-data-dir=${profile}`], {
  env: {
    ...process.env,
    SAHKARMI_USAGE_RELAY_URL: `http://127.0.0.1:${port}/`,
    SAHKARMI_USAGE_RELAY_STRICT: "1",
    SAHKARMI_USAGE_FLUSH_MS: "5000",
    SAHKARMI_SITE_NOTES_URL: `http://127.0.0.1:${port}/notes.json`,
    SAHKARMI_CODEX_PATH: join(profile, "missing-codex"),
    SAHKARMI_CLAUDE_PATH: join(profile, "missing-claude"),
  },
  windowsHide: true,
  stdio: ["ignore", "ignore", "pipe"],
});
let stderr = "";
child.stderr?.setEncoding("utf8");
child.stderr?.on("data", (chunk: string) => {
  stderr = (stderr + chunk).slice(-4000);
});

let failure: string | null = null;
try {
  const timeout = new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS));
  const exited = new Promise<null>((done) => child.once("exit", () => done(null)));
  const batch = await Promise.race([batchArrived, timeout, exited]);
  if (!batch) {
    failure = `No usage_events batch within ${WAIT_MS / 1000} s (relay saw: ${seen.join(", ") || "nothing"}). ${child.exitCode !== null ? `The app exited with ${child.exitCode}. ` : ""}${stderr}`;
  } else {
    const events = Array.isArray(batch.events) ? (batch.events as Array<{ name?: unknown }>) : [];
    console.log(
      `batch: os=${String(batch.os)} version=${String(batch.version)} channel=${String(batch.channel)} events=${events.map((e) => String(e.name)).join(",")}`,
    );
    if (batch.os !== expectedOs)
      failure = `The batch says os ${String(batch.os)}, wanted ${expectedOs}.`;
    else if (!events.some((event) => event.name === "app_opened")) {
      failure = "The batch has no app_opened event.";
    } else if (!/^[0-9a-f-]{36}$/.test(String(batch.install))) {
      failure = "The batch has no install id.";
    }
  }
} finally {
  await stop(child);
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
    () => undefined,
  );
}

if (failure) {
  console.error(`FAIL: ${failure}`);
  process.exit(1);
}
console.log(`PASS: a packaged app on ${expectedOs} sent its usage batch.`);
process.exit(0);
