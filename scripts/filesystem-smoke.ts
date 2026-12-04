import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { resolveCodexCli } from "../src/backend/cli";
import { isRecord, type RequestId } from "../src/backend/protocol";

type Mode = "filesystem" | "imagegen";

interface IncomingRequest {
  method: string;
  id: RequestId;
  params?: unknown;
}

interface IncomingNotification {
  method: string;
  params?: unknown;
}

const NOTE_CONTENTS = "SAHKARMI_FILE_OK\n";
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CLIENT_NAME = "sahkarmi_filesystem_smoke";

const mode: Mode = process.argv.slice(2).includes("--imagegen") ? "imagegen" : "filesystem";

function developerInstructions(folder: string): string {
  const scope =
    mode === "imagegen"
      ? "Use the installed imagegen skill to make the image."
      : "Do not use the network and do not touch any other files.";
  return [
    "This is an isolated Sahkarmi smoke test.",
    `You may only create files inside ${folder}.`,
    scope,
  ].join(" ");
}

function turnPrompt(folder: string): string {
  if (mode === "imagegen") {
    return [
      "Use $imagegen with the real image generation tool. Do not draw the picture with code, SVG, Canvas or a hand-made PNG.",
      "Make a square illustration of a small red robot handing a file to a yellow robot on a dark background.",
      `Save it as a PNG named smoke-image.png in ${folder}.`,
      "Check that the file exists and is a PNG, then confirm.",
    ].join(" ");
  }
  return [
    `In ${folder}, create smoke-note.txt containing exactly SAHKARMI_FILE_OK followed by one newline.`,
    "Also create smoke-image.png: a valid 256 by 256 PNG with a transparent background and a solid red circle in the middle.",
    "Use only tools that are already available locally on this Mac.",
    "Check both files, then confirm.",
  ].join(" ");
}

function answer(client: CodexAppServerClient, request: IncomingRequest): void {
  switch (request.method) {
    case "item/commandExecution/requestApproval":
    case "item/fileChange/requestApproval":
      client.respond(request.id, { decision: "acceptForSession" });
      return;
    case "applyPatchApproval":
    case "execCommandApproval":
      client.respond(request.id, { decision: "approved_for_session" });
      return;
    case "item/permissions/requestApproval": {
      const asked = isRecord(request.params) ? request.params.permissions : undefined;
      client.respond(request.id, { permissions: isRecord(asked) ? asked : {}, scope: "session" });
      return;
    }
    case "currentTime/read":
      client.respond(request.id, { currentTimeAt: Math.floor(Date.now() / 1000) });
      return;
    default:
      client.respondError(request.id, {
        code: -32601,
        message: `Filesystem smoke does not implement ${request.method}.`,
      });
  }
}

function waitForTurnEnd(client: CodexAppServerClient, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (error?: Error): void => {
      clearTimeout(timer);
      client.off("notification", listen);
      if (error) reject(error);
      else resolve();
    };
    const listen = (notification: IncomingNotification): void => {
      if (notification.method !== "turn/completed") return;
      const turn = isRecord(notification.params) ? notification.params.turn : undefined;
      const status = isRecord(turn) && typeof turn.status === "string" ? turn.status : "completed";
      if (status === "completed") finish();
      else finish(new Error(`Filesystem smoke turn finished with status ${status}.`));
    };
    const timer = setTimeout(
      () => finish(new Error("Filesystem smoke turn timed out.")),
      timeoutMs,
    );
    client.on("notification", listen);
  });
}

async function checkImage(path: string) {
  const bytes = await readFile(path);
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("The generated image is not PNG.");
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (mode === "filesystem" && (width !== 256 || height !== 256)) {
    throw new Error("The generated PNG does not have the requested dimensions.");
  }
  return { path, bytes: bytes.length, width, height };
}

async function checkNote(path: string) {
  const contents = await readFile(path, "utf8");
  if (contents !== NOTE_CONTENTS) {
    throw new Error("The generated text file has invalid contents.");
  }
  return { path, bytes: Buffer.byteLength(contents) };
}

async function runSmoke(folder: string): Promise<void> {
  const notePath = join(folder, "smoke-note.txt");
  const imagePath = join(folder, "smoke-image.png");
  const cli = await resolveCodexCli();
  const client = new CodexAppServerClient(cli.executable, 60_000);
  client.on("request", (request: IncomingRequest) => answer(client, request));

  try {
    client.start();
    await client.request("initialize", {
      clientInfo: { name: CLIENT_NAME, title: "Sahkarmi Filesystem Smoke", version: "0.1.0" },
      capabilities: { experimentalApi: true },
    });
    client.notify("initialized");

    const started = await client.request<unknown>("thread/start", {
      cwd: folder,
      runtimeWorkspaceRoots: [folder],
      approvalPolicy: "never",
      sandbox: "danger-full-access",
      ephemeral: true,
      serviceName: CLIENT_NAME,
      developerInstructions: developerInstructions(folder),
    });
    const thread = isRecord(started) ? started.thread : undefined;
    const threadId = isRecord(thread) && typeof thread.id === "string" ? thread.id : "";
    if (!threadId) throw new Error("Codex did not return a thread id.");

    const turnEnded = waitForTurnEnd(client, mode === "imagegen" ? 300_000 : 120_000);
    // Keep the wait from surfacing as unhandled if turn/start itself fails.
    turnEnded.catch(() => undefined);
    await client.request("turn/start", {
      threadId,
      model: "gpt-5.6-luna",
      effort: "medium",
      cwd: folder,
      runtimeWorkspaceRoots: [folder],
      approvalPolicy: "never",
      sandboxPolicy: { type: "dangerFullAccess" },
      input: [{ type: "text", text: turnPrompt(folder) }],
    });
    await turnEnded;

    const text = mode === "filesystem" ? await checkNote(notePath) : null;
    const image = await checkImage(imagePath);
    console.log(JSON.stringify({ ok: true, mode, cliVersion: cli.version, text, image }, null, 2));
  } finally {
    await client.stop();
  }
}

const workFolder = await mkdtemp(join(tmpdir(), "sahkarmi-filesystem-smoke-"));
try {
  await runSmoke(workFolder);
} finally {
  // Windows can keep a handle open briefly; a final failure here is not a test failure.
  await rm(workFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
    () => undefined,
  );
}
