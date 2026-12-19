import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { getString, isRecord } from "./protocol";

/**
 * Sahkarmi's own tools (browser, memory, messages to other coworkers, connected apps) for Muse
 * coworkers: the same `dynamicTools` namespaces every other AI gets, served from a loopback-only
 * MCP server with an unguessable per-session URL, and handed to Muse through Meta's
 * `session/start` / `session/resume` `config.mcpServers` (a map of SessionMcpServerConfig,
 * transport "streamableHttp"). Muse takes them only when `initialize` granted the "sessionMcp"
 * capability (meta-models.github.io/muse-code-sdk/1.5, types/sessionconfig,
 * types/sessionmcpserverconfig, capabilities/sessionmcp).
 *
 * A tool call is not run here: it goes back to AgentService as the same `item/tool/call` request
 * the ACP and Codex adapters send, so the same gate checks it.
 */

export interface MuseToolNamespace {
  name: string;
  tools: Array<{ name: string; description: string; inputSchema: unknown }>;
}

interface Route {
  threadId: string | null;
  namespaces: Map<string, MuseToolNamespace>;
}

/** One call the bridge passes on: AgentService answers it (DynamicToolResult). */
export type MuseToolCall = (call: {
  threadId: string;
  namespace: string;
  tool: string;
  arguments: unknown;
}) => Promise<unknown>;

/** What a session is handed: its route and the `config.mcpServers` map. */
export interface MuseToolServers {
  token: string;
  mcpServers: Record<string, unknown>;
}

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_ROUTES = 64;

/** The `dynamicTools` namespaces AgentService sends with thread/start and thread/resume. */
export function readToolNamespaces(params: unknown): Map<string, MuseToolNamespace> {
  const namespaces = new Map<string, MuseToolNamespace>();
  const entries = isRecord(params) && Array.isArray(params.dynamicTools) ? params.dynamicTools : [];
  for (const entry of entries) {
    if (!isRecord(entry) || entry.type !== "namespace" || typeof entry.name !== "string") continue;
    const tools = Array.isArray(entry.tools)
      ? entry.tools.filter(isRecord).map((tool) => ({
          name: String(tool.name),
          description: typeof tool.description === "string" ? tool.description : "",
          inputSchema: tool.inputSchema ?? tool.parameters ?? { type: "object", properties: {} },
        }))
      : [];
    namespaces.set(entry.name, { name: entry.name, tools });
  }
  return namespaces;
}

export class MuseToolBridge {
  readonly #call: MuseToolCall;
  readonly #routes = new Map<string, Route>();
  #server: Server | null = null;
  #port: number | null = null;

  constructor(call: MuseToolCall) {
    this.#call = call;
  }

  /**
   * The session's `config.mcpServers` entries, one per namespace, or null when there is nothing
   * to offer. `token` keeps one route per chat; a new one is made when it is null.
   */
  async serversFor(
    token: string | null,
    namespaces: Map<string, MuseToolNamespace>,
  ): Promise<MuseToolServers | null> {
    if (namespaces.size === 0) return null;
    const id = token ?? randomBytes(24).toString("hex");
    const existing = this.#routes.get(id);
    this.#routes.set(id, { threadId: existing?.threadId ?? null, namespaces });
    this.#trim(id);
    const port = await this.#ensureServer();
    const mcpServers: Record<string, unknown> = {};
    for (const name of namespaces.keys()) {
      mcpServers[name] = {
        transport: "streamableHttp",
        url: `http://127.0.0.1:${port}/mcp/${id}/${encodeURIComponent(name)}`,
        // A tool server that does not start must not stop the chat: Muse keeps its own tools.
        mode: "optional",
      };
    }
    return { token: id, mcpServers };
  }

  /** The chat a route belongs to, once its session is open. */
  bind(token: string, threadId: string): void {
    const route = this.#routes.get(token);
    if (route) route.threadId = threadId;
  }

  drop(token: string): void {
    this.#routes.delete(token);
  }

  get routeCount(): number {
    return this.#routes.size;
  }

  async close(): Promise<void> {
    const server = this.#server;
    this.#server = null;
    this.#port = null;
    this.#routes.clear();
    if (!server) return;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections?.();
    });
  }

  #trim(keep: string): void {
    for (const token of this.#routes.keys()) {
      if (this.#routes.size <= MAX_ROUTES) return;
      if (token !== keep) this.#routes.delete(token);
    }
  }

  async #ensureServer(): Promise<number> {
    if (this.#port !== null) return this.#port;
    const server = createServer((request, response) => void this.#handle(request, response));
    server.keepAliveTimeout = 120_000;
    server.headersTimeout = 125_000;
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", () => resolve());
    });
    this.#server = server;
    this.#port = (server.address() as AddressInfo).port;
    return this.#port;
  }

  async #handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const [, prefix, token, rawName] = (request.url ?? "").split("/");
    const route = prefix === "mcp" && token ? this.#routes.get(token) : undefined;
    let name = "";
    try {
      name = decodeURIComponent(rawName ?? "");
    } catch {
      name = "";
    }
    const namespace = route?.namespaces.get(name);
    if (!route || !namespace) {
      response.writeHead(404).end();
      return;
    }
    if (request.method !== "POST") {
      response.writeHead(request.method === "DELETE" ? 200 : 405).end();
      return;
    }
    let body: unknown;
    try {
      body = JSON.parse(await readBody(request));
    } catch {
      sendJson(response, 400, {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      });
      return;
    }
    const messages = Array.isArray(body) ? body : [body];
    const replies: unknown[] = [];
    for (const message of messages) {
      const reply = await this.#answer(route, namespace, message);
      if (reply) replies.push(reply);
    }
    if (replies.length === 0) {
      response.writeHead(202).end();
      return;
    }
    sendJson(response, 200, Array.isArray(body) ? replies : replies[0]);
  }

  async #answer(route: Route, namespace: MuseToolNamespace, message: unknown): Promise<unknown> {
    if (!isRecord(message) || typeof message.method !== "string") return null;
    const id = message.id;
    if (id === undefined || id === null) return null;
    const reply = (result: unknown) => ({ jsonrpc: "2.0", id, result });
    switch (message.method) {
      case "initialize":
        return reply({
          protocolVersion: getString(message.params, "protocolVersion") ?? "2025-03-26",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: namespace.name, version: "1.0.0" },
        });
      case "ping":
        return reply({});
      case "tools/list":
        return reply({ tools: namespace.tools });
      case "tools/call": {
        const tool = getString(message.params, "name");
        if (!tool || !route.threadId) {
          return { jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown tool or chat." } };
        }
        try {
          const result = await this.#call({
            threadId: route.threadId,
            namespace: namespace.name,
            tool,
            arguments: isRecord(message.params) ? (message.params.arguments ?? {}) : {},
          });
          return reply(toMcpResult(result));
        } catch (error) {
          const text = error instanceof Error ? error.message : String(error);
          return reply({ content: [{ type: "text", text }], isError: true });
        }
      }
      default:
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Method not found: ${message.method}` },
        };
    }
  }
}

function toMcpResult(result: unknown): { content: unknown[]; isError: boolean } {
  const content: unknown[] = [];
  if (isRecord(result) && Array.isArray(result.contentItems)) {
    for (const item of result.contentItems.filter(isRecord)) {
      if (item.type === "inputText" && typeof item.text === "string") {
        content.push({ type: "text", text: item.text });
      } else if (item.type === "inputImage" && typeof item.imageUrl === "string") {
        const match = item.imageUrl.match(/^data:([^;]+);base64,(.+)$/s);
        if (match) content.push({ type: "image", mimeType: match[1], data: match[2] });
      }
    }
  }
  return { content, isError: isRecord(result) && result.success === false };
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("MCP request too large."));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}
