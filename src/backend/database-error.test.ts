// @vitest-environment node

import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { databaseError } from "./database-error";

it("names SQLite's own number, and leaves any other error as it is", () => {
  let thrown: unknown;
  try {
    new DatabaseSync(":memory:").exec("SELECT * FROM missing");
  } catch (error) {
    thrown = error;
  }
  expect(databaseError(thrown)).toBe("Error: no such table: missing (SQLite 1)");
  expect(databaseError(new Error("no"))).toBe("Error: no");
});
