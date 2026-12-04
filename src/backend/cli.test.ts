// @vitest-environment node

import { copyFile, mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  CodexCliError,
  cachedCliVersion,
  flushCliVersionCache,
  managedOpenCodePaths,
  managedRuntimeBinary,
  managedToolBinary,
  orderClaudeCandidates,
  parseClaudeVersion,
  parseCodexVersion,
  resolveClaudeCli,
  resolveCodexCli,
  setCliVersionCache,
  setRuntimeDirectory,
  setToolsDirectory,
  windowsFallbackPaths,
} from "./cli";

const onWindows = process.platform === "win32";
const nodeVersion = process.version.replace(/^v/, "");
const scratch: string[] = [];
const savedEnv: Record<string, string | undefined> = {};
const ENV_KEYS = ["SAHKARMI_CODEX_PATH", "SAHKARMI_CLAUDE_PATH"];

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
});

afterEach(async () => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  setToolsDirectory("");
  setRuntimeDirectory("");
  setCliVersionCache(null);
  await Promise.all(scratch.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function freshDir(label = "sahkarmi-cli-spec-"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), label));
  scratch.push(dir);
  return dir;
}

/** A Windows batch file in a folder whose name has spaces. */
async function batchScript(name: string, body: string): Promise<string> {
  const dir = join(await freshDir(), "Program Files With Space");
  await mkdir(dir, { recursive: true });
  const file = join(dir, name);
  await writeFile(file, `@echo off\r\n${body}\r\n`);
  return file;
}

describe("CodexCliError", () => {
  it("is an Error with a public code and its own name", () => {
    const error = new CodexCliError("broken", "outdated");
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe("broken");
    expect(error.code).toBe("outdated");
    expect(error.name).toBe("CodexCliError");
  });
});

describe("parseCodexVersion", () => {
  it.each([
    ["codex-cli 0.150.2\n", "0.150.2"],
    ["CODEX-CLI   1.0.0", "1.0.0"],
    ["0.144.1", "0.144.1"],
    ["codex-cli 00.150.07 (build abc)", "0.150.7"],
    ["warning: something\ncodex-cli 0.200.10\n", "0.200.10"],
  ])("reads %j as %s", (output, expected) => {
    expect(parseCodexVersion(output)).toBe(expected);
  });

  it("rejects output without a version", () => {
    let caught: unknown;
    try {
      parseCodexVersion("codex dev-build");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(CodexCliError);
    expect(caught).toMatchObject({
      code: "invalid",
      message: "Unable to read the Codex CLI version.",
    });
  });
});

describe("parseClaudeVersion", () => {
  it.each([
    ["2.0.14 (Claude Code)\n", "2.0.14"],
    ["1.2.3", "1.2.3"],
    ["claude 03.04.05 (claude code)", "3.4.5"],
  ])("reads %j as %s", (output, expected) => {
    expect(parseClaudeVersion(output)).toBe(expected);
  });

  it("rejects output without a version", () => {
    expect(() => parseClaudeVersion("Claude preview")).toThrow(
      expect.objectContaining({
        code: "invalid",
        message: "Unable to read the Claude CLI version.",
      }),
    );
  });
});

describe("windowsFallbackPaths", () => {
  const home = "C:\\Users\\Asha Rao";
  const env = {
    APPDATA: "C:\\Users\\Asha Rao\\AppData\\Roaming",
    LOCALAPPDATA: "C:\\Users\\Asha Rao\\AppData\\Local",
  };

  it("lists the Codex locations in order", () => {
    expect(windowsFallbackPaths("codex", home, env)).toEqual([
      "C:\\Users\\Asha Rao\\AppData\\Local\\Programs\\OpenAI\\Codex\\bin\\codex.exe",
      "C:\\Users\\Asha Rao\\AppData\\Roaming\\npm\\codex.cmd",
      "C:\\Users\\Asha Rao\\.local\\bin\\codex.exe",
      "C:\\Users\\Asha Rao\\.bun\\bin\\codex.exe",
      "C:\\Users\\Asha Rao\\.bun\\bin\\codex.cmd",
      "C:\\Users\\Asha Rao\\AppData\\Local\\pnpm\\codex.exe",
      "C:\\Users\\Asha Rao\\AppData\\Local\\pnpm\\codex.cmd",
    ]);
  });

  it("lists the Claude locations in order", () => {
    expect(windowsFallbackPaths("claude", home, env)).toEqual([
      "C:\\Users\\Asha Rao\\AppData\\Local\\Microsoft\\WinGet\\Links\\claude.exe",
      "C:\\Users\\Asha Rao\\AppData\\Roaming\\npm\\claude.cmd",
      "C:\\Users\\Asha Rao\\.local\\bin\\claude.exe",
      "C:\\Users\\Asha Rao\\.bun\\bin\\claude.exe",
      "C:\\Users\\Asha Rao\\.bun\\bin\\claude.cmd",
      "C:\\Users\\Asha Rao\\AppData\\Local\\pnpm\\claude.exe",
      "C:\\Users\\Asha Rao\\AppData\\Local\\pnpm\\claude.cmd",
    ]);
  });

  it("uses only the home folder when the app-data variables are missing or blank", () => {
    expect(
      windowsFallbackPaths("opencode", "D:\\home", { APPDATA: "  ", LOCALAPPDATA: "" }),
    ).toEqual([
      "D:\\home\\.local\\bin\\opencode.exe",
      "D:\\home\\.bun\\bin\\opencode.exe",
      "D:\\home\\.bun\\bin\\opencode.cmd",
    ]);
  });

  it("trims the app-data variables", () => {
    expect(windowsFallbackPaths("tool", "H:\\", { APPDATA: " R:\\Roaming " })).toContain(
      "R:\\Roaming\\npm\\tool.cmd",
    );
  });
});

describe("resolveCodexCli with SAHKARMI_CODEX_PATH", () => {
  it("uses the configured program and reports its version", async () => {
    process.env.SAHKARMI_CODEX_PATH = `  ${process.execPath}  `;
    await expect(resolveCodexCli()).resolves.toEqual({
      executable: process.execPath,
      version: nodeVersion,
    });
  });

  it("says Codex is missing when the configured file does not exist", async () => {
    process.env.SAHKARMI_CODEX_PATH = join(await freshDir(), "no-codex.exe");
    await expect(resolveCodexCli()).rejects.toMatchObject({
      name: "CodexCliError",
      code: "missing",
      message: "Codex CLI was not found. Install Codex, run `codex login`, then restart Sahkarmi.",
    });
  });

  it("looks nowhere else, not even at the copy the Connect button downloaded", async () => {
    const tools = await freshDir();
    await mkdir(join(tools, "codex", "bin"), { recursive: true });
    await copyFile(
      process.execPath,
      join(tools, "codex", "bin", onWindows ? "codex.exe" : "codex"),
    );
    setToolsDirectory(tools);
    const runtime = await freshDir();
    await mkdir(join(runtime, "codex", "9.9.9", "bin"), { recursive: true });
    await copyFile(
      process.execPath,
      join(runtime, "codex", "9.9.9", "bin", onWindows ? "codex.exe" : "codex"),
    );
    setRuntimeDirectory(runtime);
    process.env.SAHKARMI_CODEX_PATH = join(tools, "elsewhere.exe");
    await expect(resolveCodexCli()).rejects.toMatchObject({ code: "missing" });
  });

  it.runIf(onWindows)(
    "accepts exactly the minimum version through an npm-style script",
    async () => {
      process.env.SAHKARMI_CODEX_PATH = await batchScript("codex.cmd", "echo codex-cli 0.144.1");
      await expect(resolveCodexCli()).resolves.toMatchObject({ version: "0.144.1" });
    },
  );

  it.runIf(onWindows)("refuses a Codex older than 0.144.1", async () => {
    process.env.SAHKARMI_CODEX_PATH = await batchScript("codex.cmd", "echo codex-cli 0.144.0");
    await expect(resolveCodexCli()).rejects.toMatchObject({
      code: "outdated",
      message: "Codex CLI 0.144.0 is too old. Sahkarmi requires 0.144.1 or newer.",
    });
  });

  it.runIf(onWindows)("reports a Codex that exists but fails to start", async () => {
    process.env.SAHKARMI_CODEX_PATH = await batchScript("codex.cmd", "exit /b 3");
    await expect(resolveCodexCli()).rejects.toMatchObject({
      code: "invalid",
      message:
        "Codex CLI was found but could not be started. Run `codex --version` in a new terminal.",
    });
  });

  it.runIf(onWindows)("reports a Codex whose version cannot be read", async () => {
    process.env.SAHKARMI_CODEX_PATH = await batchScript("codex.bat", "echo hello there");
    await expect(resolveCodexCli()).rejects.toMatchObject({
      code: "invalid",
      message:
        "Codex CLI was found but could not be started. Run `codex --version` in a new terminal.",
    });
  });
});

describe("resolveClaudeCli with SAHKARMI_CLAUDE_PATH", () => {
  it("uses the configured program and ignores the bundled list", async () => {
    process.env.SAHKARMI_CLAUDE_PATH = process.execPath;
    await expect(resolveClaudeCli([join(tmpdir(), "bundled-claude.exe")])).resolves.toEqual({
      executable: process.execPath,
      version: nodeVersion,
    });
  });

  it("says Claude is missing even when a bundled binary exists", async () => {
    process.env.SAHKARMI_CLAUDE_PATH = join(await freshDir(), "no-claude.exe");
    await expect(resolveClaudeCli([process.execPath])).rejects.toMatchObject({
      code: "missing",
      message:
        "Claude CLI was not found. Install Claude Code, run `claude auth login`, then restart Sahkarmi.",
    });
  });

  it.runIf(onWindows)("starts an npm-style script in a folder with spaces", async () => {
    process.env.SAHKARMI_CLAUDE_PATH = await batchScript(
      "claude.cmd",
      "echo 2.1.231 (Claude Code)",
    );
    await expect(resolveClaudeCli([])).resolves.toMatchObject({ version: "2.1.231" });
  });

  it.runIf(onWindows)("has no minimum version", async () => {
    process.env.SAHKARMI_CLAUDE_PATH = await batchScript("claude.cmd", "echo 0.0.1 (Claude Code)");
    await expect(resolveClaudeCli([])).resolves.toMatchObject({ version: "0.0.1" });
  });

  it.runIf(onWindows)("reports a Claude that exists but fails to start", async () => {
    process.env.SAHKARMI_CLAUDE_PATH = await batchScript("claude.cmd", "exit /b 1");
    await expect(resolveClaudeCli([])).rejects.toMatchObject({
      code: "invalid",
      message:
        "Claude CLI was found but could not be started. Run `claude --version` in a new terminal.",
    });
  });
});

describe("OpenCode runtime that Sahkarmi downloaded", () => {
  it("offers the newest runtime it downloaded", async () => {
    const root = await freshDir("sahkarmi-cli-runtime-");
    await mkdir(join(root, "opencode", "1.19.3"), { recursive: true });
    await mkdir(join(root, "opencode", "1.20.0"), { recursive: true });
    await writeFile(join(root, "opencode", "1.20.0", "opencode.exe"), "binary");
    setRuntimeDirectory(root);
    expect(managedOpenCodePaths("win32")).toEqual([
      join(root, "opencode", "1.20.0", "opencode.exe"),
    ]);
    setRuntimeDirectory("");
    expect(managedOpenCodePaths("win32")).toEqual([]);
  });

  it("offers nothing when no runtime was downloaded", async () => {
    const root = await freshDir("sahkarmi-cli-runtime-");
    setRuntimeDirectory(root);
    expect(managedOpenCodePaths("win32")).toEqual([]);
    setRuntimeDirectory("");
  });
});

describe("Claude Code and Codex copies that Sahkarmi downloaded", () => {
  it("uses the newest finished copy and skips half-finished folders", async () => {
    const root = await freshDir("sahkarmi-cli-runtime-");
    await mkdir(join(root, "claude", "2.1.304"), { recursive: true });
    await writeFile(join(root, "claude", "2.1.304", "claude.exe"), "binary");
    await mkdir(join(root, "claude", "2.1.310.partial-1"), { recursive: true });
    await writeFile(join(root, "claude", "2.1.310.partial-1", "claude.exe"), "binary");
    await mkdir(join(root, "claude", "2.1.400"), { recursive: true });
    await mkdir(join(root, "codex", "0.164.0", "bin"), { recursive: true });
    await writeFile(join(root, "codex", "0.164.0", "bin", "codex.exe"), "binary");
    setRuntimeDirectory(root);
    expect(managedRuntimeBinary("claude", "win32")).toBe(
      join(root, "claude", "2.1.304", "claude.exe"),
    );
    expect(managedRuntimeBinary("codex", "win32")).toBe(
      join(root, "codex", "0.164.0", "bin", "codex.exe"),
    );
    expect(managedToolBinary("codex", "x", "linux")).toBe(join("x", "bin", "codex"));
    setRuntimeDirectory("");
    expect(managedRuntimeBinary("claude", "win32")).toBeNull();
  });
});

describe("remembered CLI versions", () => {
  afterEach(() => setCliVersionCache(null));

  it.runIf(process.platform === "win32")(
    "asks an unchanged executable for its version once; npm shims are always asked",
    async () => {
      const root = await freshDir("sahkarmi-cli-test-");
      const cacheFile = join(root, "cli-versions.json");
      const tool = join(root, "tool.exe");
      await copyFile(process.execPath, tool);
      setCliVersionCache(cacheFile);
      expect((await cachedCliVersion(tool)).trim()).toBe(process.version);
      await flushCliVersionCache();
      const saved = JSON.parse(await readFile(cacheFile, "utf8"));
      expect(saved.entries[tool].stdout.trim()).toBe(process.version);

      // A fresh start with the same file: the remembered answer, without running it.
      saved.entries[tool].stdout = "remembered 9.9.9";
      await writeFile(cacheFile, JSON.stringify(saved));
      setCliVersionCache(cacheFile);
      expect(await cachedCliVersion(tool)).toBe("remembered 9.9.9");
      // The file changed (an update): asked again.
      const later = new Date(Date.now() + 60_000);
      await utimes(tool, later, later);
      expect((await cachedCliVersion(tool)).trim()).toBe(process.version);

      // A shim stays byte-identical when the package behind it updates: never remembered.
      const shim = join(root, "codex.cmd");
      await writeFile(shim, "@echo off\r\necho codex-cli 0.150.0\r\n");
      expect((await cachedCliVersion(shim)).trim()).toBe("codex-cli 0.150.0");
      await flushCliVersionCache();
      expect(JSON.parse(await readFile(cacheFile, "utf8")).entries[shim]).toBeUndefined();
    },
    30_000,
  );
});

describe("orderClaudeCandidates", () => {
  it("never puts a Windows .cmd ahead of a real executable or the bundled binary", () => {
    const found = [
      "C:/Users/o/AppData/Roaming/npm/claude",
      "C:/Users/o/AppData/Roaming/npm/claude.cmd",
      "C:/Users/o/.local/bin/claude.exe",
    ];
    const bundled = ["C:/app/claude.exe"];
    expect(orderClaudeCandidates(found, bundled, "win32")).toEqual([
      found[0],
      found[2],
      bundled[0],
      found[1],
    ]);
    expect(orderClaudeCandidates(found, bundled, "darwin")).toEqual([...found, ...bundled]);
  });
});
