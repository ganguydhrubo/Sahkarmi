import { For, Show } from "solid-js";
import { repeatedCorrection } from "../../../shared/learn";
import {
  blanksIn,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowRun,
} from "../../../shared/workflow-graph";
import {
  BLANK_KINDS,
  type BlankKind,
  ROWS_DEFAULT,
  ROWS_MAX,
  type WorkflowBlank,
} from "../../../shared/workflow-rows";
import { learnWord } from "../learn-words";
import { pressFailed } from "../press-failed";

/** The parts that change from run to run: read from the boxes' words, filled in here (F8). */
export function BlanksSection(props: {
  nodes: WorkflowNode[];
  blanks: WorkflowBlank[] | undefined;
  disabled: boolean;
  onChange: (blanks: WorkflowBlank[]) => void;
}) {
  const names = () => blanksIn(props.nodes);
  const of = (name: string): WorkflowBlank =>
    props.blanks?.find((blank) => blank.name === name) ?? { name, value: "", kind: "text" };
  const set = (name: string, patch: Partial<WorkflowBlank>) =>
    props.onChange(names().map((one) => (one === name ? { ...of(one), ...patch } : of(one))));
  return (
    <Show when={names().length > 0}>
      <section class="wf-fields">
        <h3 class="wf-panel-heading">{learnWord("parts")}</h3>
        <For each={names()}>
          {(name) => (
            <div class="wf-blank">
              <label>
                <span dir="auto">{name}</span>
                <select
                  value={of(name).kind}
                  disabled={props.disabled}
                  onChange={(event) => set(name, { kind: event.currentTarget.value as BlankKind })}
                >
                  <For each={BLANK_KINDS}>
                    {(kind) => <option value={kind}>{learnWord(kind)}</option>}
                  </For>
                </select>
              </label>
              <Show when={of(name).kind === "text" || of(name).kind === "file"}>
                <input
                  type="text"
                  dir="auto"
                  value={of(name).value}
                  aria-label={name}
                  disabled={props.disabled}
                  onChange={(event) => set(name, { value: event.currentTarget.value })}
                />
              </Show>
              <Show when={of(name).kind === "file" && window.sahkarmi.learn}>
                <button
                  type="button"
                  class="link-button"
                  disabled={props.disabled}
                  onClick={() =>
                    void window.sahkarmi.learn
                      ?.pickFile()
                      .then((path) => path && set(name, { value: path }))
                      .catch(pressFailed)
                  }
                >
                  {learnWord("file")}…
                </button>
              </Show>
            </div>
          )}
        </For>
      </section>
    </Show>
  );
}

/** "Do this once for each row", on a coworker box. */
export function EachRow(props: {
  node: WorkflowNode;
  blanks: WorkflowBlank[] | undefined;
  onChange: (patch: Partial<WorkflowNode>) => void;
}) {
  const files = () => (props.blanks ?? []).filter((blank) => blank.kind === "file");
  return (
    <>
      <label class="wf-check">
        <input
          type="checkbox"
          checked={!!props.node.each}
          onChange={(event) =>
            props.onChange({
              each: event.currentTarget.checked ? { limit: ROWS_DEFAULT } : undefined,
            })
          }
        />
        {learnWord("each")}
      </label>
      <Show when={props.node.each}>
        {(each) => (
          <>
            <label>
              <span>{learnWord("most")}</span>
              <input
                type="number"
                min="1"
                max={ROWS_MAX}
                value={each().limit}
                onChange={(event) => {
                  const limit = Math.round(Number(event.currentTarget.value) || 1);
                  props.onChange({
                    each: { ...each(), limit: Math.max(1, Math.min(ROWS_MAX, limit)) },
                  });
                }}
              />
            </label>
            <Show when={files().length > 0}>
              <label>
                <span>{learnWord("from")}</span>
                <select
                  value={each().from ?? ""}
                  onChange={(event) => {
                    const from = event.currentTarget.value;
                    props.onChange({ each: { limit: each().limit, ...(from ? { from } : {}) } });
                  }}
                >
                  <option value="">{learnWord("before")}</option>
                  <For each={files()}>
                    {(blank) => <option value={blank.name}>{blank.name}</option>}
                  </For>
                </select>
              </label>
            </Show>
          </>
        )}
      </Show>
    </>
  );
}

/** The same correction twice is offered as a change; only the owner's click makes it. */
export function CorrectionOffer(props: {
  runs: WorkflowRun[];
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  disabled: boolean;
  onTake: (nodeId: string, text: string) => void;
}) {
  const offer = () => repeatedCorrection(props.runs, { nodes: props.nodes, edges: props.edges });
  return (
    <Show when={offer()}>
      {(found) => (
        <section class="wf-fields">
          <p dir="auto">{learnWord("twice", { text: found().text })}</p>
          <button
            type="button"
            class="wf-quiet-button"
            disabled={props.disabled}
            onClick={() => props.onTake(found().nodeId, found().text)}
          >
            {learnWord("take")}
          </button>
        </section>
      )}
    </Show>
  );
}
