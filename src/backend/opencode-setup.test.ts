// @vitest-environment node

import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { skipOpenCodePluginInstall } from "./opencode-setup";

let home: string;
let folder: string;
const lock = () => join(folder, "package-lock.json");

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), "sahkarmi-opencode-setup-"));
  folder = join(home, ".config", "opencode");
});
afterEach(() => rm(home, { recursive: true, force: true }));

describe("the free AI's first start on a new computer (A2, A17)", () => {
  it("leaves the note that keeps OpenCode from installing its plugin library", async () => {
    expect(await skipOpenCodePluginInstall(home, {})).toBe(true);
    expect(existsSync(join(folder, "node_modules"))).toBe(true);
    const root = JSON.parse(readFileSync(lock(), "utf8")).packages[""];
    expect(Object.keys(root.dependencies)).toEqual(["@opencode-ai/plugin"]);
    // A second start changes nothing.
    expect(await skipOpenCodePluginInstall(home, {})).toBe(false);
  });

  it("finishes an install that was cut off half way", async () => {
    await mkdir(join(folder, "node_modules", ".effect-half"), { recursive: true });
    await writeFile(join(folder, "opencode.jsonc"), "{}");
    expect(await skipOpenCodePluginInstall(home, {})).toBe(true);
  });

  it("never touches a setup of the owner's own", async () => {
    for (const own of ["package.json", "package-lock.json"]) {
      await rm(folder, { recursive: true, force: true });
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, own), "{}");
      expect(await skipOpenCodePluginInstall(home, {}), own).toBe(false);
      expect(existsSync(join(folder, "node_modules"))).toBe(false);
    }
    for (const own of ["plugin", "plugins", "tool", "tools"]) {
      await rm(folder, { recursive: true, force: true });
      await mkdir(join(folder, own), { recursive: true });
      expect(await skipOpenCodePluginInstall(home, {}), own).toBe(false);
    }
  });

  it("follows XDG_CONFIG_HOME, as OpenCode does, and never fails the start", async () => {
    folder = join(home, "elsewhere", "opencode");
    expect(
      await skipOpenCodePluginInstall(home, { XDG_CONFIG_HOME: join(home, "elsewhere") }),
    ).toBe(true);
    expect(existsSync(lock())).toBe(true);
    await writeFile(join(home, "file"), "");
    expect(await skipOpenCodePluginInstall(join(home, "file"), {})).toBe(false);
  });
});
