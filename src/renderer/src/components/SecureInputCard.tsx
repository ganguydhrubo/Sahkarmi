import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import type { SecureInputKind, SecureInputRequest, VaultMatch } from "../../../shared/ipc";
import { type MessageKey, t } from "../i18n";
import { showToast } from "../toast";

const TITLES: Record<SecureInputKind, MessageKey> = {
  password: "secureTitlePassword",
  otp: "secureTitleOtp",
  pin: "secureTitlePin",
  username: "secureTitleUsername",
  other: "secureTitleOther",
};

interface SecureInputCardProps {
  request: SecureInputRequest;
  onSubmit: (id: string, value: string) => Promise<void>;
  onTakeOver: (id: string) => void;
  onDismiss: (id: string) => void;
  /** Brings the page with this field to the side pane. */
  onShowPage?: (tabId: string) => void;
  /** Types a saved login into the page; it never reaches the screen. */
  onFillFromVault?: (id: string, loginId: string) => Promise<void>;
  /** The coworker signing in, for the shared-account question. */
  botName?: string;
}

/** "https://www.mail.example.com" → "mail.example.com". */
function siteOf(origin: string): string {
  try {
    return new URL(origin).hostname.replace(/^www./, "");
  } catch {
    return origin;
  }
}

/**
 * A coworker needs a password or OTP. The value is typed here and goes straight into the page
 * field; it is never added to the chat or shown to the coworker.
 */
export function SecureInputCard(props: SecureInputCardProps) {
  const [value, setValue] = createSignal("");
  const [revealed, setRevealed] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [preview, setPreview] = createSignal<string | null>(null);
  /** A saved login another coworker already signed in with: ask before filling (new-1). */
  const [sharing, setSharing] = createSignal<VaultMatch | null>(null);
  let input: HTMLInputElement | undefined;
  /** The sentence around the bold origin, in whichever language puts it first or last. */
  const originParts = () => {
    const [before = "", after = ""] = t("secureSubmitOnce", { origin: "\u0000" }).split("\u0000");
    return [before, after] as const;
  };

  onMount(() => {
    input?.focus({ preventScroll: true });
    let cancelled = false;
    void window.sahkarmi.browser
      .preview(props.request.tabId)
      .then((image) => {
        if (!cancelled) setPreview(image);
      })
      .catch(() => undefined);
    onCleanup(() => {
      cancelled = true;
      // Nothing typed here outlives the card.
      setValue("");
    });
  });

  /**
   * The owner picked a saved login. If another coworker already signed in to this site with it,
   * ask first whether they should share one browser profile (and so one sign-in); the browser
   * itself works as before, this only uses the Browser profiles setting.
   */
  async function pickLogin(match: VaultMatch) {
    const other = match.signedInBy;
    const profiles = window.sahkarmi.browserProfiles;
    if (other && profiles && !busy()) {
      const state = await profiles.list().catch(() => null);
      const theirs = state?.members[other.botId];
      if (state && !(theirs && theirs === state.members[props.request.botId])) {
        setSharing(match);
        return;
      }
    }
    await fillFromVault(match.id);
  }

  /** Puts both coworkers in one browser profile: theirs, this one's, or a new one for the site. */
  async function shareProfile(match: VaultMatch) {
    const other = match.signedInBy;
    const profiles = window.sahkarmi.browserProfiles;
    if (!other || !profiles) return;
    const me = props.request.botId;
    let state = await profiles.list();
    let profileId: string | undefined = state.members[other.botId] ?? state.members[me];
    if (!profileId) {
      const before = new Set(state.profiles.map((profile) => profile.id));
      state = await profiles.save({
        name: t("sharedLoginProfileName", { site: siteOf(props.request.origin) }),
      });
      const made = state.profiles.find((profile) => !before.has(profile.id))?.id;
      if (!made) throw new Error("The browser profile could not be made.");
      profileId = made;
    }
    if (state.members[other.botId] !== profileId)
      state = await profiles.assign(other.botId, profileId);
    if (state.members[me] !== profileId) state = await profiles.assign(me, profileId);
    const name = state.profiles.find((profile) => profile.id === profileId)?.name ?? "";
    showToast({
      text: t("sharedLoginDone", { a: other.name, b: props.botName ?? "", profile: name }),
    });
  }

  async function answerSharing(share: boolean) {
    const match = sharing();
    if (!match || busy()) return;
    setSharing(null);
    if (share) {
      try {
        await shareProfile(match);
      } catch (failure) {
        setError(String(failure instanceof Error ? failure.message : failure));
        return;
      }
    }
    await fillFromVault(match.id);
  }

  async function fillFromVault(loginId: string) {
    if (busy() || !props.onFillFromVault) return;
    setBusy(true);
    setError(null);
    try {
      await props.onFillFromVault(props.request.id, loginId);
    } catch (failure) {
      setError(
        String(failure instanceof Error ? failure.message : failure).replace(
          /^Error invoking remote method '[^']+': (Error: )?/,
          "",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    const typed = value();
    if (!typed || busy()) return;
    setBusy(true);
    setError(null);
    try {
      await props.onSubmit(props.request.id, typed);
      setValue("");
    } catch (failure) {
      setError(
        String(failure instanceof Error ? failure.message : failure).replace(
          /^Error invoking remote method '[^']+': (Error: )?/,
          "",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section class="secure-input-card" aria-label={t(TITLES[props.request.kind])}>
      <header class="secure-input-head">
        <span class="secure-input-lock" aria-hidden="true">
          <LockIcon />
        </span>
        <div class="secure-input-heading">
          <strong>{t(TITLES[props.request.kind])}</strong>
          <span>
            {props.request.label.toLowerCase() !== props.request.kind
              ? `${props.request.label} · `
              : ""}
            {originParts()[0]}
            <b title={props.request.origin}>{siteOf(props.request.origin)}</b>
            {originParts()[1]}
          </span>
        </div>
        <button
          type="button"
          class="secure-input-close"
          aria-label={t("secureClose")}
          onClick={() => props.onDismiss(props.request.id)}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20">
            <path d="m5 5 10 10M15 5 5 15" stroke-width="1.4" stroke-linecap="round" />
          </svg>
        </button>
      </header>
      <form
        class="secure-input-field"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <input
          ref={(element) => (input = element)}
          type={revealed() ? "text" : "password"}
          value={value()}
          placeholder={t(TITLES[props.request.kind])}
          aria-label={t(TITLES[props.request.kind])}
          autocomplete="off"
          spellcheck={false}
          inputmode={
            props.request.kind === "otp" || props.request.kind === "pin" ? "numeric" : "text"
          }
          onInput={(event) => setValue(event.currentTarget.value)}
        />
        <button
          type="button"
          class="secure-input-reveal"
          aria-pressed={revealed()}
          onClick={() => setRevealed((current) => !current)}
        >
          {revealed() ? t("secureHide") : t("secureShow")}
        </button>
      </form>
      <Show when={props.onFillFromVault && props.request.vaultMatches?.length}>
        <div class="secure-input-vault">
          <span>{t("vaultFillFrom")}</span>
          <For each={props.request.vaultMatches ?? []}>
            {(match) => (
              <button type="button" disabled={busy()} onClick={() => void pickLogin(match)}>
                {t("vaultFill")}: {match.label}
                {match.usernameHint ? ` (${match.usernameHint})` : ""}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={sharing()}>
        {(match) => (
          <fieldset class="secure-input-share">
            <p>
              {t("sharedLoginQuestion", {
                name: match().signedInBy?.name ?? "",
                site: siteOf(props.request.origin),
              })}
            </p>
            <div class="secure-input-share-actions">
              <button
                type="button"
                class="button-primary"
                disabled={busy()}
                onClick={() => void answerSharing(true)}
              >
                {t("sharedLoginYes")}
              </button>
              <button type="button" disabled={busy()} onClick={() => void answerSharing(false)}>
                {t("sharedLoginNo")}
              </button>
            </div>
          </fieldset>
        )}
      </Show>
      <Show when={error()}>
        <p class="secure-input-error" role="alert">
          {error()}
        </p>
      </Show>
      <footer class="secure-input-foot">
        <span class="secure-input-note">
          <ShieldIcon />
          {t("secureNotInChat")}
        </span>
        <Show when={props.onShowPage}>
          <button
            type="button"
            class="secure-input-takeover"
            onClick={() => props.onShowPage?.(props.request.tabId)}
          >
            {t("browserShowPage")}
          </button>
        </Show>
        <button
          type="button"
          class="secure-input-takeover"
          onClick={() => props.onTakeOver(props.request.id)}
        >
          {t("takeOver")}
        </button>
        <button
          type="button"
          class="button-primary"
          disabled={!value() || busy()}
          onClick={() => void submit()}
        >
          {t("secureSubmit")}
        </button>
      </footer>
      {/* The page itself, small and whole, under the field and the buttons. */}
      {/* Only a real picture of the page: no empty box (the head already names the site). */}
      <Show when={preview()}>
        {(image) => (
          <div class="secure-input-preview">
            <div class="secure-input-preview-bar">
              <span>{t("secureSignInPage")}</span>
              <span class="secure-input-preview-origin">{props.request.origin}</span>
            </div>
            <img src={image()} alt={t("secureSignInPage")} />
          </div>
        )}
      </Show>
    </section>
  );
}

function LockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[16px] fill-none stroke-current">
      <rect x="4.5" y="9" width="11" height="8" rx="2" stroke-width="1.5" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <path
        d="M10 2.5 4 5v4.5c0 3.8 2.6 6.6 6 8 3.4-1.4 6-4.2 6-8V5l-6-2.5Z"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <path d="m7.5 10 1.8 1.8L12.8 8" stroke-width="1.4" stroke-linecap="round" />
    </svg>
  );
}
