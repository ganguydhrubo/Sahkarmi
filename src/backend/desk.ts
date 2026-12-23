import type { TaintSource } from "./taint-guard";

/**
 * One tool for what the app itself does for a coworker ("desk"). The tool list of an open chat is
 * fixed by its shape, so new abilities are new action names here, never new tools: no stored chat
 * has to start again.
 */
export interface DeskCall {
  botId: string;
  workspaceId: string;
  turnId: string | null;
}

export interface DeskAnswer {
  text: string;
  /** The answer holds words from outside; the rest of this turn is treated so. */
  taint?: TaintSource;
}

export interface DeskGroup {
  /** One line for each action: name, input, what it does. */
  help: string[];
  actions: Record<
    string,
    (call: DeskCall, input: Record<string, unknown>) => Promise<DeskAnswer | string>
  >;
  /** False hides the group from this coworker. */
  open?: (call: Pick<DeskCall, "botId" | "workspaceId">) => boolean;
  /** True when a task is about it: its help is then put beside the task. */
  about?: (task: string) => boolean;
}

export class Desk {
  readonly #groups: DeskGroup[] = [];

  add(group: DeskGroup): void {
    this.#groups.push(group);
  }

  #open(call: Pick<DeskCall, "botId" | "workspaceId">): DeskGroup[] {
    return this.#groups.filter((group) => group.open?.(call) !== false);
  }

  async call(call: DeskCall, action: unknown, input: unknown): Promise<DeskAnswer> {
    const open = this.#open(call);
    const name = typeof action === "string" ? action.trim() : "";
    const group = open.find((item) => Object.hasOwn(item.actions, name));
    if (!group) {
      const help = open.flatMap((item) => item.help);
      const list = help.length ? help.join("\n") : "Nothing is switched on for you here.";
      if (name === "help" || name === "") return { text: list };
      throw new Error(`There is no action "${name.slice(0, 60)}". What you can use:\n${list}`);
    }
    const answer = await group.actions[name](call, readInput(input));
    return typeof answer === "string" ? { text: answer } : answer;
  }

  /** Help for the groups a task is about, to stand beside the task. */
  hints(call: Pick<DeskCall, "botId" | "workspaceId">, task: string): string[] {
    const lines = this.#open(call)
      .filter((group) => group.about?.(task))
      .flatMap((group) => group.help);
    return lines.length ? ["[Sahkarmi] You can use the desk tool for this:", ...lines] : [];
  }
}

/** The input is JSON text; an object is taken as well. */
function readInput(input: unknown): Record<string, unknown> {
  let value = input;
  if (typeof value === "string" && value.trim()) {
    try {
      value = JSON.parse(value);
    } catch {
      throw new Error("The input is not valid JSON.");
    }
  }
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
