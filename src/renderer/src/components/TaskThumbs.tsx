import { createSignal, onMount } from "solid-js";
import type { TaskRatings } from "../../../shared/intelligence";
import { t } from "../i18n";
import { pressFailed } from "../press-failed";

export interface RatedTurn {
  botId: string;
  turnId: string;
}

const [ratings, setRatings] = createSignal<TaskRatings>({});

/** Reads the thumbs given so far, once for each screen that shows finished tasks. */
export function loadTaskRatings(): void {
  onMount(() => {
    void window.sahkarmi?.intelligence
      ?.rateTurn?.()
      .then(setRatings)
      .catch(() => undefined);
  });
}

/**
 * A small thumb up and down on a finished task (C0c point 6). Never a question and never a
 * pop-up: it stands there for the person who wants to use it. A second click takes it back.
 */
export function TaskThumbs(props: { title: string; turn: RatedTurn }) {
  const key = () => `${props.turn.botId}:${props.turn.turnId}`;
  const rate = (feedback: "good" | "bad") => {
    const next = ratings()[key()] === feedback ? null : feedback;
    void window.sahkarmi?.intelligence
      ?.rateTurn?.({ ...props.turn, feedback: next })
      .then(setRatings)
      .catch(pressFailed);
  };
  const thumb = (feedback: "good" | "bad", emoji: string) => {
    const label = () => t(feedback === "good" ? "intelGood" : "intelBad");
    return (
      <button
        type="button"
        class="task-thumb own-look"
        aria-pressed={ratings()[key()] === feedback}
        aria-label={`${label()}: ${props.title}`}
        title={label()}
        onClick={() => rate(feedback)}
      >
        {emoji}
      </button>
    );
  };
  return (
    <span class="task-thumbs">
      {thumb("good", "👍")}
      {thumb("bad", "👎")}
    </span>
  );
}
