import { createEffect, createSignal, For, on, Show } from "solid-js";
import type { Routine, RoutineVersion, RoutineWebhookInfo } from "../../../shared/ipc";
import { copyText } from "../clipboard";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { localeTag } from "./ScheduleControls";

function message(cause: unknown): string {
  return errorText(cause);
}

/** A webhook routine's private address, with copy, a new key and an example call. */
export function RoutineWebhookBox(props: { routine: Routine }) {
  const api = () => window.sahkarmi.routines;
  const [info, setInfo] = createSignal<RoutineWebhookInfo | null>(null);
  const [copied, setCopied] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  // Read again when the routine is switched on or off (the server starts or stops).
  createEffect(
    on(
      () => [props.routine.id, props.routine.enabled] as const,
      ([id]) => {
        const read = api().webhook;
        if (!read) return;
        // The server starts a moment after the routine is switched on.
        const load = () =>
          read(id)
            .then(setInfo)
            .catch((cause) => setError(message(cause)));
        void load();
        const again = window.setTimeout(() => void load(), 800);
        return () => window.clearTimeout(again);
      },
    ),
  );

  async function copy() {
    const url = info()?.url;
    if (!url) return;
    try {
      await copyText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (cause) {
      setError(message(cause));
    }
  }

  async function renew() {
    const make = api().newWebhookKey;
    if (!make || !window.confirm(t("routineWebhookNewKeyConfirm"))) return;
    setError(null);
    try {
      setInfo(await make(props.routine.id));
    } catch (cause) {
      setError(message(cause));
    }
  }

  return (
    <Show when={api().webhook}>
      <section class="routine-webhook" aria-label={t("routineWebhookTitle")}>
        <h3>{t("routineWebhookTitle")}</h3>
        <Show
          when={info()?.url}
          fallback={
            <p class="settings-meta">
              {props.routine.enabled ? t("routineWebhookSaveFirst") : t("routineWebhookOff")}
            </p>
          }
        >
          {(url) => (
            <>
              <code class="routine-webhook-url" data-testid="routine-webhook-url">
                {url()}
              </code>
              <div class="settings-buttons">
                <button type="button" onClick={() => void copy()}>
                  {copied() ? t("routineWebhookCopied") : t("routineWebhookCopy")}
                </button>
                <button type="button" onClick={() => void renew()}>
                  {t("routineWebhookNewKey")}
                </button>
              </div>
              <p class="settings-meta">{t("routineWebhookExample")}</p>
              <pre class="routine-webhook-example">{`Invoke-RestMethod -Method Post -Uri "${url()}" -ContentType "application/json" -Body '{"customer":"Acme","amount":4200}'`}</pre>
              <p class="settings-meta">{t("routineWebhookPrivate")}</p>
            </>
          )}
        </Show>
        <Show when={error()}>
          <p class="center-view-error" role="alert">
            {error()}
          </p>
        </Show>
      </section>
    </Show>
  );
}

/** Earlier saved versions of a routine, each one a click away from coming back. */
export function RoutineVersions(props: { routine: Routine; onRestored: (note: string) => void }) {
  const api = () => window.sahkarmi.routines;
  const [open, setOpen] = createSignal(false);
  const [versions, setVersions] = createSignal<RoutineVersion[] | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  async function load() {
    const read = api().versions;
    if (!read) return;
    try {
      setVersions(await read(props.routine.id));
    } catch (cause) {
      setError(message(cause));
    }
  }

  // A save elsewhere adds a version: the open list follows.
  createEffect(
    on(
      () => JSON.stringify([props.routine.name, props.routine.steps, props.routine.cadence]),
      () => {
        if (open()) void load();
      },
      { defer: true },
    ),
  );

  async function restore(version: RoutineVersion) {
    const put = api().restoreVersion;
    if (!put || busy() || !window.confirm(t("routineVersionRestoreConfirm"))) return;
    setBusy(true);
    setError(null);
    try {
      await put({ routineId: props.routine.id, versionId: version.id });
      props.onRestored(t("routineVersionRestored"));
      await load();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  const when = (value: string) =>
    new Intl.DateTimeFormat(localeTag(), { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  return (
    <Show when={api().versions}>
      <section class="routine-versions">
        <button
          type="button"
          class="routine-versions-toggle"
          aria-expanded={open()}
          onClick={() => {
            const next = !open();
            setOpen(next);
            if (next) void load();
          }}
        >
          {open() ? t("routineVersionsHide") : t("routineVersions")}
        </button>
        <Show when={open() && versions()}>
          {(list) => (
            <Show
              when={list().length > 0}
              fallback={<p class="settings-meta">{t("routineVersionsNone")}</p>}
            >
              <ul class="routine-version-list">
                <For each={list()}>
                  {(version) => (
                    <li>
                      <span>{when(version.savedAt)}</span>
                      <span class="routine-version-name">{version.name}</span>
                      <small>
                        {t("routineVersionSteps", { count: String(version.steps.length) })}
                      </small>
                      <button type="button" disabled={busy()} onClick={() => void restore(version)}>
                        {t("routineVersionRestore")}
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          )}
        </Show>
        <Show when={error()}>
          <p class="center-view-error" role="alert">
            {error()}
          </p>
        </Show>
      </section>
    </Show>
  );
}
