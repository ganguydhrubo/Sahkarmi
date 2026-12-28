import { isAbsolute, relative, resolve } from "node:path";
import {
  PERMISSION_CATEGORIES,
  PERMISSION_LEVELS,
  type PermissionCategory,
  type PermissionGrant,
  type PermissionLevel,
  type PermissionPolicyState,
  type Protection,
  SENSITIVE_PERMISSION_CATEGORIES,
} from "../shared/ipc";
import { outsideCommandKind } from "./outside-actions";

/**
 * Safe defaults: research and reading are automatic, writing stays inside the coworker's own
 * folder and Shared, anything destructive or outward-facing asks the owner. Nothing is
 * unrestricted by default.
 */
export const DEFAULT_PERMISSION_LEVELS: Record<PermissionCategory, PermissionLevel> = {
  research: "auto",
  file_read: "auto",
  file_create: "workspace",
  file_modify: "workspace",
  file_delete: "ask",
  shell: "ask",
  browser_navigation: "auto",
  browser_interaction: "auto",
  // Seeing the screen and driving any app: asked once per coworker per session (desktop-control.ts).
  desktop_control: "ask",
  downloads: "workspace",
  external_messages: "ask",
  publication: "ask",
  business_actions: "ask",
  payments: "ask",
  account_settings: "ask",
  official_forms: "ask",
  app_updates: "auto",
};

export function isSensitive(category: PermissionCategory): boolean {
  return SENSITIVE_PERMISSION_CATEGORIES.includes(category);
}

/** Levels the owner may pick for a category. Sensitive ones can never become automatic. */
export function allowedLevels(category: PermissionCategory): PermissionLevel[] {
  if (isSensitive(category)) return ["ask", "deny"];
  if (category === "app_updates") return ["auto", "ask"];
  if (category === "desktop_control") return ["ask", "auto", "deny"];
  return [...PERMISSION_LEVELS];
}

export function sanitizeLevels(levels: unknown): Record<PermissionCategory, PermissionLevel> {
  const result = { ...DEFAULT_PERMISSION_LEVELS };
  if (typeof levels !== "object" || levels === null) return result;
  for (const category of PERMISSION_CATEGORIES) {
    const level = (levels as Record<string, unknown>)[category];
    if (typeof level === "string" && allowedLevels(category).includes(level as PermissionLevel)) {
      result[category] = level as PermissionLevel;
    }
  }
  return result;
}

export interface PermissionRequest {
  botId: string | null;
  provider: string;
  category: PermissionCategory;
  /** Human-readable, already redacted summary. */
  action: string;
  /**
   * The whole command or action, redacted but not shortened and with its line breaks kept, for
   * the folded technical detail on the owner's card. Given by whoever shortens `action`;
   * PermissionService redacts it, and fills it in from `action` when it is missing.
   */
  detail?: string;
  /** The arguments of a tool call: the owner's yes covers these and no others. */
  args?: Record<string, unknown>;
  /** Absolute paths the action touches, when known. */
  paths: string[];
  /** Why, in the coworker's own words, when its runtime gives a reason. */
  reason?: string;
  /** The page and control a browser step touches, so the owner's card can name them. */
  browser?: {
    type: string;
    label: string;
    url: string;
    text?: string;
    tabId?: string;
    /** Which message typed on this page it is (typed-text.ts). */
    round?: number;
  };
  /**
   * Set by the untrusted-content rule (taint-guard.ts): this turn read outside content, so this
   * one request is asked even when auto mode, a level or a pre-authorisation would allow it.
   * A "deny" level and the protected-path rules still come first.
   */
  taint?: { source: string };
  /** One of the owner's automatic rules asks before this kind of action (A11 G4). */
  rule?: { reason: string };
}

export interface PermissionDecision {
  effective: "allow" | "ask" | "deny";
  level: PermissionLevel;
  reason: string;
  grant: PermissionGrant | null;
}

/** The effective decision for one request. Pure: the caller consumes grants it returns. */
/** Commands that wipe, format or change the system: asked even in Least (A11 G2 layer 1). */
const DANGEROUS_COMMAND =
  /\b(?:format\s+[a-z]:|Format-Volume|Clear-Disk|Initialize-Disk|Remove-Partition|diskpart|cipher\s+\/w|bcdedit|reg\s+delete|vssadmin\s+delete|Set-MpPreference|Disable-WindowsOptionalFeature)|\b(?:rmdir|rd)\s+\/s\b|\bdel\s+\/[sq]\b|\brm\s+(?:-\S+\s+)*(?:-[a-z]*r[a-z]*|--recursive)\s+(?:-\S+\s+)*["']?(?:\/|~|[a-z]:|\$|%|\.\.|\*|\.\/?(?:["'\s]|$))|\bfind\s+["']?(?:\/|~|[a-z]:|\$|\.\.)[^\n]*-delete\b|\b(?:Remove-Item|ri|rm|del|rd|rmdir)\b[^\n]*-Rec(?:urse)?\b|\b(?:curl|wget|iwr|Invoke-WebRequest)\b[^\n|]*\|\s*(?:sh|bash|iex|Invoke-Expression)\b/i;

/** Other ways to delete a whole folder: the switches in any order, a mirror copy, a git clean. */
const WIPES_FOLDER =
  /^\s*(?:&\s*)?(?:(?:del|erase)\b(?=.*\s\/s\b)|(?:rd|rmdir)\b(?=.*\s\/s\b)|(?:Remove-Item|ri|rm|del|erase|rd|rmdir)\b(?=.*\s-r)|robocopy(?:\.exe)?\b(?=.*\s\/(?:mir|purge)\b)|git\b(?=.*\sclean\b)(?=.*\s-(?:\w*f|-force)))/i;

/**
 * Such a command that reaches a place the coworker does not own. Inside its own folders it goes
 * on without a question, as `rm -rf node_modules` always did.
 */
function wipesElsewhere(command: string, roots: string[]): boolean {
  let away = false;
  for (const part of command.split(/&&|\|\||[;\n|&]/)) {
    const words = (part.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((word) =>
      word.replace(/^["']|["']$/g, ""),
    );
    const places = words
      .slice(1)
      .filter((word) => /^(?:[a-z]:|~|\$|%|\.\.|\\\\|\/.*\/)/i.test(word));
    const elsewhere = (path: string) =>
      !/^(?:[a-z]:[\\/]|\/)/i.test(path) || !insideAny(path, roots);
    // From here on a name without a folder means that folder.
    if (/^(?:cd|chdir|pushd|Set-Location|sl)$/i.test(words[0] ?? "")) {
      if (places.length > 0) away = places.some(elsewhere);
      continue;
    }
    if (!WIPES_FOLDER.test(part)) continue;
    // Robocopy deletes only in the second folder.
    const copy = /^robocopy/i.test(words[0] ?? "");
    const hit = copy ? words.filter((word) => !word.startsWith("/")).slice(2, 3) : places;
    const full = copy ? hit.filter((word) => places.includes(word)) : hit;
    if (full.some(elsewhere) || (away && full.length === 0)) return true;
  }
  return false;
}

/** The computer's own folders, on Windows, Mac and Linux. */
const SYSTEM_PATH =
  /^(?:[a-z]:)?[\\/](?:windows|program files(?: \(x86\))?|programdata|system|library|usr|etc|bin|sbin)(?:[\\/]|$)/i;
const SYSTEM_IN_COMMAND =
  /(?:[a-z]:[\\/](?:windows|program files|programdata)|%(?:windir|systemroot|programfiles)%|\$env:(?:windir|systemroot|programfiles))|(?:^|[\s"'=])\/(?:etc|usr|bin|sbin|system|library)\//i;
/** Installs for everybody on the computer; one for this user only is ordinary work. */
const INSTALL_FOR_ALL =
  /\b(?:msiexec\b(?![^\n]*MSIINSTALLPERUSER=1)|choco(?:latey)?\s+(?:install|upgrade)|winget\s+(?:install|upgrade)(?![^\n]*--scope[= ]user)|scoop\s+install\s[^\n]*(?:-g|--global)\b|Install-(?:Module|Package)\b[^\n]*AllUsers|sudo\s|(?:apt|apt-get|dnf|yum|pacman|zypper)\s+(?:-S|install|upgrade))/i;

/** Why one of the owner's extra switches asks about this step, or null. */
function extraProtection(
  on: readonly Protection[],
  request: PermissionRequest,
  roots: string[],
): string | null {
  if (on.length === 0) return null;
  const command = request.category === "shell" ? `${request.action}\n${request.detail ?? ""}` : "";
  const changes = WRITE_CATEGORIES.has(request.category);
  if (
    on.includes("system") &&
    ((changes && request.paths.some((path) => SYSTEM_PATH.test(path))) ||
      SYSTEM_IN_COMMAND.test(command))
  ) {
    return "This touches the computer's own folders; you chose to be asked.";
  }
  if (
    on.includes("delete-outside") &&
    request.category === "file_delete" &&
    (request.paths.length === 0 || !request.paths.every((path) => insideAny(path, roots)))
  ) {
    return "This deletes outside the coworker's folders; you chose to be asked.";
  }
  if (on.includes("install-all") && INSTALL_FOR_ALL.test(command)) {
    return "This installs for the whole computer; you chose to be asked.";
  }
  if (on.includes("after-outside") && request.taint) {
    return `It read ${request.taint.source} in this task; asking the owner once.`;
  }
  return null;
}

export function decide(
  policy: PermissionPolicyState,
  request: PermissionRequest,
  workspaceRoots: string[],
  now = new Date(),
): PermissionDecision {
  const level = policy.levels[request.category] ?? DEFAULT_PERMISSION_LEVELS[request.category];
  if (level === "deny") {
    return { effective: "deny", level, reason: "Denied by your permission settings.", grant: null };
  }
  // Agent settings and secret files: always the owner's call, whatever the level, auto mode or
  // a pre-authorisation says. A coworker that could edit .claude/settings.json could allow itself
  // anything; one that could read a key file could send it anywhere.
  const guarded = protectedPathReason(request);
  if (guarded) return { effective: "ask", level, reason: guarded, grant: null };
  if (request.rule) return { effective: "ask", level, reason: request.rule.reason, grant: null };
  const style = policy.askStyle ?? "balanced";
  if (style === "every") {
    return { effective: "ask", level, reason: "You chose to be asked every time.", grant: null };
  }
  // The owner's own extra switches; none is on by itself (A11 G2).
  const extra = isSensitive(request.category)
    ? null
    : extraProtection(policy.protections ?? [], request, workspaceRoots);
  if (style === "least" && !isSensitive(request.category)) {
    // Least: work goes on, undo protects files in the coworker's folders. Only a command that
    // could wipe or format something, or change the system, still asks (A11 G2 layer 1).
    // `action` is cut short for the card: the whole command is looked at.
    if (
      (request.category === "shell" || request.category === "file_delete") &&
      (DANGEROUS_COMMAND.test(`${request.action}\n${request.detail ?? ""}`) ||
        wipesElsewhere(request.detail || request.action, workspaceRoots))
    ) {
      return {
        effective: "ask",
        level,
        reason: "This command could wipe or format something that undo cannot bring back.",
        grant: null,
      };
    }
    if (extra) return withGrant(policy, request, now, level, extra);
    return { effective: "allow", level, reason: "Least asking.", grant: null };
  }
  // Balanced: deleting outside the coworker's own folders (or somewhere unknown) is the owner's
  // call, in auto mode too (A10 #3, an optional protection that Least leaves off).
  if (
    request.category === "file_delete" &&
    (request.paths.length === 0 || !request.paths.every((path) => insideAny(path, workspaceRoots)))
  ) {
    return {
      effective: "ask",
      level,
      reason: "Deleting outside the coworker's own folders always asks the owner.",
      grant: null,
    };
  }
  if (request.taint) {
    return {
      effective: "ask",
      level,
      reason: `It read ${request.taint.source} in this task; asking the owner once.`,
      grant: null,
    };
  }
  if (extra) return withGrant(policy, request, now, level, extra);
  if (policy.autoMode && !isSensitive(request.category)) {
    return { effective: "allow", level, reason: "Auto mode.", grant: null };
  }
  if (level === "auto" && !isSensitive(request.category)) {
    return { effective: "allow", level, reason: "Allowed automatically.", grant: null };
  }
  if (policy.askLess && everydayOnThisComputer(request)) {
    return {
      effective: "allow",
      level,
      reason: "Everyday step on this computer (Ask me less).",
      grant: null,
    };
  }
  if (level === "workspace" && !isSensitive(request.category)) {
    if (
      request.paths.length > 0 &&
      request.paths.every((path) => insideAny(path, workspaceRoots))
    ) {
      return { effective: "allow", level, reason: "Inside the coworker's folders.", grant: null };
    }
    const why = request.paths.length === 0 ? "Location unknown" : "Outside the coworker's folders";
    return withGrant(policy, request, now, level, `${why}; asking the owner.`);
  }
  return withGrant(policy, request, now, level, "Needs your approval.");
}

function withGrant(
  policy: PermissionPolicyState,
  request: PermissionRequest,
  now: Date,
  level: PermissionLevel,
  reason: string,
): PermissionDecision {
  const grant = policy.grants.find(
    (candidate) =>
      candidate.category === request.category &&
      (candidate.botId === null || candidate.botId === request.botId) &&
      Date.parse(candidate.expiresAt) > now.getTime() &&
      (candidate.usesLeft === null || candidate.usesLeft > 0),
  );
  if (grant) {
    return {
      effective: "allow",
      level,
      reason: `Pre-authorised: ${grant.note || grant.id}`,
      grant,
    };
  }
  return { effective: "ask", level, reason, grant: null };
}

export function insideAny(path: string, roots: string[]): boolean {
  const target = resolve(path);
  return roots.some((root) => {
    const relation = relative(resolve(root), target);
    return relation === "" || (!relation.startsWith("..") && !isAbsolute(relation));
  });
}

// -----------------------------------------------------------------------------
// Agent settings and secret files

/** Folders whose files steer an AI tool (settings, hooks, MCP servers, editor tasks). */
const AGENT_CONFIG_FOLDERS = new Set([".claude", ".codex", ".gemini", ".vscode"]);
/** Files that do the same on their own. `.git/config` and hooks can run commands on `git status`. */
const AGENT_CONFIG_FILES = new Set([".mcp.json"]);

const WRITE_CATEGORIES = new Set<PermissionCategory>([
  "file_create",
  "file_modify",
  "file_delete",
  "downloads",
]);

/** Sahkarmi's own key files and the sign-ins other tools keep in the home folder. */
const SECRET_FILE_NAMES =
  /^(openai_api_key|anthropic_api_key|api_key|composio_api_key)\.txt$|^(telegram|mcp-servers|secrets\.enc)\.json$|^(acp_token|oauth_creds)\.json$|^\.env(\..+)?$|^\.(netrc|npmrc|pypirc|git-credentials)$/i;

function pathParts(path: string): string[] {
  return path.replaceAll("\\", "/").split("/").filter(Boolean);
}

/** Writing here lets a coworker change its own (or another AI's) rules. */
export function isAgentConfigPath(path: string): boolean {
  const parts = pathParts(path).map((part) => part.toLowerCase());
  const name = parts.at(-1) ?? "";
  if (AGENT_CONFIG_FILES.has(name)) return true;
  if (parts.slice(0, -1).some((part) => AGENT_CONFIG_FOLDERS.has(part))) return true;
  const git = parts.lastIndexOf(".git");
  return git >= 0 && (parts[git + 1] === "config" || parts[git + 1] === "hooks");
}

/** Reading this would hand a coworker a key or a sign-in. */
export function isSecretPath(path: string): boolean {
  const parts = pathParts(path);
  const lower = parts.map((part) => part.toLowerCase());
  const name = parts.at(-1) ?? "";
  if (SECRET_FILE_NAMES.test(name)) return true;
  if (lower.includes(".ssh")) return true;
  const parent = lower.at(-2) ?? "";
  if (parent === ".codex" && /^auth/i.test(name)) return true;
  if (parent === ".claude" && /^\.credentials/i.test(name)) return true;
  return false;
}

/** A command line that names a secret file or folder (cat ~/.ssh/id_rsa, type .env). */
export function mentionsSecretPath(command: string): boolean {
  return command
    .split(/[\s"'`;|&<>()=,]+/)
    .filter(Boolean)
    .some((token) => isSecretPath(token) || /(^|[\\/])\.ssh([\\/]|$)/i.test(token));
}

/** Why this request must be asked whatever the settings say, or null. */
const ASK_LESS_CATEGORIES: ReadonlySet<PermissionCategory> = new Set([
  "file_create",
  "file_modify",
  "downloads",
  "shell",
]);

/**
 * Commands that are never "everyday": they delete, install, change the computer's set-up or
 * talk to the internet. A plain word list on purpose: when in doubt, the owner is asked.
 */
const NOT_EVERYDAY_COMMAND =
  /\b(rm|del|erase|rmdir|rd|Remove-Item|format|diskpart|reg|regedit|shutdown|Stop-Computer|Restart-Computer|npm|pnpm|yarn|bun|pip|pip3|winget|choco|scoop|msiexec|Set-ExecutionPolicy|schtasks|net|netsh|curl|wget|Invoke-WebRequest|iwr|Invoke-RestMethod|irm|Start-BitsTransfer|ssh|scp|sftp|ftp|git|Start-Process|sudo|runas)\b/i;

/**
 * "Ask me less": a step that stays on this computer and can be put right: making or changing a
 * file, a download, or an ordinary command. Deleting, installing, internet commands and key
 * files are never everyday, and the sensitive categories never reach this check.
 */
export function everydayOnThisComputer(request: PermissionRequest): boolean {
  if (!ASK_LESS_CATEGORIES.has(request.category)) return false;
  if (request.category !== "shell") return true;
  const command = `${request.detail ?? ""} ${request.action ?? ""}`;
  return !NOT_EVERYDAY_COMMAND.test(command) && !mentionsSecretPath(command);
}

export function protectedPathReason(request: PermissionRequest): string | null {
  if (WRITE_CATEGORIES.has(request.category) && request.paths.some(isAgentConfigPath)) {
    return "This changes an AI tool's settings folder; asking the owner.";
  }
  if (request.category === "file_read" && request.paths.some(isSecretPath)) {
    return "This reads a key or sign-in file; asking the owner.";
  }
  return null;
}

// -----------------------------------------------------------------------------
// Classification of concrete tool calls

const READ_ONLY_SEGMENT =
  /^\s*(ls|dir|pwd|cat|type|head|tail|less|more|wc|grep|rg|find|which|where|echo|date|whoami|tree|stat|file|sort|uniq|cut|basename|dirname|realpath|git\s+(status|log|diff|show|branch|remote\s+-v|rev-parse)|npm\s+(ls|view)|Get-ChildItem|Get-Content|Get-Item|Get-Location|Get-Command|Get-Date|Test-Path|Resolve-Path|Select-Object|Select-String|Where-Object|Sort-Object|Measure-Object|Format-Table|Format-List|Write-Output|Write-Host|Out-String)\b[^<>`$]*$/i;

/** "node --version", "python -V": nothing else on the segment. */
const VERSION_SEGMENT = /^\s*[\w.-]+\s+(--version|-version|-v|-V)\s*$/;

/**
 * Characters that chain, escape or build a command where a plain split cannot see it: a single
 * `&` (cmd and PowerShell run what follows), line breaks, cmd's `^` escape, backticks, `$(`,
 * `${` and `%VAR%` expansion, and redirection.
 */
const UNSAFE_SHELL_SYNTAX = /[<>`\r\n^]|\$[({]|(^|[^&])&(?!&)/;

/** cmd's %VAR% expansion (%COMSPEC% /c …). git's --format=%h%x09%s placeholders are not it. */
function expandsVariables(command: string): boolean {
  const withoutFormats = command.replace(/--(format|pretty|date)(=|\s+)\S+/gi, "");
  return /%[A-Za-z_][\w()]*%/.test(withoutFormats);
}

/** Flags that make a "looking" command write, delete or run something. */
const WRITING_FORMS: RegExp[] = [
  // find: -delete, -exec, -execdir, -ok, -okdir, -fprint, -fprint0, -fprintf, -fls
  /^\s*find\b.*\s-(delete|exec|execdir|ok|okdir|fprint0?|fprintf|fls)\b/i,
  /^\s*sort\b.*\s(-o\S*|--output\b)/i,
  /^\s*tree\b.*\s-o\b/i,
  /^\s*rg\b.*\s--pre\b/i,
  /^\s*date\b.*\s(-s|--set)\b/i,
  /^\s*git\s+(diff|log|show)\b.*\s(--output\b|--ext-diff\b)/i,
];

/** `git branch` only lists with these; anything else creates, renames or deletes a branch. */
const GIT_BRANCH_LIST_FLAGS =
  /^(-a|--all|-r|--remotes|-v|-vv|--verbose|-l|--list|--show-current|--no-color)$/i;

function isReadOnlySegment(part: string): boolean {
  if (VERSION_SEGMENT.test(part)) return true;
  if (!READ_ONLY_SEGMENT.test(part)) return false;
  if (WRITING_FORMS.some((pattern) => pattern.test(part))) return false;
  const words = part.trim().split(/\s+/);
  if (/^git$/i.test(words[0] ?? "") && /^branch$/i.test(words[1] ?? "")) {
    return words.slice(2).every((word) => GIT_BRANCH_LIST_FLAGS.test(word));
  }
  // `uniq in out` writes the second file.
  if (/^uniq$/i.test(words[0] ?? "")) {
    return words.slice(1).filter((word) => !word.startsWith("-")).length <= 1;
  }
  return true;
}

/**
 * Read-only when every part of a chained or piped command only looks (ls; echo; git status |
 * grep x). Redirection, substitution and anything else keep the command in "shell".
 */
export function isReadOnlyCommand(command: string): boolean {
  if (UNSAFE_SHELL_SYNTAX.test(command) || expandsVariables(command)) return false;
  if (mentionsSecretPath(command)) return false;
  const segments = command.split(/;|&&|\|\||\|/).filter((part) => part.trim());
  if (segments.length === 0) return false;
  return segments.every(isReadOnlySegment);
}

export function classifyCommand(command: string): PermissionCategory {
  if (isReadOnlyCommand(command)) return "file_read";
  // Mail, a post or a write to a server by command is one all the same: it always asks.
  const outside = outsideCommandKind(command);
  if (outside) return outside;
  if (/\b(rm|del|rmdir|Remove-Item)\b/i.test(command)) return "file_delete";
  return "shell";
}

/** Claude Code tool names → category. */
/**
 * The command a tool of Claude runs, or null. Bash has a twin on Windows, PowerShell, and a tool
 * may come that nobody here knows yet: whatever carries a command is one (fault 87).
 */
export function claudeCommand(toolName: string, input: Record<string, unknown>): string | null {
  if (toolName.startsWith("mcp__")) return null;
  return firstString(input, ["command"]) ?? (toolName === "Bash" ? "" : null);
}

export function classifyClaudeTool(
  toolName: string,
  input: Record<string, unknown>,
): Pick<PermissionRequest, "category" | "paths" | "action" | "detail"> {
  const path = firstString(input, ["file_path", "notebook_path", "path"]);
  const paths = path ? [path] : [];
  const command = claudeCommand(toolName, input);
  if (command !== null) {
    // `action` is cut short: every check, and the owner's card, needs the whole command.
    const detail = command || undefined;
    return { category: classifyCommand(command), paths: [], action: redact(command), detail };
  }
  switch (toolName) {
    case "Glob": {
      // Its pattern can name a folder as well, whole or from `path` on.
      const pattern = firstString(input, ["pattern"]) ?? "";
      const detail = `Glob "${path ? resolve(path, pattern) : pattern}"`;
      return { category: "file_read", paths, action: `Glob ${path ?? ""}`.trim(), detail };
    }
    case "Read":
    case "Grep":
    case "LS":
      return { category: "file_read", paths, action: `${toolName} ${path ?? ""}`.trim() };
    case "Write":
      return { category: "file_create", paths, action: `Write ${path ?? ""}`.trim() };
    case "Edit":
    case "MultiEdit":
    case "NotebookEdit":
      return { category: "file_modify", paths, action: `${toolName} ${path ?? ""}`.trim() };
    case "BashOutput":
    case "KillShell":
      return { category: classifyCommand(""), paths: [], action: "" };
    case "WebFetch":
    case "WebSearch":
      return {
        category: "research",
        paths: [],
        action: redact(firstString(input, ["url", "query"]) ?? toolName),
      };
    case "TodoWrite":
    case "Task":
    case "ExitPlanMode":
      return { category: "research", paths: [], action: toolName };
    default:
      return {
        category: (toolName.startsWith("mcp__") && outwardTool(toolName)) || "shell",
        paths,
        action: toolName,
      };
  }
}

const TOOL_WORDS: Array<[PermissionCategory, RegExp]> = [
  ["payments", /^(pay|payment|payments|payout|charge|refund|transfer|checkout|purchase|buy)$/],
  ["publication", /^(post|publish|tweet|retweet|comment)$/],
  ["external_messages", /^(send|reply|forward|dm|sms|invite|notify|email|message)$/],
  ["business_actions", /^(delete|remove|purge|destroy|trash|drop|submit|cancel)$/],
];
const LOOKS_ONLY = /^(get|list|search|find|read|fetch|view|show|check|count|draft|preview)$/;

/**
 * A tool of the owner's own servers that pays, posts, sends or deletes, by its name
 * ("mcp__bank__create_payment"): these ask in every style. Null for any other.
 */
export function outwardTool(toolName: string): PermissionCategory | null {
  const words = (toolName.split("__").at(-1) ?? toolName)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  // The first doing word tells: "get_payment" looks, "send_draft" sends, "find_and_send" sends.
  const looks = words.findIndex((word) => LOOKS_ONLY.test(word));
  const then = words.indexOf("and", looks + 1);
  const doing =
    looks < 0 ? words : [...words.slice(0, looks), ...(then < 0 ? [] : words.slice(then))];
  return TOOL_WORDS.find(([, test]) => doing.some((word) => test.test(word)))?.[0] ?? null;
}

/** "Send email to a@b.c": a tool call named by a sentence. Its first word tells. */
function outwardTitle(title: string): PermissionCategory | null {
  const clean = title.trim();
  // A tool's own name has no spaces.
  return outwardTool(/^[\w./:-]+$/.test(clean) ? clean : (clean.split(/\s+/)[0] ?? ""));
}

/** ACP tool-call kinds (OpenCode, Google Antigravity) → category. */
const PLACE_FIELD = /(?:path|file|folder|dir|directory|pattern|cwd|root|glob|include)s?$/i;

/**
 * The places a step names in its own input, as words for the wall check. A program should list
 * them beside the step as well; not every one does for a search (fault 89).
 */
export function placesInInput(input: unknown): string {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return "";
  const fields = Object.entries(input).filter(([field]) => PLACE_FIELD.test(field));
  const named = fields
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .filter((value): value is string => typeof value === "string" && value !== "");
  const base = fields.find(([field, value]) => /path|cwd|dir/i.test(field) && value)?.[1];
  const joined =
    typeof base === "string"
      ? named.filter((value) => value !== base).map((value) => resolve(base, value))
      : [];
  return [...new Set([...named, ...joined])].map((value) => `"${value}"`).join(" ");
}

export function classifyAcpTool(
  kind: string | null,
  title: string,
  paths: string[],
  rawInput: unknown,
): PermissionCategory {
  switch (kind) {
    case "read":
    case "search":
    case "think":
      return "file_read";
    case "fetch":
      return "research";
    case "delete":
      return "file_delete";
    case "edit":
    case "move":
      return paths.length > 0 ? "file_modify" : "file_modify";
    case "execute": {
      const command =
        typeof rawInput === "object" && rawInput !== null && "command" in rawInput
          ? String((rawInput as { command: unknown }).command)
          : title;
      return classifyCommand(command);
    }
    default:
      // Sahkarmi's own tools (memory, approvals, coworker messages, browser) are checked by the
      // app itself when they run; treating them as shell commands asked the owner for nonsense.
      if (/^(mcp__)?sahkarmi(_browser)?[_:]/i.test(title.trim())) return "research";
      return outwardTitle(title) ?? (/web|fetch|search/i.test(title) ? "research" : "shell");
  }
}

const RISK_RULES: Array<{ category: PermissionCategory; pattern: RegExp }> = [
  {
    category: "payments",
    pattern:
      /\b(pay|payment|pay now|checkout|check out|buy now|place order|purchase|transfer|send money|upi|proceed to pay|confirm payment|add money|top ?up)\b|भुगतान|पेमेंट|পেমেন্ট|টাকা পাঠান/i,
  },
  {
    category: "official_forms",
    pattern:
      /\b(file return|submit return|e-?file|gstr|itr|income tax|aadhaar|pan card|verify and submit)\b|रिटर्न|আয়কর/i,
  },
  {
    category: "account_settings",
    pattern:
      /\b(delete account|close account|change password|reset password|two[- ]factor|2fa|security settings|transfer ownership|remove member|deactivate)\b/i,
  },
  {
    category: "publication",
    pattern: /\b(publish|post|share|tweet|go live|upload|schedule post)\b|प्रकाशित|পোস্ট/i,
  },
  {
    category: "external_messages",
    pattern: /\b(send|reply|message|email|whatsapp|sms|invite)\b|भेजें|पाठाएं|পাঠান/i,
  },
  {
    category: "business_actions",
    pattern:
      /\b(submit|confirm|accept order|deliver order|cancel order|refund|apply|sign up|register)\b/i,
  },
];

/**
 * Browser clicks, typing with submit, and key presses. The label is the element's accessible
 * name from the latest page snapshot. Risky labels escalate to a sensitive category, which always
 * needs approval. This is a heuristic safety net on top of the coworker instructions.
 */
export function classifyBrowserAction(
  actionType: string,
  label: string,
  pageUrl: string,
  submit: boolean,
  /** A key press that sends what was typed (typed-text.ts). */
  keySends = false,
): PermissionCategory {
  // Pasting puts text in a field like typing does; it never submits by itself.
  if (actionType === "paste") return "browser_interaction";
  if (!["click", "type", "key"].includes(actionType)) return "browser_navigation";
  if (actionType === "type" && !submit) return "browser_interaction";
  if (actionType === "key") return keySends ? "external_messages" : "browser_interaction";
  for (const rule of RISK_RULES) {
    if (rule.pattern.test(label)) return rule.category;
  }
  if (submit && /\.(gov|nic)\.in\b|incometax|gst\.gov/i.test(pageUrl)) return "official_forms";
  return "browser_interaction";
}

// -----------------------------------------------------------------------------

const SECRET_PATTERNS: RegExp[] = [
  /(sk|pk|rk|ghp|gho|github_pat|xox[abp])[-_][A-Za-z0-9_-]{8,}/g,
  /\b(api[_-]?key|token|secret|password|passwd|pwd)\s*[=:]\s*\S+/gi,
  /Bearer\s+[A-Za-z0-9._-]+/g,
  /\b\d{12,19}\b/g, // card / account numbers
];

/** Shortens and strips likely secrets before anything is stored or shown. */
export function redact(value: string, max = 240): string {
  let text = value.replace(/\s+/g, " ").trim();
  for (const pattern of SECRET_PATTERNS) text = text.replace(pattern, "[redacted]");
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** All that is known of a step, for checks that look for a folder or a danger in its words. */
export function wholeAction(request: Pick<PermissionRequest, "action" | "detail">): string {
  return request.detail ? `${request.action}\n${request.detail}` : request.action;
}

/** Longest command shown in full on a card; approval-store keeps 4,000 characters of detail. */
export const MAX_DETAIL_CHARS = 3_900;

/**
 * Strips likely secrets but keeps the command as written: line breaks and spacing stay (a
 * newline is exactly what can hide a second command), and nothing is cut short of the limit.
 */
export function redactDetail(value: string, max = MAX_DETAIL_CHARS): string {
  let text = value.replace(/\r\n?/g, "\n").trim();
  for (const pattern of SECRET_PATTERNS) text = text.replace(pattern, "[redacted]");
  return text.length > max
    ? `${text.slice(0, max)}\n… (${text.length - max} more characters)`
    : text;
}

function firstString(input: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    if (typeof input[key] === "string" && input[key]) return input[key] as string;
  }
  return null;
}
