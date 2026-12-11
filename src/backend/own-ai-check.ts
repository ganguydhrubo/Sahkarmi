import type { OwnAiApi, OwnAiKeyCheck, OwnAiKeyResult } from "../shared/ipc";
import { isRecord } from "./protocol";

/**
 * "Test key": one small call to the service with the owner's key, turned into a plain answer.
 * The key goes only into the request header. It is never put in a result, an error or a log,
 * and the service's own error text is read for its meaning but never shown (some services
 * repeat part of the key in it).
 */

const MAX_MODELS = 50;

/**
 * A coworker's job sends about 25,000 tokens in one go (instructions, tools, the chat). A plan
 * that allows fewer than this a minute (Groq's free tier: 6,000–12,000) refuses every job with
 * "Request too large", so the key is right but useless here; "Test key" says so.
 */
export const SMALL_PLAN_TOKENS_PER_MINUTE = 25_000;

/** The plan's tokens-a-minute limit from the answer's headers (OpenAI, Groq and others send it). */
export function tokensPerMinuteOf(headers: Headers): number | null {
  const raw =
    headers.get("x-ratelimit-limit-tokens") ?? headers.get("x-ratelimit-limit-tokens-minute");
  if (!raw) return null;
  const value = Number(raw.replace(/[^\d.]/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** How each kind of API wants its key. */
export function authHeaders(api: OwnAiApi, key: string | null): Record<string, string> {
  if (!key) return {};
  if (api === "anthropic") return { "x-api-key": key, "anthropic-version": "2023-06-01" };
  if (api === "google") return { "x-goog-api-key": key };
  return { authorization: `Bearer ${key}` };
}

/** The model names in a "list models" answer: OpenAI and Anthropic use data[].id, Gemini models[].name. */
export function modelNamesFrom(api: OwnAiApi, body: unknown): string[] {
  if (!isRecord(body)) return [];
  const names =
    api === "google"
      ? (Array.isArray(body.models) ? body.models : [])
          .filter(
            (entry) =>
              isRecord(entry) &&
              // Only models that can chat; embedding and image models are left out.
              (!Array.isArray(entry.supportedGenerationMethods) ||
                entry.supportedGenerationMethods.includes("generateContent")),
          )
          .map((entry) =>
            isRecord(entry) && typeof entry.name === "string"
              ? entry.name.replace(/^models\//, "")
              : null,
          )
      : (Array.isArray(body.data) ? body.data : []).map((entry) =>
          isRecord(entry) && typeof entry.id === "string" ? entry.id : null,
        );
  return [...new Set(names.filter((name): name is string => Boolean(name)))].slice(0, MAX_MODELS);
}

const REGION = /country|region|territor|location is not supported|not available in your/i;
const CREDIT =
  /insufficient[_ ]?(quota|balance|credit|funds)|balance is insufficient|credit[_ ]balance|exceeded[_ ]?(your[_ ])?current[_ ]quota|quota_exceeded|billing|payment[_ ]required|arrear|overdue|out of credit|no credit|recharge|余额|欠费/i;
const MODEL = /model_not_found|model[^.]{0,40}(not found|does not exist|not exist|not supported)/i;
const KEY =
  /api[_ -]?key|invalid[_ ]?(key|token|auth)|unauthori[sz]ed|authentication|incorrect.*key/i;

/** A refused answer, in plain words. Only the status and the meaning of the text are used. */
export function classifyRefusal(status: number, text: string): OwnAiKeyResult {
  if (REGION.test(text) && (status === 400 || status === 403 || status === 451)) return "region";
  if (status === 402 || CREDIT.test(text)) return "no-credit";
  if (MODEL.test(text) && status !== 401) return "wrong-model";
  if (status === 401) return "wrong-key";
  // 403 also means "no access to this model" or "account blocked": too wide to call the key wrong.
  if (status === 403 && KEY.test(text)) return "wrong-key";
  if (status === 400 && KEY.test(text)) return "wrong-key";
  if (status === 404) return "wrong-model";
  if (status === 429) return "busy";
  return "other";
}

/** The 1-token request each API understands, to see the key can really be used (credit, region). */
export function tinyRequest(
  api: OwnAiApi,
  baseUrl: string,
  model: string,
): { url: string; body: unknown } {
  if (api === "anthropic") {
    return {
      url: `${baseUrl}/messages`,
      body: { model, max_tokens: 1, messages: [{ role: "user", content: "Hi" }] },
    };
  }
  if (api === "google") {
    return {
      url: `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
      body: {
        contents: [{ role: "user", parts: [{ text: "Hi" }] }],
        generationConfig: { maxOutputTokens: 1 },
      },
    };
  }
  return {
    url: `${baseUrl}/chat/completions`,
    body: { model, max_tokens: 1, messages: [{ role: "user", content: "Hi" }] },
  };
}

export interface KeyCheckInput {
  api: OwnAiApi;
  baseUrl: string;
  key: string | null;
  /** A model to send one tiny request to; without it only the model list is asked for. */
  model?: string;
  /** A path that needs the key, for services whose model list is open to everyone. */
  keyPath?: string;
  /** The service has no model list: go straight to the tiny request (which needs a model). */
  noModelList?: boolean;
}

async function call(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response | null> {
  try {
    return await fetcher(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    return null;
  }
}

async function refusal(response: Response): Promise<OwnAiKeyCheck> {
  const text = await response.text().catch(() => "");
  return { result: classifyRefusal(response.status, text), status: response.status, models: [] };
}

/** Lists the models with the key, then (when a model is given) sends one 1-token request. */
export async function checkOwnAiKey(
  input: KeyCheckInput,
  fetcher: typeof fetch = fetch,
  timeoutMs = 15_000,
): Promise<OwnAiKeyCheck> {
  const headers = authHeaders(input.api, input.key);
  if (input.keyPath) {
    const keyAnswer = await call(
      fetcher,
      `${input.baseUrl}${input.keyPath}`,
      { headers },
      timeoutMs,
    );
    if (!keyAnswer) return { result: "network", status: null, models: [] };
    if (!keyAnswer.ok) return refusal(keyAnswer);
  }
  const model = input.model?.trim();
  let models: string[] = [];
  if (input.noModelList) {
    if (!model) return { result: "pick-model", status: null, models };
  } else {
    const listed = await call(fetcher, `${input.baseUrl}/models`, { headers }, timeoutMs);
    if (!listed) return { result: "network", status: null, models: [] };
    if (!listed.ok) return refusal(listed);
    models = modelNamesFrom(input.api, await listed.json().catch(() => null));
    if (!model) return { result: "key-ok", status: listed.status, models };
  }

  const tiny = tinyRequest(input.api, input.baseUrl, model);
  const answered = await call(
    fetcher,
    tiny.url,
    {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify(tiny.body),
    },
    timeoutMs,
  );
  if (!answered) return { result: "network", status: null, models };
  if (!answered.ok) return { ...(await refusal(answered)), models };
  const tokensPerMinute = tokensPerMinuteOf(answered.headers);
  if (tokensPerMinute !== null && tokensPerMinute < SMALL_PLAN_TOKENS_PER_MINUTE) {
    return { result: "small-plan", status: answered.status, models, tokensPerMinute };
  }
  return { result: "works", status: answered.status, models };
}
