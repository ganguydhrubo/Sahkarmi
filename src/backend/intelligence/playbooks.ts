import type { ToolCallSummary } from "../../shared/ipc";
import { redact } from "../permission-policy";
import { alike, jobWords } from "./habits";
import { likeness, pictureOf, SAME_KIND, type TaskPicture } from "./task-likeness";

/**
 * Layer 2 of what the app learns (C0d): how a kind of task was done when it worked. Written by
 * the app from the steps the coworker really took, so it costs no model call and can hold no
 * sentence from a web page. Only after evidence that the task worked, and only when the same
 * kind of task has come before.
 */
export interface Playbook {
  id: string;
  title: string;
  picture: TaskPicture;
  steps: string[];
  /** What went wrong on the way, as Sahkarmi's own fixed advice. */
  traps: string[];
  /** Tool steps the task took when the playbook was written. */
  took: number;
  /** How long the task took without a playbook, for the time saved. */
  minutes: number | null;
  uses: number;
  /** Failed runs in a row with this playbook. */
  fails: number;
  updatedAt: number;
  lastUsedAt: number | null;
  /** Corrected by the person: the app does not rewrite it. */
  own?: boolean;
}

export const PLAYBOOK_CHARS = 600;
export const PLAYBOOKS_KEPT = 200;
const STEPS_KEPT = 12;
const FADES_AFTER_MS = 60 * 86_400_000;

const CODES = /\b(?:otp|one[- ]time|code|pin|cvv|passcode)\b\D{0,12}\d{3,8}/gi;

function clean(text: string, max: number): string {
  return redact(text.replace(CODES, "[redacted]"), max);
}

/** A page without what follows "?" or "#", which may hold a key or a person's data. */
function pageOf(input: string | null): string | null {
  const found = input?.match(/https?:\/\/[^\s"'\\]+/)?.[0];
  if (!found) return null;
  try {
    const url = new URL(found);
    return clean(`${url.host}${url.pathname === "/" ? "" : url.pathname}`, 90);
  } catch {
    return null;
  }
}

/** One line for each step that worked. What was typed into a page is never kept. */
export function stepsOf(tools: readonly ToolCallSummary[]): string[] {
  const steps: string[] = [];
  for (const tool of tools) {
    if (tool.status !== "completed") continue;
    const target =
      tool.kind === "browser"
        ? pageOf(tool.input)
        : tool.kind === "command" || tool.kind === "file" || tool.kind === "web"
          ? tool.input && clean(tool.input, 110)
          : null;
    const line = target ? `${tool.name}: ${target}` : tool.name;
    if (steps.at(-1) !== line) steps.push(line);
  }
  return steps.slice(0, STEPS_KEPT);
}

export function parsePlaybooks(value: unknown): Playbook[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Playbook =>
      typeof item?.id === "string" &&
      typeof item.title === "string" &&
      Array.isArray(item.steps) &&
      Array.isArray(item.traps) &&
      Array.isArray(item.picture?.things) &&
      Array.isArray(item.picture?.names),
  );
}

/** The playbook for a task like this one, or null. Long unused ones count for less. */
export function findPlaybook(
  books: readonly Playbook[],
  text: string,
  now: number,
): Playbook | null {
  const picture = pictureOf(text);
  const words = jobWords(text);
  let best: { book: Playbook; score: number } | null = null;
  for (const book of books) {
    const idle = now - (book.lastUsedAt ?? book.updatedAt);
    // The same words are the same task, also when it is about nothing on the list of things.
    const same = alike(jobWords(book.title), words) ? 1 : likeness(book.picture, picture);
    const score = same * (idle > FADES_AFTER_MS ? 0.8 : 1);
    if (score >= SAME_KIND && score > (best?.score ?? 0)) best = { book, score };
  }
  return best?.book ?? null;
}

/** What the coworker reads before the task: at most about 600 characters. */
export function playbookLines(book: Playbook): string[] {
  const lines = [
    "[Sahkarmi: how a task like this worked before. Follow it where it fits; do not explore again.]",
  ];
  let room = PLAYBOOK_CHARS - lines[0].length;
  for (const line of [
    ...book.steps.map((step, index) => `${index + 1}. ${step}`),
    ...book.traps.map((trap) => `- ${trap}`),
  ]) {
    if (line.length + 1 > room) break;
    lines.push(line);
    room -= line.length + 1;
  }
  return lines;
}
