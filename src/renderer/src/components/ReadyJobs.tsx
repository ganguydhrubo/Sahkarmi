import { createSignal, For, Show } from "solid-js";
import { JOB_FIELDS, type JobField, READY_JOBS, type ReadyJob } from "../../../shared/ready-jobs";
import { language } from "../preferences";
import { readyJobWords } from "../ready-job-words";

const FIELD_KEY = "sahkarmi:job-field";

function savedField(): JobField | null {
  try {
    const saved = window.localStorage.getItem(FIELD_KEY) as JobField | null;
    return saved && JOB_FIELDS.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** C1b: pick what you do, then one click gives a finished file from sample data. */
export default function ReadyJobs(props: {
  busy: boolean;
  error: string | null;
  onRun: (job: ReadyJob) => void;
}) {
  const words = () => readyJobWords(language());
  const [field, setField] = createSignal<JobField | null>(savedField());
  function choose(next: JobField) {
    setField(next);
    try {
      window.localStorage.setItem(FIELD_KEY, next);
    } catch {
      // Asked again next time.
    }
  }
  return (
    <section class="home-starters" aria-labelledby="ready-jobs-title">
      <div class="home-starters-head">
        <h2 id="ready-jobs-title">{words().title}</h2>
      </div>
      <p class="home-power-hint">{words().line}</p>
      <fieldset class="home-trades">
        <legend class="sr-only">{words().title}</legend>
        <For each={JOB_FIELDS}>
          {(id) => (
            <button
              type="button"
              class="chip-button"
              classList={{ "chip-button-on": field() === id }}
              aria-pressed={field() === id}
              onClick={() => choose(id)}
            >
              {words().field(id)}
            </button>
          )}
        </For>
      </fieldset>
      <Show when={props.error}>
        {(line) => (
          <p class="home-sample-error" role="alert">
            {line()}
          </p>
        )}
      </Show>
      <ul class="home-starter-grid">
        <For each={READY_JOBS.filter((job) => job.field === field())}>
          {(job) => (
            <li>
              <button
                type="button"
                class="home-starter home-power-tile"
                disabled={props.busy}
                onClick={() => props.onRun(job)}
              >
                <span class="home-power-text">
                  <span class="home-starter-title">{words().job(job.id)}</span>
                  <span class="home-power-where">{words().run}</span>
                </span>
              </button>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
