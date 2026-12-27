import { createSignal, For, Show } from "solid-js";
import { type Ending, lineState, type Proof } from "../../../shared/proof";
import { pressFailed } from "../press-failed";
import { proofWord } from "./proof-words";
import "./task-proof.css";

const MARKS: Record<Ending | "passed" | "failed", string> = {
  checked: "M4 10.5l4 4 8-9",
  passed: "M4 10.5l4 4 8-9",
  unchecked: "M5 10h10",
  gap: "M10 4v7M10 15v.5",
  failed: "M5 5l10 10M15 5L5 15",
  unknown: "M7 7.5a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 2M10 15v.5",
};

const Mark = (props: { of: keyof typeof MARKS }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d={MARKS[props.of]} />
  </svg>
);

const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** One word for how a task ended, and what the app itself saw (F1). */
export default function TaskProof(props: { turnId: string; ending: Ending; label?: boolean }) {
  const [proof, setProof] = createSignal<Proof | null>(null);
  const load = (open: boolean) => {
    if (!open || proof()?.key === props.turnId) return;
    void window.sahkarmi?.proof
      ?.get(props.turnId)
      .then(setProof)
      .catch(() => setProof(null));
  };
  const word = () => (
    <span class={`proof-word proof-${props.ending}`}>
      <Mark of={props.ending} />
      {proofWord(props.ending)}
    </span>
  );
  return (
    <Show when={!props.label} fallback={word()}>
      <details class="task-proof" onToggle={(event) => load(event.currentTarget.open)}>
        <summary title={proofWord("show")}>
          {word()}
          <span class="proof-show">{proofWord("show")}</span>
        </summary>
        <ul>
          <For
            each={proof()?.lines ?? []}
            fallback={
              <Show when={proof()}>
                <li>{proofWord("nothing")}</li>
              </Show>
            }
          >
            {(line) => (
              <li class={`proof-line proof-line-${lineState(line.kind)}`}>
                <Mark of={lineState(line.kind)} />
                <span>
                  {proofWord(line.kind)}: <bdi>{line.detail}</bdi>
                </span>
              </li>
            )}
          </For>
        </ul>
        <For each={proof()?.files ?? []}>
          {(path) => (
            <button
              type="button"
              class="link-button"
              title={path}
              onClick={() =>
                void window.sahkarmi?.proof?.open?.({ key: props.turnId, path }).catch(pressFailed)
              }
            >
              <bdi>{baseName(path)}</bdi>
            </button>
          )}
        </For>
      </details>
    </Show>
  );
}
