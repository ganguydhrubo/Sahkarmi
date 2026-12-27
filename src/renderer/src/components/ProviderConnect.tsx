import { createMemo, createSignal, For, lazy, onCleanup, onMount, Show, Suspense } from "solid-js";
import {
  type AgentProviderId,
  type AgentProviderStatus,
  type AgentStatus,
  DISCONNECTABLE_PROVIDERS,
  type ProviderSetupState,
  providerFeatureId,
  SIGN_OUT_IN_OWN_APP,
} from "../../../shared/ipc";
import { MUSE_NOT_INSTALLED, MUSE_SHIM_ONLY } from "../../../shared/muse-install";
import { PROVIDER_CATALOG, type ProviderCatalogEntry } from "../../../shared/provider-catalog";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { speechLocale } from "../preferences";
import { pressFailed } from "../press-failed";
import { AiAccounts } from "./AiAccounts";
import { detailNote } from "./detail-words";
import { GeminiAccounts } from "./GeminiAccounts";
import { ProviderLogo } from "./ProviderLogo";

/** Meta Muse route 2: the Muse row's note and sign-in code (loads with that row only). */
const MuseRowNote = lazy(() => import("./MuseRowNote"));

const BUSY: ProviderSetupState["phase"][] = [
  "installing",
  "waiting",
  "needs-code",
  "checking",
  "terminal",
];

/** Agents whose key goes in the tool's own setting rather than a sign-in. */
const KEY_PLACEHOLDERS: Partial<Record<AgentProviderId, string>> = {
  antigravity: "Google AI Studio key (AIzaSy…)",
  codex: "OpenAI API key (sk-…)",
  claude: "Anthropic API key (sk-ant-…)",
  cursor: "Cursor API key",
  copilot: "GitHub token with Copilot access",
  cline: "Cline API key",
  grok: "xAI API key",
  droid: "Factory API key",
  qoder: "Qoder personal access token",
  vibe: "Mistral API key",
};

/**
 * Every AI provider with its own brand mark. Connected ones sit on top; the rest offer one
 * Connect button that installs the tool when needed and starts the provider's own sign-in.
 */
export function ProviderConnect(props: { agentStatus: AgentStatus }) {
  const [setup, setSetup] = createSignal<Record<string, ProviderSetupState>>({});
  const [codes, setCodes] = createSignal<Record<string, string>>({});
  const [apiKeys, setApiKeys] = createSignal<Record<string, string>>({});
  const [keyOpen, setKeyOpen] = createSignal<AgentProviderId | null>(null);
  const [errors, setErrors] = createSignal<Record<string, string>>({});

  const store = (state: ProviderSetupState) =>
    setSetup((current) => ({ ...current, [state.provider]: state }));

  onMount(() => {
    // Only the AIs coworkers use start with the app; this list checks the others now.
    void window.sahkarmi.agent?.probeProviders?.().catch(() => undefined);
    const api = window.sahkarmi.providerSetup;
    if (!api) return;
    void api
      .list()
      .then((states) => {
        for (const state of states) store(state);
      })
      .catch(() => undefined);
    onCleanup(api.onEvent(store));
  });

  const status = (id: AgentProviderId): AgentProviderStatus | undefined =>
    props.agentStatus.providers?.find((provider) => provider.id === id);
  const connected = (id: AgentProviderId) => status(id)?.state === "available";
  /** Installed on this computer but not signed in yet. */
  const found = (id: AgentProviderId) => status(id)?.state === "sign-in-required";

  const groups = createMemo(() => {
    // An engine behind a Settings > Features switch is listed only while the app reports it,
    // which it does only while that switch is on.
    const catalog = PROVIDER_CATALOG.filter(
      (entry) => !providerFeatureId(entry.id) || status(entry.id) !== undefined,
    );
    const ready = catalog.filter((entry) => connected(entry.id));
    const onComputer = catalog.filter(
      (entry) => !connected(entry.id) && found(entry.id) && entry.kind === "agent",
    );
    const others = catalog
      .filter((entry) => !ready.includes(entry) && !onComputer.includes(entry))
      .sort((left, right) => Number(right.free) - Number(left.free));
    return { ready, onComputer, others };
  });

  async function act(id: AgentProviderId, action: () => Promise<ProviderSetupState>) {
    setErrors((current) => ({ ...current, [id]: "" }));
    try {
      store(await action());
    } catch (cause) {
      setErrors((current) => ({
        ...current,
        [id]: errorText(cause),
      }));
    }
  }

  const Row = (rowProps: { entry: ProviderCatalogEntry }) => {
    const id = rowProps.entry.id;
    const state = () => setup()[id];
    const busy = () => BUSY.includes(state()?.phase ?? "idle");
    const isOn = () => connected(id);
    const museMissing = () => id === "muse" && !isOn() && status(id)?.state === "not-installed";
    const signInEnded = () =>
      status(id)?.state === "sign-in-required" && status(id)?.reason === "sign-in-ended";
    const subtitle = () => {
      const email = status(id)?.email;
      if (isOn()) return email ?? t("connectConnectedHere");
      if (found(id)) return t("connectFoundHere");
      return detailNote(rowProps.entry.tagline);
    };
    return (
      <li
        class="provider-row"
        classList={{ "provider-row-on": isOn(), "provider-row-busy": busy() }}
      >
        <div class="provider-row-main">
          <ProviderLogo provider={id} size={20} tile />
          <div class="provider-row-text">
            <span class="provider-row-name">
              <strong>{rowProps.entry.name}</strong>
              <Show when={rowProps.entry.free}>
                <span class="provider-badge provider-badge-free">{t("connectFreeBadge")}</span>
              </Show>
            </span>
            <small>{subtitle()}</small>
          </div>
          <div class="provider-row-actions">
            <Show
              when={!isOn()}
              fallback={
                <span class="provider-status-on">
                  <span class="provider-status-dot" aria-hidden="true" />
                  {t("connectConnected")}
                </span>
              }
            >
              <Show
                when={id !== "opencode"}
                fallback={
                  <button
                    type="button"
                    disabled={busy()}
                    onClick={() => void act(id, () => window.sahkarmi.providerSetup.check(id))}
                  >
                    {t("connectCheck")}
                  </button>
                }
              >
                {/* Muse Code missing: the card below holds the main step, so this only checks
                    again (the card's third step names this button). */}
                <button
                  type="button"
                  class={`${museMissing() ? "button-secondary" : "button-primary"} provider-connect-button`}
                  disabled={busy()}
                  aria-busy={busy()}
                  onClick={() => void act(id, () => window.sahkarmi.providerSetup.connect(id))}
                >
                  <Show
                    when={busy()}
                    fallback={
                      museMissing()
                        ? t("connectCheck")
                        : signInEnded()
                          ? t("connectSignInAgain")
                          : t("connectButton")
                    }
                  >
                    <span class="provider-spinner" aria-hidden="true" />
                    {t("connectWorking")}
                  </Show>
                </button>
              </Show>
            </Show>
            <Show when={isOn() && id !== "opencode"}>
              <button
                type="button"
                class="link-button"
                disabled={busy()}
                onClick={() => void act(id, () => window.sahkarmi.providerSetup.connect(id))}
              >
                {t("connectReconnect")}
              </button>
            </Show>
            <Show when={isOn() && DISCONNECTABLE_PROVIDERS.includes(id)}>
              <button
                type="button"
                class="link-button provider-disconnect"
                disabled={busy()}
                onClick={() => {
                  const warning =
                    id === "codex"
                      ? t("connectDisconnectCodex")
                      : id === "claude"
                        ? t("connectDisconnectClaude")
                        : t("connectDisconnectOther", { name: rowProps.entry.name });
                  if (!window.confirm(warning)) return;
                  void act(id, () => window.sahkarmi.providerSetup.disconnect(id));
                }}
              >
                {t("connectDisconnect")}
              </button>
            </Show>
          </div>
        </div>

        <Show when={id === "antigravity" && isOn()}>
          <GeminiAccounts busy={busy()} />
        </Show>
        <Show when={isOn() && SIGN_OUT_IN_OWN_APP.includes(id)}>
          <p class="settings-meta provider-signout-hint">
            {t("connectSignOutHint", { name: rowProps.entry.name })}
          </p>
        </Show>

        <Show when={id === "muse"}>
          <Suspense>
            <MuseRowNote state={state()} />
            {/* Muse Code is not on this computer: the card says why and what to do. */}
            {/* Missing, installing and a failed install all show in this one card. */}
            <Show when={museMissing()}>
              <MuseRowNote
                part="missing"
                state={state()}
                onInstall={() =>
                  void act(id, () => window.sahkarmi.providerSetup.connect(id, { install: true }))
                }
              />
            </Show>
          </Suspense>
        </Show>

        <Show when={id === "codex" || id === "claude" || id === "muse"}>
          <AiAccounts provider={id as "codex" | "claude" | "muse"} busy={busy()} />
        </Show>

        <Show
          when={!isOn() && KEY_PLACEHOLDERS[id] && (rowProps.entry.kind !== "agent" || found(id))}
        >
          <Show
            when={keyOpen() === id}
            fallback={
              <button
                type="button"
                class="link-button provider-key-toggle"
                onClick={() => setKeyOpen(id)}
              >
                {t("connectUseKey")}
              </button>
            }
          >
            <form
              class="provider-connect-code"
              onSubmit={(event) => {
                event.preventDefault();
                const key = apiKeys()[id]?.trim();
                if (!key) return;
                void act(id, () => window.sahkarmi.providerSetup.setApiKey(id, key)).then(() => {
                  setApiKeys((current) => ({ ...current, [id]: "" }));
                  setKeyOpen(null);
                });
              }}
            >
              <input
                type="password"
                autocomplete="off"
                value={apiKeys()[id] ?? ""}
                placeholder={KEY_PLACEHOLDERS[id]}
                aria-label={t("connectKeyLabel", { name: rowProps.entry.name })}
                onInput={(event) => {
                  const value = event.currentTarget.value;
                  setApiKeys((current) => ({ ...current, [id]: value }));
                }}
              />
              <button type="submit" class="button-primary">
                {t("connectSaveKey")}
              </button>
              <button type="button" class="link-button" onClick={() => setKeyOpen(null)}>
                {t("cancel")}
              </button>
              <Show when={id === "antigravity"}>
                <button
                  type="button"
                  class="link-button"
                  onClick={() =>
                    void window.sahkarmi.openUrl(rowProps.entry.website).catch(pressFailed)
                  }
                >
                  {t("connectGetFreeKey")}
                </button>
              </Show>
            </form>
          </Show>
        </Show>

        {/* A11 G5.3: an AI that cannot use the browser, team and desktop tools says so once. */}
        <Show when={status(id)?.sahkarmiTools === false}>
          <p class="settings-meta provider-connect-reason">{t("toolsMissing")}</p>
        </Show>
        {/* One plain line and one button (Sign in again above); never a loop of tries. */}
        <Show when={!busy() && signInEnded()}>
          <p class="settings-meta provider-connect-reason">{t("connectSignInEnded")}</p>
        </Show>
        <Show
          when={
            !isOn() &&
            !busy() &&
            status(id)?.message &&
            status(id)?.state !== "not-installed" &&
            status(id)?.state !== "sign-in-required"
          }
        >
          <p class="settings-meta provider-connect-reason" title={status(id)?.message ?? undefined}>
            {status(id)?.message}
          </p>
        </Show>
        <Show
          when={
            state() && state()?.phase !== "idle" && state()?.phase !== "connected" && !museMissing()
          }
        >
          <div class="provider-connect-progress" role="status">
            {/* Muse's "not installed" lines are the card above; an install that failed says why. */}
            <Show
              when={
                state()?.message &&
                !(
                  id === "muse" &&
                  (state()?.message === MUSE_NOT_INSTALLED || state()?.message === MUSE_SHIM_ONLY)
                )
              }
            >
              <p>{state()?.message}</p>
            </Show>
            <Show when={id === "muse" && state()?.userCode}>
              <Suspense>
                <MuseRowNote part="code" state={state()} />
              </Suspense>
            </Show>
            {/* No percent yet: a moving bar. (value={undefined} throws "non-finite" in the
                browser, which kept the whole installing state off the row.) */}
            <Show when={state()?.phase === "installing"}>
              <Show
                when={typeof state()?.progress === "number"}
                fallback={<progress max="100" aria-label={t("connectInstalling")} />}
              >
                <progress
                  max="100"
                  value={state()?.progress ?? 0}
                  aria-label={t("connectInstalling")}
                />
              </Show>
            </Show>
            <Show when={state()?.url}>
              {(url) => (
                <div class="provider-connect-actions">
                  {/* Meta Muse's main step is this page: the shared navy button, not a link. */}
                  <button
                    type="button"
                    class={id === "muse" ? "button-primary" : "link-button"}
                    onClick={() => void window.sahkarmi.openUrl(url()).catch(pressFailed)}
                  >
                    {t("connectOpenAgain")}
                  </button>
                  <Show when={id === "muse" && window.sahkarmi.providerSetup.cancel}>
                    <button
                      type="button"
                      class="link-button"
                      onClick={() =>
                        void window.sahkarmi.providerSetup.cancel?.(id).catch(pressFailed)
                      }
                    >
                      {t("cancel")}
                    </button>
                  </Show>
                </div>
              )}
            </Show>
            <Show when={state()?.phase === "needs-code"}>
              <form
                class="provider-connect-code"
                onSubmit={(event) => {
                  event.preventDefault();
                  const code = codes()[id] ?? "";
                  void act(id, () => window.sahkarmi.providerSetup.submitCode(id, code)).then(() =>
                    setCodes((current) => ({ ...current, [id]: "" })),
                  );
                }}
              >
                <input
                  value={codes()[id] ?? ""}
                  placeholder={t("connectCodePlaceholder")}
                  aria-label={t("connectCodePlaceholder")}
                  onInput={(event) => {
                    const value = event.currentTarget.value;
                    setCodes((current) => ({ ...current, [id]: value }));
                  }}
                />
                <button type="submit" class="button-primary">
                  {t("connectSubmitCode")}
                </button>
              </form>
            </Show>
            <Show when={state()?.phase === "needs-api-key"}>
              <button type="button" class="link-button" onClick={() => setKeyOpen(id)}>
                {t("connectUseKey")}
              </button>
            </Show>
            <Show when={state()?.phase === "terminal" || state()?.phase === "failed"}>
              <button
                type="button"
                class="button-secondary"
                onClick={() => void act(id, () => window.sahkarmi.providerSetup.check(id))}
              >
                {t("connectCheck")}
              </button>
            </Show>
          </div>
        </Show>
        <Show when={errors()[id]}>
          <p class="center-view-error" role="alert">
            {errors()[id]}
          </p>
        </Show>
      </li>
    );
  };

  return (
    <div class="provider-groups">
      <Show when={groups().ready.length}>
        <section class="provider-group" aria-label={t("connectGroupConnected")}>
          <h3>{t("connectGroupConnected")}</h3>
          <ul class="provider-list">
            <For each={groups().ready}>{(entry) => <Row entry={entry} />}</For>
          </ul>
        </section>
      </Show>
      <Show when={groups().onComputer.length}>
        <section class="provider-group" aria-label={t("connectGroupFound")}>
          <h3>{t("connectGroupFound")}</h3>
          <ul class="provider-list">
            <For each={groups().onComputer}>{(entry) => <Row entry={entry} />}</For>
          </ul>
        </section>
      </Show>
      <section class="provider-group" aria-label={t("connectGroupOthers")}>
        <h3>{t("connectGroupOthers")}</h3>
        <ul class="provider-list">
          <For each={groups().others}>{(entry) => <Row entry={entry} />}</For>
        </ul>
      </section>
      <Show when={props.agentStatus.providersCheckedAt}>
        {(at) => (
          <p class="settings-meta">
            {t("devCheckedAt", {
              when: new Date(at()).toLocaleTimeString(speechLocale(), {
                hour: "2-digit",
                minute: "2-digit",
              }),
            })}
          </p>
        )}
      </Show>
    </div>
  );
}
