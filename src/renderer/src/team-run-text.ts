/**
 * A team run asks its lead for a plan in a machine format (backend/team-run-planner.ts). In the
 * lead's chat the owner should read the goal and the tasks, not the instructions and the JSON.
 * Only the picture changes: the saved messages stay exactly as they were sent.
 */

const ASK = "[Team run planning]";

/** The planning request, shown as its goal; null for any other message. */
export function teamPlanAsk(body: string): string | null {
  if (!body.startsWith(ASK)) return null;
  const goal = /^Goal: (.+)$/m.exec(body)?.[1]?.trim();
  return goal ? `Team run: ${goal}` : null;
}

/** The lead's JSON plan as a numbered list; null when the reply is not a plan. */
export function teamPlanReply(body: string): string | null {
  const text = body
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();
  if (!text.startsWith("{") || !text.includes('"tasks"')) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const tasks = (parsed as { tasks?: unknown })?.tasks;
  if (!Array.isArray(tasks) || tasks.length === 0) return null;
  const lines: string[] = [];
  for (const task of tasks) {
    const title = (task as { title?: unknown })?.title;
    if (typeof title !== "string" || !title.trim()) return null;
    const description = (task as { description?: unknown })?.description;
    const detail =
      typeof description === "string" && description.trim() ? `: ${description.trim()}` : "";
    lines.push(`${lines.length + 1}. **${title.trim()}**${detail}`);
  }
  return lines.join("\n");
}
