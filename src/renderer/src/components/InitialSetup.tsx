import { createMemo, createSignal, For, lazy, onCleanup, onMount, Show, Suspense } from "solid-js";
import {
  ACP_AGENT_PROVIDERS,
  type AgentProviderId,
  type AgentStatus,
  type AppSetupState,
  type DesktopPlatform,
  type MacPermissionId,
  type MacPermissionState,
  type MacPermissionsState,
  PROVIDER_LABELS,
  type ProviderSetupState,
} from "../../../shared/ipc";
import { copyText } from "../clipboard";
import { LANGUAGE_OPTIONS, type MessageKey, t } from "../i18n";
import { hasChosenLanguage, language, setLanguage } from "../preferences";
import { localiseStarterTeam } from "../starter-names";
import { noteUsageEvent } from "../usage-count";
import { firstRunCopy } from "./first-run-copy";
import { LanguageWheel } from "./LanguageWheel";
import { museCodeText } from "./muse-code-text";

import { ProviderLogo } from "./ProviderLogo";
import { ProviderPicker, type ProviderPickerOption } from "./ProviderPicker";
import { Dialog } from "./ui/Dialog";
import "./first-run.css";
import { errorText } from "../failure-note";
import { pressFailed } from "../press-failed";

/** "More AIs": the Settings lists in the shared dialog (loads only when opened). */
const FirstRunMoreAis = lazy(() => import("./FirstRunMoreAis"));

interface InitialSetupProps {
  reviewing?: boolean;
  state: AppSetupState;
  agentStatus: AgentStatus;
  platform: DesktopPlatform;
  onSave: (provider: AgentProviderId) => Promise<void>;
  onClose?: () => void;
}

const BUILT_IN_ROWS: Array<{ id: AgentProviderId; name: string }> = [
  { id: "opencode", name: "OpenCode (free, built in)" },
  { id: "claude", name: "Claude" },
  { id: "codex", name: "ChatGPT" },
  { id: "antigravity", name: "Gemini" },
  { id: "muse", name: "Meta Muse" },
];

/** The company line under each own-account AI (F3: one short title, one line under it). */
const COMPANY: Partial<Record<AgentProviderId, string>> = {
  claude: "Anthropic",
  codex: "OpenAI",
  antigravity: "Google",
  muse: "Meta",
};

const MAC_PERMISSIONS: Array<{
  id: MacPermissionId;
  field: keyof MacPermissionsState;
  title: MessageKey;
  description: MessageKey;
}> = [
  {
    id: "screen-recording",
    field: "screenRecording",
    title: "macPermScreen",
    description: "isScreenHint",
  },
  {
    id: "accessibility",
    field: "accessibility",
    title: "macPermAccessibility",
    description: "isAccessHint",
  },
];

function permissionButtonText(state: MacPermissionState): string {
  switch (state) {
    case "granted":
      return t("macPermGranted");
    case "restricted":
      return t("isRestricted");
    case "not-determined":
      return t("isAllow");
    default:
      return t("macPermOpen");
  }
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? errorText(error) : fallback;
}

export function InitialSetup(props: InitialSetupProps) {
  const [showWheel, setShowWheel] = createSignal(!props.reviewing && !hasChosenLanguage());
  const [picked, setPicked] = createSignal<AgentProviderId | null>(props.state.preferredProvider);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [permissions, setPermissions] = createSignal<MacPermissionsState>({
    screenRecording: "unknown",
    accessibility: "unknown",
  });
  const [requesting, setRequesting] = createSignal<MacPermissionId | null>(null);

  const isMac = () => props.platform === "darwin";

  const rows = createMemo<ProviderPickerOption[]>(() => {
    const known = props.agentStatus.providers ?? [];
    const waiting =
      props.agentStatus.phase === "starting" || props.agentStatus.phase === "restarting";
    const build = (id: AgentProviderId, name: string): ProviderPickerOption => {
      const entry = known.find((item) => item.id === id);
      return {
        id,
        name,
        state: entry?.state ?? (waiting ? "checking" : "error"),
        message: entry?.message ?? null,
        email: entry?.email ?? null,
      };
    };
    const list = BUILT_IN_ROWS.map((row) => build(row.id, row.name));
    for (const id of ACP_AGENT_PROVIDERS) {
      const entry = known.find((item) => item.id === id);
      if (entry && (entry.state === "available" || entry.state === "sign-in-required")) {
        list.push(build(id, PROVIDER_LABELS[id]));
      }
    }
    return list;
  });

  const selected = createMemo<AgentProviderId | null>(() => {
    const list = rows();
    const has = (id: AgentProviderId | null) => id !== null && list.some((row) => row.id === id);
    const current = picked();
    if (has(current)) return current;
    const preferred = props.state.preferredProvider;
    if (has(preferred)) return preferred;
    if (!props.reviewing) return "opencode";
    return list.find((row) => row.state === "available")?.id ?? null;
  });

  const readPermissions = async () => {
    try {
      setPermissions(await window.sahkarmi.getMacPermissions());
    } catch (reason) {
      setError(messageOf(reason, t("isReadFailed")));
    }
  };

  // Setup steps for anonymous usage data: which step, and shown / finished / skipped only.
  const noteStep = (step: "language" | "provider", state: "shown" | "finished" | "skipped") =>
    noteUsageEvent({ name: "setup_step", fields: { step, state } });

  onMount(() => {
    if (showWheel() && !hasChosenLanguage()) {
      const systemCode = navigator.language.toLowerCase().split("-")[0];
      const match = LANGUAGE_OPTIONS.find((option) => option.code === systemCode);
      if (match) setLanguage(match.code);
    }
    if (!props.reviewing) noteStep(showWheel() ? "language" : "provider", "shown");
    if (!props.reviewing && !showWheel()) noteStep("language", "skipped");
    window.sahkarmi?.agent?.probeProviders?.()?.catch(() => undefined);
    if (!isMac() || !props.reviewing) return;
    void readPermissions();
    const onFocus = () => void readPermissions();
    window.addEventListener("focus", onFocus);
    onCleanup(() => window.removeEventListener("focus", onFocus));
  });

  const finishLanguage = () => {
    setShowWheel(false);
    if (!props.reviewing) {
      noteStep("language", "finished");
      noteStep("provider", "shown");
    }
    void localiseStarterTeam(language());
  };

  const requestPermission = async (id: MacPermissionId) => {
    if (requesting()) return;
    setError(null);
    setRequesting(id);
    try {
      setPermissions(await window.sahkarmi.requestMacPermission(id));
    } catch (reason) {
      setError(messageOf(reason, t("isReadFailed")));
    } finally {
      setRequesting(null);
    }
  };

  const save = async () => {
    const provider = selected();
    if (!provider || saving()) return;
    setError(null);
    setSaving(true);
    try {
      await props.onSave(provider);
      if (!props.reviewing) noteStep("provider", "finished");
      // The engine's fixed id only; "free" is the built-in free model, the rest need a sign-in.
      noteUsageEvent({
        name: "provider_connected",
        fields: { provider, plan: provider === "opencode" ? "free" : "plan" },
      });
    } catch (reason) {
      setError(messageOf(reason, t("usageCountSaveFailed")));
      setSaving(false);
    }
  };

  const saveText = () => {
    if (saving()) return t("startSaving");
    if (props.reviewing) return t("isSaveChanges");
    const provider = selected();
    if (provider === "opencode") return firstRunCopy().continueFree;
    const row = rows().find((item) => item.id === provider);
    return provider
      ? t("startContinue", { name: row?.name ?? PROVIDER_LABELS[provider] })
      : t("startChoose");
  };

  // Sign in right here (F1, F7): the same sign-in as Settings, shown in the card; when it is
  // done the list is checked again and Continue goes on with that AI.
  const [signing, setSigning] = createSignal<Partial<Record<AgentProviderId, ProviderSetupState>>>(
    {},
  );
  onMount(() => {
    const off = window.sahkarmi.providerSetup?.onEvent?.((state) => {
      if (!(state.provider in signing())) return;
      setSigning((current) => ({ ...current, [state.provider]: state }));
      if (state.phase === "connected" || state.phase === "idle") {
        setSigning((current) => {
          const next = { ...current };
          delete next[state.provider];
          return next;
        });
        void window.sahkarmi.agent.probeProviders?.().catch(() => undefined);
      }
    });
    onCleanup(() => off?.());
  });
  const [moreOpen, setMoreOpen] = createSignal(false);
  /** Continue waits while the chosen AI is still signing in here (never continue unsigned). */
  const signingSelected = () => {
    const id = selected();
    return id !== null && Boolean(signing()[id]);
  };
  const [copied, setCopied] = createSignal(false);
  async function copyCode(code: string) {
    try {
      await copyText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      pressFailed(error);
    }
  }
  async function cancelSignIn(id: AgentProviderId) {
    await window.sahkarmi.providerSetup.cancel?.(id).catch(() => undefined);
    setSigning((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }
  async function signIn(id: AgentProviderId) {
    setPicked(id);
    setSigning((current) => ({
      ...current,
      [id]: { provider: id, phase: "checking" } as ProviderSetupState,
    }));
    try {
      const state = await window.sahkarmi.providerSetup.connect(id);
      setSigning((current) => (id in current ? { ...current, [id]: state } : current));
      if (state.phase === "connected") {
        setSigning((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        });
        await window.sahkarmi.agent.probeProviders?.().catch(() => undefined);
      }
    } catch (reason) {
      setError(messageOf(reason, t("isReadFailed")));
      setSigning((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
  }

  const pickerLabel = () => (props.reviewing ? t("isDefaultAi") : t("startAiLabel"));

  // Only a Mac has these permissions; elsewhere the review is about the provider alone.
  const reviewTitle = () => (isMac() ? t("isTitle") : t("isDefaultAi"));
  const reviewIntro = () => t("isIntro");

  const choices = () => (
    <>
      <Show
        when={props.reviewing}
        fallback={
          <>
            <div class="first-run-ai-list" role="radiogroup" aria-label={firstRunCopy().title}>
              <For
                each={[...rows()].sort(
                  (a, b) => Number(b.state === "available") - Number(a.state === "available"),
                )}
              >
                {(row) => (
                  <label
                    class="first-run-ai-card"
                    classList={{ "is-selected": selected() === row.id }}
                  >
                    <input
                      type="radio"
                      name="first-run-ai"
                      value={row.id}
                      checked={selected() === row.id}
                      disabled={saving()}
                      onChange={() => setPicked(row.id)}
                    />
                    <ProviderLogo provider={row.id} size={28} tile />
                    <span class="first-run-ai-copy">
                      <strong>
                        {row.id === "opencode" ? firstRunCopy().freeName : row.name}
                        <Show when={row.id === "muse"}>
                          {" "}
                          <span class="first-run-beta">{firstRunCopy().beta}</span>
                        </Show>
                      </strong>
                      <small>
                        {row.id === "opencode"
                          ? firstRunCopy().free
                          : COMPANY[row.id]
                            ? `${COMPANY[row.id]} · ${firstRunCopy().ownShort}`
                            : firstRunCopy().ownShort}
                      </small>
                      <Show when={signing()[row.id]}>
                        {(state) => (
                          <span class="first-run-signin" role="status">
                            {/* The same parts as Settings: code with Copy, the navy page button, Cancel. */}
                            <Show when={state().userCode}>
                              {(code) => (
                                <span class="first-run-signin-code">
                                  {firstRunCopy().code} <code>{code()}</code>
                                  <button
                                    type="button"
                                    class="muse-copy"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      void copyCode(code());
                                    }}
                                  >
                                    {copied()
                                      ? museCodeText(language()).copied
                                      : museCodeText(language()).copy}
                                  </button>
                                </span>
                              )}
                            </Show>
                            <span class="first-run-signin-actions">
                              <Show when={state().url}>
                                {(url) => (
                                  <button
                                    type="button"
                                    class="button-primary"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      void window.sahkarmi.openUrl(url()).catch(pressFailed);
                                    }}
                                  >
                                    {firstRunCopy().openPage}
                                  </button>
                                )}
                              </Show>
                              <button
                                type="button"
                                class="link-button"
                                onClick={(event) => {
                                  event.preventDefault();
                                  void cancelSignIn(row.id);
                                }}
                              >
                                {t("cancel")}
                              </button>
                            </span>
                          </span>
                        )}
                      </Show>
                    </span>
                    {/* F1: no "not ready" chip. Ready says so; the rest offer to sign in here. */}
                    <Show
                      when={row.state === "available" || row.id === "opencode"}
                      fallback={
                        // While it signs in here, the card's own parts (page, Cancel) take the room.
                        <Show when={!signing()[row.id]}>
                          <button
                            type="button"
                            class="first-run-ai-signin"
                            disabled={saving() || Boolean(signing()[row.id])}
                            onClick={(event) => {
                              event.preventDefault();
                              void signIn(row.id);
                            }}
                          >
                            {firstRunCopy().signIn}
                          </button>
                        </Show>
                      }
                    >
                      <span class="first-run-ai-status">{firstRunCopy().ready}</span>
                    </Show>
                  </label>
                )}
              </For>
              {/* Every other AI Sahkarmi offers (the same lists as Settings), one tile away. */}
              <button
                type="button"
                class="first-run-ai-card first-run-ai-more"
                onClick={() => setMoreOpen(true)}
              >
                <span class="first-run-ai-copy">
                  <strong>{firstRunCopy().moreTitle}</strong>
                  <small>{firstRunCopy().moreLine}</small>
                </span>
                <span class="first-run-ai-more-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </div>
            <Show when={moreOpen()}>
              <Suspense>
                <FirstRunMoreAis
                  agentStatus={props.agentStatus}
                  onClose={() => {
                    setMoreOpen(false);
                    void window.sahkarmi.agent.probeProviders?.().catch(() => undefined);
                  }}
                />
              </Suspense>
            </Show>
          </>
        }
      >
        <ProviderPicker
          value={selected()}
          options={rows()}
          ariaLabel={pickerLabel()}
          label={pickerLabel()}
          hint={t("isDefaultAiHint")}
          disabled={saving()}
          allowUnavailableSelection
          focusFirst
          onChange={setPicked}
        />
      </Show>

      <Show when={isMac() && props.reviewing}>
        <section class="mac-permissions" aria-labelledby="mac-permissions-title">
          <div class="mac-permissions-heading">
            <h2 id="mac-permissions-title">{t("isMacTitle")}</h2>
            <p>{t("isMacHint")}</p>
          </div>
          <div class="mac-permission-list">
            <For each={MAC_PERMISSIONS}>
              {(item) => {
                const current = () => permissions()[item.field];
                return (
                  <div class="mac-permission-row">
                    <span class="mac-permission-copy">
                      <strong>{t(item.title)}</strong>
                      <small>{t(item.description)}</small>
                    </span>
                    <button
                      type="button"
                      class="mac-permission-action"
                      classList={{ "mac-permission-allowed": current() === "granted" }}
                      disabled={
                        requesting() !== null ||
                        current() === "granted" ||
                        current() === "restricted"
                      }
                      onClick={() => void requestPermission(item.id)}
                    >
                      {requesting() === item.id
                        ? t("hostChecking")
                        : permissionButtonText(current())}
                    </button>
                  </div>
                );
              }}
            </For>
          </div>
        </section>
      </Show>

      <Show when={error()}>
        <p class="initial-setup-error" role="alert">
          {error()}
        </p>
      </Show>
    </>
  );

  if (props.reviewing) {
    return (
      <Dialog
        class="initial-setup-review"
        size="lg"
        titleId="initial-setup-title"
        describedBy="initial-setup-description"
        title={reviewTitle()}
        subtitle={<span id="initial-setup-description">{reviewIntro()}</span>}
        locked={saving()}
        onClose={() => props.onClose?.()}
        foot={
          <>
            <button type="button" class="dlg-btn" onClick={() => props.onClose?.()}>
              {t("cancel")}
            </button>
            <button
              type="button"
              class="dlg-main"
              disabled={saving() || !selected() || signingSelected()}
              onClick={() => void save()}
            >
              {saveText()}
            </button>
          </>
        }
      >
        {choices()}
      </Dialog>
    );
  }

  return (
    <main
      class="initial-setup-screen first-run-setup-screen"
      dir={language() === "ar" || language() === "he" ? "rtl" : "ltr"}
    >
      <Show
        when={!showWheel()}
        fallback={
          <LanguageWheel value={language()} onChange={setLanguage} onContinue={finishLanguage} />
        }
      >
        <section
          class="initial-setup"
          role="dialog"
          aria-modal="true"
          aria-labelledby="initial-setup-title"
          aria-describedby="initial-setup-description"
        >
          <header class="initial-setup-header">
            <p class="initial-setup-eyebrow">{t("startEyebrow")}</p>
            <h1 id="initial-setup-title">{firstRunCopy().title}</h1>
          </header>

          {choices()}
          <p id="initial-setup-description" class="first-run-ai-later">
            {firstRunCopy().later}{" "}
            {/* Parity P378: as in 0.41, the language can still be changed from this step. */}
            <span class="first-run-language-now">
              {LANGUAGE_OPTIONS.find((option) => option.code === language())?.label} ·{" "}
              <button type="button" class="link-button" onClick={() => setShowWheel(true)}>
                {t("startLanguageChange")}
              </button>
            </span>
          </p>

          <div class="initial-setup-actions">
            <Show when={props.reviewing}>
              <button
                type="button"
                class="initial-setup-secondary"
                onClick={() => props.onClose?.()}
              >
                {t("cancel")}
              </button>
            </Show>
            <button
              type="button"
              class="initial-setup-save"
              disabled={saving() || !selected() || signingSelected()}
              onClick={() => void save()}
            >
              {saveText()}
            </button>
          </div>
        </section>
      </Show>
    </main>
  );
}
