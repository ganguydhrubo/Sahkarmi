import { createSignal, For, onMount, Show } from "solid-js";
import type { SaveVaultLogin, VaultLogin, VaultState } from "../../../shared/ipc";
import { t } from "../i18n";
import { localeTag } from "./ScheduleControls";

function message(cause: unknown): string {
  return String(cause instanceof Error ? cause.message : cause).replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    "",
  );
}

/** Settings > Saved logins: add, change, delete and import logins for coworkers' sign-in pages. */
export function VaultSettings() {
  const api = () => window.sahkarmi.vault;
  const [state, setState] = createSignal<VaultState | null>(null);
  const [editing, setEditing] = createSignal<VaultLogin | "new" | null>(null);
  const [form, setForm] = createSignal<SaveVaultLogin>({ address: "" });
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [note, setNote] = createSignal<string | null>(null);

  async function run(action: () => Promise<VaultState>) {
    setBusy(true);
    setError(null);
    try {
      setState(await action());
      return true;
    } catch (cause) {
      setError(message(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  onMount(() => {
    const vault = api();
    if (vault) void run(() => vault.list());
  });

  function open(login: VaultLogin | "new") {
    setNote(null);
    setEditing(login);
    setForm(
      login === "new"
        ? { address: "" }
        : { id: login.id, address: login.origin, label: login.label, username: "", password: "" },
    );
  }

  async function save() {
    const vault = api();
    if (!vault) return;
    if (await run(() => vault.save(form()))) {
      setEditing(null);
      setForm({ address: "" });
    }
  }

  async function remove(login: VaultLogin) {
    const vault = api();
    if (!vault || !window.confirm(t("vaultDeleteConfirm"))) return;
    await run(() => vault.remove(login.id));
  }

  async function importFile(file: File | undefined) {
    const vault = api();
    if (!vault || !file) return;
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const result = await vault.importCsv(await file.text());
      setState({ available: state()?.available ?? true, logins: result.logins });
      setNote(
        `${t("vaultImportDone", { added: String(result.added), skipped: String(result.skipped) })} ${t("vaultImportDelete")}`,
      );
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  const when = (value: string | null) =>
    value
      ? t("vaultLastUsed", {
          when: new Intl.DateTimeFormat(localeTag(), { dateStyle: "medium" }).format(
            new Date(value),
          ),
        })
      : t("vaultNeverUsed");

  const field = (key: keyof SaveVaultLogin) => (event: { currentTarget: HTMLInputElement }) =>
    setForm((current) => ({ ...current, [key]: event.currentTarget.value }));

  return (
    <Show when={api()}>
      <div class="vault-settings">
        <p>{t("vaultIntro")}</p>
        <p class="settings-meta">{t("vaultPrivacy")}</p>
        <Show when={state() && !state()?.available}>
          <p class="center-view-error" role="alert">
            {t("vaultUnavailable")}
          </p>
        </Show>
        <Show
          when={(state()?.logins.length ?? 0) > 0}
          fallback={<p class="settings-meta">{t("vaultEmpty")}</p>}
        >
          <ul class="vault-list">
            <For each={state()?.logins ?? []}>
              {(login) => (
                <li class="vault-item" classList={{ "vault-item-locked": login.locked }}>
                  <span class="vault-item-text">
                    <strong>{login.label}</strong>
                    <small>
                      {login.origin}
                      {login.usernameHint ? ` · ${login.usernameHint}` : ""}
                    </small>
                    <small>{login.locked ? t("vaultLocked") : when(login.lastUsedAt)}</small>
                  </span>
                  <button type="button" disabled={busy()} onClick={() => open(login)}>
                    {t("vaultEdit")}
                  </button>
                  <button type="button" disabled={busy()} onClick={() => void remove(login)}>
                    {t("vaultDelete")}
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>
        <Show
          when={editing()}
          fallback={
            <div class="settings-buttons">
              <button
                type="button"
                class="button-primary"
                disabled={busy() || state()?.available === false}
                onClick={() => open("new")}
              >
                {t("vaultAdd")}
              </button>
              <label class="vault-import" classList={{ disabled: state()?.available === false }}>
                {t("vaultImport")}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={busy() || state()?.available === false}
                  onChange={(event) => {
                    const input = event.currentTarget;
                    void importFile(input.files?.[0]).finally(() => {
                      input.value = "";
                    });
                  }}
                />
              </label>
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
              <h3>{current() === "new" ? t("vaultAdd") : t("vaultEditTitle")}</h3>
              <label>
                {t("vaultAddress")}
                <input
                  value={form().address}
                  placeholder="https://mail.example.com"
                  autocomplete="off"
                  spellcheck={false}
                  onInput={field("address")}
                />
              </label>
              <label>
                {t("vaultLabel")}
                <input value={form().label ?? ""} autocomplete="off" onInput={field("label")} />
              </label>
              <label>
                {t("vaultUsername")}
                <input
                  value={form().username ?? ""}
                  placeholder={current() === "new" ? "" : (current() as VaultLogin).usernameHint}
                  autocomplete="off"
                  spellcheck={false}
                  onInput={field("username")}
                />
              </label>
              <label>
                {t("vaultPassword")}
                <input
                  type="password"
                  value={form().password ?? ""}
                  autocomplete="new-password"
                  placeholder={current() === "new" ? "" : t("vaultKeepPassword")}
                  onInput={field("password")}
                />
              </label>
              <div class="settings-buttons">
                <button type="submit" class="button-primary" disabled={busy()}>
                  {t("vaultSave")}
                </button>
                <button type="button" disabled={busy()} onClick={() => setEditing(null)}>
                  {t("vaultCancel")}
                </button>
              </div>
            </form>
          )}
        </Show>
        <p class="settings-meta">{t("vaultImportHint")}</p>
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
    </Show>
  );
}
