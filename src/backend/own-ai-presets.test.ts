import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { OWN_AI_PRESETS, ownAiPreset, presetsForKey } from "../shared/own-ai-presets";
import { MAX_OWN_AI, OWN_AI_KEY_ENV, OwnAiStore } from "./own-ai";
import { findOwnAiModels, testOwnAiKey } from "./own-ai-test-key";
import { hideInheritedKeys, SecretCodec } from "./secret-store";

const codec = new SecretCodec({
  isEncryptionAvailable: () => true,
  encryptString: (text) => Buffer.from(`locked:${text}`),
  decryptString: (data) => data.toString().replace(/^locked:/, ""),
});

let root = "";
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = "";
});

async function store() {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-own-ai-presets-"));
  const own = new OwnAiStore(root, codec);
  await own.initialize();
  return own;
}

const NPM = {
  openai: "@ai-sdk/openai-compatible",
  anthropic: "@ai-sdk/anthropic",
  google: "@ai-sdk/google",
} as const;

describe("company presets", () => {
  it("each has a unique id, an https address and the page it was checked on", () => {
    const ids = OWN_AI_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of OWN_AI_PRESETS) {
      expect(preset.baseUrl, preset.id).toMatch(/^https:\/\/[^/]+/);
      expect(preset.baseUrl, preset.id).not.toMatch(/\/$/);
      expect(preset.docs, preset.id).toMatch(/^https:\/\//);
    }
    // Every company fits at once, with "Other" addresses still to spare.
    expect(OWN_AI_PRESETS.length).toBeLessThan(MAX_OWN_AI);
    expect(ownAiPreset("no-such-company")).toBeUndefined();
    expect(ownAiPreset(undefined)).toBeUndefined();
  });

  it.each(OWN_AI_PRESETS.map((preset) => [preset.id, preset] as const))(
    "%s: saving only a key gives OpenCode the right package, address and key name",
    async (_id, preset) => {
      const own = await store();
      const [saved] = await own.save({
        kind: "ollama",
        // A typed address is ignored for a company from the list.
        baseUrl: "https://somewhere-else.example/v1",
        preset: preset.id,
        models: ["model-a"],
        key: "sk-only-the-key",
      });
      expect(saved).toMatchObject({
        name: preset.label,
        kind: "openai-compatible",
        baseUrl: preset.baseUrl,
        preset: preset.id,
        hasKey: true,
      });
      const env = own.openCodeEnvironment();
      expect(env.OPENCODE_CONFIG_CONTENT).not.toContain("sk-only-the-key");
      expect(env.SAHKARMI_OWN_AI_KEY_1).toBe("sk-only-the-key");
      const config = JSON.parse(env.OPENCODE_CONFIG_CONTENT ?? "{}");
      expect(config.provider[saved?.providerId ?? ""]).toEqual({
        // Groq needs its own package: it refuses the "reasoning_content" the OpenAI-style one sends.
        npm: preset.id === "groq" ? "@ai-sdk/groq" : NPM[preset.api],
        name: preset.label,
        options: { baseURL: preset.baseUrl, apiKey: "{env:SAHKARMI_OWN_AI_KEY_1}" },
        models: { "model-a": { name: "model-a" } },
      });
      expect(await readFile(join(root, "own-ai.json"), "utf8")).not.toContain("sk-only-the-key");
    },
  );

  it("forgets the company when changed to a typed address", async () => {
    const own = await store();
    const [saved] = await own.save({
      kind: "openai-compatible",
      baseUrl: "",
      preset: OWN_AI_PRESETS[0]?.id,
      models: ["m"],
    });
    const [changed] = await own.save({
      id: saved?.id,
      kind: "openai-compatible",
      baseUrl: "https://my-gateway.example/v1",
      models: ["m"],
    });
    expect(changed?.preset).toBeUndefined();
    expect(changed?.baseUrl).toBe("https://my-gateway.example/v1");
  });

  it("hides every own-AI key name from the tools OpenCode starts", () => {
    const hidden = hideInheritedKeys({}, "opencode");
    for (const name of OWN_AI_KEY_ENV) expect(hidden[name], name).toBe("");
    expect(OWN_AI_KEY_ENV).toHaveLength(MAX_OWN_AI);
  });
});

describe("recognising the company from the key's own shape", () => {
  const ids = (key: string) => presetsForKey(key).map((preset) => preset.id);
  const hex = "0123456789abcdef".repeat(4);

  it.each([
    [`sk-ant-api03-${"a".repeat(93)}AA`, ["anthropic"]],
    [`sk-or-v1-${hex}`, ["openrouter"]],
    [`sk-proj-${"A1".repeat(40)}`, ["openai"]],
    [`sk-svcacct-${"A1".repeat(40)}`, ["openai"]],
    [`sk-${"a".repeat(20)}T3BlbkFJ${"b".repeat(20)}`, ["openai"]],
    [`xai-${"a".repeat(80)}`, ["xai"]],
    [`gsk_${"a".repeat(52)}`, ["groq"]],
    [`AIzaSy${"a".repeat(33)}`, ["gemini"]],
    [`sk-cp-${"a".repeat(40)}`, ["minimax", "minimax-cn"]],
    [`${"a1".repeat(16)}.${"b2".repeat(8)}`, ["zhipu-cn", "zai"]],
  ])("%s → %j", (key, expected) => {
    expect(ids(key)).toEqual(expected);
  });

  it("offers every company that uses a plain sk- key, and knows nothing from noise", () => {
    expect(ids(`sk-${"a".repeat(32)}`)).toEqual(
      expect.arrayContaining(["openai", "deepseek", "kimi", "qwen-intl", "siliconflow"]),
    );
    expect(ids(`sk-${"a".repeat(32)}`)).not.toContain("anthropic");
    expect(ids("sk-ant-oat01-signin-token-not-an-api-key")).toEqual([]);
    expect(ids("hello")).toEqual([]);
    expect(ids("")).toEqual([]);
    expect(ids(`  gsk_${"a".repeat(52)}  `)).toEqual(["groq"]);
  });

  it("only ever names companies that are in the list", () => {
    for (const key of [`sk-${"a".repeat(32)}`, `sk-sp-${"a".repeat(30)}`]) {
      for (const preset of presetsForKey(key)) expect(ownAiPreset(preset.id)).toBe(preset);
    }
  });
});

describe("Find models and Test key for a company", () => {
  const saved = { keyFor: () => "sk-saved" };

  it("uses the company's address and its own key header", async () => {
    const anthropic = OWN_AI_PRESETS.find((preset) => preset.api === "anthropic");
    const seen: Array<{ url: string; headers: Record<string, string> }> = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      seen.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
      return new Response(JSON.stringify({ data: [{ id: "claude-x" }] }));
    }) as typeof fetch;
    const models = await findOwnAiModels(
      saved,
      { preset: anthropic?.id, baseUrl: "https://typed.example", id: "c1" },
      fetcher,
    );
    expect(models).toEqual(["claude-x"]);
    expect(seen[0]?.url).toBe(`${anthropic?.baseUrl}/models`);
    expect(seen[0]?.headers["x-api-key"]).toBe("sk-saved");
  });

  it("refuses to send a key over plain http to another computer", () => {
    expect(() =>
      testOwnAiKey(saved, { baseUrl: "http://example.com/v1", key: "k" }, fetch),
    ).toThrow(/https/);
  });
});
