import { randomUUID } from "node:crypto";
import { KEEP_MADE_MS } from "../shared/goal";
import type {
  AgentCollaborationMessage,
  AgentEvent,
  BotSummary,
  OrchestratorRun,
  OrchestratorSpecialistRole,
  OrchestratorTask,
  StartOrchestratorRunInput,
  TaskExecutionStrategy,
} from "../shared/ipc";
import { AgentCollaborationBus } from "./agent-collaboration-bus";
import { AgentExecutionFactory } from "./agent-execution-factory";
import { MAX_MADE } from "./goal-limits";
import type { OrchestratorStore } from "./orchestrator-store";
import type { TeamMemberRequest } from "./team-members";
import type { TeamRunAgentPort, TeamRunEngine, TeamRunIntelligence } from "./team-run-engine";
import { VerificationRepairEngine } from "./verification-repair-engine";

export type OrchestratorEventListener = (event: AgentEvent) => void;

/** Hooks for the durable engine: the real coworkers it hands tasks to. */
export interface OrchestratorEngineOptions {
  port: TeamRunAgentPort;
  /** How long a failed task message is watched for a re-send (tests shorten it). */
  retryGraceMs?: number;
  /** Where checkpoints live; read when the engine first loads. Default: SQLite. */
  checkpoints?: () => "sqlite" | "json";
  /**
   * The workspace CEO that plans a multi-agent run (flag team-run-ai-planning), or null to use
   * the standard three-step template.
   */
  planner?: (workspaceId: string | null) => string | null;
  /**
   * Whether a team run is planned by a lead (the workspace CEO, or the team's own lead when there
   * is no CEO). False: the standard template. Default: on when planner or teamMember is given.
   */
  aiPlanning?: () => boolean;
  /**
   * The team's own coworker for a role, made once per workspace and reused. Tasks whose role has
   * no coworker get one of these instead of all landing on one coworker.
   */
  teamMember?: (request: TeamMemberRequest) => Promise<BotSummary>;
  /** Makes a coworker for one goal (F2 point 2): from the catalog when one fits, else new. */
  makeCoworker?: (request: {
    name: string;
    role: string;
    about: string;
    workspaceId: string | null;
    model: OrchestratorRun["model"];
    reasoningEffort: OrchestratorRun["reasoningEffort"];
  }) => Promise<BotSummary>;
  removeCoworker?: (botId: string) => Promise<void>;
  /** The owner gave this coworker work of its own: it is not taken away unasked. */
  usedByOwner?: (botId: string) => boolean;
  /** How long the CEO may take to plan (tests shorten it). */
  planTimeoutMs?: number;
  /** Work limit: most task messages one team run may send (null: none). */
  stepBudget?: () => number | null;
  /** Flag cross-model-review, read for every finished task. */
  review?: (result: string) => import("./team-run-engine").ReviewWish;
  /**
   * The Intelligence Core's pick for a template-planned task. Applied only when it says so
   * (adaptive mode and clearly better evidence); otherwise it is advice written down for the
   * owner. A CEO's plan names its coworkers itself and is never re-routed.
   */
  route?: (input: {
    runId: string;
    workspaceId: string | null;
    task: OrchestratorTask;
    defaultBotId: string;
  }) => { botId: string; applied: boolean; explanation: string } | null;
  /** Adaptive replanning inside a running team run (see TeamRunIntelligence). */
  intelligence?: TeamRunIntelligence | null;
}

export interface OrchestratorDependencies {
  factory?: AgentExecutionFactory;
  bus?: AgentCollaborationBus;
  verifier?: VerificationRepairEngine;
}

/**
 * Plans team runs and hands them to the durable TeamRunEngine (LangGraph), which sends each task
 * to a real coworker. There is no other execution path: without a port nothing can run.
 */
export class AdaptiveOrchestrator {
  readonly #store: OrchestratorStore;
  readonly #factory: AgentExecutionFactory;
  readonly #bus: AgentCollaborationBus;
  readonly #verifier: VerificationRepairEngine;
  readonly #eventListeners = new Set<OrchestratorEventListener>();
  readonly #engineOptions: OrchestratorEngineOptions | null;
  #engine: Promise<TeamRunEngine> | null = null;

  constructor(
    store: OrchestratorStore,
    engine: OrchestratorEngineOptions | null = null,
    dependencies: OrchestratorDependencies = {},
  ) {
    this.#store = store;
    this.#factory = dependencies.factory ?? new AgentExecutionFactory();
    this.#bus = dependencies.bus ?? new AgentCollaborationBus();
    this.#verifier = dependencies.verifier ?? new VerificationRepairEngine();
    this.#engineOptions = engine;

    this.#bus.subscribe((msg: AgentCollaborationMessage) => {
      this.#emit({ type: "orchestrator-handoff", message: msg });
    });
  }

  /**
   * The graph engine and its library load on the first team run, never at startup, so the app
   * opens exactly as fast as before and a user who never starts a team run pays nothing.
   */
  #loadEngine(): Promise<TeamRunEngine> | null {
    const options = this.#engineOptions;
    if (!options) return null;
    if (!this.#engine) {
      this.#engine = import("./team-run-engine").then(
        ({ TeamRunEngine }) =>
          new TeamRunEngine({
            store: this.#store,
            port: options.port,
            bus: this.#bus,
            verifier: this.#verifier,
            checkpointDir: this.#store.checkpointDir,
            emit: (event) => this.#emit(event),
            retryGraceMs: options.retryGraceMs,
            checkpoints: options.checkpoints?.() ?? "sqlite",
            review: options.review,
            stepBudget: options.stepBudget,
            intelligence: options.intelligence ?? null,
            revise: (runId, why) => this.#revisePlan(runId, why),
          }),
      );
      this.#engine.catch(() => {
        this.#engine = null;
      });
    }
    return this.#engine;
  }

  /** Older runs made by the removed in-memory loop cannot be driven: they are only shown. */
  async #engineFor(run: OrchestratorRun): Promise<TeamRunEngine | null> {
    if (run.engine !== "graph") return null;
    return (await this.#loadEngine()) ?? null;
  }

  /**
   * After a restart: a run paused on an approval listens for the owner's decision again. The
   * engine loads only when such a run exists, so start-up stays as fast as before.
   */
  async restoreWaitingRuns(): Promise<void> {
    const runs = await this.#store.getRuns();
    if (!runs.some((run) => run.engine === "graph" && run.waitingOn)) return;
    const engine = await this.#loadEngine();
    await engine?.restore();
  }

  /** Stops listening and lets running graphs settle. For tests and shutdown. */
  async dispose(): Promise<void> {
    const engine = await this.#engine?.catch(() => null);
    engine?.dispose();
    await this.#store.flush();
  }

  onEvent(listener: OrchestratorEventListener): () => void {
    this.#eventListeners.add(listener);
    return () => this.#eventListeners.delete(listener);
  }

  evaluateComplexity(objective: string): TaskExecutionStrategy {
    const trimmed = objective.trim().toLowerCase();

    // Check for explicit multi-agent indicators
    const multiAgentTriggers = [
      "multi-agent",
      "multi agent",
      "full stack",
      "full-stack",
      "architecture",
      "architect and implement",
      "audit and fix",
      "cross-domain",
      "frontend and backend",
      "build system",
      "refactor and test",
      "security and qa",
      "end-to-end",
      "integration",
      "database",
      "authentication",
      "comprehensive",
    ];

    if (multiAgentTriggers.some((trigger) => trimmed.includes(trigger))) {
      return "multi-agent";
    }

    // Single-agent indicators (small, focused, quick tasks)
    const singleAgentTriggers = [
      "fix typo",
      "tweak button",
      "change color",
      "update title",
      "quick fix",
      "one line",
      "rename",
      "simple bug",
    ];

    if (singleAgentTriggers.some((trigger) => trimmed.includes(trigger))) {
      return "single-agent";
    }

    // Word count / length heuristic: prompts over 20 words imply multi-step work
    const words = trimmed.split(/\s+/).length;
    return words > 20 ? "multi-agent" : "single-agent";
  }

  async getRuns(): Promise<OrchestratorRun[]> {
    return this.#store.getRuns();
  }

  async getRun(runId: string): Promise<OrchestratorRun | null> {
    return this.#store.getRun(runId);
  }

  async startRun(
    input: StartOrchestratorRunInput,
    workspacePath: string,
    existingBots: BotSummary[] = [],
  ): Promise<OrchestratorRun> {
    const runId = `run-${randomUUID().slice(0, 8)}`;
    const strategy = input.forcedStrategy ?? this.evaluateComplexity(input.objective);

    const run: OrchestratorRun = {
      id: runId,
      workspaceId: input.workspaceId || "default",
      objective: input.objective,
      strategy,
      status: "planning",
      tasks: [],
      instances: [],
      messages: [],
      deliverables: [],
      error: null,
      startedAt: new Date().toISOString(),
      completedAt: null,
      model: input.model ?? null,
      reasoningEffort: input.reasoningEffort ?? null,
    };

    if (strategy === "single-agent") {
      this.#setupSingleAgentPlan(run, workspacePath, existingBots);
    } else {
      this.#setupMultiAgentPlan(run, workspacePath, existingBots);
    }

    const enginePromise = this.#loadEngine();
    if (!enginePromise) throw new Error("Team runs are not available right now.");
    run.engine = "graph";
    run.waitingOn = null;
    run.checkCommand = input.checkCommand?.trim() || null;
    run.plannedBy = "template";
    const workspaceId = run.workspaceId === "default" ? null : run.workspaceId;
    const ceoBotId = strategy === "multi-agent" ? await this.#leadFor(run, workspaceId) : null;
    // A planned run is staffed once its plan is known, so no member is made for a template
    // task the lead then drops.
    if (!ceoBotId) {
      await this.#staff(run);
      this.#routeWithIntelligence(run);
    }
    run.status = ceoBotId ? "planning" : "running";
    run.targetId = input.targetId ?? null;
    if (ceoBotId) run.unplanned = true;
    await this.#store.saveRun(run);
    this.#emit({ type: "orchestrator-run-updated", run });
    this.#planAndStart(run, ceoBotId, enginePromise, workspacePath);
    return run;
  }

  #planAndStart(
    run: OrchestratorRun,
    ceoBotId: string | null,
    enginePromise: Promise<TeamRunEngine>,
    workspacePath: string,
  ): void {
    const runId = run.id;
    const planned = ceoBotId
      ? this.#planWithCeo(run, ceoBotId, workspacePath)
      : Promise.resolve(run);
    Promise.all([enginePromise, planned]).then(
      ([engine, ready]) => (ready.status === "running" ? engine.start(ready, workspacePath) : null),
      async (error: unknown) => {
        const failed = await this.#store.getRun(runId);
        if (!failed) return;
        failed.status = "failed";
        failed.error = `The team-run engine could not start: ${error instanceof Error ? error.message : String(error)}`;
        failed.completedAt = new Date().toISOString();
        await this.#store.saveRun(failed);
        this.#emit({ type: "orchestrator-run-updated", run: failed });
      },
    );
  }

  async #saveAndTell(run: OrchestratorRun): Promise<OrchestratorRun> {
    const saved = await this.#store.saveRun(run);
    this.#emit({ type: "orchestrator-run-updated", run: saved });
    return saved;
  }

  /** The lead makes the plan now: after its question was answered, or after a break. */
  async #planAgain(run: OrchestratorRun, workspacePath: string): Promise<OrchestratorRun> {
    const enginePromise = this.#loadEngine();
    if (!enginePromise || !run.leadBotId) return run;
    const saved = await this.#saveAndTell({ ...run, status: "planning" });
    this.#planAndStart(saved, run.leadBotId, enginePromise, workspacePath);
    return saved;
  }

  async answerGoal(
    runId: string,
    answer: string,
    workspacePath: string,
  ): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    if (!run?.question || run.question.answer !== null || run.status !== "paused") return run;
    run.question.answer = answer.trim().slice(0, 4_000);
    return this.#planAgain(run, workspacePath);
  }

  /** New words for the goal. Finished work stays; the lead changes what has not started. */
  async changeGoal(runId: string, objective: string): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    const words = objective.trim().slice(0, 20_000);
    if (!run || !words || words === run.objective) return run;
    if (run.status === "completed" || run.status === "failed") return run;
    if (run.goal) {
      run.planChange = [run.planChange, `The owner changed the goal. Before: ${run.objective}`]
        .filter(Boolean)
        .join("\n");
    }
    run.objective = words;
    return this.#saveAndTell(run);
  }

  async setTarget(runId: string, targetId: string | null): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    return run ? this.#saveAndTell({ ...run, targetId }) : null;
  }

  archivedGoals() {
    return this.#store.archived();
  }

  /** The owner's one answer about a coworker made for the goal. Its work stays in the goal. */
  async keepMade(runId: string, botId: string, keep: boolean): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    const made = run?.made?.find((item) => item.botId === botId && item.answer === null);
    if (!run || !made) return run;
    if (!keep) await this.#engineOptions?.removeCoworker?.(botId);
    made.answer = keep ? "keep" : "removed";
    return this.#saveAndTell(run);
  }

  /** Coworkers made for a goal that ended days ago, with no answer from the owner. */
  async tidyMade(now = Date.now()): Promise<void> {
    const runs = await this.#store.getRuns();
    const over = (run: OrchestratorRun) => run.status === "completed" || run.status === "failed";
    const busy = new Set(
      runs
        .filter((run) => !over(run))
        .flatMap((run) => run.instances.map((instance) => instance.botId)),
    );
    for (const run of runs) {
      if (!over(run) || now - Date.parse(run.completedAt ?? run.startedAt) < KEEP_MADE_MS) continue;
      for (const made of run.made ?? []) {
        if (made.answer !== null || busy.has(made.botId)) continue;
        const keep = this.#engineOptions?.usedByOwner?.(made.botId) ?? false;
        await this.keepMade(run.id, made.botId, keep).catch(() => undefined);
      }
    }
  }

  /** The coworkers a lead may give work to: those of the goal's own workspace. */
  #teamOf(run: OrchestratorRun, leadId: string): BotSummary[] {
    return (this.#engineOptions?.port.listBots() ?? []).filter(
      (bot) =>
        bot.id !== leadId &&
        (!run.workspaceId || run.workspaceId === "default" || bot.workspaceId === run.workspaceId),
    );
  }

  /** The lead changes the tasks that have not started. Without a usable answer the plan stays. */
  async #revisePlan(runId: string, why: string): Promise<void> {
    const run = await this.#store.getRun(runId);
    const port = this.#engineOptions?.port;
    if (!run?.leadBotId || !port) return;
    const { planWithCeo } = await import("./team-run-planner");
    const open = run.tasks.filter((task) => task.status === "pending" && task.attemptCount === 0);
    const fixed = run.tasks.filter((task) => !open.includes(task));
    const team = this.#teamOf(run, run.leadBotId);
    const outcome = await planWithCeo(port, run.leadBotId, run.objective, team, {
      timeoutMs: this.#engineOptions?.planTimeoutMs,
      retryGraceMs: this.#engineOptions?.retryGraceMs,
      change: {
        why,
        fixed: fixed.map((task) => ({
          title: task.title,
          state: task.status === "completed" ? "done" : task.status,
          result: typeof task.inputs.result === "string" ? task.inputs.result : "",
        })),
        open: open as never,
      },
    }).catch(() => null);
    const latest = (await this.#store.getRun(runId)) ?? run;
    latest.planChange = null;
    latest.replans = (latest.replans ?? 0) + 1;
    if (outcome?.ok === true) {
      const lead = port.listBots().filter((bot) => bot.id === latest.leadBotId);
      await this.#applyCeoPlan(latest, outcome.plan.tasks, "", [...lead, ...team], fixed);
    }
    await this.#saveAndTell(latest);
  }

  /**
   * Who plans a team run: the workspace CEO when there is one, otherwise the team's own lead
   * (made once). Null: planning is off, so the standard template is used.
   */
  async #leadFor(run: OrchestratorRun, workspaceId: string | null): Promise<string | null> {
    const options = this.#engineOptions;
    if (!options) return null;
    const planningOn = options.aiPlanning
      ? options.aiPlanning()
      : Boolean(options.planner || options.teamMember);
    if (!planningOn) return null;
    let leadId = options.planner?.(workspaceId) ?? null;
    if (!leadId && options.teamMember) {
      const lead = await options.teamMember({
        role: "lead",
        workspaceId,
        model: run.model ?? null,
        reasoningEffort: run.reasoningEffort ?? null,
      });
      leadId = lead.id;
    }
    if (!leadId) return null;
    const lead = options.port.listBots().find((bot) => bot.id === leadId);
    run.leadBotId = leadId;
    run.leadName = lead?.name ?? null;
    return leadId;
  }

  /**
   * The workspace CEO plans the run as JSON (checked against a schema, sent back with the reason
   * at most twice). Any failure keeps the standard template, so a run always gets a plan.
   */
  async #planWithCeo(
    run: OrchestratorRun,
    ceoBotId: string,
    workspacePath: string,
  ): Promise<OrchestratorRun> {
    const port = this.#engineOptions?.port;
    const { planWithCeo } = await import("./team-run-planner");
    const bots = port?.listBots() ?? [];
    const team = this.#teamOf(run, ceoBotId);
    const outcome = port
      ? await planWithCeo(port, ceoBotId, run.objective, team, {
          timeoutMs: this.#engineOptions?.planTimeoutMs,
          retryGraceMs: this.#engineOptions?.retryGraceMs,
          answer: run.question
            ? { question: run.question.text, answer: run.question.answer ?? "" }
            : null,
        }).catch((error: unknown) => ({ ok: false as const, error: String(error), replans: 0 }))
      : null;
    const latest = (await this.#store.getRun(run.id)) ?? run;
    // Cancelled or paused while the CEO was planning: leave it as the owner left it.
    if (latest.status !== "planning") return latest;
    latest.replans = outcome?.replans ?? 0;
    if (outcome?.ok === "question") {
      latest.question = { text: outcome.question, answer: null };
      return this.#saveAndTell({ ...latest, status: "paused" });
    }
    delete latest.unplanned;
    if (outcome?.ok) {
      latest.goal = outcome.plan.goal
        ? { ...outcome.plan.goal, due: outcome.plan.goal.due ?? null }
        : null;
      // Only this workspace's coworkers (and the lead itself) may be named; a task for anyone
      // else goes to this workspace's own team member for its role.
      const allowed = bots.filter(
        (bot) => bot.id === ceoBotId || team.some((member) => member.id === bot.id),
      );
      await this.#applyCeoPlan(latest, outcome.plan.tasks, workspacePath, allowed);
      latest.plannedBy = "ceo";
    } else {
      await this.#staff(latest);
      this.#routeWithIntelligence(latest);
      this.#emit({
        type: "notice",
        botId: ceoBotId,
        code: "team_run_plan_fallback",
        message: `${latest.leadName ?? "The lead"}'s plan for "${latest.objective.slice(0, 80)}" could not be used (${outcome?.error ?? "no planner"}), so the team run uses the standard plan.`,
      });
    }
    latest.status = "running";
    const saved = await this.#store.saveRun(latest);
    this.#emit({ type: "orchestrator-run-updated", run: saved });
    return saved;
  }

  async #applyCeoPlan(
    run: OrchestratorRun,
    planned: import("./team-run-planner").PlannedTask[],
    workspacePath: string,
    bots: BotSummary[],
    /** Tasks that stay, in front of the planned ones. */
    fixed: OrchestratorTask[] = [],
  ): Promise<void> {
    const makeCoworker = run.goal ? this.#engineOptions?.makeCoworker : undefined;
    const fresh = new Map<string, BotSummary>();
    if (makeCoworker) {
      run.made ??= [];
      for (const item of planned) {
        const wanted = item.newCoworker;
        if (!wanted || bots.some((bot) => bot.id === item.coworkerId)) continue;
        const known = bots.find((bot) => bot.name.toLowerCase() === wanted.name.toLowerCase());
        if (known) fresh.set(wanted.name, known);
        if (fresh.has(wanted.name) || run.made.length >= MAX_MADE) continue;
        const bot = await makeCoworker({
          ...wanted,
          workspaceId: run.workspaceId === "default" ? null : run.workspaceId,
          model: run.model ?? null,
          reasoningEffort: run.reasoningEffort ?? null,
        });
        fresh.set(wanted.name, bot);
        run.made.push({ botId: bot.id, name: bot.name, answer: null });
      }
    }
    const now = new Date().toISOString();
    const ids = [
      ...fixed.map((task) => task.id),
      ...planned.map(() => `task-${randomUUID().slice(0, 8)}`),
    ];
    const instances: OrchestratorRun["instances"] = [];
    const tasks: OrchestratorTask[] = planned.map((item, index) => {
      const chosen =
        bots.find((bot) => bot.id === item.coworkerId) ?? fresh.get(item.newCoworker?.name ?? "");
      const instance = this.#factory.createInstance(item.role, workspacePath, bots);
      if (chosen) {
        instance.botId = chosen.id;
        instance.botName = chosen.name;
      }
      const id = ids[fixed.length + index] ?? `task-${index}`;
      instance.assignedTaskId = id;
      instances.push(instance);
      return {
        id,
        runId: run.id,
        title: item.title,
        description: item.description,
        role: item.role,
        assignedBotId: instance.botId,
        assignedInstanceId: instance.instanceId,
        dependencies: item.dependsOn.map((number) => ids[number - 1]).filter(Boolean) as string[],
        inputs: {
          objective: run.objective,
          ...(item.needs ? { needs: item.needs } : {}),
          ...(item.ownerYes ? { ownerYes: true } : {}),
        },
        deliverables: [{ name: item.title, summary: item.description.slice(0, 200) }],
        acceptanceCriteria: item.acceptanceCriteria,
        status: "pending",
        attemptCount: 0,
        maxAttempts: 3,
        error: null,
        evidence: [],
        createdAt: now,
        updatedAt: now,
      };
    });
    const kept = new Set(fixed.map((task) => task.assignedInstanceId));
    run.tasks = [...fixed, ...tasks];
    run.instances = [...run.instances.filter((item) => kept.has(item.instanceId)), ...instances];
    await this.#staff(run);
  }

  /**
   * The role map names the starter coworkers (Dev, Tara, ...). When the owner renamed or removed
   * them, each task goes to the team's own member for its role (made once, then reused), so the
   * work is spread over a real team. Without that hook (tests, older wiring) every such task goes
   * to one coworker that exists, preferring the run's workspace.
   */
  async #staff(run: OrchestratorRun): Promise<void> {
    const options = this.#engineOptions;
    const workspaceId = run.workspaceId === "default" ? null : run.workspaceId;
    const bots = options?.port.listBots() ?? [];
    // A coworker counts only in the run's own workspace: another workspace's starter (say
    // Kavya in "Sharma Traders") must not do work for this one.
    const known = new Set(
      bots
        .filter((bot) => workspaceId === null || bot.workspaceId === workspaceId)
        .map((bot) => bot.id),
    );
    const members = new Map<string, BotSummary>();
    for (const instance of run.instances) {
      if (known.has(instance.botId)) continue;
      if (options?.teamMember) {
        const member =
          members.get(instance.role) ??
          (await options.teamMember({
            role: instance.role,
            workspaceId,
            model: run.model ?? null,
            reasoningEffort: run.reasoningEffort ?? null,
          }));
        members.set(instance.role, member);
        instance.botId = member.id;
        instance.botName = member.name;
        continue;
      }
      const fallback =
        bots.find((bot) => workspaceId !== null && bot.workspaceId === workspaceId) ?? bots[0];
      if (!fallback) throw new Error("Add a coworker before starting a team run.");
      instance.botId = fallback.id;
      instance.botName = fallback.name;
    }
    for (const task of run.tasks) {
      const instance = run.instances.find((i) => i.instanceId === task.assignedInstanceId);
      if (instance) task.assignedBotId = instance.botId;
    }
  }

  /**
   * Template plans name starter coworkers by role. The Intelligence Core may hand a task to a
   * coworker with a clearly better record on that kind of work (adaptive mode only); every
   * answer, applied or not, is written down by the Intelligence Core with its reason.
   */
  #routeWithIntelligence(run: OrchestratorRun): void {
    const route = this.#engineOptions?.route;
    if (!route) return;
    const bots = this.#engineOptions?.port.listBots() ?? [];
    for (const task of run.tasks) {
      const instance = run.instances.find((i) => i.instanceId === task.assignedInstanceId);
      if (!instance) continue;
      let pick: ReturnType<NonNullable<OrchestratorEngineOptions["route"]>> = null;
      try {
        pick = route({
          runId: run.id,
          workspaceId: run.workspaceId === "default" ? null : run.workspaceId,
          task,
          defaultBotId: instance.botId,
        });
      } catch {
        continue;
      }
      if (!pick?.applied || pick.botId === instance.botId) continue;
      const bot = bots.find((candidate) => candidate.id === pick?.botId);
      if (!bot) continue;
      instance.botId = bot.id;
      instance.botName = bot.name;
      task.assignedBotId = bot.id;
      task.inputs = { ...task.inputs, routedBy: "intelligence", routing: pick.explanation };
    }
  }

  async pauseRun(runId: string): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    if (!run) return null;
    if (run.status === "completed" || run.status === "failed") return run;
    const engine = await this.#engineFor(run);
    await engine?.pause(runId);
    // Read again: pausing took the coworkers' task messages back and noted that on the tasks.
    const latest = (await this.#store.getRun(runId)) ?? run;
    latest.status = "paused";
    const saved = await this.#store.saveRun(latest);
    this.#emit({ type: "orchestrator-run-updated", run: saved });
    return saved;
  }

  async resumeRun(runId: string, workspacePath = "."): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    if (!run) return null;
    if (run.status === "completed" || run.status === "failed") return run;
    const engine = await this.#engineFor(run);
    if (!engine) return run;
    if (engine.isActive(runId) || run.status === "planning") return run;
    if (run.unplanned) {
      // Going on without an answer is an answer too.
      if (run.question) run.question.answer ??= "";
      return this.#planAgain(run, workspacePath);
    }
    run.status = "running";
    const saved = await this.#store.saveRun(run);
    this.#emit({ type: "orchestrator-run-updated", run: saved });
    await engine.resume(saved, workspacePath);
    return (await this.#store.getRun(runId)) ?? saved;
  }

  async cancelRun(runId: string): Promise<OrchestratorRun | null> {
    const run = await this.#store.getRun(runId);
    if (!run) return null;
    const engine = await this.#engineFor(run);
    await engine?.cancel(runId);
    this.#bus.resetRun(runId);
    const latest = (await this.#store.getRun(runId)) ?? run;
    latest.status = "failed";
    latest.error = "Run cancelled by user.";
    latest.completedAt = new Date().toISOString();
    latest.waitingOn = null;
    // What was under way did not get done; it must not go on saying "in progress" (62).
    for (const task of latest.tasks) {
      if (task.status === "running" || task.status === "repairing") task.status = "pending";
    }
    const saved = await this.#store.saveRun(latest);
    this.#emit({ type: "orchestrator-run-updated", run: saved });
    return saved;
  }

  #setupSingleAgentPlan(
    run: OrchestratorRun,
    workspacePath: string,
    existingBots: BotSummary[],
  ): void {
    const role: OrchestratorSpecialistRole = "code";
    const instance = this.#factory.createInstance(role, workspacePath, existingBots);
    const taskId = `task-${randomUUID().slice(0, 8)}`;

    const task: OrchestratorTask = {
      id: taskId,
      runId: run.id,
      title: "Do the work",
      description: run.objective,
      role,
      assignedBotId: instance.botId,
      assignedInstanceId: instance.instanceId,
      dependencies: [],
      inputs: { objective: run.objective },
      deliverables: [{ name: "Target changes", summary: run.objective }],
      acceptanceCriteria: [
        "Code changes accurately satisfy user objective",
        "Verification checks pass cleanly",
      ],
      status: "pending",
      attemptCount: 0,
      maxAttempts: 3,
      error: null,
      evidence: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    instance.assignedTaskId = taskId;
    run.tasks = [task];
    run.instances = [instance];
  }

  #setupMultiAgentPlan(
    run: OrchestratorRun,
    workspacePath: string,
    existingBots: BotSummary[],
  ): void {
    // Specialist roles: Architect, Implementation (Code/Frontend), QA
    const archInstance = this.#factory.createInstance("architect", workspacePath, existingBots);
    const codeInstance = this.#factory.createInstance("code", workspacePath, existingBots);
    const qaInstance = this.#factory.createInstance("qa", workspacePath, existingBots);

    const t1Id = `task-arch-${randomUUID().slice(0, 6)}`;
    const t2Id = `task-impl-${randomUUID().slice(0, 6)}`;
    const t3Id = `task-qa-${randomUUID().slice(0, 6)}`;

    const task1: OrchestratorTask = {
      id: t1Id,
      runId: run.id,
      title: "Plan the work",
      description: `Work out what is needed and split it into clear parts for: ${run.objective}`,
      role: "architect",
      assignedBotId: archInstance.botId,
      assignedInstanceId: archInstance.instanceId,
      dependencies: [],
      inputs: { objective: run.objective },
      deliverables: [{ name: "Plan", summary: "The parts of the work, in order" }],
      acceptanceCriteria: ["Lists every part of the work", "Says what each part needs first"],
      status: "pending",
      attemptCount: 0,
      maxAttempts: 3,
      error: null,
      evidence: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const task2: OrchestratorTask = {
      id: t2Id,
      runId: run.id,
      title: "Do the work",
      description: `Do the work the plan describes for: ${run.objective}`,
      role: "code",
      assignedBotId: codeInstance.botId,
      assignedInstanceId: codeInstance.instanceId,
      dependencies: [t1Id],
      inputs: { objective: run.objective, specTaskId: t1Id },
      deliverables: [{ name: "The work", summary: "Everything the plan asked for" }],
      acceptanceCriteria: ["Every part of the plan is done", "Files are saved where it says"],
      status: "pending",
      attemptCount: 0,
      maxAttempts: 3,
      error: null,
      evidence: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const task3: OrchestratorTask = {
      id: t3Id,
      runId: run.id,
      title: "Check the result",
      description: `Check the finished work against the goal and say plainly what is missing or wrong: ${run.objective}`,
      role: "qa",
      assignedBotId: qaInstance.botId,
      assignedInstanceId: qaInstance.instanceId,
      dependencies: [t2Id],
      inputs: { targetTaskId: t2Id },
      deliverables: [{ name: "Check report", summary: "What was checked and what was found" }],
      acceptanceCriteria: ["Every part of the goal is checked", "Problems are listed with where"],
      status: "pending",
      attemptCount: 0,
      maxAttempts: 3,
      error: null,
      evidence: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    archInstance.assignedTaskId = t1Id;
    codeInstance.assignedTaskId = t2Id;
    qaInstance.assignedTaskId = t3Id;

    run.tasks = [task1, task2, task3];
    run.instances = [archInstance, codeInstance, qaInstance];
  }

  #emit(event: AgentEvent): void {
    for (const listener of this.#eventListeners) {
      try {
        listener(event);
      } catch (err) {
        console.error("Error in orchestrator event listener:", err);
      }
    }
  }
}
