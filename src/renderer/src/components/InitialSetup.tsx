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
import { LANGUAGE_OPTIONS, type MessageKey, t } from "../i18n";
import { hasChosenLanguage, language, setLanguage } from "../preferences";
import { localiseStarterTeam } from "../starter-names";
import { noteUsageEvent } from "../usage-count";
import { firstRunCopy } from "./first-run-copy";
import { LanguageWheel } from "./LanguageWheel";
import { ProviderLogo } from "./ProviderLogo";
import { ProviderPicker, type ProviderPickerOption } from "./ProviderPicker";
import { Dialog } from "./ui/Dialog";
import "./first-run.css";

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
    return provider ? t("startContinue", { name: PROVIDER_LABELS[provider] }) : t("startChoose");
  };

  const pickerLabel = () => (props.reviewing ? t("isDefaultAi") : t("startAiLabel"));

  // Only a Mac has these permissions; elsewhere the review is about the provider alone.
  const reviewTitle = () => (isMac() ? t("isTitle") : t("isDefaultAi"));
  const reviewIntro = () => t("isIntro");

  const choices = () => (
    <>
      <Show
        when={props.reviewing}
        fallback={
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
                    <strong>{row.id === "opencode" ? t("aiFree") : row.name}</strong>
                    <small>
                      {row.id === "opencode" ? firstRunCopy().free : firstRunCopy().own}
                    </small>
                  </span>
                  <span class="first-run-ai-status">
                    {row.state === "available"
                      ? firstRunCopy().ready
                      : row.state === "sign-in-required"
                        ? firstRunCopy().signin
                        : firstRunCopy().unavailable}
                  </span>
                </label>
              )}
            </For>
            <div class="first-run-ai-card first-run-ai-muse" aria-disabled="true">
              <span class="first-run-muse-mark" aria-hidden="true">
                M
              </span>
              <span class="first-run-ai-copy">
                <strong>Meta Muse</strong>
                <small>{firstRunCopy().muse}</small>
              </span>
              <span class="first-run-ai-status">{firstRunCopy().unavailable}</span>
            </div>
          </div>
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
            {firstRunCopy().later}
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
