import type { OwnAiApi } from "./ipc";

/**
 * Companies the owner can pick by name and then paste only the key. Every address and key
 * style was read on the company's own documentation page on 10 Dec 2026 (the `docs` link).
 *
 * Left out on purpose: YandexGPT needs a folder ID in every model name plus an "Api-Key"
 * header, and GigaChat swaps the key for a 30-minute token and needs a Russian root
 * certificate. OpenCode can send neither, so both still work only through "Other" set-ups
 * the owner makes themselves.
 */
export interface OwnAiPreset {
  id: string;
  label: string;
  api: OwnAiApi;
  /** No trailing slash. */
  baseUrl: string;
  /** The company's own page this preset was checked against. */
  docs: string;
  /** The company does not list its models: a model name must be typed before "Test key". */
  noModelList?: boolean;
  /** A path that needs the key, where the model list is open to everyone. */
  keyPath?: string;
}

export const OWN_AI_PRESETS: readonly OwnAiPreset[] = [
  {
    id: "openai",
    label: "OpenAI",
    api: "openai",
    // https://developers.openai.com/api/reference/resources/models/methods/list
    baseUrl: "https://api.openai.com/v1",
    docs: "https://developers.openai.com/api/reference/resources/models/methods/list",
  },
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    api: "anthropic",
    // https://platform.claude.com/docs/en/api/models-list (native Messages API)
    baseUrl: "https://api.anthropic.com/v1",
    docs: "https://platform.claude.com/docs/en/manage-claude/api-keys",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    api: "google",
    // https://aistudio.google.com/api-reference/models/list-models (native, x-goog-api-key)
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    docs: "https://aistudio.google.com/api-reference",
  },
  {
    id: "meta",
    label: "Meta Muse",
    api: "openai",
    // https://dev.meta.ai/docs/quickstart ("the base URL https://api.meta.ai/v1"), Bearer key
    // (dev.meta.ai/docs/authentication), GET /models (api-reference/models/list-models). Checked
    // 19 Dec 2026.
    baseUrl: "https://api.meta.ai/v1",
    docs: "https://dev.meta.ai/docs/authentication",
  },
  {
    id: "xai",
    label: "xAI Grok",
    api: "openai",
    // https://docs.grok.com/docs/api-reference
    baseUrl: "https://api.x.ai/v1",
    docs: "https://docs.grok.com/docs/api-reference",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    api: "openai",
    // https://api-docs.deepseek.com/ ("OpenAI: https://api.deepseek.com")
    baseUrl: "https://api.deepseek.com",
    docs: "https://api-docs.deepseek.com/",
  },
  {
    id: "qwen-intl",
    label: "Qwen (Alibaba, international)",
    api: "openai",
    // https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope
    // (Singapore host; "The existing domains remain usable"). Keys belong to one region.
    baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    docs: "https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope",
    noModelList: true,
  },
  {
    id: "qwen-cn",
    label: "Qwen (Alibaba, China)",
    api: "openai",
    // Same page (Beijing host).
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    docs: "https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope",
    noModelList: true,
  },
  {
    id: "zhipu-cn",
    label: "Zhipu GLM (China)",
    api: "openai",
    // https://docs.bigmodel.cn/cn/guide/develop/openai/introduction
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    docs: "https://docs.bigmodel.cn/cn/guide/develop/openai/introduction",
    noModelList: true,
  },
  {
    id: "zai",
    label: "Z.ai GLM (international)",
    api: "openai",
    // https://docs.z.ai/api-reference/introduction
    baseUrl: "https://api.z.ai/api/paas/v4",
    docs: "https://docs.z.ai/api-reference/introduction",
    noModelList: true,
  },
  {
    id: "kimi",
    label: "Kimi (Moonshot, international)",
    api: "openai",
    // https://platform.kimi.ai/docs/api/overview.md
    baseUrl: "https://api.moonshot.ai/v1",
    docs: "https://platform.kimi.ai/docs/api/overview.md",
  },
  {
    id: "kimi-cn",
    label: "Kimi (Moonshot, China)",
    api: "openai",
    // https://platform.kimi.com/docs/api/chat
    baseUrl: "https://api.moonshot.cn/v1",
    docs: "https://platform.kimi.com/docs/api/chat",
  },
  {
    id: "siliconflow",
    label: "SiliconFlow (international)",
    api: "openai",
    // https://docs.siliconflow.com/en/api-reference/models/get-model-list
    baseUrl: "https://api.siliconflow.com/v1",
    docs: "https://docs.siliconflow.com/en/api-reference/models/get-model-list",
  },
  {
    id: "siliconflow-cn",
    label: "SiliconFlow (China)",
    api: "openai",
    // https://docs.siliconflow.cn/docs/api/models-get
    baseUrl: "https://api.siliconflow.cn/v1",
    docs: "https://docs.siliconflow.cn/docs/api/models-get",
  },
  {
    id: "doubao",
    label: "Doubao (Volcengine Ark, China)",
    api: "openai",
    // https://docs.volcengine.com/docs/ark/base-url-and-authentication
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    docs: "https://docs.volcengine.com/docs/ark/base-url-and-authentication",
    noModelList: true,
  },
  {
    id: "minimax",
    label: "MiniMax (international)",
    api: "openai",
    // https://platform.minimax.io/docs/api-reference/text-openai-api
    baseUrl: "https://api.minimax.io/v1",
    docs: "https://platform.minimax.io/docs/api-reference/text-openai-api",
  },
  {
    id: "minimax-cn",
    label: "MiniMax (China)",
    api: "openai",
    // https://platform.minimax.cn/docs/api-reference/text-openai-api
    baseUrl: "https://api.minimax.cn/v1",
    docs: "https://platform.minimax.cn/docs/api-reference/text-openai-api",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    api: "openai",
    // https://openrouter.ai/docs/quickstart; the model list is public, so the key is
    // checked at /key (https://openrouter.ai/docs/api-reference/limits).
    baseUrl: "https://openrouter.ai/api/v1",
    docs: "https://openrouter.ai/docs/quickstart",
    keyPath: "/key",
  },
  {
    id: "groq",
    label: "Groq",
    api: "openai",
    // https://console.groq.com/docs/openai
    baseUrl: "https://api.groq.com/openai/v1",
    docs: "https://console.groq.com/docs/openai",
  },
  {
    id: "mistral",
    label: "Mistral",
    api: "openai",
    // https://docs.mistral.ai/api/endpoint/models
    baseUrl: "https://api.mistral.ai/v1",
    docs: "https://docs.mistral.ai/api/endpoint/models",
  },
  {
    id: "together",
    label: "Together AI",
    api: "openai",
    // https://docs.together.ai/docs/openai-api-compatibility
    baseUrl: "https://api.together.ai/v1",
    docs: "https://docs.together.ai/docs/openai-api-compatibility",
  },
];

export function ownAiPreset(id: string | null | undefined): OwnAiPreset | undefined {
  return id ? OWN_AI_PRESETS.find((preset) => preset.id === id) : undefined;
}

/**
 * Which companies a pasted key can belong to, judged ONLY by its own shape. The key is never
 * tried against several companies to see which one accepts it: that would hand one company's
 * key to the others. A shape several companies share returns all of them for the owner to pick.
 */
export function presetsForKey(key: string): OwnAiPreset[] {
  const text = key.trim();
  if (text.length < 8) return [];
  for (const rule of KEY_SHAPES) {
    if (rule.shape.test(text)) {
      return rule.presets
        .map((id) => ownAiPreset(id))
        .filter((preset): preset is OwnAiPreset => Boolean(preset));
    }
  }
  return [];
}

/**
 * First match wins, so the longer, more specific prefixes come first. Sources: the company's own
 * docs where they show the prefix; otherwise the gitleaks and trufflehog secret-scanner rules.
 */
const KEY_SHAPES: ReadonlyArray<{ shape: RegExp; presets: readonly string[] }> = [
  // "export ANTHROPIC_API_KEY=sk-ant-..." (platform.claude.com/docs/en/manage-claude/api-keys).
  // sk-ant-oat… is a sign-in token, not an API key.
  { shape: /^sk-ant-(?!oat)/, presets: ["anthropic"] },
  // "sk-or-v1- followed by 64 lowercase hexadecimal characters" (openrouter.ai/docs/api-reference/authentication)
  { shape: /^sk-or-v1-/, presets: ["openrouter"] },
  // Project, service-account and admin keys (gitleaks "openai-api-key" rule).
  { shape: /^sk-(proj|svcacct|admin)-/, presets: ["openai"] },
  // MiniMax subscription keys, "prefix sk-cp-" (platform.minimax.io/docs/m-plan/other-tools).
  { shape: /^sk-cp-/, presets: ["minimax", "minimax-cn"] },
  // Model Studio plan keys (www.alibabacloud.com/help/en/model-studio/get-api-key).
  { shape: /^sk-sp-/, presets: ["qwen-intl", "qwen-cn"] },
  // Older OpenAI keys carry "T3BlbkFJ", base64 for "OpenAI" (gitleaks, trufflehog).
  { shape: /^sk-[A-Za-z0-9]{10,}T3BlbkFJ/, presets: ["openai"] },
  // "API keys start with LLM_, followed by a numeric ID and the secret" (dev.meta.ai/docs/authentication)
  { shape: /^LLM_\d+_/, presets: ["meta"] },
  // 'export XAI_API_KEY="xai-..."' (docs.grok.com)
  { shape: /^xai-/, presets: ["xai"] },
  // 'api_key = "gsk_your_groq_api_key_here"' (console.groq.com)
  { shape: /^gsk_/, presets: ["groq"] },
  // Google API keys (cloud.google.com/docs/authentication/api-keys).
  { shape: /^AIza[\w-]{30,}$/, presets: ["gemini"] },
  // Zhipu keys are "id.secret" (docs.bigmodel.cn/cn/guide/develop/http/introduction).
  { shape: /^[A-Za-z0-9]{16,}\.[A-Za-z0-9]{8,}$/, presets: ["zhipu-cn", "zai"] },
  // A plain "sk-" key is used by many companies: the owner picks.
  {
    shape: /^sk-(?!ant-)[A-Za-z0-9_-]{16,}$/,
    presets: [
      "openai",
      "deepseek",
      "kimi",
      "kimi-cn",
      "qwen-intl",
      "qwen-cn",
      "siliconflow",
      "siliconflow-cn",
      "minimax",
      "minimax-cn",
    ],
  },
];

/**
 * Picks the model a coworker should start with when the owner pasted a key and pressed nothing
 * else. Chat models only (no speech, pictures, embeddings or safety filters); each company's
 * strongest general model first, then the biggest by its parameter count, then the rest.
 */
const NOT_A_CHAT_MODEL =
  /whisper|tts|speech|audio|transcri|embed|rerank|moderation|guard|safety|vision-only|image|dall|sora|realtime|ocr|playai|orpheus|compound|allam|video|^sam-\d/i;
const WEAK = /preview|mini|nano|lite|small|tiny|instant|\b[1-9]b\b|\b1[0-5]b\b|0\.\d+b|flash-8b/i;
const PREFERRED: Record<string, readonly RegExp[]> = {
  groq: [/llama-3\.3-70b-versatile/, /gpt-oss-120b/, /kimi-k2/, /qwen3-32b/, /gpt-oss-20b/],
  openai: [/^gpt-5(?!.*(mini|nano))/, /^gpt-4\.1(?!.*(mini|nano))/, /^gpt-4o(?!.*mini)/],
  anthropic: [/opus-4/, /sonnet-4/, /sonnet/],
  gemini: [/gemini-2\.5-pro/, /gemini-2\.5-flash(?!-lite)/, /gemini-.*pro/],
  xai: [/grok-4(?!.*fast)/, /grok-3(?!.*mini)/],
  // "Muse Spark 1.3 is recommended for new work" (dev.meta.ai/docs/models).
  meta: [/^muse-spark-1\.3/, /^muse-spark/, /^muse-ember-1\.1/, /^muse-ember/],
  deepseek: [/deepseek-chat/, /deepseek-reasoner/],
  openrouter: [/anthropic\/claude.*sonnet/, /openai\/gpt-5/, /google\/gemini-2\.5-pro/],
  kimi: [/kimi-k2/, /moonshot-v1-128k/],
  minimax: [/MiniMax-M2/, /MiniMax-M1/],
  zai: [/glm-4\.6/, /glm-4\.5(?!-air)/],
  "zhipu-cn": [/glm-4\.6/, /glm-4\.5(?!-air)/],
  "qwen-intl": [/qwen3-max/, /qwen-max/, /qwen-plus/],
  "qwen-cn": [/qwen3-max/, /qwen-max/, /qwen-plus/],
};

function parameterBillions(name: string): number {
  const match = /(\d+(?:\.\d+)?)\s*b\b/i.exec(name);
  return match?.[1] ? Number(match[1]) : 0;
}

export function bestModel(models: readonly string[], presetId?: string): string | null {
  const chat = models.filter((model) => model.trim() && !NOT_A_CHAT_MODEL.test(model));
  if (chat.length === 0) return models[0] ?? null;
  for (const rule of PREFERRED[presetId ?? ""] ?? []) {
    const hit = chat.find((model) => rule.test(model));
    if (hit) return hit;
  }
  const scored = chat
    .map((model, index) => ({
      model,
      index,
      score: parameterBillions(model) * 10 + (WEAK.test(model) ? -1000 : 0),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return scored[0]?.model ?? null;
}
