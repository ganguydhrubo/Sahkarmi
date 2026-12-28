import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  type AddPermissionGrantInput,
  type DesktopEngine,
  type HandsOnHelperState,
  PERMISSION_CATEGORIES,
  type PermissionAuditEntry,
  type PermissionCategory,
  type PermissionGrant,
  type PermissionLevel,
  type PermissionPolicyState,
  PROTECTIONS,
  SENSITIVE_PERMISSION_CATEGORIES,
} from "../shared/ipc";
import { JsonFile } from "./json-file";
import {
  allowedLevels,
  DEFAULT_PERMISSION_LEVELS,
  decide,
  MAX_DETAIL_CHARS,
  type PermissionDecision,
  type PermissionRequest,
  redact,
  redactDetail,
  sanitizeLevels,
} from "./permission-policy";
import { isRecord } from "./protocol";

interface PolicyFileState {
  askStyle?: "least" | "balanced" | "every";
  protections?: unknown;
  version: 1;
  levels: Record<string, string>;
  grants: PermissionGrant[];
  /** "Allow" answers per coworker and kind of step ("botId|category"), for "Always allow". */
  allowCounts?: Record<string, number>;
  autoMode?: boolean;
  askLess?: boolean;
  desktopEngine?: string;
}

interface AuditFileState {
  version: 1;
  entries: PermissionAuditEntry[];
}

const MAX_AUDIT_ENTRIES = 1_000;
/** Automatic decisions are many and cheap: their own ring, written at most every few seconds. */
const MAX_AUTO_AUDIT_ENTRIES = 1_000;
const AUTO_AUDIT_FLUSH_MS = 5_000;
const MAX_GRANT_HOURS = 24 * 7;
/** "Always allow" is offered after this many "Allow" answers. */
const ALWAYS_AFTER = 3;
/** An "always" grant has no real end; Settings shows it with its Remove button. */
const ALWAYS_YEARS = 20;
/** Never "always": money, messages, posting, deleting, accounts, forms, installing, commands. */
export const NEVER_ALWAYS: readonly PermissionCategory[] = [
  ...SENSITIVE_PERMISSION_CATEGORIES,
  "file_delete",
  "app_updates",
  "shell",
];

function sanitizeCounts(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  const out: Record<string, number> = {};
  for (const [key, count] of Object.entries(value as Record<string, unknown>)) {
    if (typeof count === "number" && Number.isFinite(count) && key.includes("|")) {
      out[key] = Math.max(0, Math.min(1_000, Math.floor(count)));
    }
  }
  return out;
}

/**
 * Asks the owner and resolves with their decision. Implemented by AgentService through the
 * approvals inbox; rejects or resolves false on timeout.
 */
export type PermissionAsker = (
  request: PermissionRequest,
  decision: PermissionDecision,
) => Promise<"approved" | "rejected" | "timed-out" | "deferred">;

/**
 * Said to a coworker whose runtime cannot wait for the owner: the request stays in the inbox and
 * the coworker hears the decision later.
 */
export const DEFERRED_APPROVAL_REASON =
  "Waiting for the owner's approval. Do not retry now: end your turn. You will get a message when the owner decides; if they approve, repeat exactly the same action and it will go through without asking again.";

export interface AuthorizeResult {
  allowed: boolean;
  reason: string;
}

/**
 * The single place every adapter asks "may this coworker do this?". Settings are persisted in
 * permissions.json; every decision that was not plain "allowed automatically" is written to a
 * capped, redacted audit log (permission-audit.json). Automatic decisions go to a separate ring
 * (permission-audit-auto.json) so a busy coworker's reads never push out the owner's answers.
 */
export class PermissionService {
  readonly #policyPath: string;
  readonly #policyFile: JsonFile<PolicyFileState>;
  readonly #auditFile: JsonFile<AuditFileState>;
  readonly #autoAuditFile: JsonFile<AuditFileState>;
  #autoAudit: PermissionAuditEntry[] = [];
  #autoFlushTimer: ReturnType<typeof setTimeout> | null = null;
  #policy: PermissionPolicyState = {
    levels: { ...DEFAULT_PERMISSION_LEVELS },
    grants: [],
    autoMode: false,
  };
  #audit: PermissionAuditEntry[] = [];
  #asker: PermissionAsker | null = null;
  #handsOnAvailable = false;
  /** "Allow" answers per "botId|category", for the "Always allow" offer. */
  #allowCounts: Record<string, number> = {};
  #handsOnHelper: HandsOnHelperState | undefined;
  readonly #now: () => Date;

  constructor(userDataPath: string, now: () => Date = () => new Date()) {
    this.#policyPath = join(userDataPath, "permissions.json");
    this.#policyFile = new JsonFile(this.#policyPath, {
      recoverCorrupt: true,
    });
    this.#auditFile = new JsonFile(join(userDataPath, "permission-audit.json"), {
      recoverCorrupt: true,
    });
    this.#autoAuditFile = new JsonFile(join(userDataPath, "permission-audit-auto.json"), {
      recoverCorrupt: true,
    });
    this.#now = now;
  }

  #fresh = false;
  /** True when no permissions file existed: a new install (the app then starts it on Least). */
  get isFresh(): boolean {
    return this.#fresh;
  }

  async initialize(): Promise<void> {
    // A damaged file is not a new install: Least would then come by itself.
    const existed = existsSync(this.#policyPath);
    let recovered = false;
    const stored = await this.#policyFile.read(() => {
      this.#fresh = !existed;
      recovered = existed;
      return { version: 1, levels: { ...DEFAULT_PERMISSION_LEVELS }, grants: [] };
    }, isPolicyFileState);
    this.#policy = {
      levels: sanitizeLevels(stored.levels),
      grants: stored.grants.filter((grant) => PERMISSION_CATEGORIES.includes(grant.category)),
      autoMode: stored.autoMode === true,
      askLess: stored.askLess === true,
      // Absent (every 0.42 file): Balanced, so people keep the settings they chose (A11 G2).
      askStyle:
        stored.askStyle === "least" || stored.askStyle === "every" ? stored.askStyle : "balanced",
      protections: PROTECTIONS.filter(
        (one) => Array.isArray(stored.protections) && stored.protections.includes(one),
      ),
      desktopEngine: stored.desktopEngine === "handson" ? "handson" : "standard",
    };
    this.#allowCounts = sanitizeCounts(stored.allowCounts);
    this.#pruneGrants();
    // Kept at once, so the next start does not find "no file" either.
    if (recovered) await this.#persistPolicy().catch(() => undefined);
    const audit = await this.#auditFile.read(() => ({ version: 1, entries: [] }), isAuditFileState);
    this.#audit = audit.entries.slice(0, MAX_AUDIT_ENTRIES);
    // A damaged automatic log is not worth failing start-up for: it starts again empty.
    const autoAudit = await this.#autoAuditFile
      .read(() => ({ version: 1, entries: [] }), isAuditFileState)
      .catch(() => ({ version: 1 as const, entries: [] }));
    this.#autoAudit = autoAudit.entries.slice(0, MAX_AUTO_AUDIT_ENTRIES);
  }

  setAsker(asker: PermissionAsker): void {
    this.#asker = asker;
  }

  get(): PermissionPolicyState {
    this.#pruneGrants();
    return {
      levels: { ...this.#policy.levels },
      grants: this.#policy.grants.map((grant) => ({ ...grant })),
      autoMode: this.#policy.autoMode,
      askLess: this.#policy.askLess === true,
      askStyle: this.#policy.askStyle ?? "balanced",
      protections: [...(this.#policy.protections ?? [])],
      desktopEngine: this.#policy.desktopEngine ?? "standard",
      handsOnAvailable: this.#handsOnAvailable,
      ...(this.#handsOnHelper ? { handsOnHelper: { ...this.#handsOnHelper } } : {}),
    };
  }

  /** "Ask me less" on the Approvals screen: everyday steps on this computer stop asking. */
  async setAskLess(enabled: boolean): Promise<PermissionPolicyState> {
    this.#policy.askLess = enabled;
    await this.#persistPolicy();
    return this.get();
  }

  /** Main tells whether this copy carries the Hands-on helper (Settings offers the choice then). */
  setHandsOnAvailable(available: boolean): void {
    this.#handsOnAvailable = available;
  }

  /** Main reports the helper's download state; installed means the engine can be picked. */
  setHandsOnHelper(helper: HandsOnHelperState): void {
    this.#handsOnHelper = helper;
    this.#handsOnAvailable = helper.installed;
  }

  /** Settings › Permissions: Standard or Sahkarmi Hands-on moves the mouse (Windows). */
  async setDesktopEngine(engine: DesktopEngine): Promise<PermissionPolicyState> {
    if (engine !== "standard" && engine !== "handson") throw new Error("Unknown desktop engine.");
    this.#policy.desktopEngine = engine;
    await this.#persistPolicy();
    return this.get();
  }

  /** A11 G2: "How much should coworkers ask?" */
  async setAskStyle(style: unknown): Promise<PermissionPolicyState> {
    this.#policy.askStyle =
      style === "least" || style === "every" || style === "balanced" ? style : "balanced";
    await this.#persistPolicy();
    return this.get();
  }

  /** One of the switches under "More protection (optional)". */
  async setProtection(which: unknown, enabled: boolean): Promise<PermissionPolicyState> {
    const one = PROTECTIONS.find((item) => item === which);
    if (!one) throw new Error("Unknown protection.");
    const on = new Set(this.#policy.protections ?? []);
    if (enabled) on.add(one);
    else on.delete(one);
    this.#policy.protections = PROTECTIONS.filter((item) => on.has(item));
    await this.#persistPolicy();
    return this.get();
  }

  async setAutoMode(enabled: boolean): Promise<PermissionPolicyState> {
    this.#policy.autoMode = enabled;
    await this.#persistPolicy();
    return this.get();
  }

  async setLevel(
    category: PermissionCategory,
    level: PermissionLevel,
  ): Promise<PermissionPolicyState> {
    if (!PERMISSION_CATEGORIES.includes(category)) throw new Error("Unknown permission category.");
    if (!allowedLevels(category).includes(level)) {
      throw new Error("This level is not allowed for a sensitive action.");
    }
    this.#policy.levels[category] = level;
    await this.#persistPolicy();
    return this.get();
  }

  async addGrant(input: AddPermissionGrantInput): Promise<PermissionPolicyState> {
    if (!PERMISSION_CATEGORIES.includes(input.category)) {
      throw new Error("Unknown permission category.");
    }
    const hours = Number(input.hours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > MAX_GRANT_HOURS) {
      throw new Error("A pre-authorisation must last between a few minutes and 7 days.");
    }
    const maxUses = input.maxUses === null ? null : Math.floor(Number(input.maxUses));
    if (maxUses !== null && (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 1_000)) {
      throw new Error("Uses must be between 1 and 1000.");
    }
    const now = this.#now();
    this.#policy.grants.unshift({
      id: randomUUID(),
      category: input.category,
      botId: input.botId,
      expiresAt: new Date(now.getTime() + hours * 3_600_000).toISOString(),
      usesLeft: maxUses,
      note: redact(input.note ?? "", 200),
      createdAt: now.toISOString(),
    });
    await this.#persistPolicy();
    return this.get();
  }

  /**
   * The owner said "Allow" to a step of this kind for this coworker. Counted for "Always allow",
   * which is offered after three, and never for money, messages, posting, deleting, accounts,
   * forms, installing or commands.
   */
  async noteAllowed(botId: string, category: PermissionCategory): Promise<number> {
    if (!botId || NEVER_ALWAYS.includes(category)) return 0;
    const key = `${botId}|${category}`;
    const counts = this.#allowCounts;
    counts[key] = Math.min(1_000, (counts[key] ?? 0) + 1);
    await this.#persistPolicy();
    return counts[key];
  }

  /** "Always allow" is offered: three allows, an allowed kind, and not already always allowed. */
  alwaysOffered(botId: string, category: PermissionCategory): boolean {
    if (!botId || NEVER_ALWAYS.includes(category)) return false;
    if ((this.#allowCounts[`${botId}|${category}`] ?? 0) < ALWAYS_AFTER) return false;
    return !this.#policy.grants.some(
      (grant) => grant.botId === botId && grant.category === category && grant.always === true,
    );
  }

  /** The owner chose "Always allow": a grant without an end, for this coworker only. */
  async allowAlways(botId: string, category: PermissionCategory): Promise<PermissionPolicyState> {
    if (!this.alwaysOffered(botId, category)) {
      throw new Error("This step always asks you.");
    }
    const now = this.#now();
    this.#policy.grants.unshift({
      id: randomUUID(),
      category,
      botId,
      expiresAt: new Date(now.getTime() + ALWAYS_YEARS * 365 * 86_400_000).toISOString(),
      usesLeft: null,
      note: "Always allowed",
      createdAt: now.toISOString(),
      always: true,
    });
    await this.#persistPolicy();
    return this.get();
  }

  async revokeGrant(grantId: string): Promise<PermissionPolicyState> {
    this.#policy.grants = this.#policy.grants.filter((grant) => grant.id !== grantId);
    await this.#persistPolicy();
    return this.get();
  }

  /** A pre-authorisation for one coworker ends with it. */
  async deleteBotData(botId: string): Promise<void> {
    if (!this.#policy.grants.some((grant) => grant.botId === botId)) return;
    this.#policy.grants = this.#policy.grants.filter((grant) => grant.botId !== botId);
    await this.#persistPolicy();
  }

  /** Newest first: the owner's decisions and the automatic ones, merged by time. */
  audit(): PermissionAuditEntry[] {
    return [...this.#audit, ...this.#autoAudit]
      .sort((a, b) => b.at.localeCompare(a.at))
      .map((entry) => ({ ...entry }));
  }

  async clearAudit(): Promise<void> {
    this.#audit = [];
    this.#autoAudit = [];
    if (this.#autoFlushTimer) clearTimeout(this.#autoFlushTimer);
    this.#autoFlushTimer = null;
    await Promise.all([
      this.#auditFile.write({ version: 1, entries: [] }),
      this.#autoAuditFile.write({ version: 1, entries: [] }),
    ]);
  }

  /** Writes pending automatic entries now (on quit, and in tests). */
  async flushAudit(): Promise<void> {
    if (this.#autoFlushTimer) clearTimeout(this.#autoFlushTimer);
    this.#autoFlushTimer = null;
    await this.#autoAuditFile.write({ version: 1, entries: this.#autoAudit });
  }

  /** Effective decision without side effects (used by tests and the UI preview). */
  evaluate(request: PermissionRequest, workspaceRoots: string[]): PermissionDecision {
    this.#pruneGrants();
    return decide(this.#policy, request, workspaceRoots, this.#now());
  }

  /**
   * Enforces the policy for one concrete action. Never throws for a denial: callers translate
   * `allowed: false` into the provider's "declined" answer so the coworker sees why.
   */
  async authorize(request: PermissionRequest, workspaceRoots: string[]): Promise<AuthorizeResult> {
    const safeRequest = {
      ...request,
      action: redact(request.action),
      detail: redactDetail(request.detail ?? request.action),
    };
    // The card stops at a limit; what a longer command does after it is judged as well.
    const whole = request.detail ?? request.action;
    const judged =
      whole.length > MAX_DETAIL_CHARS ? { ...safeRequest, detail: whole } : safeRequest;
    const decision = this.evaluate(judged, workspaceRoots);
    if (decision.effective === "allow") {
      if (decision.grant) {
        await this.#consumeGrant(decision.grant.id);
        await this.#record(safeRequest, decision, "allowed");
      } else if (decision.level !== "auto") {
        await this.#record(safeRequest, decision, "allowed");
      } else {
        this.#recordAuto(safeRequest, decision);
      }
      return { allowed: true, reason: decision.reason };
    }
    if (decision.effective === "deny") {
      await this.#record(safeRequest, decision, "denied");
      return { allowed: false, reason: decision.reason };
    }
    if (!this.#asker) {
      await this.#record(safeRequest, decision, "denied");
      return { allowed: false, reason: "No one is available to approve this action." };
    }
    let outcome: "approved" | "rejected" | "timed-out" | "deferred";
    try {
      outcome = await this.#asker(safeRequest, decision);
    } catch {
      outcome = "rejected";
    }
    // Still undecided: recorded once the owner decides and the coworker repeats the action.
    if (outcome === "deferred") return { allowed: false, reason: DEFERRED_APPROVAL_REASON };
    await this.#record(safeRequest, decision, outcome);
    if (outcome === "approved") return { allowed: true, reason: "Approved." };
    return {
      allowed: false,
      reason:
        outcome === "timed-out"
          ? "The owner did not answer in time, so the action was not performed."
          : "The owner declined this action.",
    };
  }

  async #consumeGrant(grantId: string): Promise<void> {
    const grant = this.#policy.grants.find((candidate) => candidate.id === grantId);
    if (!grant || grant.usesLeft === null) return;
    grant.usesLeft -= 1;
    if (grant.usesLeft <= 0) {
      this.#policy.grants = this.#policy.grants.filter((candidate) => candidate.id !== grantId);
    }
    await this.#persistPolicy();
  }

  async #record(
    request: PermissionRequest,
    decision: PermissionDecision,
    outcome: PermissionAuditEntry["decision"],
  ): Promise<void> {
    this.#audit.unshift(this.#entry(request, decision, outcome));
    this.#audit = this.#audit.slice(0, MAX_AUDIT_ENTRIES);
    await this.#auditFile.write({ version: 1, entries: this.#audit });
  }

  /** Kept in memory at once; written to disk a few seconds later in one go. */
  #recordAuto(request: PermissionRequest, decision: PermissionDecision): void {
    this.#autoAudit.unshift(this.#entry(request, decision, "allowed"));
    if (this.#autoAudit.length > MAX_AUTO_AUDIT_ENTRIES) {
      this.#autoAudit.length = MAX_AUTO_AUDIT_ENTRIES;
    }
    if (this.#autoFlushTimer) return;
    this.#autoFlushTimer = setTimeout(() => {
      this.#autoFlushTimer = null;
      void this.#autoAuditFile
        .write({ version: 1, entries: this.#autoAudit })
        .catch(() => undefined);
    }, AUTO_AUDIT_FLUSH_MS);
    this.#autoFlushTimer.unref?.();
  }

  #entry(
    request: PermissionRequest,
    decision: PermissionDecision,
    outcome: PermissionAuditEntry["decision"],
  ): PermissionAuditEntry {
    return {
      id: randomUUID(),
      at: this.#now().toISOString(),
      botId: request.botId,
      provider: request.provider,
      category: request.category,
      action: request.action,
      level: decision.level,
      effective: decision.effective,
      decision: outcome,
      reason: decision.reason,
    };
  }

  #pruneGrants(): void {
    const now = this.#now().getTime();
    this.#policy.grants = this.#policy.grants.filter(
      (grant) =>
        Date.parse(grant.expiresAt) > now && (grant.usesLeft === null || grant.usesLeft > 0),
    );
  }

  async #persistPolicy(): Promise<void> {
    this.#pruneGrants();
    await this.#policyFile.write({
      version: 1,
      levels: { ...this.#policy.levels },
      grants: this.#policy.grants,
      autoMode: this.#policy.autoMode,
      askLess: this.#policy.askLess === true,
      askStyle: this.#policy.askStyle ?? "balanced",
      protections: [...(this.#policy.protections ?? [])],
      desktopEngine: this.#policy.desktopEngine ?? "standard",
      allowCounts: { ...this.#allowCounts },
    });
  }
}

function isPolicyFileState(value: unknown): value is PolicyFileState {
  return (
    isRecord(value) &&
    value.version === 1 &&
    isRecord(value.levels) &&
    Array.isArray(value.grants) &&
    value.grants.every(
      (grant) =>
        isRecord(grant) &&
        typeof grant.id === "string" &&
        typeof grant.category === "string" &&
        (grant.botId === null || typeof grant.botId === "string") &&
        typeof grant.expiresAt === "string" &&
        (grant.usesLeft === null || typeof grant.usesLeft === "number"),
    )
  );
}

function isAuditFileState(value: unknown): value is AuditFileState {
  return isRecord(value) && value.version === 1 && Array.isArray(value.entries);
}
