// @vitest-environment node
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { asarTopNames, checkAsarContents, strangeNames } from "./package-contents";

const project = resolve(import.meta.dirname, "..");
const need = createRequire(import.meta.url);
const packer = join(project, "node_modules/app-builder-lib/out");

interface Matcher {
  createFilter(): (path: string, stat: unknown) => boolean;
}

/** What the packer itself would take from the project's top folder. */
async function taken(file: string, system: "mac" | "win"): Promise<string[]> {
  const { getConfig } = need(join(packer, "util/config/config.js"));
  const { getMainFileMatchers } = need(join(packer, "fileMatcher.js"));
  const config = await getConfig(project, file, null, {
    value: Promise.resolve(need(join(project, "package.json"))),
  });
  const quiet = { debugLogger: { isEnabled: false, add: () => {} } };
  const info = { projectDir: project, buildResourcesDir: "build", config, ...quiet };
  const matchers: Matcher[] = getMainFileMatchers(
    ...[project, "/app", (text: string) => text, config[system] ?? {}, { info }],
    ...[join(project, "dist"), false],
  );
  const names = new Set<string>();
  for (const matcher of matchers) {
    const wanted = matcher.createFilter();
    for (const name of readdirSync(project)) {
      const path = join(project, name);
      if (name !== "node_modules" && wanted(path, statSync(path))) names.add(name);
    }
  }
  return [...names].sort();
}

describe("what goes into the app", () => {
  // Fault 83: the Mac app of 27 December carried the website, the docs and the sources (+200 MB).
  it.each([
    ["electron-builder.yml", "win"],
    ["electron-builder.yml", "mac"],
    ["electron-builder.mac-unsigned.yml", "mac"],
    ["electron-builder.appx.yml", "win"],
  ] as const)("%s for %s takes the app and nothing else of the project", async (file, system) => {
    const names = await taken(file, system);
    expect(names).toContain("package.json");
    expect(strangeNames(names)).toEqual([]);
  });
});

describe("the finished app.asar", () => {
  const folders: string[] = [];
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  function asar(names: string[]): string {
    const folder = mkdtempSync(join(tmpdir(), "asar-names-"));
    folders.push(folder);
    const files = Object.fromEntries(names.map((name) => [name, { size: 0, offset: "0" }]));
    const list = Buffer.from(JSON.stringify({ files }));
    const sizes = Buffer.alloc(16);
    sizes.writeUInt32LE(4, 0);
    sizes.writeUInt32LE(list.length, 12);
    const path = join(folder, "app.asar");
    writeFileSync(path, Buffer.concat([sizes, list]));
    return path;
  }

  it("passes with the app's own parts", () => {
    const path = asar(["out", "node_modules", "package.json", "LICENSE", "NOTICE"]);
    expect(asarTopNames(path)).toHaveLength(5);
    expect(() => checkAsarContents(path)).not.toThrow();
  });

  it("stops at a part of the project, and names it", () => {
    expect(() => checkAsarContents(asar(["out", "website", "src"]))).toThrow("src, website");
  });
});
