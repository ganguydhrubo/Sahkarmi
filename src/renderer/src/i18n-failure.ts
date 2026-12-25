import type { TurnErrorReason } from "../../shared/turn-failure";

/**
 * The plain line the chat shows above an AI's own error: what went wrong and one next step.
 * One key per reason in shared/turn-failure.ts (TURN_ERROR_REASONS).
 */
export const failureEn = {
  failWhyFreeLimit:
    "The free AI's limit is used up for now. Next step: try again in a while, or connect another AI under Settings › AI & models.",
  failWhyUsageLimit:
    "This AI's usage limit is reached. Next step: wait for it to reset, or switch this coworker to another AI.",
  failWhySignIn:
    "The AI did not accept the sign-in or the key. Next step: sign in again or check the key under Settings › AI & models.",
  failWhyNetwork:
    "The connection to the AI dropped. Next step: check your internet, then send the message again.",
  failWhyAiSilent: "The AI did not start answering.",
  failWhyAiRefused:
    "The AI refused to do this. Next step: say it in other words, or choose another model.",
  fixOtherModel: "Choose another model",
  aiStillStarting: "{provider} is still starting. The first answer can take a minute or two.",
  failWhyModelGone:
    "The chosen model is no longer available. Next step: pick another model for this coworker.",
  failWhyChatTooLong:
    "This chat has become too long for the AI. Next step: start a new chat with this coworker.",
  failWhyPlanTooSmall:
    "This AI plan is too small for a coworker's task. Next step: pick another model or a bigger plan under Settings › AI & models.",
  failWhyToolServer:
    'A tool server could not start. Next step: fix it with "Test server" in Settings → MCP Servers.',
  workStopped:
    "The work stopped before it was finished. Press Resume and it goes on from where it was.",
  goOnFromThere:
    "Please go on from where you stopped. Look first at what is already done, and do not do it again.",
  failWhyAiError:
    "The AI stopped with an error. Next step: send the message again. The AI's own words are below.",
};

export type FailureDictionary = Record<keyof typeof failureEn, string>;

/** Which line each failure reason shows (shared/turn-failure.ts TURN_ERROR_REASONS). */
export const FAIL_WHY_KEYS = {
  "free-limit": "failWhyFreeLimit",
  "usage-limit": "failWhyUsageLimit",
  "sign-in": "failWhySignIn",
  network: "failWhyNetwork",
  "ai-silent": "failWhyAiSilent",
  "ai-refused": "failWhyAiRefused",
  "model-gone": "failWhyModelGone",
  "chat-too-long": "failWhyChatTooLong",
  "plan-too-small": "failWhyPlanTooSmall",
  "tool-server": "failWhyToolServer",
  "ai-error": "failWhyAiError",
} as const satisfies Record<TurnErrorReason, keyof typeof failureEn>;
