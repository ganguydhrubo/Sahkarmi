import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { installMuseCode, isMetaInstallUrl } from "./muse-install";
import { ProviderSetup } from "./provider-setup";

/** A child process that ends with `code` (or never, for the timeout). */
function fakeSpawn(
  code: number | null,
  calls: Array<{ command: string; args: string[]; env: NodeJS.ProcessEnv }>,
  onRun?: () => Promise<void>,
) {
  return ((command: string, args: string[], options: { env: NodeJS.ProcessEnv }) => {
    calls.push({ command, args, env: options.env });
    const child = Object.assign(new EventEmitter(), {
      stdout: new EventEmitter(),
      stderr: new EventEmitter(),
      kill: () => undefined,
    });
    if (code !== null) {
      void (onRun?.() ?? Promise.resolve()).then(() =>
        setTimeout(() => child.emit("exit", code), 5),
      );
    }
    return child;
  }) as unknown as typeof import("node:child_process").spawn;
}

const SCRIPT = "Write-Host 'Meta installer (test)'";
function fakeFetch(
  routes: Record<string, { status: number; body?: string; location?: string }>,
  seen: string[],
) {
  return (async (url: string) => {
    seen.push(String(url));
    const route = routes[String(url)];
    if (!route) return new Response("nope", { status: 404 });
    return new Response(route.body ?? "", {
      status: route.status,
      headers: route.location ? { location: route.location } : {},
    });
  }) as unknown as typeof fetch;
}

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sk-muse-install-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("getting Muse Code from Meta (Install and connect)", () => {
  it("accepts only Meta's own hosts over https", () => {
    expect(isMetaInstallUrl("https://dev.meta.ai/install.ps1")).toBe(true);
    expect(isMetaInstallUrl("https://api.meta.ai/muse-launcher.ps1")).toBe(true);
    expect(isMetaInstallUrl("http://dev.meta.ai/install.ps1")).toBe(false);
    expect(isMetaInstallUrl("https://dev.meta.ai.evil.example/install.ps1")).toBe(false);
    expect(isMetaInstallUrl("https://example.com/install.ps1")).toBe(false);
  });

  it("saves Meta's installer to a file, logs its hash and runs the file, never a pipe, PATH untouched", async () => {
    const seen: string[] = [];
    const calls: Array<{ command: string; args: string[]; env: NodeJS.ProcessEnv }> = [];
    const log: string[] = [];
    await installMuseCode({
      directory: root,
      platform: "win32",
      fetchImpl: fakeFetch(
        { "https://dev.meta.ai/install.ps1": { status: 200, body: SCRIPT } },
        seen,
      ),
      spawnImpl: fakeSpawn(0, calls),
      log: (line) => log.push(line),
    });
    expect(seen).toEqual(["https://dev.meta.ai/install.ps1"]);
    const file = join(root, "muse-install.ps1");
    expect(await readFile(file, "utf8")).toBe(SCRIPT);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.command).toBe("powershell.exe");
    expect(calls[0]?.args).toEqual([
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      file,
    ]);
    expect(calls[0]?.args.join(" ")).not.toMatch(/iex|Invoke-Expression|\|/);
    expect(calls[0]?.env.MUSE_NO_MODIFY_PATH).toBe("1");
    expect(log.join("\n")).toMatch(/sha256 [0-9a-f]{64}/);
  });

  it("follows a redirect inside Meta but refuses one that leaves Meta", async () => {
    const calls: Array<{ command: string; args: string[]; env: NodeJS.ProcessEnv }> = [];
    await installMuseCode({
      directory: root,
      platform: "win32",
      fetchImpl: fakeFetch(
        {
          "https://dev.meta.ai/install.ps1": {
            status: 302,
            location: "https://api.meta.ai/install.ps1",
          },
          "https://api.meta.ai/install.ps1": { status: 200, body: SCRIPT },
        },
        [],
      ),
      spawnImpl: fakeSpawn(0, calls),
    });
    expect(calls).toHaveLength(1);
    const ran: typeof calls = [];
    await expect(
      installMuseCode({
        directory: root,
        platform: "win32",
        fetchImpl: fakeFetch(
          {
            "https://dev.meta.ai/install.ps1": {
              status: 302,
              location: "https://example.com/x.ps1",
            },
          },
          [],
        ),
        spawnImpl: fakeSpawn(0, ran),
      }),
    ).rejects.toThrow(/outside Meta/);
    expect(ran).toHaveLength(0);
  });

  it("stops with a clear line when the download fails, the installer fails or it hangs", async () => {
    await expect(
      installMuseCode({
        directory: root,
        platform: "win32",
        fetchImpl: fakeFetch({ "https://dev.meta.ai/install.ps1": { status: 503 } }, []),
        spawnImpl: fakeSpawn(0, []),
      }),
    ).rejects.toThrow(/could not be downloaded/);
    await expect(
      installMuseCode({
        directory: root,
        platform: "win32",
        fetchImpl: (async () => {
          throw new TypeError("fetch failed");
        }) as unknown as typeof fetch,
        spawnImpl: fakeSpawn(0, []),
      }),
    ).rejects.toThrow(/offline/);
    await expect(
      installMuseCode({
        directory: root,
        platform: "win32",
        fetchImpl: fakeFetch(
          { "https://dev.meta.ai/install.ps1": { status: 200, body: SCRIPT } },
          [],
        ),
        spawnImpl: fakeSpawn(1, []),
      }),
    ).rejects.toThrow(/stopped \(exit 1\)/);
    await expect(
      installMuseCode({
        directory: root,
        platform: "win32",
        fetchImpl: fakeFetch(
          { "https://dev.meta.ai/install.ps1": { status: 200, body: SCRIPT } },
          [],
        ),
        spawnImpl: fakeSpawn(null, []),
        timeoutMs: 30,
      }),
    ).rejects.toThrow(/did not finish/);
  });
});

describe("Connect on the Meta Muse card", () => {
  // The lookup runs as on the computer the test runs on: Windows paths on a Mac have backslashes
  // and never exist there (the Mac build failed on this, 20 Dec 2026).
  const windows = process.platform === "win32";
  const muse = () => join(root, windows ? "muse.exe" : "muse");
  const setup = (options: {
    allowed: boolean;
    signedIn?: boolean;
    install?: () => Promise<void>;
  }) => {
    const opened: string[] = [];
    let installs = 0;
    const instance = new ProviderSetup({
      toolsDirectory: join(root, "tools"),
      recheck: async () => {
        if (!options.signedIn) throw new Error("Not signed in.");
      },
      openUrl: (url) => opened.push(url),
      museLookup: {
        platform: process.platform,
        env: { PATH: root, LOCALAPPDATA: join(root, "local") },
        home: root,
      },
      museInstall: {
        allowed: options.allowed,
        run: async () => {
          installs += 1;
          await options.install?.();
        },
      },
    });
    return { instance, opened, installs: () => installs };
  };

  it("missing: says so and offers Install and connect, but installs nothing without that click", async () => {
    const { instance, installs } = setup({ allowed: true });
    const state = await instance.connect("muse");
    expect(state.phase).toBe("failed");
    expect(state.installable).toBe(true);
    expect(installs()).toBe(0);
  });

  it("missing in the Store build: no install is offered", async () => {
    const { instance, installs } = setup({ allowed: false });
    const state = await instance.connect("muse", { install: true });
    expect(state.phase).toBe("failed");
    expect(state.installable).toBe(false);
    expect(installs()).toBe(0);
  });

  it("Install and connect: runs Meta's installer once, finds muse and connects when signed in", async () => {
    const { instance, installs } = setup({
      allowed: true,
      signedIn: true,
      install: () => writeFile(muse(), "fake muse"),
    });
    const state = await instance.connect("muse", { install: true });
    expect(installs()).toBe(1);
    expect(existsSync(muse())).toBe(true);
    expect(state.phase).toBe("connected");
    expect(state.installable).toBe(false);
  });

  it("installed but not signed in, or already signed in: no install is run", async () => {
    await writeFile(muse(), "fake muse");
    const signedIn = setup({ allowed: true, signedIn: true });
    expect((await signedIn.instance.connect("muse", { install: true })).phase).toBe("connected");
    expect(signedIn.installs()).toBe(0);
  });

  it("the installer fails: a clear line, and the card keeps the manual road", async () => {
    const { instance } = setup({
      allowed: true,
      install: () => Promise.reject(new Error("Meta's installer could not be downloaded (503).")),
    });
    const state = await instance.connect("muse", { install: true });
    expect(state.phase).toBe("failed");
    expect(state.message).toMatch(/could not be downloaded/);
    expect(state.installable).toBe(true);
  });

  // A .cmd shim is a Windows thing; on a Mac or Linux muse is the program itself.
  it.runIf(process.platform === "win32")(
    "shim only: treated as missing (Sahkarmi never starts a script launcher)",
    async () => {
      await writeFile(join(root, "muse.cmd"), "@echo off");
      const { instance, installs } = setup({ allowed: true });
      const state = await instance.connect("muse");
      expect(state.phase).toBe("failed");
      expect(state.message).toMatch(/script launcher/);
      expect(installs()).toBe(0);
    },
  );
});
