/**
 * P2-14: finds style rules in the app's global stylesheets that can never match, because a
 * class they need appears nowhere in the renderer's code. `bun scripts/css-unused.ts` lists
 * them; `--write` removes them (a rule with some live selectors keeps those).
 *
 * A class counts as used when its name appears as a word anywhere in the renderer source (JSX,
 * classList, strings), or starts with a prefix the code builds names from (`status-${…}`,
 * "bot-" + id), or belongs to a library that adds its own classes at runtime. Classes inside
 * :not(), :is(), :where() and :has() are ignored when deciding, so those rules are kept.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import postcss, { type Rule } from "postcss";

const ROOT = join(import.meta.dirname, "..", "src", "renderer");
const SHEETS = ["styles.css", "revamp.css", "motion.css"].map((name) => join(ROOT, "src", name));
/** Classes made by libraries or by the browser, never written in our code. */
const RUNTIME_PREFIXES = ["solid-flow", "xy-", "katex", "mermaid", "hljs", "sk-", "vt-"];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if ([".ts", ".tsx", ".html"].includes(extname(entry.name)) && !/\.test\./.test(entry.name))
      out.push(path);
  }
  return out;
}

export function sourceWords(files: string[]): { words: Set<string>; prefixes: string[] } {
  const words = new Set<string>();
  const prefixes = new Set<string>();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const word of text.match(/[A-Za-z0-9_-]+/g) ?? []) words.add(word);
    for (const [, prefix] of text.matchAll(/([a-z][a-z0-9_-]*-)\$\{/g)) prefixes.add(prefix);
    for (const [, prefix] of text.matchAll(/["'`]([a-z][a-z0-9_-]*-)["'`]\s*\+/g))
      prefixes.add(prefix);
  }
  return { words, prefixes: [...prefixes, ...RUNTIME_PREFIXES] };
}

/** The classes a selector needs, leaving out those inside :not/:is/:where/:has. */
export function requiredClasses(selector: string): string[] | null {
  // Escaped or attribute-built names (Tailwind-style) are never judged.
  if (selector.includes("\\")) return null;
  let plain = selector;
  for (let guard = 0; guard < 10 && /:(not|is|where|has)\(/.test(plain); guard++) {
    plain = plain.replace(/:(not|is|where|has)\([^()]*\)/g, "");
  }
  return [...plain.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((match) => match[1] as string);
}

export function isUsed(name: string, words: Set<string>, prefixes: string[]): boolean {
  return words.has(name) || prefixes.some((prefix) => name.startsWith(prefix));
}

function main(): void {
  const write = process.argv.includes("--write");
  const { words, prefixes } = sourceWords(walk(ROOT));
  let removedRules = 0;
  let trimmedSelectors = 0;
  const dead = new Set<string>();
  for (const sheet of SHEETS) {
    const root = postcss.parse(readFileSync(sheet, "utf8"), { from: sheet });
    root.walkRules((rule: Rule) => {
      if (
        rule.parent?.type === "atrule" &&
        /keyframes/i.test((rule.parent as { name: string }).name)
      )
        return;
      const keep = rule.selectors.filter((selector) => {
        const classes = requiredClasses(selector);
        if (!classes) return true;
        const missing = classes.filter((name) => !isUsed(name, words, prefixes));
        for (const name of missing) dead.add(name);
        return missing.length === 0;
      });
      if (keep.length === rule.selectors.length) return;
      if (keep.length === 0) {
        removedRules += 1;
        rule.remove();
      } else {
        trimmedSelectors += rule.selectors.length - keep.length;
        rule.selectors = keep;
      }
    });
    // Media and supports blocks left empty go too.
    root.walkAtRules((at) => {
      if (at.nodes && at.nodes.length === 0) at.remove();
    });
    if (write) writeFileSync(sheet, root.toString());
  }
  console.log(
    `${dead.size} unused classes; ${removedRules} rules ${write ? "removed" : "removable"}, ${trimmedSelectors} selectors ${write ? "trimmed" : "trimmable"}`,
  );
  if (process.argv.includes("--list")) console.log([...dead].sort().join("\n"));
}

if (import.meta.main) main();
