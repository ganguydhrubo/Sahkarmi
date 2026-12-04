import type { AgentEvent, ApprovalRequest, BotSummary } from "../shared/ipc";

/** What the main process should show as an OS notification, and where a click should lead. */
export interface AgentNotificationContent {
  title: string;
  body: string;
  botId?: string;
  approvalId?: string;
}

const BODY_LIMIT = 160;
const EMPTY_APPROVAL_BODY = "Open Sahkarmi to approve or decline.";

function findBot(bots: BotSummary[], id: string): BotSummary | undefined {
  return bots.find((bot) => bot.id === id);
}

function approvalBody(title: string): string {
  if (title === "") return EMPTY_APPROVAL_BODY;
  const compact = title.replace(/\s+/g, " ").trim();
  if (compact.length <= BODY_LIMIT) return compact;
  return `${compact.slice(0, BODY_LIMIT - 1)}…`;
}

/** The notification for a single coworker event, or null when nothing should be shown. */
export function notificationForAgentEvent(
  event: AgentEvent,
  bots: BotSummary[],
): AgentNotificationContent | null {
  let body: string;
  if (event.type === "prompt") {
    body = "Needs your input.";
  } else if (event.type === "turn-completed") {
    if (event.status !== "completed" || event.quiet === true) return null;
    body = "Finished working.";
  } else {
    return null;
  }

  const bot = findBot(bots, event.botId);
  if (!bot || bot.notifications === false) return null;
  return { title: bot.name, body, botId: bot.id };
}

/**
 * Notifications for pending approvals not announced before. `seen` is updated in place: new
 * pending ids are added and ids no longer pending in `approvals` are dropped.
 */
export function notificationsForNewApprovals(
  approvals: ApprovalRequest[],
  bots: BotSummary[],
  seen: Set<string>,
): AgentNotificationContent[] {
  const results: AgentNotificationContent[] = [];
  const stillPending = new Set<string>();

  for (const approval of approvals) {
    if (approval.status !== "pending") continue;
    stillPending.add(approval.id);
    if (seen.has(approval.id)) continue;
    seen.add(approval.id);

    const bot = findBot(bots, approval.botId);
    if (bot && bot.notifications === false) continue;

    const content: AgentNotificationContent = {
      title: bot ? `${bot.name} needs your approval` : "A coworker needs your approval",
      body: approvalBody(approval.title),
      approvalId: approval.id,
    };
    if (approval.botId !== "") content.botId = approval.botId;
    results.push(content);
  }

  for (const id of [...seen]) {
    if (!stillPending.has(id)) seen.delete(id);
  }
  return results;
}
