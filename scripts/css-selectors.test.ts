import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guard against losing CSS by accident (18 Dec: a move script silently dropped 173 rules).
 * Every selector in the renderer's stylesheets is listed in css-selectors.baseline.txt. A
 * selector may disappear only when it is named in css-selectors.allowed-removals.txt with a
 * reason; then refresh the baseline (UPDATE_CSS_BASELINE=1). New selectors are always fine.
 */
const ROOT = join(__dirname, "..", "src", "renderer", "src");

export function selectorsIn(css: string): Set<string> {
  const out = new Set<string>();
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of text.matchAll(/([^{}@;]+)\{/g)) {
    const selector = (match[1] ?? "").split(/\s+/).join(" ").trim();
    if (!selector || /^(from|to)$/.test(selector) || /^[\d.]+%/.test(selector)) continue;
    for (const part of selector.split(",")) {
      const one = part.trim();
      if (one) out.add(one);
    }
  }
  return out;
}

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return name.endsWith(".css") ? [path] : [];
  });
}

function currentSelectors(): Set<string> {
  const all = new Set<string>();
  for (const file of cssFiles(ROOT))
    for (const s of selectorsIn(readFileSync(file, "utf8"))) all.add(s);
  return all;
}

const lines = (file: string) =>
  readFileSync(join(__dirname, file), "utf8")
    .split(/\r?\n/)
    .map((line) => line.split(" #")[0]?.trim() ?? "")
    .filter(Boolean);

describe("no CSS is lost by accident", () => {
  it("keeps every baseline selector unless its removal is listed with a reason", async () => {
    const now = currentSelectors();
    if (process.env.UPDATE_CSS_BASELINE === "1") {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(
        join(__dirname, "css-selectors.baseline.txt"),
        `${[...now].sort().join("\n")}\n`,
      );
      return;
    }
    const allowed = new Set(lines("css-selectors.allowed-removals.txt"));
    const missing = lines("css-selectors.baseline.txt").filter(
      (s) => !now.has(s) && !allowed.has(s),
    );
    expect(missing).toEqual([]);
  });
});
