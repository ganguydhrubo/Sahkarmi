import {
  type AgentModelId,
  type AgentModelOption,
  type AgentProviderId,
  providerForModel,
} from "../../shared/ipc";
import { PAID_PROVIDERS, PROFILE_MODELS } from "./model-profiles";

export type AiOutcome = "quick" | "careful" | "free";

const FREE_MODELS: AgentModelId[] = ["opencode-free", "antigravity-default"];

/**
 * The model behind each plain choice, from the AIs that are connected: Quick and Careful use
 * the owner's paid plan, Free uses a free AI. Null when nothing connected can serve a choice.
 */
export function outcomeModels(
  available: AgentProviderId[],
  modelOptions: Pick<AgentModelOption, "id">[],
): Record<AiOutcome, AgentModelId | null> {
  const offered = (model: AgentModelId) =>
    available.includes(providerForModel(model)) &&
    (modelOptions.length === 0 || modelOptions.some((option) => option.id === model));
  const paid = (model: AgentModelId) => PAID_PROVIDERS.includes(providerForModel(model));
  return {
    quick: PROFILE_MODELS.quick.find((model) => paid(model) && offered(model)) ?? null,
    careful: PROFILE_MODELS.analysis.find((model) => paid(model) && offered(model)) ?? null,
    free: FREE_MODELS.find(offered) ?? null,
  };
}
