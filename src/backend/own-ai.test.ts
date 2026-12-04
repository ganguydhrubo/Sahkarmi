import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  fetchModelNames,
  isLocalAddress,
  normaliseBaseUrl,
  OwnAiStore,
  openCodeProviders,
  providerId,
} from "./own-ai";
import { hideInheritedKeys, SecretCodec } from "./secret-store";

function codec(available = true) {
  return new SecretCodec({
    isEncryptionAvailable: () => available,
    encryptString: (text) => Buffer.from(`locked:${text}`),
    decryptString: (data) => data.toString().replace(/^locked:/, ""),
  });
}

let root = "";
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = "";
});

async function store(available = true) {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-own-ai-"));
  const own = new OwnAiStore(root, codec(available));
  await own.initialize();
  return own;
}

describe("own AI addresses", () => {
  it("adds /v1 for local servers and refuses non-web addresses", () => {
    expect(normaliseBaseUrl("ollama", "http://127.0.0.1:11434/")).toBe("http://127.0.0.1:11434/v1");
    expect(normaliseBaseUrl("lmstudio", "http://localhost:1234/v1")).toBe(
      "http://localhost:1234/v1",
    );
    expect(normaliseBaseUrl("openai-compatible", "https://openrouter.ai/api/v1")).toBe(
      "https://openrouter.ai/api/v1",
    );
    expect(normaliseBaseUrl("ollama", "file:///C:/x")).toBeNull();
    expect(isLocalAddress("http://192.168.1.20:11434/v1")).toBe(true);
    expect(isLocalAddress("http://example.com/v1")).toBe(false);
  });
});

describe("own AI store", () => {
  it("locks the key, gives it only through OpenCode's environment, never in the config text", async () => {
    const own = await store();
    const [saved] = await own.save({
      kind: "openai-compatible",
      name: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1",
      models: ["deepseek/deepseek-chat", " ", "deepseek/deepseek-chat"],
      key: "sk-or-secret",
    });
    expect(saved).toMatchObject({ hasKey: true, models: ["deepseek/deepseek-chat"] });
    expect(JSON.stringify(saved)).not.toContain("sk-or-secret");
    expect(await readFile(join(root, "own-ai.json"), "utf8")).not.toContain("sk-or-secret");

    const env = own.openCodeEnvironment();
    expect(env.SAHKARMI_OWN_AI_KEY_1).toBe("sk-or-secret");
    expect(env.OPENCODE_CONFIG_CONTENT).not.toContain("sk-or-secret");
    const config = JSON.parse(env.OPENCODE_CONFIG_CONTENT ?? "{}");
    expect(config.provider[saved?.providerId ?? ""]).toMatchObject({
      npm: "@ai-sdk/openai-compatible",
      name: "OpenRouter",
      options: { baseURL: "https://openrouter.ai/api/v1", apiKey: "{env:SAHKARMI_OWN_AI_KEY_1}" },
      models: { "deepseek/deepseek-chat": { name: "deepseek/deepseek-chat" } },
    });
    // MCP servers OpenCode starts never inherit the key or the provider text.
    expect(hideInheritedKeys({}, "opencode")).toMatchObject({
      OPENCODE_CONFIG_CONTENT: "",
      SAHKARMI_OWN_AI_KEY_1: "",
    });
  });

  it("keeps provider names fixed when another AI is removed", async () => {
    const own = await store();
    await own.save({ kind: "ollama", baseUrl: "http://127.0.0.1:11434", models: ["llama3.2"] });
    const both = await own.save({
      kind: "lmstudio",
      baseUrl: "http://127.0.0.1:1234",
      models: ["qwen2.5-7b"],
    });
    const lmStudio = both[1]?.providerId;
    const after = await own.remove(both[0]?.id ?? "");
    expect(after[0]?.providerId).toBe(lmStudio);
    expect(providerId("ABCDEF12-3456")).toBe("sahkarmi-abcdef12");
  });

  it("refuses to send a key over plain http to another computer, or to store it unlocked", async () => {
    const own = await store();
    await expect(
      own.save({
        kind: "openai-compatible",
        baseUrl: "http://example.com/v1",
        models: ["m"],
        key: "k",
      }),
    ).rejects.toThrow(/https/);
    const locked = await store(false);
    await expect(
      locked.save({
        kind: "openai-compatible",
        baseUrl: "https://x.ai/v1",
        models: ["m"],
        key: "k",
      }),
    ).rejects.toThrow(/cannot lock/);
    // A local model with no key needs no lock at all.
    await expect(
      locked.save({ kind: "ollama", baseUrl: "http://127.0.0.1:11434", models: ["llama3.2"] }),
    ).resolves.toHaveLength(1);
  });

  it("needs at least one model", async () => {
    const own = await store();
    await expect(own.save({ kind: "ollama", baseUrl: "http://127.0.0.1:11434" })).rejects.toThrow(
      /model/,
    );
  });
});

describe("finding models", () => {
  it("reads an OpenAI-style model list and explains failures plainly", async () => {
    const ok = (async () =>
      new Response(
        JSON.stringify({ data: [{ id: "llama3.2" }, { id: "qwen2.5" }] }),
      )) as typeof fetch;
    expect(await fetchModelNames("http://127.0.0.1:11434/v1", null, ok)).toEqual([
      "llama3.2",
      "qwen2.5",
    ]);
    const refused = (async () => new Response("", { status: 401 })) as typeof fetch;
    await expect(fetchModelNames("https://x/v1", "bad", refused)).rejects.toThrow(
      /refused the key/,
    );
    const down = (async () => {
      throw new Error("ECONNREFUSED");
    }) as typeof fetch;
    await expect(fetchModelNames("http://127.0.0.1:1/v1", null, down)).rejects.toThrow(
      /Nothing answered/,
    );
  });

  it("writes nothing for OpenCode when no AI is added", () => {
    expect(openCodeProviders([])).toBeNull();
  });
});

describe("own AI key safety", () => {
  it("does not treat a website whose name starts like a home address as local", () => {
    expect(isLocalAddress("http://10.evil.com/v1")).toBe(false);
    expect(isLocalAddress("http://192.168.1.example.com/v1")).toBe(false);
    expect(isLocalAddress("http://172.16.0.9:1234/v1")).toBe(true);
    expect(isLocalAddress("http://127.0.0.1:11434/v1")).toBe(true);
  });

  it("never lets a saved key follow a changed address", async () => {
    const own = await store();
    const [saved] = await own.save({
      kind: "openai-compatible",
      baseUrl: "https://api.first.example/v1",
      models: ["m1"],
      key: "secret-1",
    });
    expect(own.keyFor(saved.id, "https://api.first.example/v1")).toBe("secret-1");
    expect(own.keyFor(saved.id, "https://other.example/v1")).toBeNull();
    await expect(
      own.save({
        id: saved.id,
        kind: "openai-compatible",
        baseUrl: "https://other.example/v1",
        models: ["m1"],
      }),
    ).rejects.toThrow(/address changed/);
    // Same service, new path or model list: the key stays.
    await own.save({
      id: saved.id,
      kind: "openai-compatible",
      baseUrl: "https://api.first.example/v2",
      models: ["m2"],
    });
    expect(own.keyOf(saved.id)).toBe("secret-1");
  });

  it("drops model names and braces that OpenCode would read as a secret placeholder", async () => {
    const own = await store();
    const [saved] = await own.save({
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      name: "Home {env:PATH}",
      models: ["llama3", "{env:SAHKARMI_OWN_AI_KEY_2}"],
    });
    expect(saved.models).toEqual(["llama3"]);
    expect(saved.name).not.toMatch(/[{}]/);
  });
});
