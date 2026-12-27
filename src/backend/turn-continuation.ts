import type { TurnPlan } from "../shared/ipc";

/**
 * Decides whether a coworker that ended its turn stopped short of its next step, so the app can
 * tell it to carry on instead of the owner babysitting it. English phrases only; in other
 * languages only the plan rule applies.
 */

/** A plan with open steps continues this many times for one request. */
export const MAX_PLAN_CONTINUATIONS = 8;
/** An answer that only announces its next step continues this many times for one request. */
export const MAX_NEXT_STEP_CONTINUATIONS = 2;
/** Longer answers are a report, not a stop before a step. */
const SHORT_ANSWER_CHARS = 400;

/** What the app remembers about one request's continuations. */
export interface ContinuationState {
  count: number;
  /** The open plan steps at the last plan continuation; the same ones again means no progress. */
  openSteps: string | null;
}

export type ContinuationDecision = { kind: "plan"; openSteps: string } | { kind: "next-step" };
/** The plan still has open steps, but the app does not go on by itself: the owner is told. */
export type StoppedShort = { kind: "stopped" };

/** Words that make the last line a request for a decision, never a question of whether to go on. */
const APPROVAL_WORDS =
  /\b(proceed|go ahead|approv\w*|permission|confirm\w*|deploy\w*|delete|remove|pay|payment|publish\w*|send (it|them|the)|submit\w*|sign\w*|purchase|buy)\b/i;
/** The answer waits for the owner, or only advises. */
const WAITING_WORDS =
  /\b(wait\w*|would|could|let me know|once you|when you|if you|after you|tell me|your (call|decision|choice))\b/i;
const CONTINUE_QUESTION =
  /\b((shall|should|can|may)\s+i|(want|like|need)\s+me\s+to)\s+(continue|carry on|keep going|go on|move on|proceed to the next|do the next|start the next|continue with the next)\b/i;
const NEXT_STEP_START =
  /^(next,?\s*|now,?\s*|then,?\s*)?(i'?ll|i will|i am going to|i'm going to|let me|i can now|i am now going to|i'm now going to|moving on to|the next step is to)\b/i;

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s>*#\-•]+/, "").trim())
    .filter(Boolean);
}

function sentences(line: string): string[] {
  return line
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** The last line only asks whether to go on, such as "Shall I continue?". */
export function asksToContinue(text: string): boolean {
  const last = lines(text).at(-1);
  if (!last?.endsWith("?")) return false;
  const parts = sentences(last);
  const question = parts.at(-1) ?? "";
  if (!CONTINUE_QUESTION.test(question) || APPROVAL_WORDS.test(question)) return false;
  // A real question before it ("Which file? Shall I continue?") still needs the owner.
  return !parts.slice(0, -1).some((part) => part.endsWith("?"));
}

/** A short answer that ends on a next step the coworker did not do, such as "I'll now run the tests." */
export function endsOnUndoneStep(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > SHORT_ANSWER_CHARS) return false;
  const last = lines(trimmed).at(-1) ?? "";
  const sentence = sentences(last).at(-1) ?? "";
  if (!sentence || sentence.endsWith("?")) return false;
  if (!NEXT_STEP_START.test(sentence)) return false;
  return !WAITING_WORDS.test(sentence) && !APPROVAL_WORDS.test(sentence);
}

/** The steps of this turn's plan that are not finished. */
export function openPlanSteps(plan: TurnPlan | undefined, turnId: string): string[] {
  if (!plan || plan.turnId !== turnId) return [];
  return plan.steps
    .filter((step) => step.status !== "completed")
    .map((step) => step.text.trim())
    .filter(Boolean);
}

export function decideContinuation(input: {
  finalText: string;
  plan: TurnPlan | undefined;
  turnId: string;
  previous: ContinuationState | null;
}): ContinuationDecision | StoppedShort | null {
  const count = input.previous?.count ?? 0;
  const lastLine = lines(input.finalText).at(-1) ?? "";
  // "Should I continue with the deploy?" and "I'll now wait for your approval." stop the work.
  const lastSentence = sentences(lastLine).at(-1) ?? "";
  if (APPROVAL_WORDS.test(lastSentence) && !asksToContinue(input.finalText)) return null;
  const open = openPlanSteps(input.plan, input.turnId);
  if (open.length > 0) {
    const openSteps = open.join("\n");
    if (input.previous?.openSteps === openSteps) return { kind: "stopped" };
    if (count >= MAX_PLAN_CONTINUATIONS) return { kind: "stopped" };
    return { kind: "plan", openSteps };
  }
  if (count >= MAX_NEXT_STEP_CONTINUATIONS) return null;
  if (asksToContinue(input.finalText) || endsOnUndoneStep(input.finalText)) {
    return { kind: "next-step" };
  }
  return null;
}

/** The message the app sends on the owner's behalf; it never approves a risky action. */
export function continuationNote(decision: ContinuationDecision, count: number): string {
  const limit = decision.kind === "plan" ? MAX_PLAN_CONTINUATIONS : MAX_NEXT_STEP_CONTINUATIONS;
  const why =
    decision.kind === "plan"
      ? `Your plan still has open steps:\n${decision.openSteps
          .split("\n")
          .slice(0, 8)
          .map((step) => `- ${step}`)
          .join("\n")}`
      : "You stopped before your next step.";
  return [
    `[Continue] ${why}`,
    `Carry on with the work now (continuation ${count} of ${limit}); do not ask whether to continue.`,
    "This note approves nothing: for anything that needs the owner's approval, ask through sahkarmi.request_approval as usual and stop.",
    "When everything is done, say so in a sentence.",
  ].join("\n");
}

/** A file the coworker just handed over cannot be opened: it is told once to look and repair. */
export function brokenFilesNote(names: readonly string[]): string {
  return [
    `[Continue] Sahkarmi looked at the files you just made. These are empty or cannot be opened as what their name says: ${names.slice(0, 8).join(", ")}.`,
    "Open each one, find out why, and make it again properly. Do not repeat any other step.",
    ...(names.some((name) => /\.(?:xlsx|docx|pptx)$/i.test(name))
      ? [
          'For a real Excel, Word or PowerPoint file call the desk tool with action "make_file" and "replace": true; its action "help" shows the input.',
        ]
      : []),
    "Then say in one or two sentences what was wrong. If you cannot repair it, say so plainly.",
  ].join("\n");
}

/**
 * After the AI's service broke off a task that had already begun (A9 point 4): the coworker goes
 * on from where it was, once. The task itself is not sent again, so nothing starts from zero.
 */
export function afterBreakNote(task: string, why: "ai" | "closed" = "ai"): string {
  return [
    why === "closed"
      ? "[Continue] Sahkarmi was closed in the middle of your work and is open again."
      : "[Continue] The AI service broke off in the middle of your work.",
    // Named, so that the records know it is the same work and refuse a second send.
    `The task was:\n${taskOfNote(task)}`,
    "Carry on from where you were. Look first at what is already done, and do not do it again.",
    "Anything that may already have gone out (a message, a form, an order, a payment) must not be repeated: check whether it went, and if you cannot tell, say so and stop.",
    "This note approves nothing: for anything that needs the owner's approval, ask through sahkarmi.request_approval as usual and stop.",
  ].join("\n");
}

/** A step hung and was stopped (fault 41): whether it went through is not known. */
export function afterHungStepNote(
  task: string,
  step: string,
  minutes: number,
  went: readonly string[] = [],
): string {
  const [, ...rest] = afterBreakNote(task).split("\n");
  const name = step.replace(/\s+/g, " ").slice(0, 80);
  return [
    `[Continue] The AI service broke off in the middle of your work: the step "${name}" gave no answer for ${minutes} minutes. Sahkarmi stopped it; the owner did not.`,
    ...rest,
    ...(went.length ? [`Already gone out, do not do it again: ${went.join("; ")}.`] : []),
    `The step "${name}" may or may not have gone through. Look at the page or the file first, before you do anything there.`,
    "If it did not go through, do not run it the same way again: reach the goal another way, or say plainly what does not work.",
  ].join("\n");
}

/** How much of the task a note keeps; the same cut is made on both sides of a comparison. */
const TASK_LIMIT = 6_000;

/** The task inside such a note, or the text itself. */
export function taskOfNote(text: string): string {
  const found =
    /^\[Continue\] (?:Your work was cut off|The AI service broke off|Sahkarmi was closed)[^\n]*\nThe task was:\n([\s\S]*?)\n(?:Already gone out, |Carry on from where you were\.)/.exec(
      text,
    );
  return (found?.[1] ?? text).slice(0, TASK_LIMIT).trim();
}

/** The work broke off after something had already gone out: it goes on from there. */
export function afterOutsideNote(task: string, went: readonly string[]): string {
  return [
    "[Continue] Your work was cut off before it was finished.",
    `The task was:\n${taskOfNote(task)}`,
    `Already gone out, do not do it again: ${went.join("; ")}.`,
    "Look first at what else is done, then finish what is left.",
    "This note approves nothing: for anything that needs the owner's approval, ask through sahkarmi.request_approval as usual and stop.",
  ].join("\n");
}

/** The turn ended while the page was still at work on what the coworker started there (3r). */
export const STILL_BUSY_NOTE = [
  "[Continue] The page you worked on is still busy with what you started there.",
  "Do not start it again. Wait for the result with the browser's wait tool, look at it, save it into your folder and show it, and only then say it is done.",
  "If it does not come, say what you saw and what you will do instead.",
  "This note approves nothing: for anything that needs the owner's approval, ask through sahkarmi.request_approval as usual and stop.",
].join("\n");

export const isStillBusyNote = (text: string): boolean => text === STILL_BUSY_NOTE;

/** The after-break note: work it started is not taken up once more by itself. */
export function isAfterBreakNote(text: string): boolean {
  return /^\[Continue\] (?:The AI service broke off|Sahkarmi was closed)/.test(text);
}

/** One of the two notes that carry their task in them: cut off, they can be run again. */
export function isTaskNote(text: string): boolean {
  return isAfterBreakNote(text) || text.startsWith("[Continue] Your work was cut off");
}

export function isContinuationText(text: string): boolean {
  return text.startsWith("[Continue] ");
}
