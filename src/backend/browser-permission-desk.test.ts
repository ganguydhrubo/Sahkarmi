import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BrowserPermissionDesk, permissionKinds, siteOf } from "./browser-permission-desk";

let folder = "";
/** Every desk a test made: its background saves must finish before the folder goes. */
let desks: BrowserPermissionDesk[] = [];
afterEach(async () => {
  vi.useRealTimers();
  // An "always" answer saves in the background. Removing the folder while that save was
  // still writing failed under load (or the save made the folder again after it was gone).
  await Promise.all(desks.map((one) => one.saved()));
  desks = [];
  if (folder) await rm(folder, { recursive: true, force: true });
});

async function desk() {
  folder = await mkdtemp(join(tmpdir(), "bp-"));
  const changes: number[] = [];
  const one = new BrowserPermissionDesk(join(folder, "p.json"), (asks) =>
    changes.push(asks.length),
  );
  desks.push(one);
  await one.load();
  return { made: one, changes, file: join(folder, "p.json") };
}

describe("browser permissions", () => {
  it("names what a page wants in the owner's words", () => {
    expect(permissionKinds("media", ["audio", "video"])).toEqual(["microphone", "camera"]);
    expect(permissionKinds("media", ["video"])).toEqual(["camera"]);
    expect(permissionKinds("display-capture", undefined)).toEqual(["screen"]);
    expect(permissionKinds("geolocation", undefined)).toEqual([]);
    expect(siteOf("https://meet.google.com/abc-defg")).toBe("https://meet.google.com");
    expect(siteOf("file:///c:/x")).toBeNull();
  });

  it("asks the owner, and 'once' allows only this time", async () => {
    const { made, changes } = await desk();
    const answer = made.ask({ site: "https://meet.google.com", kinds: ["microphone"] });
    expect(made.list()).toHaveLength(1);
    made.answer(made.list()[0]?.id ?? "", "once");
    await expect(answer).resolves.toBe(true);
    expect(made.allowedAlways("https://meet.google.com", ["microphone"])).toBe(false);
    expect(changes).toEqual([1, 0]);
  });

  it("'always' is kept for the site and survives a restart", async () => {
    const { made, file } = await desk();
    const answer = made.ask({ site: "https://web.whatsapp.com", kinds: ["microphone", "camera"] });
    made.answer(made.list()[0]?.id ?? "", "always");
    await expect(answer).resolves.toBe(true);
    await expect(made.ask({ site: "https://web.whatsapp.com", kinds: ["camera"] })).resolves.toBe(
      true,
    );
    await vi.waitFor(async () => expect(await readFile(file, "utf8")).toContain("whatsapp"));
    const again = new BrowserPermissionDesk(file, () => undefined);
    desks.push(again);
    await again.load();
    expect(again.allowedAlways("https://web.whatsapp.com", ["microphone"])).toBe(true);
    expect(again.allowedAlways("https://zoom.us", ["microphone"])).toBe(false);
  });

  it("'always' also answers a waiting question it covers", async () => {
    const { made } = await desk();
    const mic = made.ask({ site: "https://meet.google.com", kinds: ["microphone"] });
    const both = made.ask({ site: "https://meet.google.com", kinds: ["microphone", "camera"] });
    expect(made.list()).toHaveLength(2);
    made.answer(made.list()[1]?.id ?? "", "always");
    await expect(both).resolves.toBe(true);
    await expect(mic).resolves.toBe(true);
    expect(made.list()).toHaveLength(0);
  });

  it("block, no answer in time, and the same question twice", async () => {
    vi.useFakeTimers();
    const { made } = await desk();
    const first = made.ask({ site: "https://zoom.us", kinds: ["microphone"] });
    const second = made.ask({ site: "https://zoom.us", kinds: ["microphone"] });
    expect(made.list()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(91_000);
    await expect(first).resolves.toBe(false);
    await expect(second).resolves.toBe(false);
    const third = made.ask({ site: "https://zoom.us", kinds: ["camera"] });
    made.answer(made.list()[0]?.id ?? "", "block");
    await expect(third).resolves.toBe(false);
    await expect(made.ask({ site: null, kinds: ["camera"] })).resolves.toBe(false);
  });
});
