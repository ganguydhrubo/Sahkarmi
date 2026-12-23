import { createSignal, For, onMount, Show } from "solid-js";
import type { BrowserProfile, BrowserProfileState } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { t, tCount } from "../i18n";
import { wallWord } from "../wall-words";

const COLOURS = [
  "#2563EB",
  "#16A34A",
  "#DC2626",
  "#D97706",
  "#7C3AED",
  "#DB2777",
  "#0891B2",
  "#475569",
];

function message(cause: unknown): string {
  return errorText(cause);
}

interface Draft {
  id?: string;
  name: string;
  colour: string;
}

/** Settings > Browser profiles: website logins kept apart per client or business. */
export function BrowserProfilesSettings(props: { bots: BotProfile[] }) {
  const api = () => window.sahkarmi.browserProfiles;
  const [state, setState] = createSignal<BrowserProfileState>({ profiles: [], members: {} });
  const [draft, setDraft] = createSignal<Draft | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [note, setNote] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);

  onMount(() => {
    void api()
      ?.list()
      .then(setState)
      .catch((cause) => setError(message(cause)));
  });

  async function run(action: () => Promise<BrowserProfileState>, after?: string) {
    setBusy(true);
    setError(null);
    try {
      setState(await action());
      setNote(after ?? null);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  const memberCount = (profile: BrowserProfile) =>
    Object.values(state().members).filter((id) => id === profile.id).length;

  /** The owner may join sign-ins of two workspaces by hand; the page says so. */
  const acrossWorkspaces = (profile: BrowserProfile) =>
    new Set(
      props.bots
        .filter((bot) => state().members[bot.id] === profile.id)
        .map((bot) => bot.workspaceId),
    ).size > 1;

  const startNew = () =>
    setDraft({ name: "", colour: COLOURS[state().profiles.length % COLOURS.length] as string });

  async function save() {
    const profiles = api();
    const current = draft();
    if (!profiles || !current) return;
    await run(() => profiles.save(current));
    if (!error()) setDraft(null);
  }

  return (
    <Show when={api()}>
      {(profiles) => (
        <div class="browser-profiles-settings">
          <p>{t("bpIntro")}</p>
          <p class="settings-meta">{t("bpHowTo")}</p>

          <Show
            when={state().profiles.length > 0}
            fallback={<p class="settings-meta">{t("bpEmpty")}</p>}
          >
            <ul class="vault-list">
              <For each={state().profiles}>
                {(profile) => (
                  <li class="vault-item">
                    <span
                      class="bp-dot"
                      style={{ background: profile.colour }}
                      aria-hidden="true"
                    />
                    <span class="vault-item-text">
                      <strong>{profile.name}</strong>
                      <small>{tCount("bpMembers", memberCount(profile))}</small>
                      <Show when={acrossWorkspaces(profile)}>
                        <small>{wallWord("sharedSignIns")}</small>
                      </Show>
                    </span>
                    <button
                      type="button"
                      disabled={busy()}
                      onClick={() =>
                        setDraft({ id: profile.id, name: profile.name, colour: profile.colour })
                      }
                    >
                      {t("bpRename")}
                    </button>
                    <button
                      type="button"
                      disabled={busy()}
                      onClick={() => {
                        if (window.confirm(t("bpDeleteConfirm"))) {
                          void run(() => profiles().remove(profile.id));
                        }
                      }}
                    >
                      {t("bpDelete")}
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Show>

          <Show
            when={draft()}
            fallback={
              <div class="settings-buttons">
                <button type="button" class="button-primary" onClick={startNew}>
                  {t("bpAdd")}
                </button>
              </div>
            }
          >
            {(current) => (
              <form
                class="vault-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save();
                }}
              >
                <label>
                  {t("bpName")}
                  <input
                    value={current().name}
                    maxLength={40}
                    placeholder={t("bpNamePlaceholder")}
                    onInput={(event) => setDraft({ ...current(), name: event.currentTarget.value })}
                  />
                </label>
                <fieldset class="bp-colours">
                  <legend>{t("bpColour")}</legend>
                  <For each={COLOURS}>
                    {(colour) => (
                      <button
                        type="button"
                        class="bp-colour"
                        classList={{ "bp-colour-active": current().colour === colour }}
                        style={{ background: colour }}
                        aria-label={colour}
                        aria-pressed={current().colour === colour}
                        onClick={() => setDraft({ ...current(), colour })}
                      />
                    )}
                  </For>
                </fieldset>
                <div class="settings-buttons">
                  <button type="submit" class="button-primary" disabled={busy()}>
                    {t("bpSave")}
                  </button>
                  <button type="button" disabled={busy()} onClick={() => setDraft(null)}>
                    {t("bpCancel")}
                  </button>
                </div>
              </form>
            )}
          </Show>

          <Show when={state().profiles.length > 0 && props.bots.length > 0}>
            <h3>{t("bpCoworkers")}</h3>
            <ul class="vault-list">
              <For each={props.bots}>
                {(bot) => (
                  <li class="vault-item">
                    <span
                      class="bp-dot"
                      style={{
                        background:
                          state().profiles.find((profile) => profile.id === state().members[bot.id])
                            ?.colour ?? "transparent",
                      }}
                      aria-hidden="true"
                    />
                    <span class="vault-item-text">
                      <strong>{bot.name}</strong>
                      <small>{bot.role}</small>
                    </span>
                    <select
                      value={state().members[bot.id] ?? ""}
                      disabled={busy()}
                      aria-label={bot.name}
                      onChange={(event) => {
                        const value = event.currentTarget.value || null;
                        void run(() => profiles().assign(bot.id, value), t("bpChanged"));
                      }}
                    >
                      <option value="">{t("bpOwn")}</option>
                      <For each={state().profiles}>
                        {(profile) => <option value={profile.id}>{profile.name}</option>}
                      </For>
                    </select>
                  </li>
                )}
              </For>
            </ul>
          </Show>

          <Show when={note()}>
            <p class="settings-meta" role="status">
              {note()}
            </p>
          </Show>
          <Show when={error()}>
            <p class="center-view-error" role="alert">
              {error()}
            </p>
          </Show>
        </div>
      )}
    </Show>
  );
}
