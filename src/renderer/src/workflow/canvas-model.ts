import {
  findCycle,
  isBranching,
  isNote,
  type WorkflowBranch,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowNodeType,
  type WorkflowRun,
  type WorkflowRunStep,
} from "../../../shared/workflow-graph";

/**
 * Pure helpers behind the workflow canvas: what each box looks like, which arrows may be drawn,
 * and copy / paste / duplicate. Nothing here touches the screen, so it is all tested directly.
 */

export type AddableType = Exclude<WorkflowNodeType, "start">;

export interface BoxKind {
  type: WorkflowNodeType;
  /** Message keys: the name and a one-line "what it does". */
  name: string;
  hint: string;
  /** A CSS colour family for the chip and the minimap. */
  tone: "green" | "blue" | "amber" | "violet" | "slate" | "teal" | "yellow";
}

export const BOX_KINDS: Record<WorkflowNodeType, BoxKind> = {
  start: { type: "start", name: "wfBoxStart", hint: "wfHintStart", tone: "green" },
  coworker: { type: "coworker", name: "wfBoxCoworker", hint: "wfHintCoworker", tone: "blue" },
  ask: { type: "ask", name: "wfBoxAsk", hint: "wfHintAsk", tone: "amber" },
  if: { type: "if", name: "wfBoxIf", hint: "wfHintIf", tone: "violet" },
  wait: { type: "wait", name: "wfBoxWait", hint: "wfHintWait", tone: "slate" },
  phone: { type: "phone", name: "wfBoxPhone", hint: "wfHintPhone", tone: "teal" },
  email: { type: "email", name: "wfBoxEmail", hint: "wfHintEmail", tone: "teal" },
  end: { type: "end", name: "wfBoxEnd", hint: "wfHintEnd", tone: "slate" },
  note: { type: "note", name: "wfBoxNote", hint: "wfHintNote", tone: "yellow" },
};

/** The order of the Add menu. */
export const ADD_ORDER: AddableType[] = [
  "coworker",
  "ask",
  "if",
  "wait",
  "phone",
  "email",
  "end",
  "note",
];

export const TONE_COLOR: Record<BoxKind["tone"], string> = {
  green: "#2f8a57",
  blue: "#3b6fd8",
  amber: "#c98512",
  violet: "#7b55c7",
  slate: "#667085",
  teal: "#11839a",
  yellow: "#d9b23a",
};

export const hasInput = (type: WorkflowNodeType) => type !== "start" && !isNote(type);
export const hasOutput = (type: WorkflowNodeType) => type !== "end" && !isNote(type);

export type LinkProblem = "self" | "into-start" | "out-of-end" | "note" | "twice" | "loop";

/**
 * Whether an arrow from one box (and which Yes/No exit) to another may be drawn. A plain box
 * may fan out to many boxes and many arrows may come in; only loops, doubles and the obvious
 * mistakes are refused, each with its own reason for the hint under the pointer.
 */
export function linkProblem(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  from: string,
  to: string,
  label?: WorkflowBranch,
): LinkProblem | null {
  if (from === to) return "self";
  const source = nodes.find((node) => node.id === from);
  const target = nodes.find((node) => node.id === to);
  if (!source || !target) return "self";
  if (isNote(source.type) || isNote(target.type)) return "note";
  if (target.type === "start") return "into-start";
  if (source.type === "end") return "out-of-end";
  const branch = isBranching(source.type) ? (label ?? "yes") : undefined;
  if (edges.some((edge) => edge.from === from && edge.to === to && edge.label === branch)) {
    return "twice";
  }
  const trial = [...edges, { id: "trial", from, to, ...(branch ? { label: branch } : {}) }];
  if (findCycle(nodes, trial)) return "loop";
  return null;
}

let counter = 0;
export function freshId(prefix: string): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/**
 * Copies of the chosen boxes and the arrows between them, moved down-right so the copy is seen.
 * Start is never copied (a workflow has one).
 */
export function cloneBoxes(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  ids: ReadonlySet<string>,
  offset = 40,
): { nodes: WorkflowNode[]; edges: WorkflowEdge[] } {
  const chosen = nodes.filter((node) => ids.has(node.id) && node.type !== "start");
  const map = new Map(chosen.map((node) => [node.id, freshId("n")]));
  const copies = chosen.map((node) => ({
    ...structuredClone(node),
    id: map.get(node.id) as string,
    x: node.x + offset,
    y: node.y + offset,
  }));
  const links = edges
    .filter((edge) => map.has(edge.from) && map.has(edge.to))
    .map((edge) => ({
      ...edge,
      id: freshId("e"),
      from: map.get(edge.from) as string,
      to: map.get(edge.to) as string,
    }));
  return { nodes: copies, edges: links };
}

/** The newest step of a run for each box: what the canvas paints on it. */
export function latestSteps(
  run: WorkflowRun | null,
): Map<string, WorkflowRunStep & { index: number }> {
  const steps = new Map<string, WorkflowRunStep & { index: number }>();
  run?.steps.forEach((step, index) => {
    steps.set(step.nodeId, { ...step, index });
  });
  return steps;
}

export type ArrowState = "idle" | "flowing" | "done" | "skipped";

/** How an arrow looks during and after a run: work flowing along it, delivered, or not taken. */
export function arrowState(
  edge: WorkflowEdge,
  steps: Map<string, WorkflowRunStep>,
  running: boolean,
): ArrowState {
  const from = steps.get(edge.from);
  const to = steps.get(edge.to);
  if (from?.status !== "done") return "idle";
  if (from.branch && edge.label && from.branch !== edge.label) return "skipped";
  if (!to) return running ? "idle" : "skipped";
  if (to.status === "running" || to.status === "waiting") return "flowing";
  return "done";
}

/** The mini picture of a template or workflow: boxes as small bars, arrows as lines. */
export function miniLayout(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
  width: number,
  height: number,
): {
  boxes: Array<{ id: string; x: number; y: number; w: number; h: number; type: WorkflowNodeType }>;
  lines: Array<{ x1: number; y1: number; x2: number; y2: number }>;
} {
  const shown = nodes.filter((node) => !isNote(node.type));
  if (shown.length === 0) return { boxes: [], lines: [] };
  const minX = Math.min(...shown.map((node) => node.x));
  const minY = Math.min(...shown.map((node) => node.y));
  const maxX = Math.max(...shown.map((node) => node.x + 240));
  const maxY = Math.max(...shown.map((node) => node.y + 104));
  const scale = Math.min((width - 8) / (maxX - minX || 1), (height - 8) / (maxY - minY || 1), 0.2);
  const offX = (width - (maxX - minX) * scale) / 2;
  const offY = (height - (maxY - minY) * scale) / 2;
  const place = (node: WorkflowNode) => ({
    x: offX + (node.x - minX) * scale,
    y: offY + (node.y - minY) * scale,
    w: 240 * scale,
    h: 104 * scale,
  });
  const at = new Map(shown.map((node) => [node.id, place(node)]));
  return {
    boxes: shown.map((node) => ({
      id: node.id,
      type: node.type,
      ...(at.get(node.id) as ReturnType<typeof place>),
    })),
    lines: edges
      .filter((edge) => at.has(edge.from) && at.has(edge.to))
      .map((edge) => {
        const a = at.get(edge.from) as ReturnType<typeof place>;
        const b = at.get(edge.to) as ReturnType<typeof place>;
        return { x1: a.x + a.w, y1: a.y + a.h / 2, x2: b.x, y2: b.y + b.h / 2 };
      }),
  };
}
