import { randomUUID } from "node:crypto";
import { nextRunAfter } from "../shared/cadence";
import {
  isBranching,
  validateWorkflow,
  waitMinutes,
  type WorkflowBranch,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowGraphsState,
  type WorkflowNode,
  type WorkflowNote,
  type WorkflowRun,
} from "../shared/workflow-graph";
import { parseYesNo, type RoutineExecutor } from "./routine-store";
import {
  type StoredWorkflowRun,
  type StoredWorkflowStep,
  WORKFLOW_REPLY_LIMIT,
  type WorkflowGraphStore,
  waitingAtWait,
} from "./workflow-graph-store";

/** What the engine needs from the rest of the app. Tests pass stand-ins. */
export interface WorkflowEnginePorts {
  /**
   * The routine executor: a coworker step is sent through the owner's normal queue (the same
   * permissions and approvals as a typed message) and an Ask me box is one card in Approvals.
   */
  executor: Pick<RoutineExecutor, "send" | "waitFor" | "askApproval">;
  bots: () => Array<{ id: string; name: string; workspaceId?: string }>;
  /** The team lead who answers an If box: the workspace's CEO, or its first coworker. */
  leadBotId: (workspaceId: string | undefined) => string | null;
  /** An End box's note to the owner. */
  notify?: (note: { title: string; body: string }) => void;
  /** Usage counting: fixed words only. */
  onRunEvent?: (action: "started" | "finished") => void;
  now?: () => Date;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /** A run stops with a clear note after this many boxes, whatever the graph looks like. */
  maxSteps?: number;
}

const TICK_MS = 30_000;
const DEFAULT_MAX_STEPS = 100;
const RESULT_EXCERPT = 300;
const CONTEXT_LIMIT = 6_000;
const APPROVAL_PREVIEW = 1_500;

function excerpt(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > RESULT_EXCERPT ? `${clean.slice(0, RESULT_EXCERPT)}…` : clean;
}

const capped = (text: string, limit: number) =>
  text.length > limit ? `${text.slice(0, limit)}\n…` : text;

function stepText(name: string, instruction: string, previous: string | null): string {
  const header = `[Workflow "${name}"] ${instruction}`;
  if (!previous?.trim()) return header;
  return `${header}\n\nResult of the step before (use as input):\n${capped(previous, CONTEXT_LIMIT)}`;
}

function conditionText(name: string, question: string, previous: string | null): string {
  const header = `[Workflow "${name}" · yes/no check] ${question}`;
  const rule =
    "Do not do any task. Only decide. Answer YES or NO as the first word, then one short reason.";
  if (!previous?.trim()) return `${header}\n\n${rule}`;
  return `${header}\n\n${rule}\n\nResult of the step before (decide from this):\n${capped(previous, CONTEXT_LIMIT)}`;
}

type Outcome =
  | { ok: true; branch?: WorkflowBranch; stop?: boolean }
  | { ok: false; error?: string; note?: WorkflowNote };

let registered: WorkflowEngine | null = null;

/**
 * For the Board: call this when a task on the Board is done. Every workflow that is switched on
 * and starts "when a task on the Board is done" then runs once, with the task as its input.
 * Until the Board calls it, that kind of start simply never fires.
 */
export function notifyBoardTaskDone(task?: { title?: string; result?: string }): void {
  registered?.boardTaskDone(task);
}

/**
 * Runs visual workflows in the main process: one box at a time, along the arrows. It sends
 * nothing outside the computer by itself; a coworker step goes through the normal message path,
 * where the usual approvals apply.
 */
export class WorkflowEngine {
  readonly #store: WorkflowGraphStore;
  readonly #ports: WorkflowEnginePorts;
  readonly #now: () => Date;
  readonly #active = new Map<string, { runId: string; done: Promise<void> }>();
  readonly #stopped = new Set<string>();
  readonly #sleepers = new Map<string, { handle: unknown; wake: () => void }>();
  #timer: unknown = null;
  #started = false;
  #paused = false;
  #ticking = false;

  constructor(store: WorkflowGraphStore, ports: WorkflowEnginePorts) {
    this.#store = store;
    this.#ports = ports;
    this.#now = ports.now ?? (() => new Date());
  }

  #setTimer(run: () => void, ms: number): unknown {
    if (this.#ports.setTimer) return this.#ports.setTimer(run, ms);
    const handle = setTimeout(run, Math.min(ms, 2_000_000_000));
    handle.unref?.();
    return handle;
  }

  #clearTimer(handle: unknown): void {
    if (this.#ports.clearTimer) this.#ports.clearTimer(handle);
    else clearTimeout(handle as NodeJS.Timeout);
  }

  /** Wakes the runs resting at a Wait box and begins watching schedules. */
  start(): void {
    if (this.#started) return;
    this.#started = true;
    registered = this;
    this.#store.on("changed", this.#syncClock);
    for (const run of [...this.#store.storedRuns()]) {
      if (waitingAtWait(run) && !this.#active.has(run.workflowId)) this.#resume(run);
    }
    this.#syncClock();
    void this.tick();
  }

  stop(): void {
    this.#started = false;
    if (registered === this) registered = null;
    this.#store.off("changed", this.#syncClock);
    if (this.#timer !== null) clearInterval(this.#timer as NodeJS.Timeout);
    this.#timer = null;
    for (const sleeper of this.#sleepers.values()) this.#clearTimer(sleeper.handle);
    this.#sleepers.clear();
  }

  /** The schedule clock only ticks while some workflow is switched on with a schedule. */
  #syncClock = (): void => {
    const wanted =
      this.#started &&
      this.#store
        .workflows()
        .some((workflow) => workflow.enabled && workflow.start.mode === "schedule");
    if (wanted && this.#timer === null) {
      const timer = setInterval(() => void this.tick(), TICK_MS);
      timer.unref?.();
      this.#timer = timer;
    } else if (!wanted && this.#timer !== null) {
      clearInterval(this.#timer as NodeJS.Timeout);
      this.#timer = null;
    }
  };

  /** "Pause all coworkers": no scheduled or Board start while paused; due ones start on resume. */
  setPaused(paused: boolean): void {
    if (this.#paused === paused) return;
    this.#paused = paused;
    if (!paused) void this.tick();
  }

  state(): WorkflowGraphsState {
    return this.#store.state();
  }

  isRunning(workflowId: string): boolean {
    return this.#active.has(workflowId);
  }

  /** Resolves when nothing is running. For tests and shutdown. */
  async idle(): Promise<void> {
    while (this.#active.size > 0) {
      await Promise.allSettled([...this.#active.values()].map((entry) => entry.done));
    }
  }

  /** Starts every switched-on workflow whose time has come. One at a time per workflow. */
  async tick(): Promise<void> {
    if (this.#ticking || !this.#started || this.#paused) return;
    this.#ticking = true;
    try {
      const now = this.#now();
      for (const workflow of this.#store.workflows()) {
        if (!workflow.enabled || workflow.start.mode !== "schedule") continue;
        if (!workflow.nextRunAt || Date.parse(workflow.nextRunAt) > now.getTime()) continue;
        if (this.#active.has(workflow.id)) continue;
        const next = nextRunAfter(workflow.start.cadence, now)?.toISOString() ?? null;
        // A workflow that cannot run (a box was left unfinished) skips this turn quietly.
        if (validateWorkflow(workflow, this.#botIds()).length > 0) {
          await this.#store.noteStarted(workflow.id, next, false);
          continue;
        }
        await this.#launch(workflow, "schedule", null, next);
      }
    } finally {
      this.#ticking = false;
    }
  }

  /** See `notifyBoardTaskDone`. */
  boardTaskDone(task?: { title?: string; result?: string }): void {
    if (!this.#started || this.#paused) return;
    const input = [task?.title?.trim(), task?.result?.trim()].filter(Boolean).join("\n\n");
    for (const workflow of this.#store.workflows()) {
      if (!workflow.enabled || workflow.start.mode !== "board") continue;
      if (this.#active.has(workflow.id)) continue;
      if (validateWorkflow(workflow, this.#botIds()).length > 0) continue;
      void this.#launch(workflow, "board", input ? capped(input, CONTEXT_LIMIT) : null).catch(
        () => undefined,
      );
    }
  }

  #botIds(): Set<string> {
    return new Set(this.#ports.bots().map((bot) => bot.id));
  }

  /** Run now. Refuses, in plain words, a workflow that is running or not finished. */
  async runNow(workflowId: string): Promise<WorkflowGraphsState> {
    const workflow = this.#store.get(workflowId);
    if (!workflow) throw new Error("This workflow no longer exists.");
    if (this.#active.has(workflowId)) throw new Error("This workflow is already running.");
    if (validateWorkflow(workflow, this.#botIds()).length > 0) {
      throw new Error("This workflow is not ready yet. Fix the marked boxes first.");
    }
    await this.#launch(workflow, "manual", null);
    return this.#store.state();
  }

  /**
   * Stops a run. A coworker that already started its step finishes that one step; nothing
   * after it runs. A run waiting for the owner's answer is stopped by answering No on the card.
   */
  async stopRun(runId: string): Promise<WorkflowGraphsState> {
    const run = this.#store.run(runId);
    if (!run || run.status !== "running") return this.#store.state();
    const last = run.steps[run.steps.length - 1];
    if (last?.type === "ask" && last.status === "waiting") {
      throw new Error("This run is waiting for your answer. Say No in Approvals to stop it.");
    }
    this.#stopped.add(runId);
    const nowIso = this.#now().toISOString();
    if (last && (last.status === "running" || last.status === "waiting")) {
      last.status = "failed";
      last.note = "stopped";
      last.finishedAt = nowIso;
    }
    run.status = "stopped";
    run.note = "stopped";
    run.finishedAt = nowIso;
    await this.#store.persist();
    // The workflow can be started again at once, even while a coworker finishes its step.
    if (this.#active.get(run.workflowId)?.runId === runId) this.#active.delete(run.workflowId);
    this.#sleepers.get(runId)?.wake();
    return this.#store.state();
  }

  /** Deleting a workflow stops its run first. */
  async deleteWorkflow(workflowId: string): Promise<WorkflowGraphsState> {
    const active = this.#active.get(workflowId);
    if (active) await this.stopRun(active.runId);
    await this.#store.delete(workflowId);
    return this.#store.state();
  }

  async #launch(
    workflow: WorkflowGraph,
    trigger: WorkflowRun["trigger"],
    input: string | null,
    nextRunAt?: string | null,
  ): Promise<void> {
    const start = workflow.nodes.find((node) => node.type === "start");
    if (!start) throw new Error("This workflow has no Start box.");
    const run: StoredWorkflowRun = {
      id: randomUUID(),
      workflowId: workflow.id,
      workflowName: workflow.name,
      trigger,
      status: "running",
      startedAt: this.#now().toISOString(),
      finishedAt: null,
      steps: [],
      carry: input,
    };
    // Marked busy before the first write, so two starts can never overlap.
    let release: () => void = () => undefined;
    const done = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.#active.set(workflow.id, { runId: run.id, done });
    try {
      await this.#store.noteStarted(workflow.id, nextRunAt);
      await this.#store.addRun(run);
    } catch (error) {
      this.#active.delete(workflow.id);
      release();
      throw error;
    }
    this.#ports.onRunEvent?.("started");
    void this.#walk(run, workflow, start.id, input)
      .catch((error) => this.#fail(run, error instanceof Error ? error.message : String(error)))
      .catch(() => undefined)
      .finally(() => {
        this.#release(workflow.id, run.id);
        this.#ports.onRunEvent?.("finished");
        release();
      });
  }

  #release(workflowId: string, runId: string): void {
    if (this.#active.get(workflowId)?.runId === runId) this.#active.delete(workflowId);
    this.#stopped.delete(runId);
  }

  /** A run that rested at a Wait box when the app closed: sleep the rest, then go on. */
  #resume(run: StoredWorkflowRun): void {
    const workflow = this.#store.get(run.workflowId);
    const step = waitingAtWait(run);
    if (!workflow || !step || !workflow.nodes.some((node) => node.id === step.nodeId)) {
      void this.#store.interrupt(run.id).catch(() => undefined);
      return;
    }
    let release: () => void = () => undefined;
    const done = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.#active.set(workflow.id, { runId: run.id, done });
    const visited = new Set(run.steps.slice(0, -1).map((earlier) => earlier.nodeId));
    void (async () => {
      await this.#sleepUntil(run.id, step.wakeAt as string);
      if (this.#stopped.has(run.id)) return;
      step.status = "done";
      step.note = "waited";
      step.finishedAt = this.#now().toISOString();
      await this.#store.persist();
      const next = this.#next(workflow, step.nodeId, undefined);
      if (!next) return this.#finish(run, "done");
      await this.#walk(run, workflow, next, run.carry ?? null, visited.add(step.nodeId));
    })()
      .catch((error) => this.#fail(run, error instanceof Error ? error.message : String(error)))
      .catch(() => undefined)
      .finally(() => {
        this.#release(workflow.id, run.id);
        release();
      });
  }

  #sleepUntil(runId: string, wakeAt: string): Promise<void> {
    const ms = Math.max(0, Date.parse(wakeAt) - this.#now().getTime());
    return new Promise((resolve) => {
      const wake = () => {
        const sleeper = this.#sleepers.get(runId);
        if (sleeper) this.#clearTimer(sleeper.handle);
        this.#sleepers.delete(runId);
        resolve();
      };
      this.#sleepers.set(runId, { handle: this.#setTimer(wake, ms), wake });
    });
  }

  #next(workflow: WorkflowGraph, nodeId: string, branch: WorkflowBranch | undefined): string | null {
    const leaving = workflow.edges.filter((edge: WorkflowEdge) => edge.from === nodeId);
    const edge = branch ? leaving.find((candidate) => candidate.label === branch) : leaving[0];
    return edge?.to ?? null;
  }

  async #finish(run: StoredWorkflowRun, status: "done" | "failed", note?: WorkflowNote): Promise<void> {
    if (this.#stopped.has(run.id) || run.status !== "running") return;
    run.status = status;
    if (note) run.note = note;
    run.finishedAt = this.#now().toISOString();
    await this.#store.persist();
  }

  async #fail(run: StoredWorkflowRun, message: string): Promise<void> {
    if (this.#stopped.has(run.id) || run.status !== "running") return;
    const last = run.steps[run.steps.length - 1];
    if (last && (last.status === "running" || last.status === "waiting")) {
      last.status = "failed";
      last.result = excerpt(message);
      last.finishedAt = this.#now().toISOString();
    }
    await this.#finish(run, "failed");
  }

  /** Follows the arrows from one box until the run ends. The graph is the one the run began with. */
  async #walk(
    run: StoredWorkflowRun,
    workflow: WorkflowGraph,
    from: string,
    carry: string | null,
    visited = new Set<string>(),
  ): Promise<void> {
    const maxSteps = this.#ports.maxSteps ?? DEFAULT_MAX_STEPS;
    let nodeId: string | null = from;
    let previous = carry;
    while (nodeId) {
      if (this.#stopped.has(run.id)) return;
      const node: WorkflowNode | undefined = workflow.nodes.find((candidate) => candidate.id === nodeId);
      if (!node) return this.#finish(run, "failed", "missing-box");
      // Two guards against a run that never ends: a box met twice is a loop, and no run may
      // take more than a fixed number of boxes.
      if (visited.has(node.id)) return this.#finish(run, "failed", "loop");
      if (run.steps.length >= maxSteps) return this.#finish(run, "failed", "max-steps");
      visited.add(node.id);
      const step: StoredWorkflowStep = {
        nodeId: node.id,
        type: node.type,
        label: this.#label(node),
        status: "running",
        startedAt: this.#now().toISOString(),
        finishedAt: null,
        result: null,
      };
      run.steps.push(step);
      await this.#store.persist();
      const live = step;
      let outcome: Outcome;
      try {
        outcome = await this.#runBox(run, workflow, node, live, previous);
      } catch (error) {
        outcome = { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
      if (this.#stopped.has(run.id)) return;
      live.finishedAt = this.#now().toISOString();
      if (!outcome.ok) {
        live.status = "failed";
        if (outcome.note) live.note = outcome.note;
        if (outcome.error) live.result = excerpt(outcome.error);
        return this.#finish(run, "failed");
      }
      live.status = "done";
      if (live.reply !== undefined && node.type === "coworker") previous = live.reply;
      run.carry = previous ? previous.slice(0, WORKFLOW_REPLY_LIMIT) : previous;
      if (outcome.branch) live.branch = outcome.branch;
      await this.#store.persist();
      if (outcome.stop) break;
      nodeId = this.#next(workflow, node.id, isBranching(node.type) ? outcome.branch : undefined);
    }
    await this.#finish(run, "done");
  }

  #label(node: WorkflowNode): string {
    if (node.type === "coworker") {
      return this.#ports.bots().find((bot) => bot.id === node.botId)?.name ?? "";
    }
    return (node.text ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  }

  async #runBox(
    run: StoredWorkflowRun,
    workflow: WorkflowGraph,
    node: WorkflowNode,
    step: StoredWorkflowStep,
    previous: string | null,
  ): Promise<Outcome> {
    const { executor } = this.#ports;
    const bots = this.#ports.bots();
    if (node.type === "start") return { ok: true };

    if (node.type === "coworker") {
      if (!node.botId || !bots.some((bot) => bot.id === node.botId)) {
        return { ok: false, note: "no-coworker" };
      }
      const deliveryId = await executor.send(
        node.botId,
        stepText(workflow.name, node.text ?? "", previous),
      );
      const reply = await executor.waitFor(node.botId, deliveryId);
      if (!reply.ok) return { ok: false, error: reply.error ?? "The step did not finish." };
      const text = reply.reply ?? "";
      step.reply = text.slice(0, WORKFLOW_REPLY_LIMIT);
      step.hasReply = true;
      step.result = text.trim() ? excerpt(text) : null;
      return { ok: true };
    }

    if (node.type === "if") {
      const workspaceId = this.#workspaceOf(run, bots);
      const botId =
        node.botId && bots.some((bot) => bot.id === node.botId)
          ? node.botId
          : this.#ports.leadBotId(workspaceId);
      if (!botId) return { ok: false, note: "no-coworker" };
      const deliveryId = await executor.send(
        botId,
        conditionText(workflow.name, node.text ?? "", previous),
      );
      const reply = await executor.waitFor(botId, deliveryId);
      if (!reply.ok) return { ok: false, error: reply.error ?? "The step did not finish." };
      const text = reply.reply ?? "";
      step.reply = text.slice(0, WORKFLOW_REPLY_LIMIT);
      step.hasReply = true;
      step.result = text.trim() ? excerpt(text) : null;
      const answer = parseYesNo(text);
      // Strict: only a clear yes counts as yes. Anything unclear takes the safe "no" arrow,
      // and the box says so.
      if (answer === null) step.note = "unclear";
      return { ok: true, branch: answer === true ? "yes" : "no" };
    }

    if (node.type === "ask") {
      if (!executor.askApproval) return { ok: false, note: "no-approvals" };
      const workspaceId = this.#workspaceOf(run, bots);
      const asker =
        [...run.steps]
          .reverse()
          .map((earlier) => workflow.nodes.find((candidate) => candidate.id === earlier.nodeId))
          .find((earlier) => earlier?.type === "coworker" && bots.some((bot) => bot.id === earlier.botId))
          ?.botId ??
        this.#ports.leadBotId(workspaceId) ??
        bots[0]?.id;
      if (!asker) return { ok: false, note: "no-coworker" };
      step.status = "waiting";
      await this.#store.persist();
      const shown = previous?.trim() ? capped(previous, APPROVAL_PREVIEW) : null;
      const decision = await executor.askApproval({
        botId: asker,
        routineName: workflow.name,
        question: (node.text ?? "").trim().slice(0, 200),
        details: shown
          ? `Workflow "${workflow.name}" is waiting for you. The result so far:\n\n${shown}`
          : `Workflow "${workflow.name}" is waiting for you before it goes on.`,
      });
      const verdict = typeof decision === "string" ? decision : decision.decision;
      const ownerNote = typeof decision === "string" ? "" : decision.note.trim();
      if (verdict === "timed-out") return { ok: false, note: "no-answer" };
      step.note = verdict === "approved" ? "approved" : "rejected";
      if (ownerNote) step.result = excerpt(ownerNote);
      return { ok: true, branch: verdict === "approved" ? "yes" : "no" };
    }

    if (node.type === "wait") {
      step.status = "waiting";
      step.wakeAt = new Date(this.#now().getTime() + waitMinutes(node) * 60_000).toISOString();
      await this.#store.persist();
      await this.#sleepUntil(run.id, step.wakeAt);
      step.note = "waited";
      return { ok: true };
    }

    // End: an optional note to the owner. Nothing leaves the computer here.
    const note = node.text?.trim();
    if (note) {
      step.result = excerpt(note);
      step.note = "note-sent";
      try {
        this.#ports.notify?.({ title: workflow.name, body: note.slice(0, 500) });
      } catch {
        // A note that could not be shown never fails the run.
      }
    }
    return { ok: true, stop: true };
  }

  /** The workspace of the coworkers this run has used so far (for picking the team lead). */
  #workspaceOf(
    run: StoredWorkflowRun,
    bots: Array<{ id: string; name: string; workspaceId?: string }>,
  ): string | undefined {
    const workflow = this.#store.get(run.workflowId);
    const used = workflow?.nodes.find(
      (node) => node.type === "coworker" && bots.some((bot) => bot.id === node.botId),
    );
    return bots.find((bot) => bot.id === used?.botId)?.workspaceId ?? bots[0]?.workspaceId;
  }
}
