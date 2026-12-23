import type { OrchestratorVerificationEvidence, ToolCallSummary } from "../../shared/ipc";
import { parseTestSummary } from "./error-signature";
import type { TaskCategory } from "./task-classifier";

/**
 * What the tools of one turn prove about its result (C0c point 6). Half of all work was graded
 * "inconclusive" and a third "failed", because only files named in the answer were looked at and
 * one failed step counted against work that went well after it.
 *
 * Trusted here: what a tool itself returned. The coworker's words are only compared with it.
 */

/** Things in an answer that can be looked up: figures of three digits or more, and quoted names. */
export function factsIn(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/\d[\d.,:/-]*\d/g)) {
    const digits = match[0].replace(/\D/g, "");
    if (digits.length >= 3) found.add(digits);
  }
  for (const match of text.matchAll(/["“«„]([^"”»“\n]{4,80})["”»“]/g)) {
    found.add((match[1] ?? "").trim().toLowerCase());
  }
  return [...found].slice(0, 20);
}

const CHANGES_AN_APP =
  /(?:^|[^a-z])(?:send|create|update|append|upload|post|insert|add|write|publish|submit)(?:[^a-z]|$)/;

const ONLY_READS = /(?:^|[^a-z])(?:get|list|read|search|find|fetch|check|view)(?:[^a-z]|$)/;

/** App tool names come as "server · sheets_append_rows" or "createEvent". */
function changesAnApp(name: string): boolean {
  const words = name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  const bare = words.split("·").at(-1) ?? words;
  return CHANGES_AN_APP.test(bare) && !ONLY_READS.test(bare);
}

export function evidenceFromTools(
  tools: readonly ToolCallSummary[],
  reply: string | null,
  request: string,
  at: string,
): OrchestratorVerificationEvidence[] {
  const evidence: OrchestratorVerificationEvidence[] = [];
  const add = (
    type: OrchestratorVerificationEvidence["type"],
    passed: boolean,
    summary: string,
    output?: string,
  ) =>
    evidence.push({
      type,
      passed,
      verdict: passed ? "passed" : "failed",
      summary,
      timestamp: at,
      ...(output ? { output } : {}),
    });
  const done = tools.filter((tool) => tool.status === "completed");

  const edited = done.filter((tool) => tool.kind === "file" && tool.name.startsWith("Edit "));
  if (edited.length > 0) add("files", true, `${edited.length} file change(s) were saved`);

  const changed = done.filter((tool) => tool.kind === "tool" && changesAnApp(tool.name));
  if (changed.length > 0) add("check", true, `${changed.at(-1)?.name} was confirmed by the app`);

  // Only the last test run counts: earlier ones are the way there.
  const lastTests = tools
    .filter((tool) => tool.kind === "command")
    .findLast((tool) => {
      return parseTestSummary(tool.output) !== null;
    });
  const tests = parseTestSummary(lastTests?.output);
  if (tests) {
    add(
      "test",
      tests.failed === 0,
      `the last test run: ${tests.passed} passed, ${tests.failed} failed`,
    );
  }

  const asked = new Set(factsIn(request));
  const facts = factsIn(reply ?? "").filter((fact) => !asked.has(fact));
  const read = done.filter((tool) => tool.output && tool.kind !== "coworker");
  if (facts.length > 0 && read.length > 0) {
    const text = read.map((tool) => (tool.output ?? "").toLowerCase()).join("\n");
    const digits = text.replace(/(?<=\d)[.,:/\s-](?=\d)/g, "");
    const seen = facts.filter((fact) => (/^\d+$/.test(fact) ? digits : text).includes(fact)).length;
    // Figures the coworker worked out itself are in no page: that proves nothing either way.
    if (seen / facts.length >= 2 / 3) {
      add(
        "check",
        true,
        `${seen} of ${facts.length} figures or names of the answer are in what was read`,
      );
    }
  }
  return evidence;
}

/** Failed steps the coworker did not get past: nothing of that kind worked afterwards. */
export function openErrors(tools: readonly ToolCallSummary[]): number {
  return tools.filter(
    (tool, index) =>
      tool.status === "failed" &&
      !tools
        .slice(index + 1)
        .some((next) => next.kind === tool.kind && next.status === "completed"),
  ).length;
}

const CODE_FILE =
  /\.(?:[cm]?[jt]sx?|py|css|html?|sql|java|kt|go|rs|php|rb|cs|cpp|sh|ps1|vue|svelte)\b/i;
const DATA_FILE = /\.(?:csv|xlsx?|tsv|ods)\b/i;
const TEXT_FILE = /\.(?:docx?|md|txt|pdf|pptx?|rtf)\b/i;

/**
 * The kind of work from the tools that did it, or null when they do not say. "Submit the report
 * on the website" was called code by its words; its steps were all in the browser.
 */
export function categoryFromTools(
  tools: readonly ToolCallSummary[],
  byWords: TaskCategory,
): TaskCategory | null {
  const counts = new Map<TaskCategory, number>();
  const count = (category: TaskCategory) => counts.set(category, (counts.get(category) ?? 0) + 1);
  for (const tool of tools) {
    if (tool.kind === "browser") count("browser");
    else if (tool.kind === "web") count("research");
    else if (tool.kind === "file" || tool.kind === "command") {
      const input = tool.input ?? "";
      if (DATA_FILE.test(input)) count("data");
      else if (CODE_FILE.test(input)) count("code");
      else if (TEXT_FILE.test(input)) count("writing");
    } else if (tool.kind === "tool") {
      if (/sheet|table|database|airtable/i.test(tool.name)) count("data");
      else if (/mail|docs|notion/i.test(tool.name)) count("writing");
    }
  }
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  if (!best || best[1] < 2 || best[1] / total < 0.6) return null;
  // These kinds are done with code files too; the words know better.
  if (best[0] === "code" && ["testing", "security", "ops", "design"].includes(byWords)) return null;
  return best[0];
}
