import { createResource, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { type LearnState, learnedWorkflow, teachable } from "../../../shared/learn";
import type { SaveWorkflowInput } from "../../../shared/workflow-graph";
import { errorText } from "../failure-note";
import { learnWord, stepWords } from "../learn-words";

/**
 * "Learn this process" (F8): the owner picks what may be watched, does the job once, and gets a
 * workflow to read and correct. Start, Pause and Stop stay in view for as long as it notes.
 */
export default function LearnCard(props: {
  botId: string;
  onLearned: (input: SaveWorkflowInput) => void;
  onClose: () => void;
}) {
  const api = () => window.sahkarmi.learn;
  const [state, setState] = createSignal<LearnState | null>(null);
  const [picked, setPicked] = createSignal<number[]>([]);
  const [folder, setFolder] = createSignal<string | null>(null);
  const [said, setSaid] = createSignal("");
  const [error, setError] = createSignal("");
  const [windows] = createResource(() =>
    api()
      ?.windows()
      .catch(() => []),
  );
  const look = () =>
    void api()
      ?.state()
      .then(setState)
      .catch(() => undefined);
  onMount(() => {
    look();
    const timer = setInterval(() => {
      if (state()?.on) look();
    }, 1_000);
    // The noting goes on when this screen is left: its own Stop ends it.
    onCleanup(() => clearInterval(timer));
  });

  async function start() {
    setError("");
    try {
      const windowsPicked = (windows() ?? []).filter((one) => picked().includes(one.pid));
      setState((await api()?.start({ windows: windowsPicked, folder: folder() })) ?? null);
    } catch (cause) {
      setError(errorText(cause));
    }
  }

  /** What a press asks for: a "no" from the app is said, not swallowed. */
  const act = async (ask: () => Promise<LearnState> | undefined) => {
    setError("");
    try {
      const next = await ask();
      if (next) setState(next);
      return true;
    } catch (cause) {
      setError(errorText(cause));
      return false;
    }
  };

  async function stop() {
    setError("");
    let steps: Awaited<ReturnType<NonNullable<ReturnType<typeof api>>["stop"]>> = [];
    try {
      steps = (await api()?.stop()) ?? [];
    } catch (cause) {
      setError(errorText(cause));
      return;
    }
    look();
    if (!teachable(steps)) {
      setError(learnWord("nothing"));
      return;
    }
    const words = stepWords();
    props.onLearned(
      learnedWorkflow(steps, { name: learnWord("name"), botId: props.botId, words }).input,
    );
  }

  return (
    <section class="wf-learn" aria-label={learnWord("learn")}>
      <Show
        when={state()?.on}
        fallback={
          <>
            <p>{learnWord("intro")}</p>
            <p class="wf-muted">{learnWord("pane")}</p>
            <fieldset class="wf-fields">
              <legend>{learnWord("programs")}</legend>
              <For
                each={windows() ?? []}
                fallback={<p class="wf-muted">{windows.loading ? "…" : learnWord("none")}</p>}
              >
                {(one) => (
                  <label class="wf-check">
                    <input
                      type="checkbox"
                      checked={picked().includes(one.pid)}
                      onChange={(event) => {
                        const on = event.currentTarget.checked;
                        setPicked((now) =>
                          on ? [...now, one.pid] : now.filter((pid) => pid !== one.pid),
                        );
                      }}
                    />
                    <span dir="auto">{`${one.app} · ${one.title}`}</span>
                  </label>
                )}
              </For>
            </fieldset>
            <p>
              {learnWord("folder")}: <span dir="auto">{folder() ?? "—"}</span>{" "}
              <button
                type="button"
                class="link-button"
                onClick={() =>
                  void api()
                    ?.pickFolder()
                    .then((path) => path && setFolder(path))
                    .catch((cause) => setError(errorText(cause)))
                }
              >
                {learnWord("choose")}
              </button>
            </p>
            <p class="wf-muted">{learnWord("never")}</p>
            <p class="wf-muted">{learnWord("limit")}</p>
            <div class="wf-learn-actions">
              <button type="button" class="button-primary" onClick={() => void start()}>
                {learnWord("start")}
              </button>
              <button type="button" class="wf-quiet-button" onClick={() => props.onClose()}>
                ✕
              </button>
            </div>
          </>
        }
      >
        <p role="status">
          {state()?.paused ? learnWord("paused") : learnWord("noting", { n: state()?.count ?? 0 })}
        </p>
        <form
          class="wf-learn-actions"
          onSubmit={(event) => {
            event.preventDefault();
            const text = said().trim();
            setSaid("");
            if (!text) return;
            void act(() => api()?.note(text)).then((kept) => {
              if (!kept) setSaid((now) => now || text);
            });
          }}
        >
          <input
            value={said()}
            maxLength={120}
            placeholder={learnWord("say")}
            aria-label={learnWord("say")}
            onInput={(event) => setSaid(event.currentTarget.value)}
          />
          <button type="submit" class="wf-quiet-button">
            {learnWord("add")}
          </button>
        </form>
        <div class="wf-learn-actions">
          <button type="button" class="button-primary" onClick={() => void stop()}>
            {learnWord("stop")}
          </button>
          <button
            type="button"
            class="wf-quiet-button"
            onClick={() => void act(() => api()?.pause(!state()?.paused))}
          >
            {learnWord(state()?.paused ? "resume" : "pause")}
          </button>
        </div>
      </Show>
      <Show when={error()}>
        <p class="wf-message wf-message-error" role="alert">
          {error()}
        </p>
      </Show>
    </section>
  );
}
