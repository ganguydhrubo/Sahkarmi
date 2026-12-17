import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  defaultShortcut,
  type GlobalShortcutLike,
  HandsOnShortcut,
  isUsableAccelerator,
  stopShortcut,
} from "./handson-shortcut";

function fakeShortcuts(taken: string[] = []) {
  const held = new Map<string, () => void>();
  const shortcuts: GlobalShortcutLike & { held: typeof held; press(key: string): void } = {
    held,
    register: (accelerator, callback) => {
      if (taken.includes(accelerator) || held.has(accelerator)) return false;
      held.set(accelerator, callback);
      return true;
    },
    unregister: (accelerator) => {
      held.delete(accelerator);
    },
    isRegistered: (accelerator) => held.has(accelerator),
    press: (key) => held.get(key)?.(),
  };
  return shortcuts;
}

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});
async function folder() {
  const dir = await mkdtemp(join(tmpdir(), "sahkarmi-shortcut-"));
  dirs.push(dir);
  return dir;
}

describe("Hands-on shortcut", () => {
  it("defaults per system and never uses Esc alone or Force Quit as the stop key", () => {
    expect(defaultShortcut("win32")).toBe("Control+Alt+Space");
    expect(defaultShortcut("darwin")).toBe("Command+Alt+Space");
    expect(stopShortcut("win32")).toBe("Control+Alt+.");
    expect(stopShortcut("darwin")).toBe("Command+Alt+.");
    expect(stopShortcut("darwin")).not.toMatch(/Esc/);
    expect(isUsableAccelerator("Control+Alt+Space")).toBe(true);
    expect(isUsableAccelerator("Space")).toBe(false);
    expect(isUsableAccelerator("Control+Alt")).toBe(false);
    expect(isUsableAccelerator("Control+A+B")).toBe(false);
  });

  it("opens Hands-on from any app, can be changed or switched off, and is remembered", async () => {
    const userDataPath = await folder();
    const keys = fakeShortcuts();
    let opened = 0;
    const shortcut = new HandsOnShortcut({
      userDataPath,
      globalShortcut: keys,
      platform: "win32",
      onOpen: () => {
        opened += 1;
      },
      onStop: () => undefined,
    });
    expect(await shortcut.load()).toMatchObject({ registered: true, problem: null });
    keys.press("Control+Alt+Space");
    expect(opened).toBe(1);
    await shortcut.set({ accelerator: "Control+Shift+H" });
    expect(keys.held.has("Control+Alt+Space")).toBe(false);
    keys.press("Control+Shift+H");
    expect(opened).toBe(2);
    await shortcut.set({ enabled: false });
    expect(keys.held.size).toBe(0);
    expect(JSON.parse(await readFile(join(userDataPath, "handson-shortcut.json"), "utf8"))).toEqual(
      { accelerator: "Control+Shift+H", enabled: false },
    );
    await expect(shortcut.set({ accelerator: "H" })).rejects.toThrow(/one key with Ctrl/);
  });

  it("says plainly when another program holds the keys, and the stop key works only while Live is on", async () => {
    const keys = fakeShortcuts(["Control+Alt+Space"]);
    let stopped = 0;
    const shortcut = new HandsOnShortcut({
      userDataPath: await folder(),
      globalShortcut: keys,
      platform: "win32",
      onOpen: () => undefined,
      onStop: () => {
        stopped += 1;
      },
    });
    const state = await shortcut.load();
    expect(state.registered).toBe(false);
    expect(state.problem).toMatch(/Another program already uses Control\+Alt\+Space/);
    keys.press("Control+Alt+.");
    expect(stopped).toBe(0);
    shortcut.setLive(true);
    keys.press("Control+Alt+.");
    expect(stopped).toBe(1);
    shortcut.setLive(false);
    keys.press("Control+Alt+.");
    expect(stopped).toBe(1);
  });
});
