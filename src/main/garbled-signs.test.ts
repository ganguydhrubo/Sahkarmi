import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// A file saved in the wrong encoding shows "Ã" and "Â" signs on the screen (fault 72: the
// arrow's × in the workflow picture). The pattern is written in codes so it never finds itself.
const GARBLED = /[\u00c2\u00c3][\u0080-\u00bf\u2010-\u203a\u20ac\u2122]|\u00e2\u20ac/;

it("no word or sign on the screen is garbled", () => {
  const root = join(process.cwd(), "src");
  const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) =>
    /\.(tsx?|css|html)$/.test(file),
  );
  expect(files.length).toBeGreaterThan(500);
  const found = files.flatMap((file) =>
    readFileSync(join(root, file), "utf8")
      .split("\n")
      .flatMap((line, index) => (GARBLED.test(line) ? [`${file}:${index + 1}`] : [])),
  );
  expect(found).toEqual([]);
}, 60_000);
