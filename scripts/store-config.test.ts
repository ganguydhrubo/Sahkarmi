// @vitest-environment node
/** The Store package has its own settings file; what a person gets must be the same (46). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { parse } from "yaml";

const read = (name: string) => parse(readFileSync(join(import.meta.dirname, "..", name), "utf8"));

it("the Store package carries the same files, links and file types as the installer", () => {
  const installer = read("electron-builder.yml");
  const store = read("electron-builder.appx.yml");
  for (const key of [
    "appId",
    "files",
    "extraResources",
    "electronLanguages",
    "fileAssociations",
    "protocols",
    "afterPack",
    "electronFuses",
  ])
    expect(store[key], key).toEqual(installer[key]);
  expect(store.win.target).toEqual([{ target: "appx", arch: ["x64"] }]);
});
