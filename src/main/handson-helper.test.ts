import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { HelperStore, helperPlatform } from "./handson-helper";

const BYTES = new TextEncoder().encode("pretend helper program ".repeat(4_000));
const SHA = createHash("sha256").update(BYTES).digest("hex");
const serve = (bytes: Uint8Array) => async () =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 7_000) controller.enqueue(bytes.slice(i, i + 7_000));
        controller.close();
      },
    }),
  );

const dirs: string[] = [];
async function tempDir() {
  const dir = await mkdtemp(join(tmpdir(), "sahkarmi-helper-"));
  dirs.push(dir);
  return dir;
}
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

describe("Hands-on helper on demand", () => {
  it("knows which computers can run it", () => {
    expect(helperPlatform("win32", "x64")).toBe("win32-x64");
    expect(helperPlatform("darwin", "arm64")).toBe("darwin-arm64");
    expect(helperPlatform("darwin", "x64")).toBe("darwin-x64");
    expect(helperPlatform("linux", "x64")).toBeNull();
    expect(helperPlatform("win32", "arm64")).toBeNull();
  });

  it("offers nothing until a download is pinned for this computer", async () => {
    const store = new HelperStore({
      userDataPath: await tempDir(),
      platform: "win32",
      arch: "x64",
      downloads: {},
    });
    expect(store.status()).toMatchObject({ supported: true, installed: false, sizeBytes: null });
    await expect(store.install()).rejects.toThrow("not offered");
  });

  it("downloads, checks size and SHA-256, keeps it runnable on Mac, verifies it later and removes it", async () => {
    const root = await tempDir();
    const seen: string[] = [];
    const store = new HelperStore({
      userDataPath: root,
      platform: "darwin",
      arch: "arm64",
      downloads: {
        "darwin-arm64": { url: "https://example.test/h", sha256: SHA, size: BYTES.length },
      },
      fetch: serve(BYTES),
      onChange: (status) => seen.push(status.phase),
    });
    expect(store.status().sizeBytes).toBe(BYTES.length);
    await store.install();
    const path = store.path();
    expect(path).toBe(join(root, "handson", "darwin-arm64", "sahkarmi-handson"));
    expect(
      createHash("sha256")
        .update(await readFile(path ?? ""))
        .digest("hex"),
    ).toBe(SHA);
    if (process.platform !== "win32") expect((await stat(path ?? "")).mode & 0o111).not.toBe(0);
    expect(store.status()).toMatchObject({ installed: true, downloaded: true, phase: "idle" });
    expect(seen).toContain("downloading");
    expect(await store.verify()).toBe(true);
    // A changed file is never run: it is dropped at the next check.
    await writeFile(path ?? "", "tampered");
    expect(await store.verify()).toBe(false);
    expect(store.path()).toBeNull();
    await store.install();
    await store.remove();
    expect(store.status().installed).toBe(false);
  });

  it("discards a download that does not match the pinned build, and leaves nothing runnable", async () => {
    const root = await tempDir();
    const wrong = new TextEncoder().encode("x".repeat(BYTES.length));
    const store = new HelperStore({
      userDataPath: root,
      platform: "win32",
      arch: "x64",
      downloads: {
        "win32-x64": { url: "https://example.test/h", sha256: SHA, size: BYTES.length },
      },
      fetch: serve(wrong),
    });
    await expect(store.install()).rejects.toThrow("did not match");
    expect(store.status()).toMatchObject({ installed: false, phase: "failed" });
    expect(existsSync(join(root, "handson", "win32-x64", "sahkarmi-handson.exe"))).toBe(false);
    const short = new HelperStore({
      userDataPath: root,
      platform: "win32",
      arch: "x64",
      downloads: {
        "win32-x64": { url: "https://example.test/h", sha256: SHA, size: BYTES.length },
      },
      fetch: serve(BYTES.slice(0, 100)),
    });
    await expect(short.install()).rejects.toThrow("cut short");
  });

  it("prefers a bundled or development copy, which Settings does not offer to remove", async () => {
    const root = await tempDir();
    const bundled = join(root, "bundled.exe");
    await writeFile(bundled, "x");
    const store = new HelperStore({
      userDataPath: root,
      platform: "win32",
      arch: "x64",
      bundledPath: bundled,
    });
    expect(store.path()).toBe(bundled);
    expect(store.status()).toMatchObject({ installed: true, downloaded: false });
  });

  it("uses a copy inside the installed app only when it matches its pinned size and SHA-256", async () => {
    const root = await tempDir();
    const packaged = join(root, "resources-bin.exe");
    await writeFile(packaged, BYTES);
    const pins = { "win32-x64": { sha256: SHA, size: BYTES.length } } as const;
    const good = new HelperStore({
      userDataPath: root,
      platform: "win32",
      arch: "x64",
      packagedPath: packaged,
      pins,
    });
    expect(good.path()).toBeNull(); // not trusted before its check
    await good.verify();
    expect(good.path()).toBe(packaged);
    expect(good.status()).toMatchObject({ installed: true, downloaded: false, message: null });
    // A changed copy is refused, and the app says so plainly; the standard engine stays.
    await writeFile(packaged, "changed");
    const bad = new HelperStore({
      userDataPath: root,
      platform: "win32",
      arch: "x64",
      packagedPath: packaged,
      pins,
    });
    await bad.verify();
    expect(bad.path()).toBeNull();
    expect(bad.status()).toMatchObject({ installed: false });
    expect(bad.status().message).toMatch(/did not pass its check/);
  });
});
