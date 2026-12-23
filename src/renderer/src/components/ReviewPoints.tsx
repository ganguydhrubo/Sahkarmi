import { For, Show } from "solid-js";
import type { BoardReview } from "../../../shared/board";
import { reviewWord } from "../review-words";

/** The result of a check (F9): made, passed, faults with both readings, corrected, still unsure. */
export function ReviewPoints(props: { review: BoardReview; coworker: string }) {
  const checks = () => props.review.checks ?? [];
  const list = (key: "corrected" | "unsure" | "kept", items: string[] | undefined) => (
    <Show when={items?.length}>
      <span>{reviewWord(key, { name: props.coworker })}</span>
      <ul>
        <For each={items}>{(one) => <li dir="auto">{one}</li>}</For>
      </ul>
    </Show>
  );
  return (
    <>
      <Show when={checks().length > 0}>
        <span>
          {reviewWord("made", {
            n: checks().length,
            ok: checks().filter((one) => one.ok).length,
          })}
        </span>
      </Show>
      <Show when={props.review.points?.length}>
        <span>{reviewWord("faults")}</span>
        <ul>
          <For each={props.review.points}>
            {(one) => (
              <li>
                <strong dir="auto">{one.point}</strong>
                <br />
                {reviewWord("written")}: <bdi>{one.written || "—"}</bdi>
                <br />
                {reviewWord("found")}: <bdi>{one.found || "—"}</bdi>
                <Show when={one.source}>
                  <br />
                  {reviewWord("source")}: <bdi>{one.source}</bdi>
                </Show>
                <Show when={one.settled}>
                  {(which) => (
                    <>
                      <br />
                      <bdi>{one.sum}</bdi>:{" "}
                      {reviewWord(which() === "written" ? "sumWritten" : "sumFound")}
                    </>
                  )}
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
      {list("kept", props.review.kept)}
      {list("corrected", props.review.corrected)}
      {list("unsure", props.review.unsure)}
    </>
  );
}
