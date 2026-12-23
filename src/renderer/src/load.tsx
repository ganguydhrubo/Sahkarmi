import { createSignal, type JSX, onCleanup, Show } from "solid-js";
import { errorText } from "./failure-note";
import { t } from "./i18n";
import "./components/empty-action.css";

/**
 * Reading a list for a screen (A20): until it is read it is "loading", and a list that could not
 * be read says so. Only a list that was really read may be called empty.
 */
export interface Load {
  phase: () => "loading" | "ready" | "failed";
  error: () => string;
  run: () => Promise<void>;
  /** The list came another way (an event): it is known now. */
  arrived: () => void;
}

/** A first read that fails is tried once more by itself after this long. */
export const READ_AGAIN_MS = 800;

export function createLoad(read: () => unknown): Load {
  const [phase, setPhase] = createSignal<"loading" | "ready" | "failed">("loading");
  const [error, setError] = createSignal("");
  let asked = 0;
  const run = async () => {
    asked += 1;
    const mine = asked;
    if (phase() === "failed") setPhase("loading");
    for (let left = 1; ; left -= 1) {
      try {
        await read();
        if (mine === asked) setPhase("ready");
        return;
      } catch (cause) {
        if (left > 0) await new Promise((done) => setTimeout(done, READ_AGAIN_MS));
        if (mine !== asked) return;
        if (left > 0) continue;
        setError(errorText(cause));
        setPhase("failed");
        return;
      }
    }
  };
  const arrived = () => {
    asked += 1;
    setPhase("ready");
  };
  return { phase, error, run, arrived };
}

/** "Loading…" only when it takes a moment, so a quick read never flickers. */
export function Loading(): JSX.Element {
  const [late, setLate] = createSignal(false);
  const timer = setTimeout(() => setLate(true), 300);
  onCleanup(() => clearTimeout(timer));
  return (
    <Show when={late()}>
      <p class="center-view-empty" role="status">
        {t("boardLoading")}
      </p>
    </Show>
  );
}

/** What is inside once it was read; before that one quiet line, or what went wrong and one button. */
export function Loaded(props: { load: Load; children?: JSX.Element }): JSX.Element {
  return (
    <Show
      when={props.load.phase() === "ready"}
      fallback={
        <Show when={props.load.phase() === "failed"} fallback={<Loading />}>
          <div class="empty-action">
            <p class="center-view-error" role="alert">
              {props.load.error()}
            </p>
            <button type="button" onClick={() => void props.load.run()}>
              {t("voiceTryAgain")}
            </button>
          </div>
        </Show>
      }
    >
      {props.children}
    </Show>
  );
}
