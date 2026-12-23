import { join } from "node:path";
import {
  type AutomaticRule,
  MAX_RULES,
  RULE_ACTIONS,
  type RuleWhen,
  readRule,
} from "../shared/automatic-rules";
import type { AgentEvent, PermissionCategory } from "../shared/ipc";
import type { StopWatching, WatchFolder } from "./folder-watch";
import { JsonFile } from "./json-file";
import type { CheckResult } from "./rule-check";

/** One rule never starts more than this many times in an hour, so two rules cannot chase. */
const MAX_PER_HOUR = 20;
/** An "allow once" that is not used by then is over. */
const ALLOWED_ONCE_MS = 15 * 60_000;

export interface RuleHost {
  workspaceOf: (botId: string) => string | null;
  workFolderOf: (botId: string) => string | null;
  /** The coworker that answers for a rule set on the whole workspace. */
  leadOf: (workspaceId: string) => string | null;
  tell: (botId: string, text: string) => Promise<void>;
  runRoutine: (id: string) => Promise<void>;
  runWorkflow: (id: string) => Promise<void>;
  notify: (rule: AutomaticRule, detail: string | null) => void;
  check: (command: string, cwd: string, file: string | null) => Promise<CheckResult>;
  watch: WatchFolder;
  /** A rule stopped a step: the chat says which rule and what, with a way on (A19 point 6). */
  stopped?: (rule: AutomaticRule, botId: string) => void;
  log?: (message: string) => void;
}

export type RuleAnswer = { kind: "ask" | "refuse"; reason: string };

export class AutomaticRules {
  readonly #file: JsonFile<AutomaticRule[]>;
  readonly #host: RuleHost;
  #rules: AutomaticRule[] = [];
  readonly #watching = new Map<string, { folder: string; stop: StopWatching }>();
  readonly #starts = new Map<string, number[]>();
  /** "Tell" rules a coworker has already read before this kind of action, by turn. */
  readonly #read = new Map<string, Set<string>>();
  /** Coworkers whose next task was started by a rule: its end starts no rule. */
  readonly #ownTasks = new Map<string, number>();
  #approvals: Set<string> | null = null;
  /** "Allow once" of the owner: one step of one coworker that this rule lets through. */
  readonly #allowed = new Map<string, number>();
  /** Stops already said in the chat, by coworker, turn and rule. */
  readonly #said = new Set<string>();

  constructor(userData: string, host: RuleHost) {
    this.#file = new JsonFile(join(userData, "automatic-rules.json"), { recoverCorrupt: true });
    this.#host = host;
  }

  async initialize(): Promise<void> {
    const stored = await this.#file.read(
      () => [],
      (value): value is AutomaticRule[] => Array.isArray(value),
    );
    this.#rules = stored.flatMap((raw) => readRule(raw) ?? []).slice(0, MAX_RULES);
    this.#watch();
  }

  list(workspaceId?: string): AutomaticRule[] {
    return this.#rules
      .filter((rule) => !workspaceId || rule.workspaceId === workspaceId)
      .map((rule) => structuredClone(rule));
  }

  async save(raw: unknown): Promise<AutomaticRule[]> {
    const rule = readRule(raw);
    if (!rule) throw new Error("That rule is not complete.");
    const at = this.#rules.findIndex((item) => item.id === rule.id);
    if (at < 0 && this.#rules.length >= MAX_RULES) {
      throw new Error(`There can be at most ${MAX_RULES} rules.`);
    }
    if (at < 0) this.#rules.push(rule);
    else
      this.#rules[at] = {
        ...rule,
        lastAt: this.#rules[at].lastAt,
        lastNote: this.#rules[at].lastNote,
      };
    await this.#store();
    return this.list(rule.workspaceId);
  }

  async remove(id: string): Promise<void> {
    this.#rules = this.#rules.filter((rule) => rule.id !== id);
    await this.#store();
  }

  dispose(): void {
    for (const { stop } of this.#watching.values()) stop();
    this.#watching.clear();
  }

  /** Before one action of a coworker. Null: no rule stands in front of it. */
  async before(input: {
    botId: string;
    turnId: string;
    category: PermissionCategory;
    paths?: readonly string[];
    /** Only the question to the owner, not the step itself: an "allow once" is not used up. */
    question?: boolean;
  }): Promise<RuleAnswer | null> {
    let ask: RuleAnswer | null = null;
    for (const rule of this.#matching(input.botId, "before")) {
      if (rule.when.kind !== "before") continue;
      const categories: readonly PermissionCategory[] = RULE_ACTIONS[rule.when.action];
      if (!categories.includes(input.category)) continue;
      const by = `The owner's rule "${rule.name}"`;
      const once = `${rule.id}\n${input.botId}`;
      if ((this.#allowed.get(once) ?? 0) > Date.now()) {
        if (!input.question) this.#allowed.delete(once);
        continue;
      }
      if (rule.act.kind === "block") {
        this.#note(rule, "stopped");
        this.#sayStopped(rule, input);
        return {
          kind: "refuse",
          reason: `${by} does not allow this. Do not try another way. The owner sees this in the chat and can allow it once; finish what you can without it.`,
        };
      }
      if (rule.act.kind === "tell") {
        const key = `${input.botId}\n${input.turnId}`;
        const read = this.#read.get(key) ?? new Set<string>();
        if (read.has(rule.id)) continue;
        read.add(rule.id);
        this.#read.delete(key);
        this.#read.set(key, read);
        const oldest = this.#read.keys().next().value;
        if (this.#read.size > 100 && oldest !== undefined) this.#read.delete(oldest);
        this.#note(rule, "ok");
        return {
          kind: "refuse",
          reason: `${by} comes first: ${rule.act.text}\nDo that now, then do the same step again.`,
        };
      }
      if (rule.act.kind === "check") {
        const result = await this.#check(rule, input.botId, input.paths?.[0] ?? null);
        if (!result.ok) {
          this.#sayStopped(rule, input);
          return {
            kind: "refuse",
            reason: `${by} checked this and it did not pass:\n${result.output || "(no words)"}`,
          };
        }
      }
      if (rule.act.kind === "ask") {
        this.#note(rule, "ok");
        ask = { kind: "ask", reason: `Your rule "${rule.name}" asks you first.` };
      }
    }
    return ask;
  }

  #sayStopped(rule: AutomaticRule, input: { botId: string; turnId: string }): void {
    const key = `${input.botId}\n${input.turnId}\n${rule.id}`;
    if (this.#said.has(key)) return;
    if (this.#said.size > 200) this.#said.clear();
    this.#said.add(key);
    this.#host.stopped?.(structuredClone(rule), input.botId);
  }

  /** The owner's answer to a stop, given by a click in the chat. */
  async answerStop(id: string, botId: string, answer: "once" | "off"): Promise<void> {
    const rule = this.#rules.find((item) => item.id === id);
    if (!rule) return;
    if (answer === "off") {
      rule.enabled = false;
      await this.#store();
    } else this.#allowed.set(`${id}\n${botId}`, Date.now() + ALLOWED_ONCE_MS);
    this.#said.clear();
    const how = answer === "off" ? "turned this rule off" : "allows it this one time";
    await this.#tell(rule, botId, [
      `The owner ${how}. Do the one step it stopped now, then finish the task.`,
    ]);
  }

  handleEvent(event: AgentEvent): void {
    if (event.type === "turn-completed") {
      this.#read.delete(`${event.botId}\n${event.turnId}`);
      const mine = this.#ownTasks.get(event.botId) ?? 0;
      if (mine > 0) {
        if (mine === 1) this.#ownTasks.delete(event.botId);
        else this.#ownTasks.set(event.botId, mine - 1);
        return;
      }
      if (event.quiet || event.status === "interrupted") return;
      const done = event.status === "completed";
      this.#start(
        event.botId,
        "task-ended",
        null,
        (when) =>
          when.kind === "task-ended" &&
          (when.result === "any" || (when.result === "done") === done),
      );
    } else if (event.type === "notice" && event.switched) {
      this.#start(event.botId, "ai-switched", `${event.switched.from} → ${event.switched.to}`);
    } else if (event.type === "approvals-changed") {
      const pending = event.approvals.filter((item) => item.status === "pending");
      const known = this.#approvals;
      this.#approvals = new Set(pending.map((item) => item.id));
      // The first list after the start holds old questions, not new ones.
      if (!known) return;
      for (const item of pending) {
        if (!known.has(item.id)) this.#start(item.botId, "approval-asked", item.title);
      }
    }
  }

  #matching(botId: string, kind: RuleWhen["kind"]): AutomaticRule[] {
    const workspaceId = this.#host.workspaceOf(botId);
    return this.#rules.filter(
      (rule) =>
        rule.enabled &&
        rule.when.kind === kind &&
        rule.workspaceId === workspaceId &&
        (rule.botId === null || rule.botId === botId),
    );
  }

  #start(
    botId: string,
    kind: RuleWhen["kind"],
    detail: string | null,
    fits: (when: RuleWhen) => boolean = () => true,
  ): void {
    for (const rule of this.#matching(botId, kind)) {
      if (fits(rule.when)) void this.#act(rule, botId, detail, null);
    }
  }

  async #act(
    rule: AutomaticRule,
    botId: string,
    detail: string | null,
    file: string | null,
  ): Promise<void> {
    const now = Date.now();
    const starts = (this.#starts.get(rule.id) ?? []).filter((at) => now - at < 3_600_000);
    if (starts.length >= MAX_PER_HOUR) return;
    this.#starts.set(rule.id, [...starts, now]);
    try {
      switch (rule.act.kind) {
        case "notify":
          this.#host.notify(rule, detail);
          break;
        case "routine":
          await this.#host.runRoutine(rule.act.id);
          break;
        case "workflow":
          await this.#host.runWorkflow(rule.act.id);
          break;
        case "tell":
          await this.#tell(rule, botId, [rule.act.text, file ? `File: ${file}` : null]);
          break;
        case "check": {
          const result = await this.#check(rule, botId, file);
          if (result.ok) return;
          await this.#tell(rule, botId, [
            "The owner's check did not pass. Look at what it says and put it right:",
            file ? `File: ${file}` : null,
            result.output || "(no words)",
          ]);
          return;
        }
        default:
          return;
      }
      this.#note(rule, "ok");
    } catch (error) {
      this.#note(rule, "failed");
      this.#host.log?.(`automatic rule ${rule.id} failed: ${String(error)}`);
    }
  }

  async #tell(rule: AutomaticRule, botId: string, lines: Array<string | null>): Promise<void> {
    this.#ownTasks.set(botId, (this.#ownTasks.get(botId) ?? 0) + 1);
    try {
      const text = lines.filter(Boolean).join("\n");
      await this.#host.tell(botId, `[Automatic rule "${rule.name.replaceAll('"', "'")}"]\n${text}`);
    } catch (error) {
      const left = (this.#ownTasks.get(botId) ?? 1) - 1;
      if (left > 0) this.#ownTasks.set(botId, left);
      else this.#ownTasks.delete(botId);
      throw error;
    }
  }

  async #check(rule: AutomaticRule, botId: string, file: string | null): Promise<CheckResult> {
    if (rule.act.kind !== "check" || rule.act.approved !== rule.act.command) {
      return { ok: false, output: "The owner has not approved this command." };
    }
    const folder = this.#host.workFolderOf(botId);
    if (!folder) return { ok: false, output: "This coworker has no work folder." };
    const result = await this.#host.check(rule.act.command, folder, file);
    this.#note(rule, result.ok ? "ok" : "stopped");
    return result;
  }

  #note(rule: AutomaticRule, note: "ok" | "stopped" | "failed"): void {
    const stored = this.#rules.find((item) => item.id === rule.id);
    if (!stored) return;
    stored.lastAt = new Date().toISOString();
    stored.lastNote = note;
    void this.#file.write(this.#rules).catch(() => undefined);
  }

  async #store(): Promise<void> {
    this.#watch();
    await this.#file.write(this.#rules);
  }

  /** Watches exactly the folders of the rules that are on. */
  #watch(): void {
    const wanted = new Map<string, string>();
    for (const rule of this.#rules) {
      if (rule.enabled && rule.when.kind === "file-saved") wanted.set(rule.id, rule.when.folder);
    }
    for (const [id, entry] of this.#watching) {
      if (wanted.get(id) === entry.folder) continue;
      entry.stop();
      this.#watching.delete(id);
    }
    for (const [id, folder] of wanted) {
      if (this.#watching.has(id)) continue;
      const stop = this.#host.watch(folder, (files) => {
        const rule = this.#rules.find((item) => item.id === id);
        const botId = rule && (rule.botId ?? this.#host.leadOf(rule.workspaceId));
        if (rule?.enabled && botId && files[0]) void this.#act(rule, botId, files[0], files[0]);
      });
      this.#watching.set(id, { folder, stop });
    }
  }
}
