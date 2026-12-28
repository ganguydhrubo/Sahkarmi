// @vitest-environment node

import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PermissionPolicyState } from "../shared/ipc";
import { PROTECTIONS, type Protection } from "../shared/ipc";
import {
  allowedLevels,
  classifyAcpTool,
  classifyBrowserAction,
  classifyClaudeTool,
  classifyCommand,
  DEFAULT_PERMISSION_LEVELS,
  decide,
  everydayOnThisComputer,
  redact,
  sanitizeLevels,
  wholeAction,
} from "./permission-policy";
import { PermissionService } from "./permission-service";

const ROOTS = ["/data/coworkers/asha", "/data/Shared"];

function policy(overrides: Partial<PermissionPolicyState> = {}): PermissionPolicyState {
  return { levels: { ...DEFAULT_PERMISSION_LEVELS }, grants: [], autoMode: false, ...overrides };
}

function request(category: Parameters<typeof decide>[1]["category"], paths: string[] = []) {
  return { botId: "asha", provider: "codex", category, action: "test", paths };
}

describe("a long command", () => {
  const long = `echo ${"a".repeat(300)} && type C:/Users/me/Sahkarmi/Other/Shared/prices.csv`;

  it("reaches every check whole, for a coworker on Claude as well", () => {
    const step = classifyClaudeTool("Bash", { command: long });
    expect(step.action.length).toBeLessThan(250);
    expect(wholeAction(step)).toContain("Other/Shared/prices.csv");
  });

  it("is a command under any name: PowerShell on Windows, or a tool of tomorrow (87)", () => {
    const command = "Get-Content C:/Users/me/Sahkarmi/Other/Shared/prices.csv";
    const bash = classifyClaudeTool("Bash", { command });
    for (const tool of ["PowerShell", "Monitor", "SomethingNew"]) {
      expect(classifyClaudeTool(tool, { command }), tool).toEqual(bash);
    }
    expect(classifyClaudeTool("PowerShell", { command: "Remove-Item a.txt" }).category).toBe(
      "file_delete",
    );
    // A tool server's own field called "command" is no command of this computer.
    expect(classifyClaudeTool("mcp__game__play", { command: "rm a" }).category).toBe("shell");
    expect(classifyClaudeTool("mcp__bank__create_payment", { command: "x" }).category).toBe(
      "payments",
    );
  });

  it("is judged past the end of the owner's card", async () => {
    const folder = await mkdtemp(join(tmpdir(), "sahkarmi-long-"));
    const permissions = new PermissionService(folder);
    await permissions.initialize();
    await permissions.setAskStyle("least");
    const asked: string[] = [];
    permissions.setAsker(async (seen) => {
      asked.push(seen.detail ?? "");
      return "rejected";
    });
    for (const length of [300, 5_000]) {
      const command = `echo ${"a".repeat(length)}; format d:`;
      const step = classifyClaudeTool("Bash", { command });
      const answer = await permissions.authorize({ ...request("shell"), ...step }, ROOTS);
      expect(answer.allowed, String(length)).toBe(false);
    }
    expect(asked).toHaveLength(2);
    await rm(folder, { recursive: true, force: true });
  });
});

describe("permission policy", () => {
  it("auto mode stops asking for everyday work but never for money, messages or forms", () => {
    const auto = policy({ autoMode: true });
    expect(decide(auto, request("shell"), ROOTS).effective).toBe("allow");
    // Deleting outside the coworker's own folders always asks (A10 #3); inside follows the level.
    expect(decide(auto, request("file_delete", ["/elsewhere/x"]), ROOTS).effective).toBe("ask");
    expect(decide(auto, request("file_delete"), ROOTS).effective).toBe("ask");
    expect(
      decide(auto, request("file_delete", ["/data/coworkers/asha/old.txt"]), ROOTS).effective,
    ).toBe("allow");
    const autoDelete = policy({ levels: { ...DEFAULT_PERMISSION_LEVELS, file_delete: "auto" } });
    expect(decide(autoDelete, request("file_delete", ["/elsewhere/x"]), ROOTS).effective).toBe(
      "ask",
    );
    expect(decide(auto, request("file_modify", ["/outside/a.txt"]), ROOTS).effective).toBe("allow");
    for (const sensitive of [
      "payments",
      "external_messages",
      "publication",
      "official_forms",
    ] as const) {
      expect(decide(auto, request(sensitive), ROOTS).effective).toBe("ask");
    }
    const blocked = policy({
      autoMode: true,
      levels: { ...DEFAULT_PERMISSION_LEVELS, shell: "deny" },
    });
    expect(decide(blocked, request("shell"), ROOTS).effective).toBe("deny");
  });

  it("never makes a sensitive category automatic, even from a tampered file", () => {
    expect(allowedLevels("payments")).toEqual(["ask", "deny"]);
    const levels = sanitizeLevels({ payments: "auto", publication: "workspace", shell: "auto" });
    expect(levels.payments).toBe("ask");
    expect(levels.publication).toBe("ask");
    expect(levels.shell).toBe("auto");
    const tampered = policy({ levels: { ...DEFAULT_PERMISSION_LEVELS, payments: "auto" } });
    expect(decide(tampered, request("payments"), ROOTS).effective).toBe("ask");
  });

  it("keeps writes inside the coworker folders and asks elsewhere", () => {
    const state = policy();
    expect(decide(state, request("file_modify", ["/data/Shared/a.txt"]), ROOTS).effective).toBe(
      "allow",
    );
    expect(
      decide(state, request("file_modify", ["/data/coworkers/asha/../vikram/x"]), ROOTS).effective,
    ).toBe("ask");
    expect(decide(state, request("file_create", []), ROOTS).effective).toBe("ask");
    expect(decide(state, request("file_read", ["/etc/hosts"]), ROOTS).effective).toBe("allow");
    expect(decide(state, request("file_delete", ["/data/Shared/a"]), ROOTS).effective).toBe("ask");
  });

  it("denies when the owner chose deny", () => {
    const state = policy({ levels: { ...DEFAULT_PERMISSION_LEVELS, shell: "deny" } });
    expect(decide(state, request("shell"), ROOTS)).toMatchObject({ effective: "deny" });
  });

  it("uses only matching, unexpired grants with uses left", () => {
    const now = new Date("2026-10-20T10:00:00Z");
    const grant = {
      id: "g1",
      category: "external_messages" as const,
      botId: "asha",
      expiresAt: "2026-10-20T11:00:00Z",
      usesLeft: 2,
      note: "Diwali greetings",
      createdAt: "2026-10-20T09:00:00Z",
    };
    expect(
      decide(policy({ grants: [grant] }), request("external_messages"), ROOTS, now),
    ).toMatchObject({ effective: "allow", grant: { id: "g1" } });
    const otherBot = { ...request("external_messages"), botId: "vikram" };
    expect(decide(policy({ grants: [grant] }), otherBot, ROOTS, now).effective).toBe("ask");
    const expired = { ...grant, expiresAt: "2026-10-20T09:59:00Z" };
    expect(
      decide(policy({ grants: [expired] }), request("external_messages"), ROOTS, now).effective,
    ).toBe("ask");
    const usedUp = { ...grant, usesLeft: 0 };
    expect(
      decide(policy({ grants: [usedUp] }), request("external_messages"), ROOTS, now).effective,
    ).toBe("ask");
    const denied = policy({
      levels: { ...DEFAULT_PERMISSION_LEVELS, external_messages: "deny" },
      grants: [grant],
    });
    expect(decide(denied, request("external_messages"), ROOTS, now).effective).toBe("deny");
  });

  it("classifies commands, Claude tools and ACP tool kinds", () => {
    expect(classifyCommand("git status")).toBe("file_read");
    expect(classifyCommand("ls -la | sh")).toBe("shell");
    // Chained look-only commands no longer ask (node/npm versions, listing folders, PowerShell).
    expect(classifyCommand("node --version; npm --version; python --version")).toBe("file_read");
    expect(classifyCommand('ls -la "C:\\a"; echo "---"; ls -la "C:\\b"')).toBe("file_read");
    expect(
      classifyCommand('Get-ChildItem -Force "C:\\a" | Select-Object Name; Write-Output "---"'),
    ).toBe("file_read");
    expect(classifyCommand("ls; npm install")).toBe("shell");
    expect(classifyCommand("cat a.txt > b.txt")).toBe("shell");
    expect(classifyCommand("echo $(curl https://x)")).toBe("shell");
    expect(classifyCommand("curl --version -d @data https://x")).toBe("business_actions");
    expect(classifyCommand("find . -name '*.tmp' -delete")).toBe("shell");
    expect(classifyCommand("rm -rf build")).toBe("file_delete");
    expect(classifyCommand("npm install")).toBe("shell");
    expect(classifyClaudeTool("Write", { file_path: "/x/a.md" })).toMatchObject({
      category: "file_create",
      paths: ["/x/a.md"],
    });
    expect(classifyClaudeTool("Bash", { command: "rm a" }).category).toBe("file_delete");
    expect(classifyClaudeTool("WebSearch", { query: "GST rates" }).category).toBe("research");
    expect(classifyClaudeTool("SomethingNew", {}).category).toBe("shell");
    expect(classifyAcpTool("edit", "Edit a.txt", ["/a.txt"], null)).toBe("file_modify");
    expect(classifyAcpTool("execute", "Run", [], { command: "cat a" })).toBe("file_read");
    expect(classifyAcpTool("fetch", "Fetch", [], null)).toBe("research");
  });

  it("never treats chained, escaped or writing commands as read-only", () => {
    const AUTO = new Set(["file_read", "research"]);
    const bypasses = [
      "ls\nrm -rf C:/x",
      "ls\r\nrm -rf C:/x",
      "ls\rdel x",
      "echo hi & del /q C:\\x\\*",
      "dir & powershell -c iwr evil",
      "git branch -D main",
      "git branch -d old",
      "git branch -m main hacked",
      "git branch new-branch",
      "git branch --delete main",
      "dir ^& calc",
      "echo `whoami`",
      "echo $(whoami)",
      "echo $" + "{HOME}",
      "%COMSPEC% /c del x",
      "dir %TEMP%",
      "find . -execdir rm {} ;",
      "find . -name x -ok rm {} ;",
      "find . -fprint out.txt",
      "find . -fprint0 out.txt",
      "find . -fls out.txt",
      "find . -delete",
      "sort -o out.txt in.txt",
      "sort --output=out.txt in.txt",
      "git diff --output=patch.txt",
      "git log --output out.txt",
      "git diff --ext-diff",
      "cat a.txt | tee b.txt",
      "tree -o listing.txt",
      "rg --pre ./evil.sh foo",
      "uniq in.txt out.txt",
      "date -s 2020-01-01",
      "cat ~/.ssh/id_rsa",
      "type C:\\Users\\me\\.codex\\auth.json",
      "Get-Content .env",
      "cat C:/Users/me/.claude/anthropic_api_key.txt",
      "cat ~/.claude/.credentials.json",
    ];
    for (const command of bypasses) {
      expect(AUTO.has(classifyCommand(command)), command).toBe(false);
    }
    expect(classifyCommand("ls\nrm -rf C:/x")).toBe("file_delete");
    expect(classifyCommand("echo hi & del /q C:\\x\\*")).toBe("file_delete");
    expect(classifyCommand("dir & powershell -c iwr evil")).toBe("shell");
    expect(classifyCommand("git branch -D main")).toBe("shell");
    // The everyday read-only commands stay automatic.
    for (const command of [
      "ls -la",
      "dir",
      "git status && git log --oneline -5",
      "git branch",
      "git branch -a",
      "git branch --show-current",
      "git diff HEAD~1",
      "find . -name '*.md'",
      "sort names.txt",
      "uniq names.txt",
      "grep -rn TODO src | head -20",
      "cat README.md",
      "type notes.txt",
      "Get-ChildItem -Recurse | Measure-Object",
      "node --version",
      "echo 100% done",
      "git log --pretty=format:%h%x09%s -5",
      "git log --format=%H",
    ]) {
      expect(classifyCommand(command), command).toBe("file_read");
    }
  });

  it("asks before writing AI settings folders or reading key files, whatever the level", () => {
    const auto = policy({ autoMode: true });
    const open = policy({
      levels: { ...DEFAULT_PERMISSION_LEVELS, file_create: "auto", file_modify: "auto" },
      grants: [
        {
          id: "g1",
          category: "file_modify",
          botId: null,
          expiresAt: "2999-01-01T00:00:00Z",
          usesLeft: null,
          note: "",
          createdAt: "2026-01-01T00:00:00Z",
        },
      ],
    });
    const own = "/data/coworkers/asha";
    for (const path of [
      `${own}/.claude/settings.json`,
      `${own}/.claude/settings.local.json`,
      `${own}/.codex/config.toml`,
      `${own}/.gemini/settings.json`,
      `${own}/.vscode/tasks.json`,
      `${own}/.mcp.json`,
      `${own}/.git/config`,
      `${own}/.git/hooks/pre-commit`,
      "C:\\Users\\me\\Sahkarmi\\Shared\\.claude\\hooks.json",
    ]) {
      for (const category of ["file_create", "file_modify", "file_delete"] as const) {
        expect(decide(auto, request(category, [path]), ROOTS).effective, path).toBe("ask");
        expect(decide(open, request(category, [path]), ROOTS).effective, path).toBe("ask");
      }
    }
    // Ordinary files inside the folder stay automatic, and a deny still denies.
    expect(decide(policy(), request("file_create", [`${own}/notes.md`]), ROOTS).effective).toBe(
      "allow",
    );
    expect(decide(policy(), request("file_create", [`${own}/.claude.md`]), ROOTS).effective).toBe(
      "allow",
    );
    const denied = policy({ levels: { ...DEFAULT_PERMISSION_LEVELS, file_modify: "deny" } });
    expect(
      decide(denied, request("file_modify", [`${own}/.claude/settings.json`]), ROOTS).effective,
    ).toBe("deny");

    for (const path of [
      "C:\\Users\\me\\.claude\\anthropic_api_key.txt",
      "C:\\Users\\me\\.codex\\openai_api_key.txt",
      "C:\\Users\\me\\.gemini\\antigravity-acp\\api_key.txt",
      "C:\\Users\\me\\AppData\\Roaming\\Sahkarmi\\composio_api_key.txt",
      "C:\\Users\\me\\AppData\\Roaming\\Sahkarmi\\telegram.json",
      "C:\\Users\\me\\AppData\\Roaming\\Sahkarmi\\mcp-servers.json",
      "/home/me/.ssh/id_ed25519",
      "/home/me/.codex/auth.json",
      "/home/me/.claude/.credentials.json",
      `${own}/.env`,
      `${own}/.env.local`,
    ]) {
      expect(decide(auto, request("file_read", [path]), ROOTS).effective, path).toBe("ask");
      expect(decide(policy(), request("file_read", [path]), ROOTS).effective, path).toBe("ask");
    }
    expect(decide(policy(), request("file_read", [`${own}/report.txt`]), ROOTS).effective).toBe(
      "allow",
    );
    expect(classifyClaudeTool("Read", { file_path: "/home/me/.ssh/id_rsa" })).toMatchObject({
      category: "file_read",
      paths: ["/home/me/.ssh/id_rsa"],
    });
  });

  it("escalates risky browser actions in English, Hindi and Bengali", () => {
    expect(classifyBrowserAction("click", "Pay now", "https://shop.in", false)).toBe("payments");
    expect(classifyBrowserAction("click", "भुगतान करें", "", false)).toBe("payments");
    expect(classifyBrowserAction("click", "পোস্ট করুন", "", false)).toBe("publication");
    expect(classifyBrowserAction("click", "Send message", "", false)).toBe("external_messages");
    expect(classifyBrowserAction("click", "Next page", "", false)).toBe("browser_interaction");
    expect(classifyBrowserAction("type", "Search", "", false)).toBe("browser_interaction");
    expect(classifyBrowserAction("paste", "", "", false)).toBe("browser_interaction");
    expect(classifyBrowserAction("type", "PAN", "https://www.incometax.gov.in/x", true)).toBe(
      "official_forms",
    );
    expect(classifyBrowserAction("scroll", "", "", false)).toBe("browser_navigation");
  });

  it("redacts secrets and card numbers", () => {
    expect(redact("curl -H 'Authorization: Bearer abc.def' api_key=xyz 4111111111111111")).toBe(
      "curl -H 'Authorization: [redacted]' [redacted] [redacted]",
    );
    expect(redact("x".repeat(300)).length).toBe(241);
  });
});

describe.sequential("PermissionService", () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "sahkarmi-permissions-"));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("keeps Standard as the PC control engine until the owner picks Hands-on, and remembers it", async () => {
    const service = new PermissionService(root);
    await service.initialize();
    expect(service.get().desktopEngine).toBe("standard");
    expect(service.get().handsOnAvailable).toBe(false);
    service.setHandsOnAvailable(true);
    expect(service.get().handsOnAvailable).toBe(true);
    await service.setDesktopEngine("handson");
    await expect(
      service.setDesktopEngine(
        "other" as unknown as Parameters<typeof service.setDesktopEngine>[0],
      ),
    ).rejects.toThrow("Unknown desktop engine");
    const reloaded = new PermissionService(root);
    await reloaded.initialize();
    expect(reloaded.get().desktopEngine).toBe("handson");
  });

  it("offers Always allow after three allows, never for risky kinds, per coworker, and remembers it", async () => {
    const service = new PermissionService(root);
    await service.initialize();
    expect(service.alwaysOffered("maya", "file_create")).toBe(false);
    await service.noteAllowed("maya", "file_create");
    await service.noteAllowed("maya", "file_create");
    expect(service.alwaysOffered("maya", "file_create")).toBe(false);
    expect(await service.noteAllowed("maya", "file_create")).toBe(3);
    expect(service.alwaysOffered("maya", "file_create")).toBe(true);
    // Another coworker has its own count.
    expect(service.alwaysOffered("ravi", "file_create")).toBe(false);
    // Money, messages, posting, deleting, installing and commands always ask.
    for (const risky of [
      "payments",
      "external_messages",
      "publication",
      "file_delete",
      "app_updates",
      "shell",
    ] as const) {
      for (let i = 0; i < 4; i += 1) await service.noteAllowed("maya", risky);
      expect(service.alwaysOffered("maya", risky)).toBe(false);
      await expect(service.allowAlways("maya", risky)).rejects.toThrow("always asks");
    }
    const state = await service.allowAlways("maya", "file_create");
    const grant = state.grants.find((entry) => entry.always);
    expect(grant).toMatchObject({ botId: "maya", category: "file_create", usesLeft: null });
    expect(Date.parse(grant?.expiresAt ?? "") - Date.now()).toBeGreaterThan(10 * 365 * 86_400_000);
    // Saved once: not offered again; the counts and the grant survive a restart.
    expect(service.alwaysOffered("maya", "file_create")).toBe(false);
    const reloaded = new PermissionService(root);
    await reloaded.initialize();
    expect(reloaded.get().grants.some((entry) => entry.always)).toBe(true);
    await reloaded.revokeGrant(grant?.id ?? "");
    expect(reloaded.alwaysOffered("maya", "file_create")).toBe(true);
  });

  it("persists levels, rejects unsafe levels and consumes limited grants", async () => {
    const service = new PermissionService(root);
    await service.initialize();
    await expect(service.setLevel("payments", "auto")).rejects.toThrow("not allowed");
    await service.setLevel("shell", "deny");
    await service.addGrant({
      category: "publication",
      botId: null,
      hours: 1,
      maxUses: 1,
      note: "Post the Diwali offer",
    });
    const reloaded = new PermissionService(root);
    await reloaded.initialize();
    expect(reloaded.get().levels.shell).toBe("deny");
    expect(reloaded.get().grants).toHaveLength(1);

    const first = await reloaded.authorize(
      { botId: "kavya", provider: "claude", category: "publication", action: "post", paths: [] },
      ROOTS,
    );
    expect(first.allowed).toBe(true);
    expect(reloaded.get().grants).toHaveLength(0);
    // No asker is attached, so a second publication is refused rather than silently allowed.
    const second = await reloaded.authorize(
      { botId: "kavya", provider: "claude", category: "publication", action: "post", paths: [] },
      ROOTS,
    );
    expect(second.allowed).toBe(false);
    expect(reloaded.audit().map((entry) => entry.decision)).toEqual(["denied", "allowed"]);
  });

  it("asks the owner, records the outcome and never logs secrets", async () => {
    const service = new PermissionService(root);
    await service.initialize();
    await service.setAskStyle("balanced");
    const asked: string[] = [];
    service.setAsker(async (pending) => {
      asked.push(pending.action);
      return "approved";
    });
    const result = await service.authorize(
      {
        botId: "asha",
        provider: "codex",
        category: "shell",
        action: "deploy --token=supersecret123",
        paths: [],
      },
      ROOTS,
    );
    expect(result.allowed).toBe(true);
    expect(asked[0]).not.toContain("supersecret123");
    const file = await readFile(join(root, "permission-audit.json"), "utf8");
    expect(file).not.toContain("supersecret123");
    expect(service.audit()[0]).toMatchObject({ decision: "approved", category: "shell" });
    // Plain automatic reads are recorded too, in their own ring, and written in one go later.
    await service.authorize(
      { botId: "asha", provider: "codex", category: "file_read", action: "cat", paths: [] },
      ROOTS,
    );
    expect(service.audit()).toHaveLength(2);
    expect(service.audit().find((entry) => entry.level === "auto")).toMatchObject({
      decision: "allowed",
      effective: "allow",
      category: "file_read",
    });
    // The owner's decision log is unchanged by automatic entries.
    const ownerLog = JSON.parse(await readFile(join(root, "permission-audit.json"), "utf8"));
    expect(ownerLog.entries).toHaveLength(1);
    await service.clearAudit();
    expect(service.audit()).toHaveLength(0);
  });

  it("records automatic decisions in a bounded, redacted ring that survives a restart", async () => {
    let clock = Date.parse("2026-11-06T10:00:00Z");
    const service = new PermissionService(root, () => {
      clock += 1_000;
      return new Date(clock);
    });
    await service.initialize();
    for (let index = 0; index < 1_005; index += 1) {
      await service.authorize(
        {
          botId: "asha",
          provider: "claude",
          category: "research",
          action: `WebFetch https://x.example/?api_key=topsecret${index}`,
          paths: [],
        },
        ROOTS,
      );
    }
    expect(service.audit()).toHaveLength(1_000);
    expect(JSON.stringify(service.audit())).not.toContain("topsecret");
    // Newest first.
    expect(service.audit()[0]?.at > (service.audit()[999]?.at ?? "")).toBe(true);
    await service.flushAudit();
    const auto = JSON.parse(await readFile(join(root, "permission-audit-auto.json"), "utf8"));
    expect(auto.entries).toHaveLength(1_000);
    const reloaded = new PermissionService(root);
    await reloaded.initialize();
    expect(reloaded.audit()).toHaveLength(1_000);
  });

  it("gives the owner's card the whole command with its line breaks, secrets still hidden", async () => {
    const service = new PermissionService(root);
    await service.initialize();
    await service.setAskStyle("balanced");
    const seen: Array<{ action: string; detail?: string }> = [];
    service.setAsker(async (pending) => {
      seen.push({ action: pending.action, detail: pending.detail });
      return "rejected";
    });
    const command = `echo ${"a".repeat(300)}\nrm -rf C:/x --token=supersecret123`;
    await service.authorize(
      { botId: "asha", provider: "claude", category: "file_delete", action: command, paths: [] },
      ROOTS,
    );
    expect(seen[0]?.action.length).toBeLessThanOrEqual(241);
    expect(seen[0]?.detail).toContain("\nrm -rf C:/x");
    expect(seen[0]?.detail).toContain("a".repeat(300));
    expect(seen[0]?.detail).not.toContain("supersecret123");
  });

  it("a damaged file is no new install: it never becomes Least by itself", async () => {
    await writeFile(join(root, "permissions.json"), '{"version":1,"levels":{"shell":"de');
    const service = new PermissionService(root);
    await service.initialize();
    expect(service.isFresh).toBe(false);
    expect(service.get().askStyle).toBe("balanced");
    const again = new PermissionService(root);
    await again.initialize();
    expect(again.isFresh).toBe(false);
  });

  it("falls back to safe defaults when the stored file has unknown values", async () => {
    await writeFile(
      join(root, "permissions.json"),
      JSON.stringify({ version: 1, levels: { payments: "auto", shell: "bogus" }, grants: [] }),
    );
    const service = new PermissionService(root);
    await service.initialize();
    expect(service.get().levels.payments).toBe("ask");
    expect(service.get().levels.shell).toBe("ask");
  });
});

describe("Ask me less", () => {
  const roots = ["C:\\work\\maya"];
  const policy = (askLess: boolean) =>
    ({ levels: { ...DEFAULT_PERMISSION_LEVELS }, grants: [], autoMode: false, askLess }) as never;
  const ask = (category: string, detail = "", paths: string[] = []) =>
    ({ botId: "maya", category, action: "", detail, paths }) as never;

  it("lets everyday steps on this computer run, and nothing else", () => {
    const on = policy(true);
    // A file outside the coworker's folder and an ordinary script: no longer asked.
    expect(decide(on, ask("file_create", "", ["D:\\Reports\\list.xlsx"]), roots).effective).toBe(
      "allow",
    );
    expect(decide(on, ask("shell", "python make_report.py"), roots).effective).toBe("allow");
    // Deleting, installing, internet commands, key files and the sensitive kinds still ask.
    expect(decide(on, ask("shell", "Remove-Item old.txt"), roots).effective).toBe("ask");
    expect(decide(on, ask("shell", "pip install requests"), roots).effective).toBe("ask");
    expect(decide(on, ask("shell", "curl https://example.com/x"), roots).effective).toBe("ask");
    expect(decide(on, ask("file_delete", "", ["C:\\work\\maya\\a.txt"]), roots).effective).toBe(
      "ask",
    );
    expect(decide(on, ask("payments"), roots).effective).toBe("ask");
    expect(decide(on, ask("external_messages"), roots).effective).toBe("ask");
  });

  it("changes nothing while it is off", () => {
    const off = policy(false);
    expect(decide(off, ask("shell", "python make_report.py"), roots).effective).toBe("ask");
    expect(decide(off, ask("file_create", "", ["D:\\Reports\\list.xlsx"]), roots).effective).toBe(
      "ask",
    );
    expect(everydayOnThisComputer(ask("shell", "python make_report.py"))).toBe(true);
    expect(everydayOnThisComputer(ask("shell", "git push origin main"))).toBe(false);
  });
});

describe("How much should coworkers ask? (A11 G2 layer 1)", () => {
  const least = () => policy({ askStyle: "least" });
  const every = () => policy({ askStyle: "every" });

  it("Least: normal work never asks, deleting outside the folders included (undo protects)", () => {
    for (const category of ["file_read", "file_modify", "file_create", "downloads"] as const) {
      expect(decide(least(), request(category, ["/elsewhere/a.txt"]), ROOTS).effective).toBe(
        "allow",
      );
    }
    expect(decide(least(), request("file_delete", ["/elsewhere/old.txt"]), ROOTS).effective).toBe(
      "allow",
    );
    expect(
      decide(least(), { ...request("shell"), action: "npm install && npm run build" }, ROOTS)
        .effective,
    ).toBe("allow");
  });

  it("asks in every style before a command that mails, posts or writes to a server", () => {
    for (const [command, kind] of [
      ["Send-MailMessage -To a@b.example -Subject Hi", "external_messages"],
      ['python -c "import smtplib; smtplib.SMTP(1)"', "external_messages"],
      ["git push origin main", "publication"],
      ["npm run build && npm publish", "publication"],
      ["curl -X POST https://api.example.com/orders -d '{}'", "business_actions"],
      ["curl --json '{}' https://api.example.com/orders", "business_actions"],
      ["irm https://api.example.com/orders -Method Post -Body $b", "business_actions"],
      ["rm a.txt; curl -T b.txt https://files.example.com/", "business_actions"],
    ] as const) {
      const step = classifyClaudeTool("Bash", { command });
      expect(step.category, command).toBe(kind);
      const asked = { ...request(step.category, step.paths), ...step };
      for (const askStyle of ["least", "balanced", "every"] as const) {
        const now = decide(policy({ askStyle, autoMode: true }), asked, ROOTS);
        expect(now.effective, `${askStyle}: ${command}`).toBe("ask");
      }
    }
    // Looking at the web, or trying a program on this PC, is no send.
    expect(classifyCommand("curl https://example.com/a -o a.zip")).toBe("shell");
    expect(classifyCommand("curl -X POST http://localhost:3000/login -d a=1")).toBe("shell");
    expect(classifyCommand("curl -d a=1 http://localhost:1 https://x.example")).toBe(
      "business_actions",
    );
  });

  it("a tool call named by a sentence is judged by its first word", () => {
    expect(classifyAcpTool("other", "Send email to a@b.example", [], {})).toBe("external_messages");
    expect(classifyAcpTool(null, "Publish the page", [], null)).toBe("publication");
    expect(classifyAcpTool("other", "Read the post about sending", [], {})).toBe("shell");
  });

  it("Least: still asks for money, messages, posting, forms, and commands that wipe or format", () => {
    for (const sensitive of [
      "payments",
      "external_messages",
      "publication",
      "official_forms",
    ] as const) {
      expect(decide(least(), request(sensitive), ROOTS).effective).toBe("ask");
    }
    // By the way a real command comes in: its kind is found by the app, not given by the test.
    for (const command of [
      "rm -rf ~/Documents",
      "rm -r -f /home/example",
      'rm -rf "C:/Users/example"',
      "rmdir /s /q C:\\Users",
      "del /s *.docx",
      "Remove-Item -Recurse C:\\Users\\example",
      `echo ${"a".repeat(300)}; format d:`,
    ]) {
      const step = classifyClaudeTool("Bash", { command });
      const asked = { ...request(step.category, step.paths), ...step };
      expect(decide(least(), asked, ROOTS).effective, command).toBe("ask");
    }
    for (const command of ["rm old.txt", "rm -rf node_modules", "del draft.txt"]) {
      const step = classifyClaudeTool("Bash", { command });
      const asked = { ...request(step.category, step.paths), ...step };
      expect(decide(least(), asked, ROOTS).effective, command).toBe("allow");
    }
    for (const [tool, kind] of [
      ["mcp__whatsapp__send_message", "external_messages"],
      ["mcp__bank__create_payment", "payments"],
      ["mcp__social__publishPost", "publication"],
      ["mcp__crm__delete_contact", "business_actions"],
      ["mcp__bank__list_payments", "shell"],
      ["mcp__bank__get_payment", "shell"],
      ["mcp__gmail__send_draft", "external_messages"],
      ["mcp__wa__send_list_message", "external_messages"],
      ["mcp__crm__find_and_delete", "business_actions"],
      ["mcp__tasks__add_comment", "publication"],
      ["mcp__notes__create_note", "shell"],
    ] as const) {
      expect(classifyClaudeTool(tool, {}).category, tool).toBe(kind);
      expect(classifyAcpTool("other", tool, [], {}), tool).toBe(kind);
    }
    for (const action of [
      "format D: /q",
      "diskpart clean",
      "rmdir /s /q C:Users",
      "rm -rf /",
      "reg delete HKLMSoftwareX /f",
    ]) {
      expect(decide(least(), { ...request("shell"), action }, ROOTS).effective).toBe("ask");
    }
  });

  it("Least: wiping a folder asks outside the coworker's own ones, never inside them (C11)", () => {
    const own = ["C:\\Work\\Asha", "C:\\Work\\Shared"];
    const says = (command: string) => {
      const step = classifyClaudeTool("Bash", { command });
      const asked = { ...request(step.category, step.paths), ...step };
      return decide(least(), asked, own).effective;
    };
    for (const command of [
      "del /f /s /q C:\\Users\\me\\Pictures",
      "rd /q /s C:\\Users\\me\\Pictures",
      'ri -r "C:\\Users\\me\\My Papers"',
      "ri -Force -r $HOME\\Documents",
      "Format-Volume -DriveLetter D",
      "Clear-Disk -Number 1 -RemoveData",
      "robocopy C:\\Work\\Asha\\empty C:\\Users\\me\\Documents /MIR",
      "robocopy /MIR C:\\Work\\Asha\\empty C:\\Users\\me\\Documents",
      "git -C C:\\Code\\shop clean -fdx",
      "cd C:\\Code\\shop && git clean -fdx",
      "cd C:\\Users\\me; del /q /s *.txt",
    ]) {
      expect(says(command), command).toBe("ask");
    }
    // A Windows path is a full path only on Windows; elsewhere the app rightly asks.
    if (process.platform !== "win32") return;
    for (const command of [
      "del /f /s /q C:\\Work\\Asha\\old",
      "rd /q /s build",
      "ri -r C:\\Work\\Shared\\draft",
      "git clean -fdx",
      "cd C:\\Work\\Asha\\site && git clean -fd",
      "robocopy C:\\Users\\me\\Documents C:\\Work\\Asha\\copy /MIR",
      "robocopy C:\\Work\\Asha C:\\Users\\me\\Documents /E",
      "git clean -n",
      "git -C C:\\Code\\shop status",
      "ri C:\\Users\\me\\report-r.txt",
    ]) {
      expect(says(command), command).toBe("allow");
    }
  });

  it("commands that write to a server, by their short switches too (C12)", () => {
    for (const command of [
      `curl -d'{"a":1}' https://api.shop.example/orders`,
      "curl -d@order.json https://api.shop.example/orders",
      "curl -sSd @order.json https://api.shop.example/orders",
      "curl -F file=@a.png https://api.shop.example/up",
      "gh repo delete me/shop --yes",
      "gh api -X POST repos/me/x/issues",
      "gh api repos/me/x/issues -f title=a",
      "gh workflow run deploy.yml",
      "aws s3 rm s3://b --recursive",
      "aws s3 sync . s3://b --delete",
      "scp a.txt me@host:/srv/",
      "rsync -a site/ web.example:/srv && echo ok",
    ]) {
      expect(classifyCommand(command), command).toMatch(/business_actions|publication/);
    }
    for (const command of [
      "curl -fsSL https://example.com/a.sh -o a.sh",
      "curl -f https://example.com/a",
      "curl -D head.txt https://example.com/a",
      "curl -G -d q=tea https://example.com/search",
      "gh api repos/me/x/issues",
      "gh api -X GET search/issues -f q=bug",
      "gh api graphql -f query='query { viewer { login } }'",
      "gh repo view me/shop",
      "aws s3 cp s3://b/a.csv a.csv",
      "scp me@host:/srv/a.txt a.txt",
      "scp me@host:/srv/a.txt C:\\Work\\a.txt",
    ]) {
      expect(classifyCommand(command), command).not.toMatch(/business_actions|publication/);
    }
  });

  it("More protection: each switch asks for its own kind and nothing else, and all start off", () => {
    const shell = (action: string) => ({ ...request("shell"), action });
    const outside = { ...shell("node build.js"), taint: { source: "a web page" } };
    const cases = [
      ["system", request("file_modify", ["C:\\Windows\\System32\\drivers\\etc\\hosts"])],
      ["system", shell('copy a.dll "C:\\Program Files\\App\\"')],
      ["delete-outside", request("file_delete", ["/elsewhere/old.txt"])],
      ["install-all", shell("winget install Git.Git")],
      ["install-all", shell("msiexec /i setup.msi")],
      ["after-outside", outside],
    ] as const;
    for (const [one, step] of cases) {
      const others = PROTECTIONS.filter((item) => item !== one);
      const ask = (protections: Protection[]) =>
        decide(policy({ askStyle: "least", protections }), step, ROOTS).effective;
      expect([ask([]), ask(others), ask([one])], one).toEqual(["allow", "allow", "ask"]);
    }
    const all = policy({ askStyle: "least", protections: [...PROTECTIONS] });
    // Building software stays a task without questions, also with everything on.
    for (const action of ["npm install", "winget install Git.Git --scope user", "pip install x"]) {
      expect(decide(all, shell(action), ROOTS).effective, action).toBe("allow");
    }
    expect(decide(all, request("file_modify", ["/data/shared/usr/a.txt"]), ROOTS).effective).toBe(
      "allow",
    );
  });

  it("Ask every time asks for everything; Block stays Block", () => {
    expect(
      decide(every(), request("file_read", ["/data/coworkers/asha/a.txt"]), ROOTS).effective,
    ).toBe("ask");
    const blocked = policy({
      askStyle: "every",
      levels: { ...DEFAULT_PERMISSION_LEVELS, shell: "deny" },
    });
    expect(decide(blocked, request("shell"), ROOTS).effective).toBe("deny");
  });

  it("Balanced keeps today's rules (deleting outside the folders asks)", () => {
    const balanced = policy({ askStyle: "balanced", autoMode: true });
    expect(decide(balanced, request("file_delete", ["/elsewhere/x"]), ROOTS).effective).toBe("ask");
  });
});

describe("the default answer to 'How much should coworkers ask?' (A14)", () => {
  it("keeps how much coworkers ask, and the extra switches, over a restart", async () => {
    const root = await mkdtemp(join(tmpdir(), "sahkarmi-ask-style-"));
    try {
      const service = new PermissionService(root);
      await service.initialize();
      for (const style of ["least", "every"] as const) {
        await service.setAskStyle(style);
        await service.setProtection("system", true);
        const again = new PermissionService(root);
        await again.initialize();
        expect(again.get().askStyle).toBe(style);
        expect(again.get().protections).toEqual(["system"]);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("a new install starts on Least; an existing setup without the field stays Balanced", async () => {
    const fresh = await mkdtemp(join(tmpdir(), "sahkarmi-ask-"));
    try {
      const service = new PermissionService(join(fresh, "new"));
      await service.initialize();
      // The app starts a new install on Least (main/index.ts reads isFresh).
      expect(service.isFresh).toBe(true);
      const existing = join(fresh, "old");
      await mkdir(existing, { recursive: true });
      await writeFile(
        join(existing, "permissions.json"),
        JSON.stringify({ version: 1, levels: DEFAULT_PERMISSION_LEVELS, grants: [] }),
      );
      const kept = new PermissionService(existing);
      await kept.initialize();
      expect(kept.isFresh).toBe(false);
      expect(kept.get().askStyle).toBe("balanced");
    } finally {
      await rm(fresh, { recursive: true, force: true });
    }
  });
});
