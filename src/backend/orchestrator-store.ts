import { randomUUID } from "node:crypto";
import {
  appendFile,
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  unlink,
  writeFile,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import type { ArchivedGoal } from "../shared/goal";
import type {
  AgentCollaborationMessage,
  AgentExecutionInstance,
  OrchestratorRun,
  OrchestratorTask,
} from "../shared/ipc";

interface StoredOrchestratorState {
  version: 1;
  runs: OrchestratorRun[];
}

/** Runs kept at hand; older ones move to the archive (their checkpoints are dropped). */
export const MAX_STORED_RUNS = 50;
const RUN_ID = /^[A-Za-z0-9_-]{1,80}$/;

export class OrchestratorStore {
  readonly #statePath: string;
  #state: StoredOrchestratorState = { version: 1, runs: [] };
  #writeQueue: Promise<void> = Promise.resolve();
  #onRunsDropped: ((runIds: string[]) => void) | null = null;

  constructor(userDataRoot: string) {
    this.#statePath = join(userDataRoot, "orchestrator-state.json");
  }

  async initialize(): Promise<void> {
    await mkdir(dirname(this.#statePath), { recursive: true });
    try {
      const content = await readFile(this.#statePath, "utf8");
      const parsed = JSON.parse(content) as StoredOrchestratorState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.runs)) {
        this.#state = parsed;
      }
    } catch {
      await this.#persist();
    }
    // A run that was going when the app closed is paused, not lost: Resume continues it.
    let changed = false;
    for (const run of this.#state.runs) {
      if (run.status === "running" || run.status === "planning") {
        run.status = "paused";
        changed = true;
      }
    }
    if (changed) await this.#persist();
  }

  /** Folder for per-run checkpoint files, beside the state file. */
  get checkpointDir(): string {
    return join(dirname(this.#statePath), "orchestrator");
  }

  async getRuns(): Promise<OrchestratorRun[]> {
    return [...this.#state.runs].sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    );
  }

  async getRun(runId: string): Promise<OrchestratorRun | null> {
    const run = this.#state.runs.find((r) => r.id === runId);
    if (run) return JSON.parse(JSON.stringify(run));
    if (!RUN_ID.test(runId)) return null;
    try {
      return JSON.parse(await readFile(join(this.#archiveDir, `${runId}.json`), "utf8"));
    } catch {
      return null;
    }
  }

  get #archiveDir(): string {
    return join(dirname(this.#statePath), "orchestrator", "archive");
  }

  /** One file per old run, and one line for it in the list. Written before the run leaves. */
  async #archive(runs: OrchestratorRun[]): Promise<void> {
    await mkdir(this.#archiveDir, { recursive: true });
    for (const run of runs) {
      if (!RUN_ID.test(run.id)) continue;
      await writeFile(join(this.#archiveDir, `${run.id}.json`), JSON.stringify(run), "utf8");
      const { id, workspaceId, objective, status, startedAt, completedAt } = run;
      const entry: ArchivedGoal = {
        id,
        workspaceId,
        objective: objective.slice(0, 300),
        status,
        startedAt,
        completedAt,
        targetId: run.targetId ?? null,
      };
      await appendFile(join(this.#archiveDir, "list.jsonl"), `${JSON.stringify(entry)}\n`, "utf8");
    }
  }

  /** The archived runs, newest first. A damaged line is left out. */
  async archived(): Promise<ArchivedGoal[]> {
    const text = await readFile(join(this.#archiveDir, "list.jsonl"), "utf8").catch(() => "");
    const byId = new Map<string, ArchivedGoal>();
    for (const line of text.split("\n")) {
      try {
        const entry = JSON.parse(line) as ArchivedGoal;
        if (typeof entry.id === "string") byId.set(entry.id, entry);
      } catch {
        // An empty or half written line.
      }
    }
    return [...byId.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  async saveRun(run: OrchestratorRun): Promise<OrchestratorRun> {
    const copy = JSON.parse(JSON.stringify(run)) as OrchestratorRun;
    const index = this.#state.runs.findIndex((r) => r.id === run.id);
    if (index >= 0) {
      this.#state.runs[index] = copy;
    } else {
      this.#state.runs.unshift(copy);
    }
    if (this.#state.runs.length > MAX_STORED_RUNS) {
      const old = this.#state.runs.slice(MAX_STORED_RUNS);
      const dropped = old.map((r) => r.id);
      await this.#archive(old);
      this.#state.runs = this.#state.runs.filter((r) => !dropped.includes(r.id));
      await this.#persist();
      await this.#dropCheckpointFiles(dropped);
      this.#onRunsDropped?.(dropped);
      return copy;
    }
    await this.#persist();
    return copy;
  }

  /** The checkpoint store hears which runs were dropped (null stops it listening). */
  onRunsDropped(handler: ((runIds: string[]) => void) | null): void {
    this.#onRunsDropped = handler;
  }

  /** Older per-run JSON checkpoint files of dropped runs; only run-shaped ids. */
  async #dropCheckpointFiles(runIds: string[]): Promise<void> {
    for (const runId of runIds) {
      if (!RUN_ID.test(runId)) continue;
      await rm(join(this.checkpointDir, `${runId}.checkpoints.json`), { force: true }).catch(
        () => undefined,
      );
    }
  }

  async updateTask(runId: string, task: OrchestratorTask): Promise<OrchestratorRun | null> {
    const run = this.#state.runs.find((r) => r.id === runId);
    if (!run) return null;
    const taskIndex = run.tasks.findIndex((t) => t.id === task.id);
    if (taskIndex >= 0) {
      run.tasks[taskIndex] = { ...task, updatedAt: new Date().toISOString() };
    } else {
      run.tasks.push({ ...task, updatedAt: new Date().toISOString() });
    }
    await this.#persist();
    return JSON.parse(JSON.stringify(run));
  }

  async addMessage(message: AgentCollaborationMessage): Promise<OrchestratorRun | null> {
    const run = this.#state.runs.find((r) => r.id === message.runId);
    if (!run) return null;
    run.messages.push(message);
    await this.#persist();
    return JSON.parse(JSON.stringify(run));
  }

  async updateInstance(
    runId: string,
    instance: AgentExecutionInstance,
  ): Promise<OrchestratorRun | null> {
    const run = this.#state.runs.find((r) => r.id === runId);
    if (!run) return null;
    const instIndex = run.instances.findIndex((i) => i.instanceId === instance.instanceId);
    if (instIndex >= 0) {
      run.instances[instIndex] = instance;
    } else {
      run.instances.push(instance);
    }
    await this.#persist();
    return JSON.parse(JSON.stringify(run));
  }

  /** Resolves once every save so far is on disk (shutdown, tests). */
  async flush(): Promise<void> {
    await this.#writeQueue.catch(() => undefined);
  }

  async #persist(): Promise<void> {
    this.#writeQueue = this.#writeQueue
      .catch(() => {})
      .then(async () => {
        const tempPath = `${this.#statePath}.${process.pid}.${randomUUID()}.tmp`;
        const serialized = JSON.stringify(this.#state, null, 2);
        await writeFile(tempPath, serialized, { encoding: "utf8" });
        await this.#safeRename(tempPath, this.#statePath);
      });
    await this.#writeQueue;
  }

  async #safeRename(source: string, destination: string): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await rename(source, destination);
        return;
      } catch {
        if (attempt === 4) {
          await copyFile(source, destination);
          await unlink(source).catch(() => {});
          return;
        }
        await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
      }
    }
  }
}
