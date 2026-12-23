import { createResource, createSignal, For, Show } from "solid-js";
import { goalProgress, goalTaskState } from "../../../shared/goal";
import type { OrchestratorRun } from "../../../shared/ipc";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { goalWord } from "./goal-words";
import "./goal-card.css";

/** One goal in the owner's words: how far it is, who works, what waits (F2 point 3). */
export default function GoalCard(props: {
  run: OrchestratorRun;
  /** The page that shows the whole goal; without it this card is on that page. */
  onOpen?: (runId: string) => void;
  onChanged?: () => void;
}) {
  const [answer, setAnswer] = createSignal("");
  const [words, setWords] = createSignal<string | null>(null);
  const [problem, setProblem] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const api = () => window.sahkarmi?.orchestrator;
  const count = () => goalProgress(props.run);
  const over = () => props.run.status === "completed" || props.run.status === "failed";
  const names = () => {
    const bots = new Set(
      props.run.tasks
        .filter((task) => goalTaskState(props.run, task) === "working")
        .map((task) => task.assignedBotId),
    );
    return props.run.instances
      .filter((item, index, all) => all.findIndex((other) => other.botId === item.botId) === index)
      .filter((item) => bots.has(item.botId))
      .map((item) => item.botName)
      .join(", ");
  };
  const stuck = () => {
    const task = props.run.tasks.find((item) => item.status === "failed");
    return task ? `${task.title}${task.error ? ` (${errorText(task.error)})` : ""}` : "";
  };
  const question = () => {
    const asked = props.run.question;
    return asked && asked.answer === null && props.run.status === "paused" ? asked.text : null;
  };
  const undecided = () =>
    over() ? (props.run.made ?? []).filter((item) => item.answer === null) : [];
  const [targets] = createResource(
    () => !props.onOpen,
    () =>
      window.sahkarmi?.business
        ?.listTargets?.()
        .then((list) => list ?? [])
        .catch(() => []) ?? [],
  );
  const act = async (work: () => Promise<unknown> | undefined) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      props.onChanged?.();
      return true;
    } catch (error) {
      setProblem(errorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const runId = () => props.run.id;
  return (
    <section class="goal-card" aria-label={props.run.objective.slice(0, 120)}>
      <Show when={props.onOpen}>
        <p class="goal-words" title={props.run.objective}>
          {props.run.objective}
        </p>
      </Show>
      <Show when={count().total > 0 && !props.run.unplanned}>
        <progress max={count().total} value={count().checked}>
          {count().checked}
        </progress>
        <p class="goal-counts">
          <span>{goalWord("progress", { done: count().checked, all: count().total })}</span>
          <Show when={count().unchecked}>
            <span>{goalWord("unchecked", { n: count().unchecked })}</span>
          </Show>
          <Show when={count().left}>
            <span>{goalWord("left", { n: count().left })}</span>
          </Show>
          <Show when={names()}>
            <span>{goalWord("working", { names: names() })}</span>
          </Show>
        </p>
      </Show>
      <Show when={stuck()}>
        {(what) => <p class="goal-stuck">{goalWord("stuck", { what: what() })}</p>}
      </Show>
      <Show when={props.run.waitingOn}>
        {(wait) => <p class="goal-needs">{goalWord("needsYou", { what: wait().title })}</p>}
      </Show>
      <Show when={props.run.planChange && !over()}>
        <p class="goal-counts" role="status">
          {goalWord("changing")}
        </p>
      </Show>
      <Show when={question()}>
        {(text) => (
          <form
            class="goal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void act(() => api()?.answerGoal?.({ runId: runId(), answer: answer() }));
            }}
          >
            <strong>{goalWord("question")}</strong>
            <p>{text()}</p>
            <textarea
              rows={2}
              value={answer()}
              aria-label={goalWord("question")}
              onInput={(event) => setAnswer(event.currentTarget.value)}
            />
            <div class="goal-actions">
              <button type="submit" class="button-primary" disabled={busy() || !answer().trim()}>
                {goalWord("makePlan")}
              </button>
              <button
                type="button"
                class="link-button"
                disabled={busy()}
                onClick={() => void act(() => api()?.answerGoal?.({ runId: runId(), answer: "" }))}
              >
                {goalWord("skip")}
              </button>
            </div>
          </form>
        )}
      </Show>
      <Show when={words() !== null}>
        <form
          class="goal-form"
          onSubmit={(event) => {
            event.preventDefault();
            void act(() => api()?.changeGoal?.({ runId: runId(), objective: words() ?? "" })).then(
              (saved) => saved && setWords(null),
            );
          }}
        >
          <textarea
            rows={3}
            value={words() ?? ""}
            aria-label={goalWord("change")}
            onInput={(event) => setWords(event.currentTarget.value)}
          />
          <div class="goal-actions">
            <button type="submit" class="button-primary" disabled={busy() || !words()?.trim()}>
              {goalWord("save")}
            </button>
            <button type="button" class="link-button" onClick={() => setWords(null)}>
              {goalWord("cancel")}
            </button>
          </div>
        </form>
      </Show>
      <For each={undecided()}>
        {(made) => (
          <div class="goal-actions" role="status">
            <span>{goalWord("made", { name: made.name })}</span>
            <For each={[true, false]}>
              {(keep) => (
                <button
                  type="button"
                  class="link-button"
                  disabled={busy()}
                  onClick={() =>
                    void act(() => api()?.keepMade?.({ runId: runId(), botId: made.botId, keep }))
                  }
                >
                  {goalWord(keep ? "keep" : "remove")}
                </button>
              )}
            </For>
          </div>
        )}
      </For>
      <Show when={problem()}>{(text) => <p role="alert">{text()}</p>}</Show>
      <div class="goal-actions">
        <Show when={props.onOpen}>
          {(open) => (
            <>
              <button type="button" class="link-button" onClick={() => open()(runId())}>
                {goalWord("open")}
              </button>
              <Show when={props.run.status === "running"}>
                <button
                  type="button"
                  class="link-button"
                  disabled={busy()}
                  onClick={() => void act(() => api()?.pauseRun(runId()))}
                >
                  {t("teamPause")}
                </button>
              </Show>
              <Show when={props.run.status === "paused" && !question()}>
                <button
                  type="button"
                  class="link-button"
                  disabled={busy()}
                  onClick={() => void act(() => api()?.resumeRun(runId()))}
                >
                  {t("teamResume")}
                </button>
              </Show>
              <Show when={!over()}>
                <button
                  type="button"
                  class="link-button"
                  disabled={busy()}
                  onClick={() => void act(() => api()?.cancelRun(runId()))}
                >
                  {t("teamCancel")}
                </button>
              </Show>
            </>
          )}
        </Show>
        <Show when={!over() && words() === null}>
          <button type="button" class="link-button" onClick={() => setWords(props.run.objective)}>
            {goalWord("change")}
          </button>
        </Show>
        <Show when={(targets() ?? []).length > 0}>
          <label class="goal-target">
            <span>{goalWord("target")}</span>
            <select
              value={props.run.targetId ?? ""}
              onChange={(event) => {
                const targetId = event.currentTarget.value || null;
                void act(() => api()?.setGoalTarget?.({ runId: runId(), targetId }));
              }}
            >
              <option value="">{goalWord("noTarget")}</option>
              <For each={targets()}>
                {(target) => (
                  <option value={target.id} selected={target.id === props.run.targetId}>
                    {target.title}
                  </option>
                )}
              </For>
            </select>
          </label>
        </Show>
      </div>
    </section>
  );
}
