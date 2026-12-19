import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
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
} from "../../../shared/ipc";
import { LANGUAGE_OPTIONS, t } from "../i18n";
import { hasChosenLanguage, language, setLanguage, setTrade, trade } from "../preferences";
import { localiseStarterTeam } from "../starter-names";
import { TRADES, tradeName } from "../trade-names";
import { noteUsageEvent } from "../usage-count";
import { LanguageWheel } from "./LanguageWheel";
import { ProviderPicker, type ProviderPickerOption } from "./ProviderPicker";
import { Dialog } from "./ui/Dialog";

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
  { id: "codex", name: "ChatGPT (Codex)" },
  { id: "antigravity", name: "Gemini (Google Antigravity)" },
];

const MAC_PERMISSIONS: Array<{
  id: MacPermissionId;
  field: keyof MacPermissionsState;
  title: string;
  description: string;
}> = [
  {
    id: "screen-recording",
    field: "screenRecording",
    title: "Screen Recording",
    description: "Let Computer Use see what is on your screen.",
  },
  {
    id: "accessibility",
    field: "accessibility",
    title: "Accessibility",
    description: "Let Computer Use control apps on your Mac.",
  },
];

function permissionButtonText(state: MacPermissionState): string {
  switch (state) {
    case "granted":
      return "Allowed";
    case "restricted":
      return "Restricted";
    case "not-determined":
      return "Allow";
    default:
      return "Open Settings";
  }
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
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
    return list.find((row) => row.state === "available")?.id ?? null;
  });

  const readPermissions = async () => {
    try {
      setPermissions(await window.sahkarmi.getMacPermissions());
    } catch (reason) {
      setError(messageOf(reason, "Sahkarmi could not read macOS permissions."));
    }
  };

  // Setup steps for anonymous usage data: which step, and shown / finished / skipped only.
  const noteStep = (step: "language" | "provider", state: "shown" | "finished" | "skipped") =>
    noteUsageEvent({ name: "setup_step", fields: { step, state } });

  onMount(() => {
    if (!props.reviewing) noteStep(showWheel() ? "language" : "provider", "shown");
    if (!props.reviewing && !showWheel()) noteStep("language", "skipped");
    window.sahkarmi?.agent?.probeProviders?.()?.catch(() => undefined);
    if (!isMac()) return;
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
      setError(messageOf(reason, "Sahkarmi could not open this macOS permission."));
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
      setError(messageOf(reason, "Sahkarmi could not save your provider."));
      setSaving(false);
    }
  };

  const saveText = () => {
    if (saving()) return props.reviewing ? "Saving…" : t("startSaving");
    if (props.reviewing) return "Save changes";
    const provider = selected();
    return provider ? t("startContinue", { name: PROVIDER_LABELS[provider] }) : t("startChoose");
  };

  const languageLabel = () =>
    LANGUAGE_OPTIONS.find((option) => option.code === language())?.label ?? "English";

  const pickerLabel = () => (props.reviewing ? "Default provider" : t("startAiLabel"));

  // Only a Mac has these permissions; elsewhere the review is about the provider alone.
  const reviewTitle = () => (isMac() ? "Providers & permissions" : "Providers");
  const reviewIntro = () =>
    isMac()
      ? "Choose the default provider for new agents and review macOS permissions."
      : "Choose the default provider for new agents.";

  const choices = () => (
    <>
      <ProviderPicker
        value={selected()}
        options={rows()}
        ariaLabel={pickerLabel()}
        label={pickerLabel()}
        hint={props.reviewing ? "Used for new agents. You can change it for each agent later." : ""}
        disabled={saving()}
        allowUnavailableSelection
        focusFirst
        onChange={setPicked}
      />

      <Show when={isMac()}>
        <section class="mac-permissions" aria-labelledby="mac-permissions-title">
          <div class="mac-permissions-heading">
            <h2 id="mac-permissions-title">Mac permissions</h2>
            <p>Optional. Computer Use needs both permissions.</p>
          </div>
          <div class="mac-permission-list">
            <For each={MAC_PERMISSIONS}>
              {(item) => {
                const current = () => permissions()[item.field];
                return (
                  <div class="mac-permission-row">
                    <span class="mac-permission-copy">
                      <strong>{item.title}</strong>
                      <small>{item.description}</small>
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
                      {requesting() === item.id ? "Checking…" : permissionButtonText(current())}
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
              Cancel
            </button>
            <button
              type="button"
              class="dlg-main"
              disabled={saving() || !selected()}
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
    <main class="initial-setup-screen">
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
            <p class="initial-setup-eyebrow">
              {props.reviewing ? "Sahkarmi setup" : t("startEyebrow")}
            </p>
            <h1 id="initial-setup-title">
              {props.reviewing ? "Providers & permissions" : t("startTitle")}
            </h1>
            <p id="initial-setup-description" class="initial-setup-intro">
              {props.reviewing
                ? "Choose the default provider for new agents and review macOS permissions."
                : t("startIntro")}
            </p>
          </header>

          <Show when={!props.reviewing}>
            <fieldset class="start-question">
              <legend>{t("startLanguage")}</legend>
              <div class="start-language-chosen">
                <span lang={language()}>{languageLabel()}</span>
                <button
                  type="button"
                  class="start-language-change"
                  onClick={() => setShowWheel(true)}
                >
                  {t("startLanguageChange")}
                </button>
              </div>
            </fieldset>
            <fieldset class="start-question">
              <legend>{t("startTrade")}</legend>
              <p class="start-hint">{t("startTradeHint")}</p>
              <div class="start-choices start-choices-trade">
                <For each={TRADES}>
                  {(id) => (
                    <button
                      type="button"
                      class="start-choice"
                      classList={{ "start-choice-on": trade() === id }}
                      aria-pressed={trade() === id ? "true" : "false"}
                      onClick={() => setTrade(id)}
                    >
                      {tradeName(id, language())}
                    </button>
                  )}
                </For>
              </div>
            </fieldset>
            <div class="start-question start-question-ai">
              <h2>{t("startAi")}</h2>
              <p class="start-hint">{t("startAiHint")}</p>
            </div>
          </Show>

          {choices()}

          <div class="initial-setup-actions">
            <Show when={props.reviewing}>
              <button
                type="button"
                class="initial-setup-secondary"
                onClick={() => props.onClose?.()}
              >
                Cancel
              </button>
            </Show>
            <button
              type="button"
              class="initial-setup-save"
              disabled={saving() || !selected()}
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
