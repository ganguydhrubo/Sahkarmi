// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Fault 52: the owner's bubble may take 86% of its frame. When the frame is only as wide as the
// words, every short message is squeezed and broken in the middle of a word.
it("the frame of the owner's message is as wide as the chat", () => {
  const css = readFileSync(join(process.cwd(), "src/renderer/src/motion.css"), "utf8");
  const rule = /\n\.message-entry-user \.message-shell \{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(rule).toMatch(/\bwidth: 100%;/);
});
