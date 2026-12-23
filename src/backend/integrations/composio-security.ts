import type { ApprovalCover, ApprovalRequest } from "../../shared/ipc";
import { coverChanges, coverOf } from "../approval-cover";
import type { ApprovalStore } from "../approval-store";
import type { ComposioClient } from "./composio-client";
import {
  classifyActionCategory,
  isActionSensitive,
  redactSecrets,
  scrubValue,
} from "./composio-policy";
import type { ComposioExecuteResult } from "./types";

export { classifyActionCategory, isActionSensitive, redactSecrets } from "./composio-policy";

const ACTION_MARK = "composio-action:";
const APPROVAL_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_ARGS_CHARS = 6_000;

const USED = (ticket: string) =>
  `Approval ${ticket} was already used once. Ask for a new approval if this must happen again.`;

export interface ComposioSecurityGuardOptions {
  /** The coworker's display name for the approval card; the id is used when unknown. */
  nameFor?: (botId: string) => string | undefined;
  /** What the owner last asked this coworker for, so the card can say why. */
  ownerAsked?: (botId: string) => string | null;
  /** Fired after an approval is filed, so the UI can refresh its list. */
  onApprovalCreated?: (approval: ApprovalRequest) => void;
  now?: () => number;
  /** Notes an outside write before it is made, or says why it must not be made (F1, F13). */
  around?: (
    botId: string,
    tool: string,
    args: Record<string, unknown>,
    run: () => Promise<ComposioExecuteResult>,
  ) => Promise<ComposioExecuteResult | { refusal: string }>;
}

/**
 * Stands between coworkers and Composio. Read-only tools run at once. Anything that sends,
 * creates, changes or deletes files an approval and stops; once the owner approves, the
 * coworker calls the same tool again with that approval id and it runs exactly once. Every
 * output is scrubbed of tokens before it reaches the conversation.
 */
export class ComposioSecurityGuard {
  readonly #client: ComposioClient;
  readonly #approvals: ApprovalStore | null;
  readonly #options: ComposioSecurityGuardOptions;

  constructor(
    client: ComposioClient,
    approvals: ApprovalStore | null = null,
    options: ComposioSecurityGuardOptions = {},
  ) {
    this.#client = client;
    this.#approvals = approvals;
    this.#options = options;
  }

  async executeWithSafetyCheck(
    actionName: string,
    args: Record<string, unknown>,
    botId: string,
    connectedAccountId?: string,
  ): Promise<ComposioExecuteResult> {
    const slug = actionName.toUpperCase().replace(/-/g, "_");
    const { approval_id: rawTicket, ...toolArgs } = args;
    // The yes is for this account too.
    const covers = {
      ...coverOf(connectedAccountId ? { ...toolArgs, connectedAccountId } : toolArgs),
      ...(connectedAccountId ? { account: connectedAccountId } : {}),
    };
    let yes: string | null = null;
    if (isActionSensitive(slug) && this.#approvals) {
      const ticket = typeof rawTicket === "string" ? rawTicket.trim() : "";
      if (!ticket) return this.#pause(slug, toolArgs, botId, covers);
      const problem = this.#approvalProblem(ticket, slug, botId);
      if (problem) {
        return { success: false, requiresApproval: true, approvalId: ticket, error: problem };
      }
      const approved = this.#approvals.get(ticket);
      const changes = approved?.covers
        ? coverChanges(approved.covers, covers)
        : ["This approval is from an older version of the app."];
      // Not what the owner saw: one new question that names the difference.
      if (changes.length > 0) return this.#pause(slug, toolArgs, botId, covers, changes);
      yes = ticket;
    }
    // The yes is used up only when nothing else stands in the way of the call.
    const run = async (): Promise<ComposioExecuteResult> => {
      if (yes && !(await this.#approvals?.use(yes))) {
        return { success: false, requiresApproval: true, approvalId: yes, error: USED(yes) };
      }
      return connectedAccountId
        ? this.#client.executeAction(slug, toolArgs, connectedAccountId)
        : this.#client.executeAction(slug, toolArgs);
    };
    const result = this.#options.around
      ? await this.#options.around(botId, slug, toolArgs, run)
      : await run();
    if ("refusal" in result) return { success: false, error: result.refusal };
    if (result.data !== undefined) result.data = scrubValue(result.data);
    if (result.error) result.error = redactSecrets(result.error);
    return result;
  }

  async #pause(
    slug: string,
    args: Record<string, unknown>,
    botId: string,
    covers: ApprovalCover,
    changes: readonly string[] = [],
  ): Promise<ComposioExecuteResult> {
    if (!this.#approvals) throw new Error("Approvals are unavailable.");
    const { toolkit, name } = this.#client.describeAction(slug);
    const who = this.#options.nameFor?.(botId) ?? "A coworker";
    const action = name.charAt(0).toLowerCase() + name.slice(1);
    let argsText = "{}";
    try {
      argsText = clip(redactSecrets(JSON.stringify(args, null, 2)), MAX_ARGS_CHARS);
    } catch {
      argsText = "(could not show the details)";
    }
    const asked = this.#options.ownerAsked?.(botId);
    const shared = sharedSummary(args);
    const approval = await this.#approvals.create({
      botId,
      title: `${who} wants to ${action} on ${toolkit}`,
      category: classifyActionCategory(slug),
      details: [
        `${who} is asking your permission to ${action} using your connected ${toolkit} account.`,
        asked
          ? `Why: it is working on what you asked for: "${clip(redactSecrets(asked), 160)}"`
          : "Why: this changes something outside Sahkarmi, so it needs your OK first.",
        changes.length ? `Changed since your last yes:\n${changes.join("\n")}` : null,
        covers.account ? `Account: ${covers.account}` : null,
        "What will happen: this happens for real, straight away, and only once.",
        shared.length ? `What is shared with ${toolkit}:\n${shared.join("\n")}` : null,
        `Nothing happens until you choose. If you reject, ${who} will not do this.`,
      ]
        .filter(Boolean)
        .join("\n"),
      // The mark comes first: the store clips long technical text, and decisions depend on it.
      technical: [`${ACTION_MARK} ${slug}`, argsText].join("\n"),
      amount: [covers.amount, covers.currency].filter(Boolean).join(" ") || null,
      covers,
    });
    this.#options.onApprovalCreated?.(approval);
    return {
      success: false,
      requiresApproval: true,
      approvalId: approval.id,
      error: `Paused: "${name}" on ${toolkit} needs the owner's approval (approval id ${approval.id}).${changes.length ? ` The earlier yes was for something else (${changes.join("; ")}).` : ""} Tell the owner in one or two lines what you want to do, then end your turn. When the owner approves you will get a message; then call this tool again with the same arguments plus approval_id "${approval.id}". Do not retry before that.`,
    };
  }

  #approvalProblem(ticket: string, slug: string, botId: string): string | null {
    const approval = this.#approvals?.list().find((candidate) => candidate.id === ticket);
    if (!approval) {
      return `No approval with id ${ticket} exists. Call the tool again without approval_id to ask for one.`;
    }
    if (approval.botId !== botId) return `Approval ${ticket} belongs to another coworker.`;
    // Only this guard writes the technical field's first line, so a coworker's own request
    // cannot pass for approval of a connected-app action.
    if (approval.technical?.split("\n")[0] !== `${ACTION_MARK} ${slug}`) {
      return `Approval ${ticket} was for a different action, not ${slug}.`;
    }
    if (approval.status === "pending") {
      return `Approval ${ticket} is still waiting for the owner. Do not retry until you are told it was approved.`;
    }
    if (approval.status !== "approved") {
      return `The owner rejected approval ${ticket}. Do not perform this action.`;
    }
    if (approval.usedAt) return USED(ticket);
    const decidedAt = approval.decidedAt ? Date.parse(approval.decidedAt) : Number.NaN;
    const now = this.#options.now?.() ?? Date.now();
    if (Number.isFinite(decidedAt) && now - decidedAt > APPROVAL_MAX_AGE_MS) {
      return `Approval ${ticket} is older than a day. Ask for a fresh approval.`;
    }
    return null;
  }
}

/** The plain values an action sends, one per line; anything nested stays in the technical fold. */
function sharedSummary(args: Record<string, unknown>): string[] {
  const lines = Object.entries(args)
    .filter(
      ([key, value]) =>
        ["string", "number", "boolean"].includes(typeof value) &&
        String(value).trim() !== "" &&
        !/token|secret|password|passwd|api_?key|auth/i.test(key),
    )
    .slice(0, 6)
    .map(([key, value]) => {
      const label = key.replaceAll("_", " ");
      const text = clip(redactSecrets(String(value)), 160);
      return `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${text}`;
    });
  return lines;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
