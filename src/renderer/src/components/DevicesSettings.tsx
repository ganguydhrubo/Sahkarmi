import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import type { DeviceInfo, DeviceProblem, DevicesState } from "../../../shared/ipc";
import { type MessageKey, t } from "../i18n";

function message(cause: unknown): string {
  return String(cause instanceof Error ? cause.message : cause).replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    "",
  );
}

const PROBLEM_LABEL: Record<DeviceProblem, MessageKey> = {
  "no-driver": "devProbNoDriver",
  disabled: "devProbDisabled",
  restart: "devProbRestart",
  blocked: "devProbBlocked",
  "not-working": "devProbNotWorking",
};

const PROBLEM_FIX: Record<DeviceProblem, MessageKey> = {
  "no-driver": "devFixNoDriver",
  disabled: "devFixDisabled",
  restart: "devFixRestart",
  blocked: "devFixBlocked",
  "not-working": "devFixNotWorking",
};

const EVENT_LABEL: Record<string, MessageKey> = {
  connected: "devEvConnected",
  removed: "devEvRemoved",
  problem: "devEvProblem",
  fixed: "devEvFixed",
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "");

function DeviceRow(props: { device: DeviceInfo }) {
  const driver = () => {
    const d = props.device;
    if (!d.driverVersion) return t("devNoDriverInfo");
    const parts = [t("devDriver", { version: d.driverVersion })];
    if (d.driverDate) parts.push(d.driverDate);
    if (d.signed === false) parts.push(t("devUnsigned"));
    else if (d.signer) parts.push(t("devSigned", { signer: d.signer }));
    return parts.join(" · ");
  };
  return (
    <li class="vault-item">
      <span class="vault-item-text">
        <strong>{props.device.name}</strong>
        <small>
          {[props.device.className, props.device.manufacturer].filter(Boolean).join(" · ")}
        </small>
        <small>{driver()}</small>
        <Show when={props.device.problem}>
          {(problem) => (
            <small class="devices-problem">
              {t(PROBLEM_LABEL[problem()])} {t(PROBLEM_FIX[problem()])}
            </small>
          )}
        </Show>
      </span>
    </li>
  );
}

/** Settings > Devices: what is plugged in, drivers, problems in plain words. Read-only. */
export function DevicesSettings() {
  const api = () => window.sahkarmi.devices;
  const [state, setState] = createSignal<DevicesState | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [showAll, setShowAll] = createSignal(false);
  const [search, setSearch] = createSignal("");

  async function check() {
    const devices = api();
    if (!devices) return;
    setBusy(true);
    setError(null);
    try {
      setState(await devices.refresh());
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  onMount(() => {
    void api()
      ?.state()
      .then((current) => {
        setState(current);
        if (current.supported && !current.devices) void check();
      })
      .catch((cause) => setError(message(cause)));
  });

  const problems = createMemo(() => (state()?.devices ?? []).filter((d) => d.problem));
  const listed = createMemo(() => {
    const words = search().trim().toLowerCase();
    return (state()?.devices ?? []).filter(
      (d) =>
        !d.problem &&
        (showAll() || d.main) &&
        (!words ||
          `${d.name} ${d.className} ${d.manufacturer ?? ""}`.toLowerCase().includes(words)),
    );
  });

  return (
    <Show when={api()}>
      <div class="devices-settings">
        <p>{t("devIntro")}</p>
        <p class="settings-meta">{t("devSafe")}</p>
        <Show when={state()?.supported !== false} fallback={<p>{t("devUnsupported")}</p>}>
          <div class="settings-buttons">
            <button type="button" class="button-primary" disabled={busy()} onClick={check}>
              {busy() ? t("devChecking") : t("devCheck")}
            </button>
            <span class="settings-meta">
              {state()?.checkedAt
                ? t("devCheckedAt", { when: when(state()?.checkedAt ?? null) })
                : t("devNever")}
            </span>
          </div>
          <Show when={error()}>
            {(text) => (
              <p class="center-view-error" role="alert">
                {text()}
              </p>
            )}
          </Show>

          <Show when={state()?.devices}>
            <h3>{t("devProblemsTitle")}</h3>
            <Show
              when={problems().length > 0}
              fallback={<p class="settings-meta">{t("devNoProblems")}</p>}
            >
              <ul class="vault-list">
                <For each={problems()}>{(device) => <DeviceRow device={device} />}</For>
              </ul>
            </Show>

            <h3>{t("devMainTitle")}</h3>
            <div class="settings-buttons">
              <input
                type="search"
                placeholder={t("devSearch")}
                aria-label={t("devSearch")}
                value={search()}
                onInput={(event) => setSearch(event.currentTarget.value)}
              />
              <label>
                <input
                  type="checkbox"
                  checked={showAll()}
                  onChange={(event) => setShowAll(event.currentTarget.checked)}
                />{" "}
                {t("devShowAll")}
              </label>
            </div>
            <ul class="vault-list">
              <For each={listed()}>{(device) => <DeviceRow device={device} />}</For>
            </ul>
          </Show>

          <h3>{t("devHistoryTitle")}</h3>
          <Show
            when={(state()?.history.length ?? 0) > 0}
            fallback={<p class="settings-meta">{t("devHistoryEmpty")}</p>}
          >
            <ul class="vault-list">
              <For each={state()?.history.slice(0, 50)}>
                {(event) => (
                  <li class="vault-item">
                    <span class="vault-item-text">
                      <strong>
                        {t(EVENT_LABEL[event.kind] ?? "devEvConnected")}: {event.name}
                      </strong>
                      <small>{when(event.at)}</small>
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Show>
      </div>
    </Show>
  );
}
