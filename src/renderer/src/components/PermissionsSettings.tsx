import { createSignal, For, lazy, onMount, Show, Suspense } from "solid-js";
import {
  type MacPermissionId,
  type MacPermissionsState,
  PERMISSION_CATEGORIES,
  PERMISSION_LEVELS,
  type PermissionCategory,
  type PermissionLevel,
  type PermissionPolicyState,
  PROTECTIONS,
  SENSITIVE_PERMISSION_CATEGORIES,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { type MessageKey, t, tCount } from "../i18n";
import { speechLocale } from "../preferences";
import { pressFailed } from "../press-failed";
import { showToast } from "../toast";
import { protectionWord } from "./protection-words";

const CATEGORY_KEYS: Record<PermissionCategory, MessageKey> = {
  research: "permResearch",
  file_read: "permFileRead",
  file_create: "permFileCreate",
  file_modify: "permFileModify",
  file_delete: "permFileDelete",
  shell: "permShell",
  browser_navigation: "permBrowserNav",
  browser_interaction: "permBrowserAct",
  desktop_control: "permDesktop",
  downloads: "permDownloads",
  external_messages: "permMessages",
  publication: "permPublication",
  business_actions: "permBusiness",
  payments: "permPayments",
  account_settings: "permAccounts",
  official_forms: "permForms",
  app_updates: "permUpdates",
};
const LEVEL_KEYS: Record<PermissionLevel, MessageKey> = {
  ask: "levelAsk",
  auto: "levelAuto",
  workspace: "levelWorkspace",
  deny: "levelDeny",
};

export function permissionCategoryLabel(category: PermissionCategory): string {
  return t(CATEGORY_KEYS[category]);
}

/** Mirrors the backend rule; the backend re-checks every change. */
function levelsFor(category: PermissionCategory): PermissionLevel[] {
  if (SENSITIVE_PERMISSION_CATEGORIES.includes(category)) return ["ask", "deny"];
  if (category === "app_updates") return ["auto", "ask"];
  if (category === "desktop_control") return ["ask", "auto", "deny"];
  return [...PERMISSION_LEVELS];
}

// The Hands-on row (download, engine, removal) loads only with Settings.
const HandsOnEngineRow = lazy(() => import("./HandsOnEngineRow"));

export function PermissionsSettings(props: { bots: BotProfile[] }) {
  const [policy, setPolicy] = createSignal<PermissionPolicyState | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [grantCategory, setGrantCategory] = createSignal<PermissionCategory>("external_messages");
  const [grantBot, setGrantBot] = createSignal("");
  const [grantHours, setGrantHours] = createSignal(2);
  const [grantUses, setGrantUses] = createSignal("5");
  const [grantNote, setGrantNote] = createSignal("");

  async function run(action: () => Promise<PermissionPolicyState>) {
    try {
      setPolicy(await action());
      setError(null);
    } catch (cause) {
      setError(errorText(cause));
    }
  }

  /** Shows a policy change at once (P1-9); a failed save puts the old policy back. */
  async function runShown(
    change: (current: PermissionPolicyState) => PermissionPolicyState,
    action: () => Promise<PermissionPolicyState>,
  ) {
    const before = policy();
    if (before) setPolicy(change(before));
    try {
      setPolicy(await action());
      setError(null);
    } catch (cause) {
      if (before) setPolicy(before);
      setError(errorText(cause));
      showToast({ text: t("toastSaveFailed"), tone: "error" });
    }
  }

  onMount(() => void run(() => window.sahkarmi.permissions.get()));

  return (
    <div class="permissions-settings">
      <Show when={policy()}>
        {(state) => (
          <label class="auto-mode-toggle" classList={{ "auto-mode-on": state().autoMode }}>
            <input
              type="checkbox"
              role="switch"
              aria-checked={state().autoMode}
              checked={state().autoMode}
              onChange={(event) =>
                void run(() => window.sahkarmi.permissions.setAutoMode(event.currentTarget.checked))
              }
            />
            <span>
              <strong>{t("autoModeTitle")}</strong>
              <small>{t("autoModeHint")}</small>
            </span>
          </label>
        )}
      </Show>
      <Show when={window.sahkarmi.permissions.setAskStyle}>
        {/* A11 G2: one simple choice; the categories below stay under it as the fine control. */}
        <label class="settings-field">
          <span>{t("askStyleTitle")}</span>
          <select
            value={policy()?.askStyle ?? "balanced"}
            onChange={(event) =>
              void run(
                () =>
                  window.sahkarmi.permissions.setAskStyle?.(
                    event.currentTarget.value as "least" | "balanced" | "every",
                  ) ?? window.sahkarmi.permissions.get(),
              )
            }
          >
            <option value="least">{t("askStyleLeast")}</option>
            <option value="balanced">{t("askStyleBalanced")}</option>
            <option value="every">{t("askStyleEvery")}</option>
          </select>
          <small>{t("askStyleHint")}</small>
        </label>
      </Show>
      <Show when={error()}>
        <p class="center-view-error" role="alert">
          {error()}
        </p>
      </Show>
      <Show when={policy()}>
        {(state) => (
          <>
            <Show when={window.sahkarmi.permissions.setProtection}>
              <details class="permission-advanced">
                <summary>{protectionWord("title")}</summary>
                <p class="settings-meta">{protectionWord("hint")}</p>
                <For
                  each={PROTECTIONS.filter(
                    // Only where the system gives a real fence.
                    (one) =>
                      one !== "fence" ||
                      ["darwin", "linux"].includes(document.documentElement.dataset.platform ?? ""),
                  )}
                >
                  {(one) => (
                    <label class="settings-check">
                      <input
                        type="checkbox"
                        checked={state().protections?.includes(one) ?? false}
                        onChange={(event) => {
                          const enabled = event.currentTarget.checked;
                          void runShown(
                            (current) => ({
                              ...current,
                              protections: PROTECTIONS.filter((item) =>
                                item === one ? enabled : current.protections?.includes(item),
                              ),
                            }),
                            async () =>
                              (await window.sahkarmi.permissions.setProtection?.(one, enabled)) ??
                              state(),
                          );
                        }}
                      />
                      <span>{protectionWord(one)}</span>
                    </label>
                  )}
                </For>
              </details>
            </Show>
            {/* A14 row 15: the one choice above is enough for most people. */}
            <details class="permission-advanced">
              <summary>{t("permAdvanced")}</summary>
              <p class="settings-meta">{t("permIntro")}</p>
              <table class="permission-table">
                <thead>
                  <tr>
                    <th scope="col">{t("permAction")}</th>
                    <th scope="col">{t("permLevel")}</th>
                  </tr>
                </thead>
                <tbody>
                  <For
                    each={PERMISSION_CATEGORIES.filter((category) => {
                      // Coworkers control desktop apps on Windows and Mac only.
                      const platform = document.documentElement.dataset.platform;
                      return (
                        category !== "desktop_control" ||
                        !platform ||
                        platform === "win32" ||
                        platform === "darwin"
                      );
                    })}
                  >
                    {(category) => (
                      <tr>
                        <th scope="row">
                          {permissionCategoryLabel(category)}
                          <Show when={SENSITIVE_PERMISSION_CATEGORIES.includes(category)}>
                            <span class="permission-sensitive" title={t("permSensitiveHint")}>
                              {t("permSensitive")}
                            </span>
                          </Show>
                        </th>
                        <td>
                          <select
                            aria-label={permissionCategoryLabel(category)}
                            value={state().levels[category]}
                            onChange={(event) => {
                              const level = event.currentTarget.value as PermissionLevel;
                              void runShown(
                                (current) => ({
                                  ...current,
                                  levels: { ...current.levels, [category]: level },
                                }),
                                () => window.sahkarmi.permissions.setLevel(category, level),
                              );
                            }}
                          >
                            <For each={levelsFor(category)}>
                              {(level) => <option value={level}>{t(LEVEL_KEYS[level])}</option>}
                            </For>
                          </select>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </details>

            <Show when={document.documentElement.dataset.platform === "darwin"}>
              <MacDesktopPermissions />
            </Show>

            <Suspense>
              <HandsOnEngineRow
                state={state()}
                setPolicy={setPolicy}
                run={run}
                runShown={runShown}
              />
            </Suspense>
            <h3>{t("grantTitle")}</h3>
            <p class="settings-meta">{t("grantIntro")}</p>
            <Show when={state().grants.length > 0}>
              <ul class="grant-list">
                <For each={state().grants}>
                  {(grant) => (
                    <li>
                      <span>
                        <strong>{permissionCategoryLabel(grant.category)}</strong> ·{" "}
                        {grant.botId
                          ? (props.bots.find((bot) => bot.id === grant.botId)?.name ?? grant.botId)
                          : t("grantAnyone")}{" "}
                        ·{" "}
                        {t("grantUntil", {
                          when: new Intl.DateTimeFormat(speechLocale(), {
                            dateStyle: "short",
                            timeStyle: "short",
                          }).format(new Date(grant.expiresAt)),
                        })}
                        <Show when={grant.usesLeft !== null}>
                          {" "}
                          · {tCount("grantUsesLeft", grant.usesLeft ?? 0)}
                        </Show>
                        <Show when={grant.note}>
                          <small> — {grant.note}</small>
                        </Show>
                      </span>
                      <button
                        type="button"
                        class="button-danger-quiet"
                        onClick={() =>
                          void run(() => window.sahkarmi.permissions.revokeGrant(grant.id))
                        }
                      >
                        {t("grantRevoke")}
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <form
              class="grant-form"
              onSubmit={(event) => {
                event.preventDefault();
                void run(() =>
                  window.sahkarmi.permissions.addGrant({
                    category: grantCategory(),
                    botId: grantBot() || null,
                    hours: grantHours(),
                    maxUses: grantUses() ? Number(grantUses()) : null,
                    note: grantNote(),
                  }),
                ).then(() => setGrantNote(""));
              }}
            >
              <label>
                <span>{t("permAction")}</span>
                <select
                  value={grantCategory()}
                  onChange={(event) =>
                    setGrantCategory(event.currentTarget.value as PermissionCategory)
                  }
                >
                  <For
                    each={PERMISSION_CATEGORIES.filter((category) => category !== "app_updates")}
                  >
                    {(category) => (
                      <option value={category}>{permissionCategoryLabel(category)}</option>
                    )}
                  </For>
                </select>
              </label>
              <label>
                <span>{t("targetOwner")}</span>
                <select
                  value={grantBot()}
                  onChange={(event) => setGrantBot(event.currentTarget.value)}
                >
                  <option value="">{t("grantAnyone")}</option>
                  <For each={props.bots}>{(bot) => <option value={bot.id}>{bot.name}</option>}</For>
                </select>
              </label>
              <label>
                <span>{t("grantFor")}</span>
                <select
                  value={String(grantHours())}
                  onChange={(event) => setGrantHours(Number(event.currentTarget.value))}
                >
                  <option value="0.5">{t("grant30m")}</option>
                  <option value="2">{t("grant2h")}</option>
                  <option value="8">{t("grant8h")}</option>
                  <option value="24">{t("grant1d")}</option>
                  <option value="168">{t("grant7d")}</option>
                </select>
              </label>
              <label>
                <span>{t("grantUses")}</span>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  placeholder={t("grantUnlimited")}
                  value={grantUses()}
                  onInput={(event) => setGrantUses(event.currentTarget.value)}
                />
              </label>
              <label class="grant-note">
                <span>{t("targetNotes")}</span>
                <input
                  maxLength={200}
                  value={grantNote()}
                  placeholder={t("grantNoteExample")}
                  onInput={(event) => setGrantNote(event.currentTarget.value)}
                />
              </label>
              <button type="submit" class="button-primary">
                {t("grantAdd")}
              </button>
            </form>
          </>
        )}
      </Show>
    </div>
  );
}

/** The two macOS switches desktop control needs, with a button to each Settings pane. */
function MacDesktopPermissions() {
  const [state, setState] = createSignal<MacPermissionsState | null>(null);
  const refresh = async () => setState(await window.sahkarmi.getMacPermissions());
  onMount(() => void refresh().catch(() => {}));
  const rows: { id: MacPermissionId; label: MessageKey; key: keyof MacPermissionsState }[] = [
    { id: "accessibility", label: "macPermAccessibility", key: "accessibility" },
    { id: "screen-recording", label: "macPermScreen", key: "screenRecording" },
  ];
  return (
    <section class="mac-desktop-permissions" aria-label={t("macPermTitle")}>
      <h3>{t("macPermTitle")}</h3>
      <p class="settings-meta">{t("macPermIntro")}</p>
      <ul class="grant-list">
        <For each={rows}>
          {(row) => {
            const granted = () => state()?.[row.key] === "granted";
            return (
              <li>
                <span>
                  <strong>{t(row.label)}</strong> ·{" "}
                  {granted() ? t("macPermGranted") : t("macPermMissing")}
                </span>
                <Show when={!granted()}>
                  <button
                    type="button"
                    class="button-secondary"
                    onClick={() =>
                      void window.sahkarmi
                        .requestMacPermission(row.id)
                        .then(setState)
                        .catch(pressFailed)
                    }
                  >
                    {t("macPermOpen")}
                  </button>
                </Show>
              </li>
            );
          }}
        </For>
      </ul>
      <button type="button" class="button-secondary" onClick={() => void refresh().catch(() => {})}>
        {t("macPermCheck")}
      </button>
    </section>
  );
}
