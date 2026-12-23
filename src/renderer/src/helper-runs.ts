import { createSignal } from "solid-js";
import type { HelperView } from "../../shared/helpers";
import type { ToolCallSummary } from "../../shared/ipc";

/** The helpers of each coworker's newest run, as they work (A11 G3). */
interface LiveRun {
  runId: string;
  helpers: HelperView[];
}
const [runs, setRuns] = createSignal<Record<string, LiveRun>>({});
let listening = false;

function listen(): void {
  if (listening) return;
  listening = true;
  window.sahkarmi?.agent?.onEvent?.((event) => {
    if (event.type !== "helpers-changed") return;
    const { botId, runId, helpers } = event;
    setRuns((before) => ({ ...before, [botId]: { runId, helpers } }));
  });
}

const isDesk = (tool: ToolCallSummary) => /(^|[^a-z])desk$/.test(tool.name);

function tasksOf(tool: ToolCallSummary): string[] | null {
  if (!isDesk(tool) || !tool.input?.includes("run_helpers")) return null;
  try {
    const call = JSON.parse(tool.input) as { action?: string; input?: unknown };
    if (call.action !== "run_helpers") return null;
    const input = typeof call.input === "string" ? JSON.parse(call.input) : call.input;
    const tasks = (input as { tasks?: unknown[] } | null)?.tasks;
    if (!Array.isArray(tasks)) return null;
    return tasks.map((task) => {
      const { title, task: words } = (typeof task === "object" && task ? task : { task }) as {
        title?: unknown;
        task?: unknown;
      };
      return String(title || words || "").slice(0, 80);
    });
  } catch {
    return null;
  }
}

/** True for a step that hands work to helpers. */
export const startsHelpers = (tool: ToolCallSummary) => tasksOf(tool) !== null;

/** The helpers of these steps: live while they work, later from what the steps gave back. */
export function helpersOf(tools: ToolCallSummary[], botId?: string): HelperView[] {
  listen();
  const at = tools.findLastIndex(startsHelpers);
  const start = tools[at];
  const titles = start ? tasksOf(start) : null;
  if (!start || !titles) return [];
  const live = botId ? runs()[botId] : undefined;
  const given = tools
    .slice(at)
    .filter(isDesk)
    .map((tool) => tool.output ?? "");
  const runId = /Helpers ([0-9a-f]{8})\./.exec(given[0] ?? "")?.[1];
  if (live && (runId ? live.runId === runId : start.status === "running")) return live.helpers;
  const parts = new Map<number, string>();
  for (const output of given) {
    for (const part of output.split(/^## Helper (?=\d+: )/m).slice(1)) {
      const number = Number.parseInt(part, 10);
      const body = part.slice(part.indexOf("\n") + 1).trim();
      if (!body.startsWith("Still working.")) parts.set(number, body);
    }
  }
  return titles.map((title, index) => {
    const body = parts.get(index + 1);
    const failed = body?.startsWith("It did not finish.") ?? start.status !== "running";
    return {
      title,
      doing: null,
      state: start.status === "running" ? "working" : failed ? "failed" : "done",
      answer: (body ?? "")
        .replace(/^Folder: [^\n]*\n/, "")
        .replace(/^It did not finish\.[^\n]*\n?/, "")
        .replace(/\n+(All helpers are finished|\d+ still working)[^\n]*$/, ""),
    };
  });
}
