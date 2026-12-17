import type { RealtimeProvider } from "./realtime-session";

/**
 * Which realtime models the owner's key can use right now, asked of the provider itself, so Live
 * never depends on a model name written into the app (providers retire them every few months).
 *
 * Gemini: GET /v1beta/models lists each model's methods; Live needs "bidiGenerateContent".
 * OpenAI: GET /v1/models lists model ids with an optional shutdown_date; Live needs a
 * "realtime" model, and spoken words are transcribed by a "transcribe" model.
 */
export interface RealtimeModelChoice {
  model: string;
  /** OpenAI: the model that writes down what the owner says (voice commands need it). */
  transcribeModel?: string;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** A dated snapshot (…-2025-08-28, …-12-2025) is passed over for the plain, maintained name. */
const DATED = /-\d{4}-\d{2}-\d{2}$|-\d{2}-\d{4}$/;

/** Version numbers in a model name, for "newest first": gemini-3.8-live → [3, 8]. */
export function versionOf(name: string): number[] {
  const plain = name.replace(/^models\//, "").replace(DATED, "");
  const match = /(?:^|[-_])(\d+(?:\.\d+)*)(?=[-_]|$)/.exec(plain);
  return match?.[1] ? match[1].split(".").map(Number) : [0];
}

function compareVersions(left: number[], right: number[]): number {
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Best first: newest version, then full over mini/lite, then plain name over dated snapshot. */
export function rankModels(names: string[]): string[] {
  const small = (name: string) => /-(mini|lite|nano)\b/.test(name);
  return [...names].sort(
    (left, right) =>
      compareVersions(versionOf(right), versionOf(left)) ||
      Number(small(left)) - Number(small(right)) ||
      Number(DATED.test(left)) - Number(DATED.test(right)) ||
      left.localeCompare(right),
  );
}

interface GeminiModel {
  name?: string;
  supportedGenerationMethods?: string[];
}

interface OpenAiModel {
  id?: string;
  /** Unix seconds; set once a model is scheduled to stop working. */
  shutdown_date?: number | null;
}

export async function detectRealtimeModel(
  provider: RealtimeProvider,
  apiKey: string,
  options: { fetch?: FetchLike; now?: number } = {},
): Promise<RealtimeModelChoice> {
  const get = options.fetch ?? fetch;
  const now = options.now ?? Date.now();
  if (provider === "gemini") {
    const names: string[] = [];
    let page = "";
    // A few pages at most; the list is short.
    for (let i = 0; i < 5; i += 1) {
      const response = await get(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`,
        { headers: { "x-goog-api-key": apiKey } },
      );
      if (!response.ok) throw new Error(`Google did not list the models (${response.status}).`);
      const body = (await response.json()) as { models?: GeminiModel[]; nextPageToken?: string };
      for (const model of body.models ?? []) {
        if (model.name && model.supportedGenerationMethods?.includes("bidiGenerateContent")) {
          names.push(model.name.replace(/^models\//, ""));
        }
      }
      if (!body.nextPageToken) break;
      page = body.nextPageToken;
    }
    // Live models that talk (audio out) before general models that also stream.
    const talking = names.filter((name) => /live|native-audio/.test(name));
    const best = rankModels(talking.length > 0 ? talking : names)[0];
    if (!best) throw new Error("This Google key offers no live model.");
    return { model: best };
  }
  const response = await get("https://api.openai.com/v1/models", {
    headers: { authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) throw new Error(`OpenAI did not list the models (${response.status}).`);
  const body = (await response.json()) as { data?: OpenAiModel[] };
  const usable = (body.data ?? []).filter(
    (model): model is OpenAiModel & { id: string } => typeof model.id === "string",
  );
  // Models already past their shutdown date are left out; those scheduled to stop go last.
  const alive = usable.filter((model) => !model.shutdown_date || model.shutdown_date * 1_000 > now);
  const pick = (match: RegExp) => {
    const candidates = alive.filter((model) => match.test(model.id) && !/preview/.test(model.id));
    const lasting = candidates.filter((model) => !model.shutdown_date);
    return rankModels((lasting.length > 0 ? lasting : candidates).map((model) => model.id))[0];
  };
  const model = pick(/^gpt-realtime/);
  if (!model) throw new Error("This OpenAI key offers no realtime model.");
  const transcribeModel = pick(/transcribe/);
  return transcribeModel ? { model, transcribeModel } : { model };
}
