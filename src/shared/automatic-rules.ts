import type { PermissionCategory } from "./ipc";

/**
 * Automatic rules (A11 G4): "When this happens, then do that", for people who do not code. The
 * app itself keeps them, so a coworker cannot forget or talk its way around one.
 */

/** Kinds of action a rule can stand in front of, in the owner's words. */
export const RULE_ACTIONS = {
  send: ["external_messages"],
  post: ["publication"],
  pay: ["payments"],
  submit: ["official_forms", "business_actions", "account_settings"],
  delete: ["file_delete"],
  command: ["shell"],
} as const satisfies Record<string, readonly PermissionCategory[]>;
export type RuleAction = keyof typeof RULE_ACTIONS;

export type RuleWhen =
  | { kind: "before"; action: RuleAction }
  | { kind: "file-saved"; folder: string }
  | { kind: "task-ended"; result: "any" | "done" | "failed" }
  | { kind: "approval-asked" }
  | { kind: "ai-switched" };

export type RuleThen =
  | { kind: "ask" }
  | { kind: "block" }
  /** Words for the coworker. Before an action: it reads them once, then may go on. */
  | { kind: "tell"; text: string }
  | { kind: "routine"; id: string }
  | { kind: "workflow"; id: string }
  | { kind: "notify" }
  /** Code: runs only while `approved` is exactly this command. */
  | { kind: "check"; command: string; approved: string | null };

export interface AutomaticRule {
  id: string;
  name: string;
  workspaceId: string;
  /** null: every coworker of the workspace. */
  botId: string | null;
  when: RuleWhen;
  act: RuleThen;
  enabled: boolean;
  /** Last time it did something, and what came of it. */
  lastAt?: string | null;
  lastNote?: "ok" | "stopped" | "failed" | null;
}

export const RULE_THENS: Record<RuleWhen["kind"], ReadonlyArray<RuleThen["kind"]>> = {
  before: ["ask", "block", "tell", "check"],
  "file-saved": ["tell", "routine", "workflow", "notify", "check"],
  "task-ended": ["tell", "routine", "workflow", "notify", "check"],
  "approval-asked": ["notify", "routine", "workflow"],
  "ai-switched": ["notify", "tell", "routine", "workflow"],
};

export const MAX_RULES = 100;

const str = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() && value.length <= max ? value.trim() : null;

function readWhen(raw: unknown): RuleWhen | null {
  const when = (raw ?? {}) as Record<string, unknown>;
  switch (when.kind) {
    case "before":
      return Object.hasOwn(RULE_ACTIONS, String(when.action))
        ? { kind: "before", action: when.action as RuleAction }
        : null;
    case "file-saved": {
      const folder = str(when.folder, 500);
      return folder ? { kind: "file-saved", folder } : null;
    }
    case "task-ended":
      return when.result === "any" || when.result === "done" || when.result === "failed"
        ? { kind: "task-ended", result: when.result }
        : null;
    case "approval-asked":
    case "ai-switched":
      return { kind: when.kind };
    default:
      return null;
  }
}

function readThen(raw: unknown): RuleThen | null {
  const then = (raw ?? {}) as Record<string, unknown>;
  switch (then.kind) {
    case "ask":
    case "block":
    case "notify":
      return { kind: then.kind };
    case "tell": {
      const text = str(then.text, 2_000);
      return text ? { kind: "tell", text } : null;
    }
    case "routine":
    case "workflow": {
      const id = str(then.id, 200);
      return id ? { kind: then.kind, id } : null;
    }
    case "check": {
      const command = str(then.command, 1_000);
      if (!command) return null;
      return { kind: "check", command, approved: then.approved === command ? command : null };
    }
    default:
      return null;
  }
}

/** A rule read field by field from the window, a file on disk or a Pack; null if it is not one. */
export function readRule(raw: unknown): AutomaticRule | null {
  const rule = (raw ?? {}) as Record<string, unknown>;
  const id = str(rule.id, 100);
  const name = str(rule.name, 120);
  const workspaceId = str(rule.workspaceId, 100);
  const when = readWhen(rule.when);
  const act = readThen(rule.act);
  if (!id || !name || !workspaceId || !when || !act) return null;
  if (!RULE_THENS[when.kind].includes(act.kind)) return null;
  const waits = act.kind === "check" && act.approved === null;
  return {
    id,
    name,
    workspaceId,
    botId: str(rule.botId, 100),
    when,
    act,
    enabled: rule.enabled === true && !waits,
    lastAt: str(rule.lastAt, 40),
    lastNote:
      rule.lastNote === "ok" || rule.lastNote === "stopped" || rule.lastNote === "failed"
        ? rule.lastNote
        : null,
  };
}
