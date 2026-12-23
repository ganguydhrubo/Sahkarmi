/**
 * F1: how a piece of work ended, said honestly. "checked" is never given without a stored proof.
 */
export type Ending =
  /** Something outside the AI's own words shows the result. */
  | "checked"
  /** Finished, and nothing could be checked. */
  | "unchecked"
  /** Part of what was promised is missing. */
  | "gap"
  /** An outside action may or may not have happened. */
  | "unknown";

export const PROOF_KINDS = [
  "files",
  "files-missing",
  "files-empty",
  "files-broken",
  "changed-files",
  "app",
  "app-failed",
  "app-unknown",
  "tests",
  "tests-failed",
  "figures",
  "rule",
  "rule-failed",
  "review",
  "review-failed",
] as const;
export type ProofKind = (typeof PROOF_KINDS)[number];

export interface ProofLine {
  kind: ProofKind;
  /** Names of files, an app, a count: data, never translated. Secrets are taken out. */
  detail: string;
}

export interface Proof {
  /** The turn it belongs to, or another lasting id (a workflow run, a goal). */
  key: string;
  botId: string;
  ending: Ending;
  lines: ProofLine[];
  /** Full paths that can be opened. */
  files: string[];
  at: string;
}

export type ProofSummary = Pick<Proof, "key" | "botId" | "ending">;

const FAILS = new Set<ProofKind>([
  "files-missing",
  "files-empty",
  "files-broken",
  "app-failed",
  "tests-failed",
  "rule-failed",
  "review-failed",
]);

/** The one place that decides the word: a gap or an unknown always comes before a success. */
export function endingOf(lines: readonly ProofLine[]): Ending {
  if (lines.some((line) => line.kind === "app-unknown")) return "unknown";
  if (lines.some((line) => FAILS.has(line.kind))) return "gap";
  // Another AI that agrees is no proof (F9): something outside an AI's words has to show it.
  return lines.some((line) => line.kind !== "review") ? "checked" : "unchecked";
}

export const lineState = (kind: ProofKind): "passed" | "failed" | "unknown" =>
  kind === "app-unknown" ? "unknown" : FAILS.has(kind) ? "failed" : "passed";

/** An outside action that may have happened, as the owner is asked about it. */
export interface UnknownAction {
  id: string;
  /** The tool or button, as the chat shows it. */
  name: string;
  /** Who or what it was for, when the call says so. */
  target: string;
  at: string;
}

/** After a start: the coworkers whose cut-off work went on by itself, and those that wait. */
export interface Recovery {
  carriedOn: string[];
  needsYou: string[];
}
