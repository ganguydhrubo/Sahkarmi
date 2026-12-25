import type {
  AgentEvent,
  ApprovalRequest,
  BrowserTakeoverRequest,
  SecureInputKind,
  SecureInputRequest,
} from "../../shared/ipc";
import { type MessageKey, t } from "./i18n";

/**
 * Something a coworker needs from the person that is not an approval: a sign-in field, "please
 * take over", or a question. With the approvals these are the one list behind every "Needs you"
 * number (A13 point 11: the side list said 1, Approvals nothing, Home 0 and the Board 0).
 */
export interface OwnerAsk {
  id: string;
  botId: string;
  title: string;
  createdAt: string;
  /** A sign-in field that waits: its button says "Sign in". */
  signIn?: boolean;
  /** Help in the browser: the page it is about, when known. */
  takeover?: { tabId?: string };
}

const SECURE_TITLES: Record<SecureInputKind, MessageKey> = {
  password: "secureTitlePassword",
  otp: "secureTitleOtp",
  pin: "secureTitlePin",
  username: "secureTitleUsername",
  other: "secureTitleOther",
};

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.replace(/^www\./, "");
  } catch {
    return origin;
  }
}

export function listOwnerAsks(input: {
  secureInputs: readonly SecureInputRequest[];
  takeovers: readonly BrowserTakeoverRequest[];
  prompts: Record<string, Extract<AgentEvent, { type: "prompt" }> | undefined>;
}): OwnerAsk[] {
  return [
    ...input.secureInputs.map((request) => ({
      id: `secure:${request.id}`,
      botId: request.botId,
      title: `${t(SECURE_TITLES[request.kind])} · ${hostOf(request.origin)}`,
      createdAt: request.createdAt,
      signIn: request.kind !== "other",
    })),
    ...input.takeovers.map((request) => ({
      id: `takeover:${request.id}`,
      botId: request.botId,
      title: request.reason,
      createdAt: request.createdAt,
      takeover: { tabId: request.tabId },
    })),
    ...Object.values(input.prompts).flatMap((prompt) =>
      prompt
        ? [
            {
              id: `prompt:${prompt.requestId}`,
              botId: prompt.botId,
              title: prompt.questions[0]?.question || t("railNeedsYou"),
              createdAt: "",
            },
          ]
        : [],
    ),
  ];
}

/** The one "Needs you" number. */
export function needsYouTotal(
  approvals: readonly ApprovalRequest[],
  asks: readonly OwnerAsk[],
): number {
  return approvals.filter((approval) => approval.status === "pending").length + asks.length;
}
