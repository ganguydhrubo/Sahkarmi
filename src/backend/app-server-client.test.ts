// @vitest-environment node

import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  AppServerError,
  CodexAppServerClient,
  codexLaunch,
  npmNativeCodex,
  redactDiagnostic,
} from "./app-server-client";

const folders: string[] = [];
const running: CodexAppServerClient[] = [];

afterEach(async () => {
  await Promise.all(running.splice(0).map((client) => client.stop()));
  await Promise.all(
    folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })),
  );
});

/** A stand-in Codex that answers a few test methods over stdio, one JSON line each. */
const FAKE_SERVER = `
const out = (value) => process.stdout.write(JSON.stringify(value) + "\\n");
const waiting = new Map();
let pending = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (text) => {
  pending += text;
  let cut;
  while ((cut = pending.indexOf("\\n")) >= 0) {
    const raw = pending.slice(0, cut);
    pending = pending.slice(cut + 1);
    if (!raw.trim()) continue;
    const m = JSON.parse(raw);
    if (!m.method) {
      const origin = waiting.get(m.id);
      if (origin !== undefined) {
        waiting.delete(m.id);
        out({ id: origin, result: { answer: m } });
      }
      continue;
    }
    switch (m.method) {
      case "fake/args":
        out({ id: m.id, result: { argv: process.argv.slice(2), hasOther: "ANTHROPIC_API_KEY" in process.env, codexKey: process.env.OPENAI_API_KEY ?? null } });
        break;
      case "fake/echo": {
        const line = JSON.stringify({ id: m.id, result: { got: m.params } }) + "\\n";
        process.stdout.write(line.slice(0, 7));
        process.stdout.write(line.slice(7));
        break;
      }
      case "fake/ping":
        out({ method: "fake/pong", params: { seen: m.params ?? null, hadId: "id" in m } });
        break;
      case "fake/ask":
        waiting.set("srv-" + m.id, m.id);
        out({ method: "server/question", id: "srv-" + m.id, params: { q: "ok?" } });
        break;
      case "fake/fail":
        out({ id: m.id, error: { code: 409, message: "Thread is archived", data: { why: "old" } } });
        break;
      case "fake/bare-error":
        out({ id: m.id, error: { code: "nope" } });
        break;
      case "fake/noise":
        process.stdout.write("INFO a plain log line\\n[1,2,3]\\n");
        out({ id: 999999, result: "nobody asked" });
        out({ id: m.id, result: "after noise" });
        break;
      case "fake/stderr":
        process.stderr.write("auth with sk-abcdef1234567890 for owner@example.com\\n");
        out({ id: m.id, result: true });
        break;
      case "fake/crash-mid-line":
        process.stdout.write('{"id":' + m.id + ',"res');
        setTimeout(() => process.exit(3), 20);
        break;
      case "fake/silent":
        break;
    }
  }
});
`;

async function fakeCodex(folderName = ""): Promise<string> {
  const base = await mkdtemp(join(tmpdir(), "codex-spec-"));
  folders.push(base);
  const folder = folderName ? join(base, folderName) : base;
  await mkdir(folder, { recursive: true });
  const script = join(folder, "fake-codex.js");
  await writeFile(script, `#!/usr/bin/env node\n${FAKE_SERVER}`);
  if (process.platform === "win32") {
    const shim = join(folder, "codex.cmd");
    await writeFile(shim, `@node "%~dp0fake-codex.js" %*\r\n`);
    return shim;
  }
  await chmod(script, 0o755);
  return script;
}

function client(executable: string, timeoutMs = 5_000): CodexAppServerClient {
  const created = new CodexAppServerClient(executable, timeoutMs);
  running.push(created);
  return created;
}

async function until(check: () => boolean, ms = 5_000): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error("condition not met in time");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

describe("CodexAppServerClient session", () => {
  it("is a codex client that is not running until started", async () => {
    const codex = client(await fakeCodex());
    expect(codex.provider).toBe("codex");
    expect(codex.running).toBe(false);
    codex.start();
    expect(codex.running).toBe(true);
    codex.start();
    expect(codex.running).toBe(true);
  });

  it("starts app-server on stdio with only Codex's own keys", async () => {
    const saved = { ...process.env };
    process.env.ANTHROPIC_API_KEY = "anthropic-secret-for-test";
    process.env.OPENAI_API_KEY = "openai-secret-for-test";
    try {
      const codex = client(await fakeCodex());
      codex.start();
      const result = await codex.request<{
        argv: string[];
        hasOther: boolean;
        codexKey: string | null;
      }>("fake/args", {});
      expect(result.argv).toEqual(["app-server", "--listen", "stdio://"]);
      expect(result.hasOther).toBe(false);
      expect(result.codexKey).toBe("openai-secret-for-test");
    } finally {
      for (const key of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY"]) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  });

  it("matches responses to requests, even when written in pieces", async () => {
    const codex = client(await fakeCodex());
    codex.start();
    const [first, second] = await Promise.all([
      codex.request("fake/echo", { n: 1 }),
      codex.request("fake/echo", { n: 2 }),
    ]);
    expect(first).toEqual({ got: { n: 1 } });
    expect(second).toEqual({ got: { n: 2 } });
  });

  it("sends notifications with default params and emits incoming ones", async () => {
    const codex = client(await fakeCodex());
    const seen: unknown[] = [];
    codex.on("notification", (note) => seen.push(note));
    codex.start();
    codex.notify("fake/ping");
    codex.notify("fake/ping", { x: 1 });
    await until(() => seen.length === 2);
    expect(seen).toEqual([
      { method: "fake/pong", params: { seen: {}, hadId: false } },
      { method: "fake/pong", params: { seen: { x: 1 }, hadId: false } },
    ]);
  });

  it("emits server requests and sends answers back with respond and respondError", async () => {
    const codex = client(await fakeCodex());
    codex.start();
    let answerWithError = false;
    codex.on("request", (request) => {
      expect(request).toEqual({
        method: "server/question",
        id: expect.stringMatching(/^srv-/),
        params: { q: "ok?" },
      });
      if (answerWithError) codex.respondError(request.id, { code: -1, message: "no" });
      else codex.respond(request.id, { decision: "accept" });
    });
    const accepted = await codex.request<{ answer: unknown }>("fake/ask", {});
    expect(accepted.answer).toEqual({
      id: expect.stringMatching(/^srv-/),
      result: { decision: "accept" },
    });
    answerWithError = true;
    const refused = await codex.request<{ answer: unknown }>("fake/ask", {});
    expect(refused.answer).toEqual({
      id: expect.stringMatching(/^srv-/),
      error: { code: -1, message: "no" },
    });
  });

  it("rejects with AppServerError carrying code, message and data", async () => {
    const codex = client(await fakeCodex());
    codex.start();
    const failure = await codex.request("fake/fail", {}).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AppServerError);
    expect(failure).toMatchObject({
      name: "AppServerError",
      message: "Thread is archived",
      code: 409,
      data: { why: "old" },
    });
  });

  it("fills in defaults for an error without message or numeric code", async () => {
    const codex = client(await fakeCodex());
    codex.start();
    await expect(codex.request("fake/bare-error", {})).rejects.toMatchObject({
      message: "Unknown error",
      code: -1,
    });
  });

  it("times out with the client default or the per-call limit", async () => {
    const codex = client(await fakeCodex(), 40);
    codex.start();
    await expect(codex.request("fake/silent", {})).rejects.toThrow(
      "Codex request timed out: fake/silent",
    );
    await expect(codex.request("fake/silent", {}, 30)).rejects.toThrow("timed out");
    await expect(codex.request("fake/echo", { ok: 1 }, 5_000)).resolves.toEqual({
      got: { ok: 1 },
    });
  });

  it("refuses to send while not running", async () => {
    const codex = client(await fakeCodex());
    await expect(codex.request("fake/echo", {})).rejects.toThrow(
      "Codex App Server is not running.",
    );
    expect(() => codex.notify("x")).toThrow("Codex App Server is not running.");
    expect(() => codex.respond(1, {})).toThrow("Codex App Server is not running.");
    expect(() => codex.respondError(1, { code: 1, message: "m" })).toThrow(
      "Codex App Server is not running.",
    );
  });

  it("skips noise on stdout and reports it as a diagnostic", async () => {
    const codex = client(await fakeCodex("Program Files (x86) & more"));
    const notes: string[] = [];
    codex.on("diagnostic", (note) => notes.push(note));
    codex.start();
    await expect(codex.request("fake/noise", {})).resolves.toBe("after noise");
    expect(notes).toContain("Skipped a non-JSON line from Codex: INFO a plain log line");
    expect(notes).toContain("Skipped a non-JSON line from Codex: [1,2,3]");
    expect(codex.running).toBe(true);
  });

  it("passes stderr through redaction as diagnostics", async () => {
    const codex = client(await fakeCodex());
    const notes: string[] = [];
    codex.on("diagnostic", (note) => notes.push(note));
    codex.start();
    await codex.request("fake/stderr", {});
    await until(() => notes.some((note) => note.includes("auth with")));
    const line = notes.find((note) => note.includes("auth with")) ?? "";
    expect(line).toBe("auth with [redacted] for [redacted-email]");
  });

  it("reports a crash, fails pending calls and restarts cleanly", async () => {
    const codex = client(await fakeCodex());
    const exits: Error[] = [];
    codex.on("exit", (error) => exits.push(error));
    codex.start();
    const lost = codex.request("fake/crash-mid-line", {});
    await expect(lost).rejects.toThrow(/^Codex App Server exited with code 3\.$/);
    await until(() => exits.length === 1);
    expect(exits[0].message).toBe("Codex App Server exited with code 3.");
    expect(codex.running).toBe(false);

    codex.start();
    await expect(codex.request("fake/echo", { again: true })).resolves.toEqual({
      got: { again: true },
    });
  });

  it("stops quietly, failing pending calls, and can start again", async () => {
    const codex = client(await fakeCodex());
    const exits: Error[] = [];
    codex.on("exit", (error) => exits.push(error));
    codex.start();
    const pending = codex.request<never>("fake/silent", {}).catch((error: Error) => error);
    await codex.stop();
    expect((await pending).message).toBe("Codex App Server stopped.");
    expect(codex.running).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(exits).toEqual([]);
    await codex.stop();

    codex.start();
    await expect(codex.request("fake/echo", 5)).resolves.toEqual({ got: 5 });
  });
});

describe("codexLaunch", () => {
  it("runs anything that is not a Windows script directly", () => {
    const env = { PATH: "/bin" };
    expect(codexLaunch("/usr/bin/codex", ["a"], "linux", env)).toEqual({
      command: "/usr/bin/codex",
      args: ["a"],
      env,
      verbatim: false,
    });
    expect(codexLaunch("C:\\bin\\codex.cmd", ["a"], "darwin", env).command).toBe(
      "C:\\bin\\codex.cmd",
    );
    expect(codexLaunch("C:\\bin\\codex.exe", ["a"], "win32", env)).toMatchObject({
      command: "C:\\bin\\codex.exe",
      verbatim: false,
    });
  });

  it("wraps a script in cmd.exe with quoted parts when no native exe exists", () => {
    const env = { ComSpec: "  C:\\Windows\\system32\\cmd.exe  " };
    const launch = codexLaunch("C:\\My Tools\\Codex.BAT", ["app-server", "50%"], "win32", env);
    expect(launch).toEqual({
      command: "C:\\Windows\\system32\\cmd.exe",
      args: ["/d", "/s", "/c", '""C:\\My Tools\\Codex.BAT" "app-server" "50%%""'],
      env,
      verbatim: true,
    });
    expect(codexLaunch("C:\\x\\codex.cmd", [], "win32", { ComSpec: " " }).command).toBe("cmd.exe");
    expect(codexLaunch("C:\\x\\codex.cmd", [], "win32", {}).args.at(-1)).toBe(
      '""C:\\x\\codex.cmd""',
    );
  });

  it.runIf(process.arch === "x64" || process.arch === "arm64")(
    "starts the native exe behind an npm shim with the managed-package env",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "codex shim spec "));
      folders.push(root);
      const triple = process.arch === "x64" ? "x86_64-pc-windows-msvc" : "aarch64-pc-windows-msvc";
      const packageRoot = join(root, "node_modules", "@openai", "codex");
      const exe = join(packageRoot, "vendor", triple, "codex", "codex.exe");
      await mkdir(join(exe, ".."), { recursive: true });
      await writeFile(exe, "");
      const launch = codexLaunch(join(root, "codex.CMD"), ["app-server"], "win32", { KEEP: "1" });
      expect(launch).toEqual({
        command: exe,
        args: ["app-server"],
        env: { KEEP: "1", CODEX_MANAGED_PACKAGE_ROOT: packageRoot, CODEX_MANAGED_BY_NPM: "1" },
        verbatim: false,
      });
    },
  );
});

describe("npmNativeCodex", () => {
  async function shimFolder(): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), "codex-native-spec-"));
    folders.push(root);
    return root;
  }

  async function touch(path: string): Promise<void> {
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, "");
  }

  it("returns null for unsupported chips or when nothing is installed", async () => {
    const root = await shimFolder();
    expect(npmNativeCodex(join(root, "codex.cmd"), "ia32")).toBeNull();
    expect(npmNativeCodex(join(root, "codex.cmd"), "x64")).toBeNull();
  });

  it("prefers the nested platform package, then bin over codex folders", async () => {
    const root = await shimFolder();
    const packageRoot = join(root, "node_modules", "@openai", "codex");
    const nestedVendor = join(
      packageRoot,
      "node_modules",
      "@openai",
      "codex-win32-arm64",
      "vendor",
    );
    const siblingVendor = join(root, "node_modules", "@openai", "codex-win32-arm64", "vendor");
    const triple = "aarch64-pc-windows-msvc";
    await touch(join(siblingVendor, triple, "bin", "codex.exe"));
    await touch(join(nestedVendor, triple, "codex", "codex.exe"));
    await touch(join(packageRoot, "vendor", triple, "bin", "codex.exe"));
    const shim = join(root, "codex.cmd");

    expect(npmNativeCodex(shim, "arm64")).toEqual({
      executable: join(nestedVendor, triple, "codex", "codex.exe"),
      packageRoot,
    });
    await touch(join(nestedVendor, triple, "bin", "codex.exe"));
    expect(npmNativeCodex(shim, "arm64")?.executable).toBe(
      join(nestedVendor, triple, "bin", "codex.exe"),
    );
  });

  it("falls back to the sibling platform package, then the package's own vendor folder", async () => {
    const root = await shimFolder();
    const packageRoot = join(root, "node_modules", "@openai", "codex");
    const triple = "x86_64-pc-windows-msvc";
    const own = join(packageRoot, "vendor", triple, "bin", "codex.exe");
    await touch(own);
    const shim = join(root, "codex.cmd");
    expect(npmNativeCodex(shim, "x64")).toEqual({ executable: own, packageRoot });

    const sibling = join(
      root,
      "node_modules",
      "@openai",
      "codex-win32-x64",
      "vendor",
      triple,
      "codex",
      "codex.exe",
    );
    await touch(sibling);
    expect(npmNativeCodex(shim, "x64")).toEqual({ executable: sibling, packageRoot });
  });
});

describe("redactDiagnostic", () => {
  it("hides key-like tokens, any case", () => {
    expect(redactDiagnostic("key sk-proj-AbC123xyz.9 used")).toBe("key [redacted] used");
    expect(redactDiagnostic("SESS_0123456789 and TOKEN=abcdefgh")).toBe(
      "[redacted] and [redacted]",
    );
    expect(redactDiagnostic("Bearer.abcdefgh1")).toBe("[redacted]");
  });

  it("leaves short runs alone", () => {
    expect(redactDiagnostic("sk-short token")).toBe("sk-short token");
  });

  it("hides e-mail addresses", () => {
    expect(redactDiagnostic("signed in as Some.One+x@Mail.Example.co.in today")).toBe(
      "signed in as [redacted-email] today",
    );
  });

  it("caps the length at 2000 characters", () => {
    expect(redactDiagnostic("a ".repeat(3_000))).toHaveLength(2_000);
  });
});
