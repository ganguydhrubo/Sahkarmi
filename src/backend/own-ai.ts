import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { join } from "node:path";
import type { OwnAiApi, OwnAiConnection, OwnAiKind, SaveOwnAiConnection } from "../shared/ipc";
import { ownAiPreset } from "../shared/own-ai-presets";
import { JsonFile } from "./json-file";
import { authHeaders, modelNamesFrom } from "./own-ai-check";
import { isRecord } from "./protocol";
import type { SecretCodec } from "./secret-store";

/**
 * "Your own AI": a model running on this PC (Ollama, LM Studio, llama.cpp, vLLM, Jan…) or any
 * OpenAI-compatible service with the owner's own key (OpenRouter, Groq, Together, DeepSeek,
 * a company gateway…). Sahkarmi does not talk to these itself: it hands them to the bundled
 * OpenCode as extra providers, so coworkers pick "Your own AI" models in the usual model list
 * and get the same tools, approvals and permission policy as every other OpenCode model.
 *
 * Keys are locked with DPAPI in own-ai.json and reach only OpenCode's own process, through
 * SAHKARMI_OWN_AI_KEY_<n> (never the config text, never other AIs, never MCP servers).
 */

const FILE = "own-ai.json";
export const MAX_OWN_AI = 24;
const MAX_MODELS = 50;
export const OWN_AI_KEY_ENV = Array.from(
  { length: MAX_OWN_AI },
  (_, index) => `SAHKARMI_OWN_AI_KEY_${index + 1}`,
);

/** Where each kind usually listens, filled in for the owner. */
export const OWN_AI_DEFAULT_URL: Record<OwnAiKind, string> = {
  ollama: "http://127.0.0.1:11434/v1",
  lmstudio: "http://127.0.0.1:1234/v1",
  "openai-compatible": "",
};

interface StoredConnection {
  id: string;
  name: string;
  kind: OwnAiKind;
  baseUrl: string;
  models: string[];
  key: string;
  createdAt: string;
  preset?: string;
}

/** The AI SDK package OpenCode loads for each kind of API (all three are built into OpenCode). */
const OPENCODE_NPM: Record<OwnAiApi, string> = {
  openai: "@ai-sdk/openai-compatible",
  anthropic: "@ai-sdk/anthropic",
  google: "@ai-sdk/google",
};

/**
 * Companies that need their own package. Groq refuses the "reasoning_content" the OpenAI-style
 * package sends back on the second message ("property 'reasoning_content' is unsupported"), so
 * every job on a thinking model failed; Groq's own package (also built into OpenCode) is right.
 */
const OPENCODE_NPM_BY_PRESET: Record<string, string> = {
  groq: "@ai-sdk/groq",
};

/** The package OpenCode loads for a connection. */
export function npmOf(preset: string | undefined): string {
  return (preset && OPENCODE_NPM_BY_PRESET[preset]) || OPENCODE_NPM[apiOf(preset)];
}

/** The API a connection speaks: its company's, or OpenAI-style for a typed address. */
export function apiOf(preset: string | undefined): OwnAiApi {
  return ownAiPreset(preset)?.api ?? "openai";
}

interface OwnAiFile {
  v: 1;
  connections: StoredConnection[];
}

/** "http://localhost:11434" → "http://localhost:11434/v1"; null when it is not an http(s) address. */
export function normaliseBaseUrl(kind: OwnAiKind, address: string): string | null {
  const text = address.trim().replace(/\/+$/, "");
  if (!text) return null;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    // Local servers serve the OpenAI-style API under /v1.
    if ((kind === "ollama" || kind === "lmstudio") && !/\/v1$/.test(parsed.pathname)) {
      return `${text}/v1`;
    }
    return text;
  } catch {
    return null;
  }
}

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

/** A plain HTTP address leaving this PC would send the key and the work unencrypted. */
export function isLocalAddress(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    if (host === "localhost" || host === "[::1]" || host.endsWith(".local")) return true;
    // Number ranges count only for a real IP address: "10.example.com" is not this network.
    if (isIP(host) !== 4) return false;
    return (
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
}

/** The own AIs whose address is at a company: work sent there leaves this PC. */
export function outsideOwnAis(
  connections: readonly Pick<OwnAiConnection, "baseUrl" | "providerId">[],
): ReadonlySet<string> {
  return new Set(
    connections.filter((one) => !isLocalAddress(one.baseUrl)).map((one) => one.providerId),
  );
}

/**
 * The provider id OpenCode sees, fixed for the life of the connection: a coworker set to one
 * of its models keeps that model when other connections are added or removed.
 */
export function providerId(connectionId: string): string {
  return `sahkarmi-${connectionId
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, 8)
    .toLowerCase()}`;
}

/**
 * The extra OpenCode providers, as OPENCODE_CONFIG_CONTENT. OpenCode merges it with the owner's
 * own opencode.json, so anything they set up there keeps working.
 */
export function openCodeProviders(
  connections: ReadonlyArray<
    Pick<OwnAiConnection, "id" | "name" | "baseUrl" | "models" | "hasKey" | "preset">
  >,
): string | null {
  if (connections.length === 0) return null;
  const provider: Record<string, unknown> = {};
  connections.slice(0, MAX_OWN_AI).forEach((connection, index) => {
    provider[providerId(connection.id)] = {
      npm: npmOf(connection.preset),
      name: connection.name,
      options: {
        baseURL: connection.baseUrl,
        // OpenCode reads the key from its own environment; the text holds only the name.
        apiKey: connection.hasKey ? `{env:${OWN_AI_KEY_ENV[index]}}` : "sahkarmi-local",
      },
      models: Object.fromEntries(connection.models.map((model) => [model, { name: model }])),
    };
  });
  // Sahkarmi shortens long chats itself. OpenCode's own automatic summary must stay off here: on a
  // small plan ("Request too large … tokens per minute") it summarised again and again and printed
  // its private notes ("Objective / Work State / Next Move") into the chat as the answer.
  return JSON.stringify({ provider, compaction: { auto: false } });
}

/** Model names the server offers (GET <base>/models); throws a short reason when it cannot. */
export async function fetchModelNames(
  baseUrl: string,
  key: string | null,
  fetcher: typeof fetch = fetch,
  timeoutMs = 6_000,
  api: OwnAiApi = "openai",
): Promise<string[]> {
  let response: Response;
  try {
    response = await fetcher(`${baseUrl}/models`, {
      headers: authHeaders(api, key),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new Error(
      "Nothing answered at that address. Check the AI app is open and the address is right.",
    );
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error("The service refused the key. Check the key and try again.");
  }
  if (!response.ok) throw new Error(`The service answered ${response.status}.`);
  return modelNamesFrom(api, (await response.json().catch(() => null)) as unknown);
}

export class OwnAiStore {
  readonly #file: JsonFile<OwnAiFile>;
  readonly #codec: SecretCodec;
  #connections: StoredConnection[] = [];

  constructor(userDataPath: string, codec: SecretCodec) {
    this.#file = new JsonFile(join(userDataPath, FILE), { recoverCorrupt: true });
    this.#codec = codec;
  }

  async initialize(): Promise<void> {
    const saved = await this.#file.read(() => ({ v: 1, connections: [] }), isOwnAiFile);
    this.#connections = saved.connections.filter(isStoredConnection);
  }

  list(): OwnAiConnection[] {
    return this.#connections.map((connection) => ({
      id: connection.id,
      name: connection.name,
      kind: connection.kind,
      baseUrl: connection.baseUrl,
      models: [...connection.models],
      hasKey: Boolean(connection.key),
      providerId: providerId(connection.id),
      createdAt: connection.createdAt,
      ...(connection.preset ? { preset: connection.preset } : {}),
    }));
  }

  /** The key of one connection, for "Find models" on a saved one. */
  keyOf(id: string): string | null {
    const stored = this.#connections.find((connection) => connection.id === id)?.key;
    return stored ? this.#codec.open(stored) : null;
  }

  /** The saved key, only when the address is still the service it was saved for. */
  keyFor(id: string, baseUrl: string): string | null {
    const saved = this.#connections.find((connection) => connection.id === id);
    if (!saved || !sameOrigin(saved.baseUrl, baseUrl)) return null;
    return this.keyOf(id);
  }

  async save(input: SaveOwnAiConnection): Promise<OwnAiConnection[]> {
    // A company from the list always uses its own address, whatever was typed.
    const preset = ownAiPreset(input.preset);
    const kind: OwnAiKind = preset
      ? "openai-compatible"
      : ["ollama", "lmstudio", "openai-compatible"].includes(input.kind)
        ? input.kind
        : "openai-compatible";
    const baseUrl = normaliseBaseUrl(kind, preset?.baseUrl ?? input.baseUrl);
    if (!baseUrl) throw new Error("Type the address, for example http://127.0.0.1:11434.");
    const key = (input.key ?? "").trim();
    if (key && !isLocalAddress(baseUrl) && !baseUrl.startsWith("https:")) {
      throw new Error("A key can only be sent to a service on this PC or one using https://.");
    }
    if (key && !this.#codec.available) {
      throw new Error("Windows cannot lock keys on this PC right now, so the key was not saved.");
    }
    // Braces are left out: OpenCode reads {env:...} in its settings as "put a secret here".
    const models = [
      ...new Set(
        (input.models ?? [])
          .map((model) => model.trim())
          .filter((model) => model && !/[{}]/.test(model)),
      ),
    ].slice(0, MAX_MODELS);
    if (models.length === 0) throw new Error("Add at least one model name, or press Find models.");
    const name =
      (input.name ?? "").replace(/[{}]/g, "").trim().slice(0, 60) ||
      preset?.label ||
      defaultName(kind, baseUrl);
    const existing = input.id
      ? this.#connections.find((connection) => connection.id === input.id)
      : undefined;
    if (existing) {
      // A saved key belongs to the service it was typed for; it never follows a new address.
      if (existing.key && !key && !input.clearKey && !sameOrigin(existing.baseUrl, baseUrl)) {
        throw new Error("The address changed. Type the key again, or remove the key.");
      }
      existing.name = name;
      existing.kind = kind;
      existing.baseUrl = baseUrl;
      existing.models = models;
      if (preset) existing.preset = preset.id;
      else delete existing.preset;
      if (input.clearKey) existing.key = "";
      else if (key) existing.key = this.#codec.seal(key);
    } else {
      if (this.#connections.length >= MAX_OWN_AI) {
        throw new Error(`Up to ${MAX_OWN_AI} of your own AIs can be added.`);
      }
      this.#connections.push({
        id: randomUUID(),
        name,
        kind,
        baseUrl,
        models,
        key: key ? this.#codec.seal(key) : "",
        createdAt: new Date().toISOString(),
        ...(preset ? { preset: preset.id } : {}),
      });
    }
    await this.#save();
    return this.list();
  }

  async remove(id: string): Promise<OwnAiConnection[]> {
    const before = this.#connections.length;
    this.#connections = this.#connections.filter((connection) => connection.id !== id);
    if (this.#connections.length !== before) await this.#save();
    return this.list();
  }

  /** What OpenCode is started with: the provider text and each key under its own name. */
  openCodeEnvironment(): Record<string, string> {
    const connections = this.list();
    const config = openCodeProviders(connections);
    if (!config) return {};
    const env: Record<string, string> = { OPENCODE_CONFIG_CONTENT: config };
    this.#connections.slice(0, MAX_OWN_AI).forEach((connection, index) => {
      const key = connection.key ? this.#codec.open(connection.key) : null;
      if (key) env[OWN_AI_KEY_ENV[index] as string] = key;
    });
    return env;
  }

  async #save(): Promise<void> {
    await this.#file.write({ v: 1, connections: this.#connections });
  }
}

function defaultName(kind: OwnAiKind, baseUrl: string): string {
  if (kind === "ollama") return "Ollama";
  if (kind === "lmstudio") return "LM Studio";
  try {
    return new URL(baseUrl).hostname;
  } catch {
    return "My AI";
  }
}

function isStoredConnection(value: unknown): value is StoredConnection {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.kind === "string" &&
    typeof value.baseUrl === "string" &&
    Array.isArray(value.models) &&
    value.models.every((model) => typeof model === "string") &&
    typeof value.key === "string" &&
    typeof value.createdAt === "string" &&
    (value.preset === undefined || typeof value.preset === "string")
  );
}

function isOwnAiFile(value: unknown): value is OwnAiFile {
  return isRecord(value) && value.v === 1 && Array.isArray(value.connections);
}
