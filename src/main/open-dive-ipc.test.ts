// @vitest-environment node

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const registered = vi.hoisted(() => new Map<string, (...args: unknown[]) => unknown>());
vi.mock("electron", () => ({
  ipcMain: {
    handle: (channel: string, listener: (...args: unknown[]) => unknown) =>
      registered.set(channel, listener),
  },
}));

import { openDiveOn, switchOpenDive } from "../shared/open-dive";
import { handleCall } from "./open-dive-ipc";

const FRAME = { senderFrame: { url: "sahkarmi-app://app/index.html" } };

afterEach(() => switchOpenDive(true));

it("refuses a call's requests while Open Dive is not part of the app", () => {
  const start = vi.fn(() => "started");
  handleCall("live:start", start);
  switchOpenDive(false);
  expect(() => registered.get("live:start")?.(FRAME)).toThrow(/not part of this version/);
  expect(start).not.toHaveBeenCalled();
  switchOpenDive(true);
  expect(registered.get("live:start")?.(FRAME)).toBe("started");
});

it("registers every request of a call that way, and sets up no shortcut, window or tray entry", () => {
  const main = readFileSync("src/main/index.ts", "utf8");
  // The computer's own numbers (memory, processor) are read by Settings too.
  expect(main.match(/handleTrusted\(\s*IPC_CHANNELS\.live\w+/g)).toEqual([
    "handleTrusted(IPC_CHANNELS.liveStatus",
  ]);
  expect(main).toMatch(/if \(openDiveOn\(\)\) \{\s*void setupLiveControl\(/);
  expect(main).toMatch(/openDiveOn\(\) \? \{ openDive:/);
});

it("is off in the app itself: only tests switch it on", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
    );
  const callers = files("src").filter(
    (file) =>
      /\.tsx?$/.test(file) &&
      !/\.test\.tsx?$|setupTests\.ts$|open-dive\.ts$/.test(file) &&
      readFileSync(file, "utf8").includes("switchOpenDive"),
  );
  expect(callers).toEqual([]);
  expect(readFileSync("src/shared/open-dive.ts", "utf8")).toContain("let on = false;");
  expect(openDiveOn()).toBe(true); // here, by setupTests.ts
});

it("gives the chat, the team list and Ctrl+K no way in", () => {
  const app = readFileSync("src/renderer/src/App.tsx", "utf8");
  expect(app).toMatch(/startLive: openDiveOn\(\) \?/);
  expect(app).toMatch(/onHandsOn=\{\s*openDiveOn\(\) \?/);
  const chat = readFileSync("src/renderer/src/components/Conversation.tsx", "utf8");
  expect(chat).toMatch(/openDiveOn\(\)\s*&&\s*Boolean\(window\.sahkarmi\.live\)/);
});
