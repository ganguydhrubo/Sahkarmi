import type { OwnAiKeyCheck, OwnAiKind } from "../shared/ipc";
import { ownAiPreset } from "../shared/own-ai-presets";
import {
  apiOf,
  fetchModelNames,
  isLocalAddress,
  normaliseBaseUrl,
  type OwnAiStore,
} from "./own-ai";
import { checkOwnAiKey } from "./own-ai-check";

/** "Find models" and "Test key" from Settings: the address and key they may use. */

type Untrusted = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value : undefined);

function kindOf(value: unknown): OwnAiKind {
  return value === "ollama" || value === "lmstudio" ? value : "openai-compatible";
}

/** A company from the list uses its own address; otherwise the typed one, checked. */
function target(store: Pick<OwnAiStore, "keyFor">, input: Untrusted) {
  const preset = ownAiPreset(text(input.preset));
  const kind = preset ? "openai-compatible" : kindOf(input.kind);
  const baseUrl = normaliseBaseUrl(kind, preset?.baseUrl ?? text(input.baseUrl) ?? "");
  if (!baseUrl) throw new Error("Type the address, for example http://127.0.0.1:11434.");
  const typed = (text(input.key) ?? "").trim();
  const saved = typeof input.id === "string" ? store.keyFor(input.id, baseUrl) : null;
  const key = typed || saved;
  if (key && !isLocalAddress(baseUrl) && !baseUrl.startsWith("https:")) {
    throw new Error("A key can only be sent to a service on this PC or one using https://.");
  }
  return { preset, baseUrl, key };
}

export function findOwnAiModels(
  store: Pick<OwnAiStore, "keyFor">,
  input: Untrusted,
  fetcher: typeof fetch = fetch,
): Promise<string[]> {
  const { preset, baseUrl, key } = target(store, input);
  return fetchModelNames(baseUrl, key, fetcher, 6_000, apiOf(preset?.id));
}

export function testOwnAiKey(
  store: Pick<OwnAiStore, "keyFor">,
  input: Untrusted,
  fetcher: typeof fetch = fetch,
): Promise<OwnAiKeyCheck> {
  const { preset, baseUrl, key } = target(store, input);
  return checkOwnAiKey(
    {
      api: apiOf(preset?.id),
      baseUrl,
      key,
      model: text(input.model),
      keyPath: preset?.keyPath,
      noModelList: preset?.noModelList,
    },
    fetcher,
  );
}
