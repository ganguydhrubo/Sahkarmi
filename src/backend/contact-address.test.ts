// @vitest-environment node

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/** The owner's rule of 21 December 2026: this address is retired. Written apart, or it finds itself. */
const RETIRED = ["sahkarmi.site", "gmail.com"].join("@");

it("the retired address stands nowhere in the app", () => {
  const files = readdirSync("src", { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(tsx?|css|html|json|md)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
  const found = [...files, "package.json"].filter((file) => {
    const text = readFileSync(file, "utf8").toLowerCase();
    return text.includes(RETIRED) || text.includes(RETIRED.replace("@", "%40"));
  });
  expect(files.length).toBeGreaterThan(100);
  expect(found).toEqual([]);
});
