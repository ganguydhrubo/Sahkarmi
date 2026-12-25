import { newQuestions } from "../components/help-043-words";
import { t } from "../i18n";
import { splitText } from "./place";
import type { Stop, StopAnswer } from "./stops";
import { tourWord } from "./tour-words";

export interface Answer {
  question: string;
  answer: string;
}

/** "CEO: open the menu…" → "Open the menu…": the question above already names the topic. */
export function answerText(text: string): string {
  return text.replace(/^[^:.,!?।]{1,32}:\s+/u, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
}

/** Matches every word of the query, in any order, ignoring case. */
export function matchesQuery(text: string, query: string): boolean {
  const haystack = text.toLocaleLowerCase();
  return query
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

function say(text: Stop["title"], part: "question" | "answer"): string {
  if ("key" in text) return part === "answer" ? answerText(t(text.key)) : t(text.key);
  if ("word" in text) return tourWord(text.word);
  return newQuestions()[text.fresh]?.[part] ?? "";
}

export const stopTitle = (stop: Stop) => say(stop.title, "question");
const wholeBody = (stop: Stop) => say(stop.body, "answer");
export const stopLead = (stop: Stop) => splitText(wholeBody(stop))[0];

function answer(item: StopAnswer): Answer {
  if (typeof item === "number") return newQuestions()[item] ?? { question: "", answer: "" };
  return { question: t(item[0]), answer: answerText(t(item[1])) };
}

/** Everything else this stop teaches; an answer the card already shows whole is not repeated. */
export function stopAnswers(stop: Stop): Answer[] {
  const lead = stopLead(stop);
  const answers = (stop.more ?? []).map(answer).filter((one) => one.answer !== lead);
  const body = wholeBody(stop);
  if (body !== lead && !answers.some((one) => one.answer === body))
    answers.unshift({ question: stopTitle(stop), answer: body });
  return answers;
}

export interface Hit {
  stop: Stop;
  /** Set when one question matched, not the stop itself. */
  question?: string;
  label: string;
}

/** Today's Help search over the whole tour: a stop, or the one answer of a stop. */
export function searchStops(stops: Stop[], query: string): Hit[] {
  if (!query.trim()) return stops.map((stop) => ({ stop, label: stopTitle(stop) }));
  return stops.flatMap((stop) => {
    const title = stopTitle(stop);
    const answers = stopAnswers(stop).filter((one) =>
      matchesQuery(`${one.question} ${one.answer}`, query),
    );
    const own = matchesQuery(`${title} ${wholeBody(stop)}`, query);
    return [
      ...(own ? [{ stop, label: title }] : []),
      ...answers
        .filter((one) => !own || one.question !== title)
        .map((one) => ({ stop, question: one.question, label: one.question })),
    ];
  });
}
