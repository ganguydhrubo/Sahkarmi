/** The order in which a step reaches the same thing (F7, F11): the surest way first. */
export const STEP_WAYS = ["app", "page", "reader", "picture"] as const;
export type StepWay = (typeof STEP_WAYS)[number];

/** How a failed step was put right. */
export interface StepRepair {
  /** What failed first, in short. */
  fault: string;
  how: "waited" | "again" | StepWay;
  /** Something outside the AI's words shows the result. */
  checked: boolean;
  /** The way was kept for the next runs, as a new version of the step. */
  kept?: boolean;
}

const WAY_TEXT: Record<StepWay, string> = {
  app: "Use the connected app's own tool or the file itself, not its web page.",
  page: "Use the page: take a fresh snapshot and find each button and field by its name.",
  reader:
    "Use what a screen reader gets: read the whole page or window as text, go through its controls by role and name, and use the keyboard.",
  picture:
    "Take a picture of the page or window and find the control in it. Press nothing that pays, sends, submits or deletes unless its name is plainly readable there.",
};

const WAY = "[Way]";
const REPAIR = "[Try again]";
const ALWAYS =
  "If you are not sure that a button that pays, sends, submits or deletes is the right one, do not press it: say so and stop.";

export const withWay = (text: string, way: StepWay): string =>
  `${text}\n\n${WAY} ${WAY_TEXT[way]} ${ALWAYS}`;

export function withRepairNote(text: string, fault: string, done: readonly string[]): string {
  const line = (value: string) => value.replace(/\s+/g, " ").trim();
  return [
    `${text}\n\n${REPAIR} This step was tried before and failed: ${line(fault) || "no reason given"}.`,
    "First look whether it in fact happened. Do only what is missing, then check that the result is the one wanted.",
    done.length > 0 ? `Already done, never do it again: ${line(done.join("; "))}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** The step's own words, the same on every try: repeats are recognised by them. */
export const withoutRepairNotes = (text: string): string =>
  text.replace(/\n\n\[(?:Way|Try again)\] [^\n]*/g, "");
