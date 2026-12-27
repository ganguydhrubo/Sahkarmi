import { createEffect, createSignal, For, on, onCleanup, onMount, Show } from "solid-js";
import { copyText } from "../clipboard";
import { t } from "../i18n";
import { pressFailed } from "../press-failed";
import { refreshSiteNotes, siteNotesApi, siteNotesView } from "../site-notes-store";
import { noteUsageEvent } from "../usage-count";

/**
 * What the website's notes file asks for on a screen: one line (a note with an optional link)
 * and up to three short questions with choices and a Skip. Answers leave as choice numbers only.
 */
export function SiteNotesCard(props: { screen: string }) {
  const [thanks, setThanks] = createSignal(false);
  const [gone, setGone] = createSignal<string[]>([]);
  // The file arrives a little after start and once a day: look again now and then, and on focus.
  onMount(() => {
    void refreshSiteNotes(props.screen);
    const again = () => void refreshSiteNotes(props.screen);
    const timer = setInterval(again, 60_000);
    window.addEventListener("focus", again);
    onCleanup(() => {
      clearInterval(timer);
      window.removeEventListener("focus", again);
    });
  });
  createEffect(
    on(
      () => siteNotesView().notes[0]?.id,
      (id) => {
        if (id) void siteNotesApi()?.note(id, "seen");
      },
    ),
  );
  const questions = () =>
    siteNotesView().questions.filter((question) => !gone().includes(question.id));
  const finish = (id: string) => {
    setGone((current) => [...current, id]);
    if (questions().length === 0) {
      setThanks(true);
      setTimeout(() => setThanks(false), 2_500);
    }
  };
  return (
    <>
      <Show when={siteNotesView().notes[0]}>
        {(note) => (
          <p class="site-note" role="status">
            <span>{note().text}</span>
            <Show when={note().link}>
              {(link) => (
                <button
                  type="button"
                  class="site-note-link"
                  onClick={() => {
                    void siteNotesApi()?.note(note().id, "clicked");
                    void window.sahkarmi?.openUrl?.(link()).catch(() => undefined);
                  }}
                >
                  →
                </button>
              )}
            </Show>
            <button
              type="button"
              class="heads-up-hide"
              aria-label={t("noteHide")}
              onClick={() => {
                void siteNotesApi()?.note(note().id, "hidden");
                void refreshSiteNotes(props.screen);
              }}
            >
              ×
            </button>
          </p>
        )}
      </Show>
      <Show when={questions().length > 0}>
        <section class="site-questions" aria-label={questions()[0]?.text ?? ""}>
          <For each={questions()}>
            {(question) => (
              <div class="site-question">
                <p class="site-question-text">{question.text}</p>
                <div class="site-question-choices">
                  <For each={question.choices}>
                    {(choice, index) => (
                      <button
                        type="button"
                        class="site-question-choice"
                        onClick={() => {
                          void siteNotesApi()?.answer(question.id, index());
                          finish(question.id);
                        }}
                      >
                        {choice}
                      </button>
                    )}
                  </For>
                  <button
                    type="button"
                    class="site-question-skip"
                    onClick={() => {
                      void siteNotesApi()?.skip(question.id);
                      finish(question.id);
                    }}
                  >
                    {t("questionSkip")}
                  </button>
                </div>
              </div>
            )}
          </For>
        </section>
      </Show>
      <Show when={thanks()}>
        <p class="site-note" role="status">
          {t("questionThanks")}
        </p>
      </Show>
    </>
  );
}

/** "Share Sahkarmi": copies the owner's link (a random code, not the install id). */
export function ShareLine(props: { place: "home" | "settings" | "about" }) {
  const [copied, setCopied] = createSignal(false);
  const [link, setLink] = createSignal<string | null>(null);
  onMount(() => {
    void window.sahkarmi?.usageCount
      ?.shareLink?.()
      .then((value) => setLink(value))
      .catch(() => undefined);
  });
  return (
    <Show when={link()}>
      {(href) => (
        <p class="share-line">
          <button
            type="button"
            class="share-button"
            onClick={() => {
              noteUsageEvent({ name: "share_clicked", fields: { place: props.place } });
              void copyText(href())
                .then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 4_000);
                })
                .catch(pressFailed);
            }}
          >
            {t("shareSahkarmi")}
          </button>
          <Show
            when={copied()}
            fallback={<span class="settings-meta">{t("shareHint", { link: href() })}</span>}
          >
            <span class="settings-meta" role="status">
              {t("shareCopied")}
            </span>
          </Show>
        </p>
      )}
    </Show>
  );
}
