import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import type { Routine, RoutineWebhookInfo } from "../shared/ipc";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/**
 * "When another app calls it" for routines. A small HTTP server on 127.0.0.1 (never the
 * network) runs only while at least one webhook routine is switched on. Each routine has its own
 * secret key, kept here and never in routines.json, exports or the phone view.
 *
 *   POST http://127.0.0.1:<port>/routines/<routine id>
 *   header X-Sahkarmi-Key: <key>   (or ?key=<key> for tools that cannot set headers)
 *   body: any text or JSON, up to 64 KB; it becomes the first step's input.
 */

/** Tried in order; the first free one is used. Apart from My Chrome's 47615–47619. */
export const WEBHOOK_PORTS = [47625, 47626, 47627, 47628, 47629];
export const MAX_WEBHOOK_BODY = 64 * 1024;

interface WebhookFile {
  v: 1;
  keys: Record<string, string>;
}

export interface RoutineWebhooksOptions {
  ports?: number[];
  /** Starts the routine; throws with a short reason when it cannot start now. */
  run: (routineId: string, input: string) => Promise<void>;
  /** Starts a workflow (POST /workflows/<id>); throws with a short reason. */
  runWorkflow?: (workflowId: string, input: string) => Promise<void>;
}

/** Workflow keys sit in the same file under "wf:<id>", apart from routine keys. */
const WF = "wf:";

export function newWebhookKey(): string {
  return randomBytes(24).toString("base64url");
}

/** Compares keys in constant time (hashing first makes the lengths equal). */
export function webhookKeysMatch(given: string | null | undefined, expected: string): boolean {
  if (!given) return false;
  const left = createHash("sha256").update(given).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

/** What the calling app sent, as text for a coworker: JSON is shown indented. */
export function webhookInput(body: Buffer, contentType: string | undefined): string {
  const text = body.toString("utf8");
  if (/json/i.test(contentType ?? "") || /^\s*[[{]/.test(text)) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // Not valid JSON after all: pass it on as it came.
    }
  }
  return text;
}

export class RoutineWebhooks {
  readonly #file: JsonFile<WebhookFile>;
  readonly #ports: number[];
  readonly #run: RoutineWebhooksOptions["run"];
  readonly #runWorkflow: RoutineWebhooksOptions["runWorkflow"];
  #keys: Record<string, string> = {};
  #enabled = new Set<string>();
  #enabledWorkflows = new Set<string>();
  #server: Server | null = null;
  #port: number | null = null;
  #starting: Promise<void> | null = null;

  constructor(userDataPath: string, options: RoutineWebhooksOptions) {
    this.#file = new JsonFile(join(userDataPath, "routine-webhooks.json"), {
      recoverCorrupt: true,
    });
    this.#ports = options.ports ?? WEBHOOK_PORTS;
    this.#run = options.run;
    this.#runWorkflow = options.runWorkflow;
  }

  async initialize(): Promise<void> {
    const saved = await this.#file.read(() => ({ v: 1, keys: {} }), isWebhookFile);
    this.#keys = { ...saved.keys };
  }

  /**
   * Matches the saved routines: keys for webhook routines (kept while one is off, so its address
   * stays the same), none for routines that are gone or changed trigger; the server listens only
   * while one is on.
   */
  async sync(routines: readonly Routine[]): Promise<void> {
    const webhook = routines.filter((routine) => routine.trigger?.kind === "webhook");
    const ids = new Set(webhook.map((routine) => routine.id));
    let changed = false;
    for (const id of Object.keys(this.#keys)) {
      if (ids.has(id) || id.startsWith(WF)) continue;
      delete this.#keys[id];
      changed = true;
    }
    for (const id of ids) {
      if (this.#keys[id]) continue;
      this.#keys[id] = newWebhookKey();
      changed = true;
    }
    if (changed) await this.#save();
    this.#enabled = new Set(webhook.filter((routine) => routine.enabled).map((r) => r.id));
    await this.#listenOrStop();
  }

  /** The same for workflows: `all` start from a webhook, `on` of them are switched on. */
  async syncWorkflows(all: readonly string[], on: readonly string[]): Promise<void> {
    const ids = new Set(all.map((id) => `${WF}${id}`));
    let changed = false;
    for (const id of Object.keys(this.#keys)) {
      if (!id.startsWith(WF) || ids.has(id)) continue;
      delete this.#keys[id];
      changed = true;
    }
    for (const id of ids) {
      if (this.#keys[id]) continue;
      this.#keys[id] = newWebhookKey();
      changed = true;
    }
    if (changed) await this.#save();
    this.#enabledWorkflows = new Set(on.filter((id) => ids.has(`${WF}${id}`)));
    await this.#listenOrStop();
  }

  async #listenOrStop(): Promise<void> {
    if (this.#enabled.size > 0 || this.#enabledWorkflows.size > 0) await this.#start();
    else await this.stop();
  }

  workflowInfo(workflowId: string): RoutineWebhookInfo {
    const key = this.#keys[`${WF}${workflowId}`];
    const listening = this.#server !== null && this.#port !== null;
    if (!key || !listening || !this.#enabledWorkflows.has(workflowId)) {
      return { url: null, listening };
    }
    return {
      url: `http://127.0.0.1:${this.#port}/workflows/${encodeURIComponent(workflowId)}?key=${key}`,
      listening,
    };
  }

  info(routineId: string): RoutineWebhookInfo {
    const key = this.#keys[routineId];
    const listening = this.#server !== null && this.#port !== null;
    if (!key || !listening || !this.#enabled.has(routineId)) return { url: null, listening };
    return {
      url: `http://127.0.0.1:${this.#port}/routines/${encodeURIComponent(routineId)}?key=${key}`,
      listening,
    };
  }

  async newKey(routineId: string): Promise<RoutineWebhookInfo> {
    if (!this.#keys[routineId]) throw new Error("This routine does not start from a webhook.");
    this.#keys[routineId] = newWebhookKey();
    await this.#save();
    return this.info(routineId);
  }

  get port(): number | null {
    return this.#port;
  }

  async stop(): Promise<void> {
    await this.#starting?.catch(() => undefined);
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  async #start(): Promise<void> {
    if (this.#server) return;
    if (this.#starting) return this.#starting;
    this.#starting = (async () => {
      for (const port of this.#ports) {
        const server = createServer((request, response) => {
          // A broken request must get an answer and never reach the app as an unhandled error.
          this.#handle(request, response).catch(() => {
            if (response.writableEnded) return;
            if (!response.headersSent)
              response.writeHead(400, { "content-type": "application/json" });
            response.end(`${JSON.stringify({ ok: false, error: "Bad request." })}\n`);
          });
        });
        server.requestTimeout = 15_000;
        server.headersTimeout = 10_000;
        const ok = await new Promise<boolean>((resolve) => {
          server.once("error", () => resolve(false));
          server.listen(port, "127.0.0.1", () => resolve(true));
        });
        if (ok) {
          this.#server = server;
          this.#port = (server.address() as AddressInfo).port;
          return;
        }
        server.close();
      }
    })().finally(() => {
      this.#starting = null;
    });
    return this.#starting;
  }

  async #handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const reply = (status: number, body: Record<string, unknown>) => {
      if (response.headersSent) return;
      response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
      response.end(`${JSON.stringify(body)}\n`);
    };
    // Web pages always send an Origin; other apps and scripts do not. Pages are never let in.
    if (request.headers.origin) {
      reply(403, { ok: false, error: "Web pages cannot start routines." });
      request.resume();
      return;
    }
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const match = /^\/(routines|workflows)\/([^/]+)\/?$/.exec(url.pathname);
    if (request.method !== "POST" || !match) {
      reply(404, { ok: false, error: "Use POST /routines/<routine id>." });
      request.resume();
      return;
    }
    const isWorkflow = match[1] === "workflows";
    const routineId = decodeURIComponent(match[2]);
    const keyName = isWorkflow ? `${WF}${routineId}` : routineId;
    // A routine id can never reach a workflow key (or the other way round).
    const key =
      Object.hasOwn(this.#keys, keyName) && isWorkflow === keyName.startsWith(WF)
        ? this.#keys[keyName]
        : undefined;
    const given =
      (typeof request.headers["x-sahkarmi-key"] === "string"
        ? request.headers["x-sahkarmi-key"]
        : null) ?? url.searchParams.get("key");
    if (!key || !webhookKeysMatch(given, key)) {
      reply(401, { ok: false, error: "Wrong or missing key." });
      request.resume();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let tooBig = false;
    for await (const chunk of request) {
      size += (chunk as Buffer).length;
      if (size > MAX_WEBHOOK_BODY) {
        tooBig = true;
        break;
      }
      chunks.push(chunk as Buffer);
    }
    if (tooBig) {
      reply(413, { ok: false, error: "Send at most 64 KB." });
      request.destroy();
      return;
    }
    const on = isWorkflow ? this.#enabledWorkflows : this.#enabled;
    if (!on.has(routineId)) {
      reply(409, {
        ok: false,
        error: `This ${isWorkflow ? "workflow" : "routine"} is switched off in Sahkarmi.`,
      });
      return;
    }
    const start = isWorkflow ? this.#runWorkflow : this.#run;
    if (!start) {
      reply(409, { ok: false, error: "Workflows are not ready yet." });
      return;
    }
    try {
      await start(routineId, webhookInput(Buffer.concat(chunks), request.headers["content-type"]));
      reply(202, { ok: true, started: true });
    } catch (error) {
      reply(409, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }

  async #save(): Promise<void> {
    await this.#file.write({ v: 1, keys: this.#keys });
  }
}

function isWebhookFile(value: unknown): value is WebhookFile {
  return (
    isRecord(value) &&
    value.v === 1 &&
    isRecord(value.keys) &&
    Object.values(value.keys).every((key) => typeof key === "string")
  );
}
