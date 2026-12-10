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
    label: "Doubao (Volcengine Ark)",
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
