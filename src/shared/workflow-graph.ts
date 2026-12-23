import type { Routine, RoutineRun, ScheduleCadence } from "./ipc";
import { STEP_WAYS, type StepRepair, type StepWay } from "./step-repair";
import { ROWS_DEFAULT, ROWS_MAX, type WorkflowBlank } from "./workflow-rows";

/**
 * A visual workflow: boxes joined by arrows. It is plain JSON, kept apart from routines (which
 * are never rewritten). Everything here is pure, so the window and the main process share it.
 */
export const WORKFLOW_NODE_TYPES = [
  "start",
  "coworker",
  "ask",
  "if",
  "wait",
  "phone",
  "email",
  "end",
  "note",
] as const;
export type WorkflowNodeType = (typeof WORKFLOW_NODE_TYPES)[number];
export type WorkflowBranch = "yes" | "no";
export type WorkflowWaitUnit = "minutes" | "hours";
/** What a box does when it fails (after its tries): stop the run, or go on with its input. */
export type WorkflowOnError = "stop" | "go-on";

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  x: number;
  y: number;
  /** Coworker step: who does it. If: who decides ("" or missing = the team lead). */
  botId?: string;
  /**
   * Coworker step: the instruction. Ask me / If: the question. End: the note to the owner.
   * Send to phone: an optional first line above the result. Note: the sticky note's words.
   */
  text?: string;
  /** Wait: how long. */
  amount?: number;
  unit?: WorkflowWaitUnit;
  /** Only on a routine shown as a workflow: a "save or send the result" step (read-only). */
  output?: "file" | "telegram";
  /** The owner's own short name for the box, shown instead of the default title. */
  title?: string;
  /** Switched off: the box is skipped and its input goes on unchanged. */
  disabled?: boolean;
  /** Coworker / If / phone / email: how many more times to try after a failure (0-3). */
  retries?: number;
  /** Seconds between tries (5-600). */
  retryWait?: number;
  onError?: WorkflowOnError;
  /** The way that worked when the usual one failed; used first from then on (F7). */
  way?: StepWay;
  /**
   * Coworker: do the instruction once for each row, one at a time (F8). The rows are the result
   * before, or those of the file named by a changing part.
   */
  each?: { limit: number; from?: string };
  /** Coworker / If: a kept sample result. Only test runs use it, so no AI is called there. */
  pinned?: string;
  /** Send email: to whom ("" = answer the mail that started the run) and the subject. */
  to?: string;
  subject?: string;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  /** Only on arrows leaving an Ask me or If box. */
  label?: WorkflowBranch;
}

/** The same repeating choices as routines and scheduled tasks. */
export type WorkflowCadence = Exclude<ScheduleCadence, { kind: "once" }>;

export type WorkflowStart =
  | { mode: "manual" }
  | { mode: "schedule"; cadence: WorkflowCadence }
  | { mode: "board" }
  /** Another app calls a local address (127.0.0.1 only) with a secret key. */
  | { mode: "webhook" }
  /** The owner sends "/flow <name> <text>" to the paired Telegram bot. */
  | { mode: "telegram" }
  /** A new mail arrives in the connected mailbox; optional words the sender / subject must have. */
  | { mode: "email"; from?: string; subject?: string }
  /** A routine finishes; its result is the input. */
  | { mode: "routine"; routineId: string };

export const WORKFLOW_START_MODES = [
  "manual",
  "schedule",
  "webhook",
  "email",
  "telegram",
  "routine",
  "board",
] as const;

export interface WorkflowGraph {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
  /** Only matters for a schedule or Board start: off means it starts by hand only. */
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastRunAt: string | null;
  nextRunAt: string | null;
  /** Set on a copy made from a routine with "Edit as workflow". */
  fromRoutineId?: string;
  /** When a run fails, tell the owner (a notice, and the phone when paired). */
  alertOnFail?: boolean;
  /** The parts that change from run to run, used as {{ask:Name}} (F8). */
  blanks?: WorkflowBlank[];
}

export type WorkflowBoxStatus = "waiting" | "running" | "done" | "failed";
export type WorkflowRunStatus = "running" | "done" | "failed" | "interrupted" | "stopped";

/** Fixed words the engine writes on a step or run; the window says them in the owner's language. */
export const WORKFLOW_NOTES = [
  "approved",
  "rejected",
  "no-answer",
  "unclear",
  "closed",
  "stopped",
  "max-steps",
  "loop",
  "no-coworker",
  "missing-box",
  "no-approvals",
  "waited",
  "note-sent",
  "sent-to-phone",
  "no-phone",
  "skipped",
  "disabled",
  "retried",
  "went-on",
  "pinned",
  "test-not-sent",
  "sent-email",
  "no-email",
  "not-sent",
  "no-rows",
] as const;
export type WorkflowNote = (typeof WORKFLOW_NOTES)[number];

export interface WorkflowRunStep {
  nodeId: string;
  type: WorkflowNodeType;
  /** What the box was called when it ran (a coworker's name, or the start of its text). */
  label: string;
  status: WorkflowBoxStatus;
  startedAt: string;
  finishedAt: string | null;
  /** A short line: the start of the reply, or why it failed. */
  result: string | null;
  /** Which arrow was followed after an Ask me or If box. */
  branch?: WorkflowBranch;
  note?: WorkflowNote;
  /** Wait: when it goes on (kept so a wait survives a restart). */
  wakeAt?: string;
  /** True when the full reply can be read with `reply()`. */
  hasReply?: boolean;
  /** How many tries it took (only when more than one). */
  tries?: number;
  repair?: StepRepair;
  /** For each row: how many are done, and of how many. */
  rows?: { done: number; total: number };
}

export const WORKFLOW_TRIGGERS = [
  "manual",
  "schedule",
  "board",
  "webhook",
  "telegram",
  "email",
  "routine",
  "test",
] as const;
export type WorkflowTrigger = (typeof WORKFLOW_TRIGGERS)[number];

export interface WorkflowRun {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: WorkflowTrigger;
  status: WorkflowRunStatus;
  startedAt: string;
  finishedAt: string | null;
  steps: WorkflowRunStep[];
  note?: WorkflowNote;
}

export interface WorkflowGraphsState {
  workflows: WorkflowGraph[];
  /** Newest first, capped; without the full replies. */
  runs: WorkflowRun[];
}

export interface SaveWorkflowInput {
  /** Omit to create a new workflow. */
  id?: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
  enabled: boolean;
  fromRoutineId?: string;
  alertOnFail?: boolean;
  blanks?: WorkflowBlank[];
}

/** A saved version of a workflow, kept so the owner can go back. */
export interface WorkflowVersion {
  savedAt: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
}

/** What one box received and what it gave on, as kept for one run. */
export interface WorkflowStepIO {
  input: string | null;
  output: string | null;
}

/** A test run: one box alone, or everything up to (and with) one box. */
export interface WorkflowTestInput {
  workflowId: string;
  nodeId: string;
  mode: "box" | "until";
}

export interface WorkflowGraphsDesktopApi {
  list: () => Promise<WorkflowGraphsState>;
  save: (input: SaveWorkflowInput) => Promise<WorkflowGraph>;
  delete: (workflowId: string) => Promise<WorkflowGraphsState>;
  /** Starts a run without waiting for it to finish. */
  run: (workflowId: string) => Promise<WorkflowGraphsState>;
  stop: (runId: string) => Promise<WorkflowGraphsState>;
  /** The full reply of one box of one run, or null when it was not kept. */
  reply: (input: { runId: string; step: number }) => Promise<string | null>;
  /** What one box of one run received and gave on (null parts were not kept). */
  stepIO: (input: { runId: string; step: number }) => Promise<WorkflowStepIO>;
  /** Test one box, or run up to one box; nothing leaves the computer in a test. */
  test: (input: WorkflowTestInput) => Promise<WorkflowGraphsState>;
  /** Saved versions, newest first. */
  versions: (workflowId: string) => Promise<WorkflowVersion[]>;
  /** The local address and key another app uses to start a webhook workflow. */
  webhook: (workflowId: string) => Promise<{ url: string | null; listening: boolean }>;
}

export const WORKFLOW_MAX_NODES = 150;
export const WORKFLOW_TEXT_LIMIT = 20_000;
export const WORKFLOW_NAME_LIMIT = 80;
/** Longest wait: 7 days, in minutes. */
export const WORKFLOW_MAX_WAIT_MINUTES = 7 * 24 * 60;

export const WF_NODE_W = 240;
export const WF_NODE_H = 104;
export const WF_GAP_X = 64;
export const WF_GAP_Y = 32;

export const WORKFLOW_TITLE_LIMIT = 60;
export const WORKFLOW_VERSIONS_KEPT = 20;
export const WORKFLOW_MAX_RETRIES = 3;

/** Boxes that can fail on their own and so can be tried again. */
export const canRetry = (type: WorkflowNodeType) =>
  type === "coworker" || type === "if" || type === "phone" || type === "email";

/**
 * Earlier results inside a box's words: {{input}} (what came in), {{start}} (what started the
 * run) and {{box:<id>}} (one earlier box's result in this run).
 */
export const WORKFLOW_TOKEN =
  /\{\{\s*(input|start|row|box:[A-Za-z0-9_-]{1,80}|ask:[^{}\n]{1,60}?)\s*\}\}/g;

export type WorkflowToken = "input" | "start" | "row" | `box:${string}` | `ask:${string}`;

/** The changing parts the boxes use, each once, in order. */
export const blanksIn = (nodes: readonly WorkflowNode[]): string[] => [
  ...new Set(
    nodes
      .flatMap((node) => [node.text, node.subject, node.to].flatMap(tokensIn))
      .flatMap((token) => (token.startsWith("ask:") ? [token.slice(4).trim()] : [])),
  ),
];

/** The tokens a text uses, each once, in order. */
export function tokensIn(text: string | undefined): WorkflowToken[] {
  if (!text) return [];
  const found: WorkflowToken[] = [];
  for (const match of text.matchAll(WORKFLOW_TOKEN)) {
    const token = match[1] as WorkflowToken;
    if (!found.includes(token)) found.push(token);
  }
  return found;
}

/** Puts the earlier results into a box's words. A result that is not there becomes empty. */
export function fillTokens(
  text: string,
  lookup: {
    input: string | null;
    start: string | null;
    box: (id: string) => string | null;
    row?: string;
    blanks?: Record<string, string>;
  },
): string {
  return text.replace(WORKFLOW_TOKEN, (_whole, token: string) => {
    if (token === "input") return lookup.input ?? "";
    if (token === "start") return lookup.start ?? "";
    // Outside "for each row" the word stays as it is.
    if (token === "row") return lookup.row ?? _whole;
    if (token.startsWith("ask:")) return lookup.blanks?.[token.slice(4).trim()] ?? "";
    return lookup.box(token.slice(4)) ?? "";
  });
}

/** Every box a box can get results from: all boxes with a path of arrows to it. */
export function upstreamOf(nodeId: string, edges: WorkflowEdge[]): Set<string> {
  const parents = new Map<string, string[]>();
  for (const edge of edges) parents.set(edge.to, [...(parents.get(edge.to) ?? []), edge.from]);
  const seen = new Set<string>();
  const queue = [...(parents.get(nodeId) ?? [])];
  while (queue.length > 0) {
    const id = queue.pop() as string;
    if (seen.has(id) || id === nodeId) continue;
    seen.add(id);
    queue.push(...(parents.get(id) ?? []));
  }
  return seen;
}

/** Sticky notes sit on the paper only: no arrows, never run, never block a run. */
export const isNote = (type: WorkflowNodeType) => type === "note";

export const isBranching = (type: WorkflowNodeType) => type === "ask" || type === "if";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A start the engine understands; anything else (older, damaged, unknown) starts by hand. */
export function cleanWorkflowStart(value: unknown): WorkflowStart {
  if (!isRecord(value)) return { mode: "manual" };
  if (value.mode === "board") return { mode: "board" };
  if (value.mode === "webhook") return { mode: "webhook" };
  if (value.mode === "telegram") return { mode: "telegram" };
  if (value.mode === "email") {
    const words = (raw: unknown) =>
      typeof raw === "string" && raw.trim() ? raw.trim().slice(0, 120) : undefined;
    const from = words(value.from);
    const subject = words(value.subject);
    return { mode: "email", ...(from ? { from } : {}), ...(subject ? { subject } : {}) };
  }
  if (value.mode === "routine") {
    return typeof value.routineId === "string" && value.routineId
      ? { mode: "routine", routineId: value.routineId.slice(0, 80) }
      : { mode: "manual" };
  }
  if (value.mode !== "schedule" || !isRecord(value.cadence)) return { mode: "manual" };
  const cadence = value.cadence;
  if (cadence.kind === "hourly") return { mode: "schedule", cadence: { kind: "hourly" } };
  const time = typeof cadence.time === "string" && TIME.test(cadence.time) ? cadence.time : null;
  if (!time) return { mode: "manual" };
  if (cadence.kind === "daily" || cadence.kind === "weekdays") {
    return { mode: "schedule", cadence: { kind: cadence.kind, time } };
  }
  if (cadence.kind === "weekly") {
    const day = Number.isInteger(cadence.day) ? (cadence.day as number) : -1;
    if (day >= 0 && day <= 6) {
      return {
        mode: "schedule",
        cadence: { kind: "weekly", day: day as 0 | 1 | 2 | 3 | 4 | 5 | 6, time },
      };
    }
  }
  return { mode: "manual" };
}

const finite = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(-100_000, Math.min(100_000, Math.round(value)))
    : fallback;

/** How long a Wait box waits, in minutes (at least 1, at most 7 days). */
export function waitMinutes(node: Pick<WorkflowNode, "amount" | "unit">): number {
  const amount = typeof node.amount === "number" && Number.isFinite(node.amount) ? node.amount : 0;
  const minutes = Math.round(amount * (node.unit === "hours" ? 60 : 1));
  return Math.max(1, Math.min(WORKFLOW_MAX_WAIT_MINUTES, minutes));
}

/**
 * Makes anything (a file from an older version, a damaged entry, input from the window) into a
 * well-formed graph: unknown boxes and arrows to nowhere are dropped, missing fields get safe
 * values. It never throws; whether the graph can RUN is `validateWorkflow`'s job.
 */
export function cleanWorkflowGraph(value: unknown): {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
} {
  const source = isRecord(value) ? value : {};
  const nodes: WorkflowNode[] = [];
  const seen = new Set<string>();
  for (const raw of Array.isArray(source.nodes) ? source.nodes : []) {
    if (nodes.length >= WORKFLOW_MAX_NODES) break;
    if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id || seen.has(raw.id)) continue;
    const type = raw.type as WorkflowNodeType;
    if (!WORKFLOW_NODE_TYPES.includes(type)) continue;
    seen.add(raw.id);
    const node: WorkflowNode = {
      id: raw.id.slice(0, 80),
      type,
      x: finite(raw.x, nodes.length * (WF_NODE_W + WF_GAP_X)),
      y: finite(raw.y, 0),
    };
    if ((type === "coworker" || type === "if") && typeof raw.botId === "string" && raw.botId) {
      node.botId = raw.botId.slice(0, 120);
    }
    if (type !== "start" && type !== "wait" && typeof raw.text === "string") {
      node.text = raw.text.slice(0, WORKFLOW_TEXT_LIMIT);
    }
    if (type === "wait") {
      node.unit = raw.unit === "hours" ? "hours" : "minutes";
      const amount = typeof raw.amount === "number" && Number.isFinite(raw.amount) ? raw.amount : 5;
      node.amount = Math.max(1, Math.min(node.unit === "hours" ? 168 : 10_080, Math.round(amount)));
    }
    if (type === "end" && (raw.output === "file" || raw.output === "telegram")) {
      node.output = raw.output;
    }
    if (type !== "note" && typeof raw.title === "string" && raw.title.trim()) {
      node.title = raw.title.trim().slice(0, WORKFLOW_TITLE_LIMIT);
    }
    if (type !== "start" && type !== "note" && raw.disabled === true) node.disabled = true;
    if (canRetry(type)) {
      const retries = finite(raw.retries, 0);
      if (retries > 0) node.retries = Math.min(WORKFLOW_MAX_RETRIES, retries);
      if (node.retries) node.retryWait = Math.max(5, Math.min(600, finite(raw.retryWait, 30)));
      if (raw.onError === "go-on") node.onError = "go-on";
      if (type === "coworker" && STEP_WAYS.includes(raw.way as StepWay)) {
        node.way = raw.way as StepWay;
      }
      if (type === "coworker" && isRecord(raw.each)) {
        const { from } = raw.each;
        node.each = {
          limit: Math.max(1, Math.min(ROWS_MAX, Math.round(finite(raw.each.limit, ROWS_DEFAULT)))),
          ...(typeof from === "string" && from ? { from: from.slice(0, 60) } : {}),
        };
      }
    }
    if (
      (type === "coworker" || type === "if" || type === "start") &&
      typeof raw.pinned === "string"
    ) {
      node.pinned = raw.pinned.slice(0, WORKFLOW_TEXT_LIMIT);
    }
    if (type === "email") {
      node.to = typeof raw.to === "string" ? raw.to.trim().slice(0, 320) : "";
      node.subject = typeof raw.subject === "string" ? raw.subject.slice(0, 200) : "";
    }
    nodes.push(node);
  }
  const ids = new Set(nodes.map((node) => node.id));
  const typeOf = new Map(nodes.map((node) => [node.id, node.type]));
  const edges: WorkflowEdge[] = [];
  const edgeIds = new Set<string>();
  const pairs = new Set<string>();
  for (const raw of Array.isArray(source.edges) ? source.edges : []) {
    if (!isRecord(raw) || typeof raw.from !== "string" || typeof raw.to !== "string") continue;
    if (!ids.has(raw.from) || !ids.has(raw.to) || raw.from === raw.to) continue;
    if (typeOf.get(raw.from) === "note" || typeOf.get(raw.to) === "note") continue;
    const branching = isBranching(typeOf.get(raw.from) as WorkflowNodeType);
    const label: WorkflowBranch | undefined = branching
      ? raw.label === "no"
        ? "no"
        : "yes"
      : undefined;
    const pair = `${raw.from}>${raw.to}>${label ?? ""}`;
    if (pairs.has(pair)) continue;
    pairs.add(pair);
    let id = typeof raw.id === "string" && raw.id ? raw.id.slice(0, 80) : `e${edges.length + 1}`;
    while (edgeIds.has(id)) id = `${id}x`;
    edgeIds.add(id);
    edges.push(
      label ? { id, from: raw.from, to: raw.to, label } : { id, from: raw.from, to: raw.to },
    );
  }
  return { nodes, edges };
}

export type WorkflowProblemCode =
  | "empty"
  | "no-start"
  | "two-starts"
  | "start-alone"
  | "start-has-incoming"
  | "cycle"
  | "unconnected"
  | "needs-coworker"
  | "needs-text"
  | "no-way-out"
  | "end-has-outgoing"
  | "needs-address"
  | "bad-token"
  | "needs-routine";

export interface WorkflowProblem {
  code: WorkflowProblemCode;
  /** The box to point at, when the problem belongs to one. */
  nodeId?: string;
}

/** A box that sits on a loop, or null when the arrows never come back on themselves. */
export function findCycle(nodes: WorkflowNode[], edges: WorkflowEdge[]): string | null {
  const next = new Map<string, string[]>();
  for (const edge of edges) next.set(edge.from, [...(next.get(edge.from) ?? []), edge.to]);
  const state = new Map<string, 1 | 2>();
  for (const root of nodes) {
    if (state.has(root.id)) continue;
    // Iterative depth-first walk: a box met again while still open closes a loop.
    const stack: Array<{ id: string; at: number }> = [{ id: root.id, at: 0 }];
    state.set(root.id, 1);
    while (stack.length > 0) {
      const top = stack[stack.length - 1] as { id: string; at: number };
      const targets = next.get(top.id) ?? [];
      if (top.at >= targets.length) {
        state.set(top.id, 2);
        stack.pop();
        continue;
      }
      const target = targets[top.at] as string;
      top.at += 1;
      const seen = state.get(target);
      if (seen === 1) return target;
      if (seen === undefined) {
        state.set(target, 1);
        stack.push({ id: target, at: 0 });
      }
    }
  }
  return null;
}

/**
 * Everything that stops a workflow from running, in the order the owner should fix it. An
 * empty list means it can run. `botIds` (when given) also catches a coworker that was deleted.
 */
export function validateWorkflow(
  graph: { nodes: WorkflowNode[]; edges: WorkflowEdge[]; start?: WorkflowStart },
  botIds?: ReadonlySet<string>,
): WorkflowProblem[] {
  // Sticky notes are only words on the paper: the rules below never look at them.
  const nodes = graph.nodes.filter((node) => !isNote(node.type));
  const edges = graph.edges;
  if (nodes.length === 0) return [{ code: "empty" }];
  const problems: WorkflowProblem[] = [];
  const starts = nodes.filter((node) => node.type === "start");
  if (starts.length === 0) problems.push({ code: "no-start" });
  if (graph.start?.mode === "routine" && !graph.start.routineId) {
    problems.push({ code: "needs-routine", ...(starts[0] ? { nodeId: starts[0].id } : {}) });
  }
  for (const extra of starts.slice(1)) problems.push({ code: "two-starts", nodeId: extra.id });
  const out = new Map<string, WorkflowEdge[]>();
  for (const edge of edges) out.set(edge.from, [...(out.get(edge.from) ?? []), edge]);
  for (const start of starts) {
    if (edges.some((edge) => edge.to === start.id)) {
      problems.push({ code: "start-has-incoming", nodeId: start.id });
    }
  }
  const loop = findCycle(nodes, edges);
  if (loop) problems.push({ code: "cycle", nodeId: loop });
  const start = starts.length === 1 ? (starts[0] as WorkflowNode) : null;
  if (start) {
    if (!out.get(start.id)?.length && nodes.length > 0) {
      problems.push({ code: "start-alone", nodeId: start.id });
    }
    const reached = new Set<string>([start.id]);
    const queue = [start.id];
    while (queue.length > 0) {
      const id = queue.pop() as string;
      for (const edge of out.get(id) ?? []) {
        if (reached.has(edge.to)) continue;
        reached.add(edge.to);
        queue.push(edge.to);
      }
    }
    for (const node of nodes) {
      if (!reached.has(node.id)) problems.push({ code: "unconnected", nodeId: node.id });
    }
  }
  for (const node of nodes) {
    const leaving = out.get(node.id) ?? [];
    if (node.type === "coworker" && (!node.botId || (botIds && !botIds.has(node.botId)))) {
      problems.push({ code: "needs-coworker", nodeId: node.id });
    }
    if (node.type === "if" && node.botId && botIds && !botIds.has(node.botId)) {
      problems.push({ code: "needs-coworker", nodeId: node.id });
    }
    if (
      (node.type === "coworker" || node.type === "ask" || node.type === "if") &&
      !node.text?.trim()
    ) {
      problems.push({ code: "needs-text", nodeId: node.id });
    }
    // Several arrows may leave a box: those steps then run side by side, and a box with
    // several arrows coming in waits for all of them.
    if (isBranching(node.type)) {
      if (leaving.length === 0) problems.push({ code: "no-way-out", nodeId: node.id });
    } else if (node.type === "end") {
      if (leaving.length > 0) problems.push({ code: "end-has-outgoing", nodeId: node.id });
    }
    if (node.type === "email" && !node.to?.trim() && graph.start?.mode !== "email") {
      problems.push({ code: "needs-address", nodeId: node.id });
    }
    // {{box:…}} may only name a box that comes earlier on the arrows.
    const boxTokens = [...tokensIn(node.text), ...tokensIn(node.subject), ...tokensIn(node.to)]
      .filter((token) => token.startsWith("box:"))
      .map((token) => token.slice(4));
    if (boxTokens.length > 0) {
      const earlier = upstreamOf(node.id, edges);
      if (boxTokens.some((id) => !earlier.has(id))) {
        problems.push({ code: "bad-token", nodeId: node.id });
      }
    }
  }
  return problems;
}

/**
 * Auto-arrange: our own small layered layout. Each box goes one column right of its furthest
 * parent (longest path), and inside a column boxes are ordered by where their parents sit, so
 * arrows cross as little as a simple pass allows. Boxes on a loop are still placed (after the
 * rest), so a broken graph never breaks the button.
 */
export function arrangeWorkflow(
  nodes: WorkflowNode[],
  edges: WorkflowEdge[],
): Record<string, { x: number; y: number }> {
  // Sticky notes stay where the owner put them.
  const ids = nodes.filter((node) => !isNote(node.type)).map((node) => node.id);
  const parents = new Map<string, WorkflowEdge[]>();
  const children = new Map<string, WorkflowEdge[]>();
  for (const edge of edges) {
    parents.set(edge.to, [...(parents.get(edge.to) ?? []), edge]);
    children.set(edge.from, [...(children.get(edge.from) ?? []), edge]);
  }
  const layer = new Map<string, number>();
  const waiting = new Map(ids.map((id) => [id, parents.get(id)?.length ?? 0]));
  let ready = ids.filter((id) => waiting.get(id) === 0);
  for (const id of ready) layer.set(id, 0);
  while (ready.length > 0) {
    const nextReady: string[] = [];
    for (const id of ready) {
      for (const edge of children.get(id) ?? []) {
        layer.set(edge.to, Math.max(layer.get(edge.to) ?? 0, (layer.get(id) ?? 0) + 1));
        const left = (waiting.get(edge.to) ?? 0) - 1;
        waiting.set(edge.to, left);
        if (left === 0) nextReady.push(edge.to);
      }
    }
    ready = nextReady;
  }
  // Whatever is left sits on a loop: line it up after the last column.
  let last = Math.max(-1, ...layer.values());
  for (const id of ids) {
    if (!layer.has(id) || (waiting.get(id) ?? 0) > 0) layer.set(id, ++last);
  }
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const columns: string[][] = [];
  for (const id of ids) {
    const column = layer.get(id) as number;
    columns[column] = [...(columns[column] ?? []), id];
  }
  const slot = new Map<string, number>();
  const positions: Record<string, { x: number; y: number }> = {};
  for (const [column, members] of columns.entries()) {
    if (!members) continue;
    const key = (id: string): number => {
      const from = (parents.get(id) ?? []).filter((edge) => slot.has(edge.from));
      if (from.length === 0) return byId.get(id)?.type === "start" ? -1e9 : 1e9;
      // "Yes" sits above "no" when both leave the same box.
      const sum = from.reduce(
        (total, edge) => total + (slot.get(edge.from) as number) + (edge.label === "no" ? 0.25 : 0),
        0,
      );
      return sum / from.length;
    };
    const keys = new Map(members.map((id) => [id, key(id)]));
    const ordered = [...members].sort(
      (left, right) =>
        (keys.get(left) as number) - (keys.get(right) as number) ||
        (byId.get(left)?.y ?? 0) - (byId.get(right)?.y ?? 0) ||
        ids.indexOf(left) - ids.indexOf(right),
    );
    for (const [index, id] of ordered.entries()) {
      // Centred on the row of its parents, so a straight line stays straight.
      const centred = index - (ordered.length - 1) / 2;
      slot.set(id, centred);
      positions[id] = {
        x: column * (WF_NODE_W + WF_GAP_X),
        y: Math.round(centred * (WF_NODE_H + WF_GAP_Y)),
      };
    }
  }
  const minY = Math.min(0, ...Object.values(positions).map((position) => position.y));
  for (const position of Object.values(positions)) {
    position.x += 40;
    position.y += 40 - minY;
  }
  return positions;
}

/** Undo / redo: a plain list of graph snapshots. */
export interface WorkflowHistory<T> {
  past: T[];
  present: T;
  future: T[];
}

export const HISTORY_LIMIT = 100;

export function historyStart<T>(present: T): WorkflowHistory<T> {
  return { past: [], present, future: [] };
}

/** A new step: what could be redone is forgotten, and the oldest step falls off the end. */
export function historyPush<T>(history: WorkflowHistory<T>, next: T): WorkflowHistory<T> {
  if (JSON.stringify(next) === JSON.stringify(history.present)) return history;
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
  };
}

export function historyUndo<T>(history: WorkflowHistory<T>): WorkflowHistory<T> {
  if (history.past.length === 0) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1] as T,
    future: [history.present, ...history.future],
  };
}

export function historyRedo<T>(history: WorkflowHistory<T>): WorkflowHistory<T> {
  if (history.future.length === 0) return history;
  return {
    past: [...history.past, history.present],
    present: history.future[0] as T,
    future: history.future.slice(1),
  };
}

/**
 * An existing routine as a straight-line workflow. Nothing is written anywhere: this is only a
 * picture of the routine (or, with `forCopy`, the starting point of a separate workflow).
 * - A yes/no check becomes an If box: yes goes on, no jumps where the routine jumps (or ends).
 * - An approval becomes Ask me: yes goes on, no ends (as in the routine).
 * - "Save / send the result" steps are shown as an end box in the picture; a copy leaves them
 *   out (`leftOut` says how many), because a workflow has no box that sends by itself.
 * - Schedules a workflow cannot hold (every N minutes, once, a folder, another app) become
 *   "by hand" in a copy (`scheduleKept` false).
 */
export function routineToWorkflow(
  routine: Pick<Routine, "id" | "name" | "steps" | "cadence" | "trigger">,
  options: { forCopy?: boolean } = {},
): {
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
  leftOut: number;
  scheduleKept: boolean;
} {
  const all = Array.isArray(routine.steps) ? routine.steps : [];
  const steps = options.forCopy ? all.filter((step) => step.kind !== "output") : all;
  const nodeId = (stepId: string) => `s-${stepId}`;
  const nodes: WorkflowNode[] = [{ id: "start", type: "start", x: 40, y: 40 }];
  const edges: WorkflowEdge[] = [];
  const link = (from: string, to: string, label?: WorkflowBranch) =>
    edges.push({ id: `e${edges.length + 1}`, from, to, ...(label ? { label } : {}) });
  for (const [index, step] of steps.entries()) {
    const kind = step.kind ?? "agent";
    const base = {
      id: nodeId(step.id),
      x: 40 + (index + 1) * (WF_NODE_W + WF_GAP_X),
      y: 40,
    };
    if (kind === "condition") {
      nodes.push({ ...base, type: "if", botId: step.botId, text: step.instruction });
    } else if (kind === "approval") {
      nodes.push({ ...base, type: "ask", text: step.instruction });
    } else if (kind === "output") {
      nodes.push({
        ...base,
        type: "end",
        output: step.output?.kind === "telegram" ? "telegram" : "file",
      });
    } else {
      nodes.push({ ...base, type: "coworker", botId: step.botId, text: step.instruction });
    }
  }
  const first = steps[0];
  if (first) link("start", nodeId(first.id));
  for (const [index, step] of steps.entries()) {
    const kind = step.kind ?? "agent";
    const next = steps[index + 1];
    const branching = kind === "condition" || kind === "approval";
    if (next) link(nodeId(step.id), nodeId(next.id), branching ? "yes" : undefined);
    if (kind === "condition" && step.onNo?.action === "jump") {
      // In a copy the jump may point at a step that was left out: land on the next kept one.
      const jumpTo = step.onNo.stepId;
      const targetIndex = all.findIndex((candidate) => candidate.id === jumpTo);
      const target = all
        .slice(Math.max(0, targetIndex))
        .find((candidate) => steps.includes(candidate));
      if (targetIndex >= 0 && target && target.id !== step.id) {
        link(nodeId(step.id), nodeId(target.id), "no");
      }
    }
  }
  const cadence = routine.trigger ? null : routine.cadence;
  const kept =
    cadence &&
    (cadence.kind === "hourly" ||
      cadence.kind === "daily" ||
      cadence.kind === "weekdays" ||
      cadence.kind === "weekly");
  // Branches are spread so yes and no do not sit on top of each other.
  const placed = arrangeWorkflow(nodes, edges);
  for (const node of nodes) Object.assign(node, placed[node.id]);
  return {
    name: routine.name,
    nodes,
    edges,
    start: kept ? cleanWorkflowStart({ mode: "schedule", cadence }) : { mode: "manual" },
    leftOut: all.length - steps.length,
    scheduleKept: !routine.trigger && (!cadence || Boolean(kept)),
  };
}

/** How each box of a routine shown as a workflow is doing in one of that routine's runs. */
export function routineRunStatuses(run: RoutineRun | undefined): Record<string, WorkflowRunStep> {
  const result: Record<string, WorkflowRunStep> = {};
  if (!run) return result;
  for (const step of run.steps) {
    if (step.status === "queued" || step.status === "skipped") continue;
    result[`s-${step.stepId}`] = {
      nodeId: `s-${step.stepId}`,
      type: "coworker",
      label: "",
      status: step.status,
      startedAt: step.startedAt ?? run.startedAt,
      finishedAt: step.finishedAt,
      result: step.result,
    };
  }
  return result;
}
