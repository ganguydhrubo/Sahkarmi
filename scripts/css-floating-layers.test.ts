import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { COVERS } from "../src/renderer/src/components/pane-cover";

const SRC = join(process.cwd(), "src/renderer/src");
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" });
const read = (ending: string) =>
  files
    .filter((name) => name.endsWith(ending) && !name.includes(".test."))
    .map((name) => readFileSync(join(SRC, name), "utf8"));

/** Floating by its style, and never over the page beside a chat: why. */
const NOT_OVER_THE_PAGE: Record<string, string> = {
  "browser-panel": "the page's own panel, full screen",
  "sidebar-restore-button": "in the head of the chat",
  "initial-setup-screen": "the first start; no chat yet",
  fixed: "no element has it",
  "exchange-agent-backdrop": "catches clicks, nothing to see",
  "media-backdrop": "no element has it",
  "voice-backdrop": "no element has it",
  "workflow-export-popover": "Workflows screen",
  "wf-undo-toast": "Workflows screen",
  "wf-panel": "Workflows screen",
  "wf-sheet": "Workflows screen",
  "wfc-add-menu": "Workflows screen",
  "knowledge-more-menu": "Knowledge screen",
  "office-peek": "Office screen",
};

it("every floating layer of the styles is known here (the sweep of 25 Dec)", () => {
  const css = read(".css")
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const screens = read(".tsx").join("\n");
  const floating = new Set<string>();
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const level = Number(/z-index:\s*(\d+)/.exec(body)?.[1] ?? 0);
    const floats =
      /position:\s*fixed/.test(body) || (level >= 20 && /position:\s*absolute/.test(body));
    if (!floats) continue;
    for (const one of selector.split(",")) {
      const name = /\.([\w-]+)[^.\s>+~]*$/.exec(one.trim())?.[1];
      if (name) floating.add(name);
    }
  }
  expect(floating.size).toBeGreaterThan(30);
  const unknown = [...floating].filter((name) => {
    if (name in NOT_OVER_THE_PAGE || COVERS.includes(`.${name}`)) return false;
    const tag = new RegExp(
      `(?:<MenuSurface\\s+)?(?:class|backdropClass)="[^"]*(?<![\\w-])${name}(?![\\w-])[^"]*"[\\s\\S]{0,260}`,
      "g",
    );
    const uses = [...screens.matchAll(tag)].map(([use]) => use);
    const marked = /<MenuSurface|backdropClass|role="(?:menu|listbox|dialog|alertdialog|tooltip)"/;
    // The dialog wrapper itself, and a stack that holds alert dialogs.
    if (name === "dlg-backdrop" || name === "bp-stack") return false;
    return uses.length === 0 || !uses.every((use) => marked.test(use));
  });
  expect(unknown).toEqual([]);
});
