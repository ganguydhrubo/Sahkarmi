import type { ApprovalRequest } from "../../shared/ipc";

/** How many requests are told by voice; the rest are a number. */
const TOLD = 3;

/** "Riya: Send the March invoice. Amit: Delete 3 files. +2": what each waiting request asks. */
export function waitingLine(
  approvals: readonly ApprovalRequest[],
  nameOf: (botId: string) => string,
): string {
  const waiting = approvals.filter((approval) => approval.status === "pending");
  const told = waiting.slice(0, TOLD).map((approval) => {
    // Ids and paths are for the card, not for the ear.
    const asks = approval.title
      .replace(/\b(?:bot-)?[0-9a-f]{8}(?:-[0-9a-f]{4}){0,3}(?:-[0-9a-f]{12})?\b/gi, "")
      .replace(/(?:[A-Za-z]:)?(?:[\\/][^\\/\s]+)*[\\/]([^\\/\s]+)/g, "$1")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.:]+$/, "");
    const short = asks.length > 90 ? `${asks.slice(0, 88).trimEnd()}…` : asks;
    const name = nameOf(approval.botId);
    return name ? `${name}: ${short}.` : `${short}.`;
  });
  const more = waiting.length - told.length;
  return [...told, ...(more > 0 ? [`+${more}`] : [])].join(" ");
}
