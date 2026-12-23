import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { join } from "node:path";
import { nextRunAfter } from "../shared/cadence";
import { STEP_WAYS, type StepRepair, type StepWay } from "../shared/step-repair";
import {
  cleanWorkflowGraph,
  cleanWorkflowStart,
  type SaveWorkflowInput,
  WORKFLOW_NAME_LIMIT,
  WORKFLOW_NODE_TYPES,
  WORKFLOW_NOTES,
  WORKFLOW_TRIGGERS,
  WORKFLOW_VERSIONS_KEPT,
  type WorkflowGraph,
  type WorkflowGraphsState,
  type WorkflowNote,
  type WorkflowRun,
  type WorkflowRunStatus,
  type WorkflowRunStep,
  type WorkflowStepIO,
  type WorkflowTrigger,
  type WorkflowVersion,
} from "../shared/workflow-graph";
import { cleanBlanks } from "../shared/workflow-rows";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/** A step as it is kept on disk: with the full reply the window asks for on a click. */
export interface StoredWorkflowStep extends WorkflowRunStep {
  reply?: string;
  /** What the box received. */
  input?: string;
}

/** The mail that started a run, so a Send email box can answer it. */
export interface WorkflowRunMail {
  from: string;
  subject: string;
  messageId?: string;
  references?: string[];
}

/** A run as it is kept on disk: with what the next box receives, so a Wait can go on later. */
export interface StoredWorkflowRun extends Omit<WorkflowRun, "steps"> {
  steps: StoredWorkflowStep[];
  carry?: string | null;
  /** What started the run (a webhook body, a mail, a routine's result). */
  startInput?: string | null;
  mail?: WorkflowRunMail;
  /** What its coworkers are told when it started long after its time. */
  late?: string;
  /** The changing parts, as they were when it started. */
  blanks?: Record<string, string>;
}

interface WorkflowFileState {
  version: 1;
  workflows: WorkflowGraph[];
  runs: StoredWorkflowRun[];
  versions?: Record<string, WorkflowVersion[]>;
}

interface WorkflowStoreEvents {
  changed: [state: WorkflowGraphsState];
}

const MAX_WORKFLOWS = 200;
const MAX_RUNS = 100;
/** Only the newest runs keep the full replies; older ones keep the short lines. */
const RUNS_WITH_REPLIES = 30;
export const WORKFLOW_REPLY_LIMIT = 20_000;

const RUN_STATUSES: WorkflowRunStatus[] = ["running", "done", "failed", "interrupted", "stopped"];
const isoOrNull = (value: unknown): string | null =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null;
const noteOf = (value: unknown): WorkflowNote | undefined =>
  WORKFLOW_NOTES.includes(value as WorkflowNote) ? (value as WorkflowNote) : undefined;

/** One stored workflow, whatever shape it was saved in; null when it cannot be used at all. */
function cleanWorkflow(value: unknown, nowIso: string): WorkflowGraph | null {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id) return null;
  const { nodes, edges } = cleanWorkflowGraph(value);
  const name =
    typeof value.name === "string" && value.name.trim()
      ? value.name.trim().slice(0, WORKFLOW_NAME_LIMIT)
      : "Workflow";
  const createdAt = isoOrNull(value.createdAt) ?? nowIso;
  return {
    id: value.id,
    name,
    nodes,
    edges,
    start: cleanWorkflowStart(value.start),
    enabled: value.enabled === true,
    createdAt,
    updatedAt: isoOrNull(value.updatedAt) ?? createdAt,
    lastRunAt: isoOrNull(value.lastRunAt),
    nextRunAt: isoOrNull(value.nextRunAt),
    ...(typeof value.fromRoutineId === "string" && value.fromRoutineId
      ? { fromRoutineId: value.fromRoutineId }
      : {}),
    ...(value.alertOnFail === true ? { alertOnFail: true } : {}),
    ...(cleanBlanks(value.blanks).length > 0 ? { blanks: cleanBlanks(value.blanks) } : {}),
  };
}

function cleanRepair(value: unknown): StepRepair | null {
  if (!isRecord(value) || typeof value.fault !== "string") return null;
  const how =
    value.how === "again" || STEP_WAYS.includes(value.how as StepWay)
      ? (value.how as StepRepair["how"])
      : "waited";
  return {
    fault: value.fault.slice(0, 200),
    how,
    checked: value.checked === true,
    ...(value.kept === true ? { kept: true } : {}),
  };
}

function cleanRun(value: unknown): StoredWorkflowRun | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.workflowId !== "string") {
    return null;
  }
  const startedAt = isoOrNull(value.startedAt);
  if (!startedAt || !RUN_STATUSES.includes(value.status as WorkflowRunStatus)) return null;
  const steps: StoredWorkflowStep[] = [];
  for (const raw of Array.isArray(value.steps) ? value.steps : []) {
    if (!isRecord(raw) || typeof raw.nodeId !== "string") continue;
    if (!WORKFLOW_NODE_TYPES.includes(raw.type as WorkflowRunStep["type"])) continue;
    const status = ["waiting", "running", "done", "failed"].includes(raw.status as string)
      ? (raw.status as WorkflowRunStep["status"])
      : "failed";
    const note = noteOf(raw.note);
    const repair = cleanRepair(raw.repair);
    steps.push({
      nodeId: raw.nodeId,
      type: raw.type as WorkflowRunStep["type"],
      label: typeof raw.label === "string" ? raw.label.slice(0, 200) : "",
      status,
      startedAt: isoOrNull(raw.startedAt) ?? startedAt,
      finishedAt: isoOrNull(raw.finishedAt),
      result: typeof raw.result === "string" ? raw.result.slice(0, 600) : null,
      ...(raw.branch === "yes" || raw.branch === "no" ? { branch: raw.branch } : {}),
      ...(note ? { note } : {}),
      ...(isoOrNull(raw.wakeAt) ? { wakeAt: raw.wakeAt as string } : {}),
      ...(typeof raw.reply === "string"
        ? { reply: raw.reply.slice(0, WORKFLOW_REPLY_LIMIT), hasReply: true }
        : {}),
      ...(typeof raw.input === "string" ? { input: raw.input.slice(0, WORKFLOW_REPLY_LIMIT) } : {}),
      ...(Number.isInteger(raw.tries) && (raw.tries as number) > 1
        ? { tries: Math.min(10, raw.tries as number) }
        : {}),
      ...(repair ? { repair } : {}),
      ...(isRecord(raw.rows) && Number.isInteger(raw.rows.done) && Number.isInteger(raw.rows.total)
        ? { rows: { done: raw.rows.done as number, total: raw.rows.total as number } }
        : {}),
    });
  }
  const note = noteOf(value.note);
  return {
    id: value.id,
    workflowId: value.workflowId,
    workflowName: typeof value.workflowName === "string" ? value.workflowName.slice(0, 120) : "",
    trigger: WORKFLOW_TRIGGERS.includes(value.trigger as WorkflowTrigger)
      ? (value.trigger as WorkflowTrigger)
      : "manual",
    status: value.status as WorkflowRunStatus,
    startedAt,
    finishedAt: isoOrNull(value.finishedAt),
    steps,
    ...(note ? { note } : {}),
    ...(typeof value.carry === "string"
      ? { carry: value.carry.slice(0, WORKFLOW_REPLY_LIMIT) }
      : {}),
    ...(typeof value.startInput === "string"
      ? { startInput: value.startInput.slice(0, WORKFLOW_REPLY_LIMIT) }
      : {}),
    ...(isRecord(value.blanks)
      ? {
          blanks: Object.fromEntries(
            Object.entries(value.blanks).flatMap(([name, text]) =>
              typeof text === "string" ? [[name, text.slice(0, 1_000)]] : [],
            ),
          ),
        }
      : {}),
    ...(isRecord(value.mail) && typeof value.mail.from === "string"
      ? {
          mail: {
            from: value.mail.from.slice(0, 320),
            subject: typeof value.mail.subject === "string" ? value.mail.subject.slice(0, 300) : "",
            ...(typeof value.mail.messageId === "string"
              ? { messageId: value.mail.messageId.slice(0, 300) }
              : {}),
            ...(Array.isArray(value.mail.references)
              ? {
                  references: value.mail.references
                    .filter((ref): ref is string => typeof ref === "string")
                    .slice(-20),
                }
              : {}),
          },
        }
      : {}),
  };
}

function cleanVersions(value: unknown): Record<string, WorkflowVersion[]> {
  const result: Record<string, WorkflowVersion[]> = {};
  if (!isRecord(value)) return result;
  for (const [id, list] of Object.entries(value)) {
    if (!Array.isArray(list)) continue;
    const kept: WorkflowVersion[] = [];
    for (const raw of list) {
      if (!isRecord(raw) || !isoOrNull(raw.savedAt)) continue;
      const { nodes, edges } = cleanWorkflowGraph(raw);
      kept.push({
        savedAt: raw.savedAt as string,
        name: typeof raw.name === "string" ? raw.name.slice(0, WORKFLOW_NAME_LIMIT) : "",
        nodes,
        edges,
        start: cleanWorkflowStart(raw.start),
      });
    }
    if (kept.length > 0) result[id] = kept.slice(0, WORKFLOW_VERSIONS_KEPT);
  }
  return result;
}

/** A run that stopped at a Wait box whose wake time is stored: it can go on after a restart. */
export function waitingAtWait(run: StoredWorkflowRun): StoredWorkflowStep | null {
  const last = run.steps[run.steps.length - 1];
  return run.status === "running" &&
    last?.type === "wait" &&
    last.status === "waiting" &&
    last.wakeAt
    ? last
    : null;
}

/**
 * Visual workflows and their runs, in workflow-graphs.json. A file of its own: routines.json is
 * never touched, so routines keep running exactly as before. Whatever is in the file is read
 * leniently (missing fields get safe values, unknown entries are skipped); a file that cannot
 * be read at all is moved aside and the page starts empty instead of breaking the app.
 */
export class WorkflowGraphStore extends EventEmitter<WorkflowStoreEvents> {
  readonly #file: JsonFile<WorkflowFileState>;
  readonly #now: () => Date;
  #state: WorkflowFileState = { version: 1, workflows: [], runs: [] };

  constructor(userDataPath: string, now: () => Date = () => new Date()) {
    super();
    this.#file = new JsonFile(join(userDataPath, "workflow-graphs.json"), { recoverCorrupt: true });
    this.#now = now;
  }

  async initialize(): Promise<void> {
    const raw = await this.#file.read(
      () => ({ version: 1, workflows: [], runs: [] }),
      (value): value is WorkflowFileState => isRecord(value),
    );
    const nowIso = this.#now().toISOString();
    const workflows: WorkflowGraph[] = [];
    const seen = new Set<string>();
    for (const entry of Array.isArray(raw.workflows) ? raw.workflows : []) {
      const workflow = cleanWorkflow(entry, nowIso);
      if (!workflow || seen.has(workflow.id)) continue;
      seen.add(workflow.id);
      workflows.push(workflow);
    }
    const runs: StoredWorkflowRun[] = [];
    for (const entry of Array.isArray(raw.runs) ? raw.runs : []) {
      const run = cleanRun(entry);
      if (run) runs.push(run);
    }
    const versions = cleanVersions(raw.versions);
    for (const id of Object.keys(versions)) if (!seen.has(id)) delete versions[id];
    this.#state = { version: 1, workflows, runs: runs.slice(0, MAX_RUNS), versions };
    // A run cannot go on by itself after the app was closed, except one resting at a Wait box
    // (the engine wakes that one). Everything else is closed honestly and never restarts alone.
    let changed = false;
    for (const run of this.#state.runs) {
      if (run.status !== "running" || waitingAtWait(run)) continue;
      this.#interrupt(run, nowIso);
      changed = true;
    }
    if (changed) await this.#write();
  }

  #interrupt(run: StoredWorkflowRun, nowIso: string): void {
    run.status = "interrupted";
    run.note = "closed";
    run.finishedAt = nowIso;
    for (const step of run.steps) {
      if (step.status !== "running" && step.status !== "waiting") continue;
      step.status = "failed";
      step.note = "closed";
      step.finishedAt = nowIso;
    }
  }

  /** Closes a run that was resting at a Wait but can no longer go on (its workflow is gone). */
  async interrupt(runId: string): Promise<void> {
    const run = this.#state.runs.find((candidate) => candidate.id === runId);
    if (!run || run.status !== "running") return;
    this.#interrupt(run, this.#now().toISOString());
    await this.persist();
  }

  state(): WorkflowGraphsState {
    return {
      workflows: structuredClone(this.#state.workflows),
      runs: this.#state.runs.map(
        ({
          carry: _carry,
          startInput: _startInput,
          mail: _mail,
          blanks: _blanks,
          steps,
          ...run
        }) => ({
          ...run,
          steps: steps.map(({ reply: _reply, input: _input, ...step }) => ({ ...step })),
        }),
      ),
    };
  }

  get(workflowId: string): WorkflowGraph | null {
    const found = this.#state.workflows.find((workflow) => workflow.id === workflowId);
    return found ? structuredClone(found) : null;
  }

  workflows(): WorkflowGraph[] {
    return structuredClone(this.#state.workflows);
  }

  /** The stored run itself (not a copy): the engine fills it in and calls `persist`. */
  run(runId: string): StoredWorkflowRun | null {
    return this.#state.runs.find((run) => run.id === runId) ?? null;
  }

  storedRuns(): StoredWorkflowRun[] {
    return this.#state.runs;
  }

  reply(runId: string, step: number): string | null {
    return this.run(runId)?.steps[step]?.reply ?? null;
  }

  /** What one box received and gave on in one run (the window shows both side by side). */
  stepIO(runId: string, step: number): WorkflowStepIO {
    const found = this.run(runId)?.steps[step];
    if (!found) return { input: null, output: null };
    return { input: found.input ?? null, output: found.reply ?? null };
  }

  /** Saved versions of a workflow, newest first. */
  versions(workflowId: string): WorkflowVersion[] {
    return structuredClone(this.#state.versions?.[workflowId] ?? []);
  }

  #keepVersion(workflow: WorkflowGraph): void {
    const versions = this.#state.versions ?? {};
    const list = versions[workflow.id] ?? [];
    const shape = (entry: Pick<WorkflowVersion, "name" | "nodes" | "edges" | "start">) =>
      JSON.stringify([entry.name, entry.nodes, entry.edges, entry.start]);
    if (list[0] && shape(list[0]) === shape(workflow)) return;
    versions[workflow.id] = [
      {
        savedAt: workflow.updatedAt,
        name: workflow.name,
        nodes: structuredClone(workflow.nodes),
        edges: structuredClone(workflow.edges),
        start: structuredClone(workflow.start),
      },
      ...list,
    ].slice(0, WORKFLOW_VERSIONS_KEPT);
    this.#state.versions = versions;
  }

  /** A checked repair becomes a new version of its step; the one before stays in the list (F7). */
  async keepWay(workflowId: string, nodeId: string, way: StepWay): Promise<boolean> {
    const workflow = this.#state.workflows.find((candidate) => candidate.id === workflowId);
    const node = workflow?.nodes.find((candidate) => candidate.id === nodeId);
    if (!workflow || !node || node.way === way) return false;
    this.#keepVersion(workflow);
    node.way = way;
    workflow.updatedAt = this.#now().toISOString();
    this.#keepVersion(workflow);
    await this.persist();
    return true;
  }

  async save(input: SaveWorkflowInput): Promise<WorkflowGraph> {
    if (!isRecord(input)) throw new Error("This workflow could not be saved.");
    const name =
      typeof input.name === "string" ? input.name.trim().slice(0, WORKFLOW_NAME_LIMIT) : "";
    if (!name) throw new Error("Give the workflow a name.");
    const { nodes, edges } = cleanWorkflowGraph(input);
    const start = cleanWorkflowStart(input.start);
    const enabled = input.enabled === true;
    const alertOnFail = input.alertOnFail === true;
    const blanks = input.blanks ? cleanBlanks(input.blanks) : undefined;
    const now = this.#now();
    const nextRunAt =
      start.mode === "schedule" && enabled
        ? (nextRunAfter(start.cadence, now)?.toISOString() ?? null)
        : null;
    let workflow = input.id
      ? this.#state.workflows.find((candidate) => candidate.id === input.id)
      : undefined;
    if (input.id && !workflow) throw new Error("This workflow no longer exists.");
    if (workflow) {
      // The next run time only moves when the schedule itself (or the switch) changed.
      const sameSchedule =
        workflow.enabled === enabled &&
        JSON.stringify(workflow.start) === JSON.stringify(start) &&
        workflow.nextRunAt !== null;
      Object.assign(workflow, {
        name,
        nodes,
        edges,
        start,
        enabled,
        updatedAt: now.toISOString(),
        nextRunAt: sameSchedule && nextRunAt ? workflow.nextRunAt : nextRunAt,
      });
      if (alertOnFail) workflow.alertOnFail = true;
      else delete workflow.alertOnFail;
      if (blanks) workflow.blanks = blanks;
    } else {
      if (this.#state.workflows.length >= MAX_WORKFLOWS) {
        throw new Error(`You can keep up to ${MAX_WORKFLOWS} workflows. Delete one first.`);
      }
      workflow = {
        id: randomUUID(),
        name,
        nodes,
        edges,
        start,
        enabled,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        lastRunAt: null,
        nextRunAt,
        ...(typeof input.fromRoutineId === "string" && input.fromRoutineId
          ? { fromRoutineId: input.fromRoutineId.slice(0, 80) }
          : {}),
        ...(alertOnFail ? { alertOnFail: true } : {}),
        ...(blanks?.length ? { blanks } : {}),
      };
      this.#state.workflows.push(workflow);
    }
    this.#keepVersion(workflow);
    await this.persist();
    return structuredClone(workflow);
  }

  /** Removes a workflow and its runs. */
  async delete(workflowId: string): Promise<void> {
    if (!this.#state.workflows.some((workflow) => workflow.id === workflowId)) {
      throw new Error("This workflow no longer exists.");
    }
    this.#state.workflows = this.#state.workflows.filter((workflow) => workflow.id !== workflowId);
    this.#state.runs = this.#state.runs.filter((run) => run.workflowId !== workflowId);
    if (this.#state.versions) delete this.#state.versions[workflowId];
    await this.persist();
  }

  /** Records when a workflow last started and (for a schedule) when it starts next. */
  async noteStarted(workflowId: string, nextRunAt?: string | null, ran = true): Promise<void> {
    const workflow = this.#state.workflows.find((candidate) => candidate.id === workflowId);
    if (!workflow) return;
    if (ran) workflow.lastRunAt = this.#now().toISOString();
    if (nextRunAt !== undefined) workflow.nextRunAt = nextRunAt;
    await this.persist();
  }

  async addRun(run: StoredWorkflowRun): Promise<void> {
    this.#state.runs.unshift(run);
    this.#state.runs = this.#state.runs.slice(0, MAX_RUNS);
    for (const older of this.#state.runs.slice(RUNS_WITH_REPLIES)) {
      delete older.carry;
      delete older.startInput;
      for (const step of older.steps) {
        delete step.input;
        if (step.reply === undefined) continue;
        delete step.reply;
        delete step.hasReply;
      }
    }
    await this.persist();
  }

  /** Writes the file and tells the window. */
  async persist(): Promise<void> {
    await this.#write();
    this.emit("changed", this.state());
  }

  async #write(): Promise<void> {
    await this.#file.write(this.#state);
  }
}
