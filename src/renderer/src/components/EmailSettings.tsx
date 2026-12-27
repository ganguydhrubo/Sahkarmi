import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import {
  EMAIL_PRESETS,
  emailPreset,
  needsOAuth,
  presetForAddress,
} from "../../../shared/email-presets";
import type { EmailStatus } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { pressFailed } from "../press-failed";
import { EmailGuide } from "./EmailGuide";

/** While connecting or reconnecting, check now and then. */
const STATUS_POLL_MS = 5_000;

function message(cause: unknown): string {
  return errorText(cause);
}

/** Settings > Phone > Email: the owner's own mailbox, signed in with an app password. */
export function EmailSettings(props: { bots: BotProfile[] }) {
  const api = () => window.sahkarmi.email;
  const [status, setStatus] = createSignal<EmailStatus | null>(null);
  const [address, setAddress] = createSignal("");
  const [password, setPassword] = createSignal("");
  const [provider, setProvider] = createSignal("gmail");
  const [imapHost, setImapHost] = createSignal("");
  const [imapPort, setImapPort] = createSignal(993);
  const [smtpHost, setSmtpHost] = createSignal("");
  const [smtpPort, setSmtpPort] = createSignal(465);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  async function run(action: () => Promise<EmailStatus | null>) {
    setBusy(true);
    setError(null);
    try {
      setStatus(await action());
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  onMount(() => {
    void run(() => api().status());
    const timer = window.setInterval(() => {
      if (status()?.configured && !status()?.connected) {
        void api()
          .status()
          .then(setStatus)
          .catch(() => undefined);
      }
    }, STATUS_POLL_MS);
    onCleanup(() => window.clearInterval(timer));
  });

  /** Typing a Gmail, Yahoo… address picks that provider and its servers by itself. */
  function typeAddress(value: string) {
    setAddress(value);
    const found = presetForAddress(value);
    if (found) setProvider(found.id);
  }

  const chosen = () => emailPreset(provider());

  async function connect() {
    const preset = chosen();
    await run(() =>
      api().save({
        address: address(),
        password: password(),
        imapHost: preset?.imapHost ?? imapHost(),
        imapPort: preset?.imapPort ?? imapPort(),
        smtpHost: preset?.smtpHost ?? smtpHost(),
        smtpPort: preset?.smtpPort ?? smtpPort(),
      }),
    );
    // The password never stays on screen, whether it worked or not.
    setPassword("");
  }

  async function disconnect() {
    if (!window.confirm(t("emailRemoveConfirm"))) return;
    await run(() => api().remove());
  }

  return (
    <div class="email-settings">
      <p>{t("emailIntro")}</p>

      <Show when={status()?.configured}>
        <p class="settings-meta" role="status">
          <Show when={status()?.connected} fallback={<strong>{t("emailNotConnected")}</strong>}>
            {t("emailConnected", { address: status()?.address ?? "" })}
          </Show>
        </p>
        <label>
          {t("emailCoworker")}
          <select
            value={status()?.coworkerId ?? ""}
            onChange={(event) => {
              const botId = event.currentTarget.value;
              // "" is the first choice: the CEO, or the first coworker (66).
              void run(() => api().setCoworker(botId));
            }}
          >
            <option value="">{t("emailCoworkerAuto")}</option>
            <For each={props.bots}>{(bot) => <option value={bot.id}>{bot.name}</option>}</For>
          </select>
        </label>
        <Show when={api().setReaders}>
          {(save) => (
            <label>
              {t("emailReaders")}
              <select
                value={status()?.readers ?? "none"}
                onChange={(event) => {
                  const readers = event.currentTarget.value;
                  void run(() => save()(readers));
                }}
              >
                <option value="none">{t("emailReadersNone")}</option>
                <option value="all">{t("emailReadersAll")}</option>
                <For each={props.bots}>{(bot) => <option value={bot.id}>{bot.name}</option>}</For>
              </select>
              <small>{t("emailReadersNote")}</small>
            </label>
          )}
        </Show>
        <div class="settings-buttons">
          <button type="button" disabled={busy()} onClick={() => void disconnect()}>
            {t("emailRemove")}
          </button>
        </div>
      </Show>

      <Show when={!status()?.configured}>
        <form
          class="vault-form"
          onSubmit={(event) => {
            event.preventDefault();
            void connect();
          }}
        >
          <label>
            {t("emailAddress")}
            <input
              type="email"
              value={address()}
              autocomplete="email"
              spellcheck={false}
              onInput={(event) => typeAddress(event.currentTarget.value)}
            />
          </label>
          <Show when={needsOAuth(address())}>
            <p class="center-view-error" role="alert">
              {t("emailOutlookNote")}
            </p>
          </Show>
          <label>
            {t("emailProvider")}
            <select value={provider()} onChange={(event) => setProvider(event.currentTarget.value)}>
              <For each={EMAIL_PRESETS}>
                {(preset) => <option value={preset.id}>{preset.label}</option>}
              </For>
              <option value="">{t("emailProviderOther")}</option>
            </select>
          </label>
          <Show
            when={chosen()}
            fallback={
              <>
                <div class="email-server-row">
                  <label>
                    {t("emailImap")}
                    <input
                      value={imapHost()}
                      spellcheck={false}
                      placeholder="imap.example.com"
                      onInput={(event) => setImapHost(event.currentTarget.value)}
                    />
                  </label>
                  <label>
                    {t("emailPort")}
                    <input
                      type="number"
                      value={imapPort()}
                      onInput={(event) => setImapPort(Number(event.currentTarget.value))}
                    />
                  </label>
                </div>
                <div class="email-server-row">
                  <label>
                    {t("emailSmtp")}
                    <input
                      value={smtpHost()}
                      spellcheck={false}
                      placeholder="smtp.example.com"
                      onInput={(event) => setSmtpHost(event.currentTarget.value)}
                    />
                  </label>
                  <label>
                    {t("emailPort")}
                    <input
                      type="number"
                      value={smtpPort()}
                      onInput={(event) => setSmtpPort(Number(event.currentTarget.value))}
                    />
                  </label>
                </div>
              </>
            }
          >
            {(preset) => (
              <p class="settings-meta email-app-password-how">
                {t("emailAppPasswordHow")}{" "}
                <button
                  type="button"
                  class="link-button"
                  onClick={() =>
                    void window.sahkarmi?.openUrl?.(preset().appPasswordPage).catch(pressFailed)
                  }
                >
                  {preset().appPasswordPage}
                </button>
              </p>
            )}
          </Show>
          <EmailGuide provider={provider()} />
          <label>
            {t("emailPassword")}
            <input
              type="password"
              value={password()}
              autocomplete="off"
              onInput={(event) => setPassword(event.currentTarget.value)}
            />
          </label>
          <div class="settings-buttons">
            <button type="submit" class="button-primary" disabled={busy()}>
              {busy() ? t("emailConnecting") : t("emailConnect")}
            </button>
          </div>
        </form>
      </Show>

      <Show when={error() ?? status()?.error}>
        <p class="center-view-error" role="alert">
          {error() ?? status()?.error}
        </p>
      </Show>
      <p class="settings-meta">{t("emailSafety")}</p>
    </div>
  );
}
