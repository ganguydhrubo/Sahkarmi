import { createSignal, For, onMount, Show } from "solid-js";
import { t } from "../i18n";
import { proOfferOn, refreshSiteNotes, siteNotesApi, siteNotesView } from "../site-notes-store";

/**
 * Settings › Sahkarmi Pro: what the website file says Pro would be, a vote on extras, a fair
 * price band, and the waiting list. Shown only while the file has the offer on. Votes and price
 * choices leave as numbers; the email goes to the relay's private list only.
 */
export function ProOffer(props: { from: "settings" | "limit" | "feature" | "note" }) {
  const [voted, setVoted] = createSignal<number | null>(null);
  const [priced, setPriced] = createSignal<number | null>(null);
  const [email, setEmail] = createSignal("");
  const [joined, setJoined] = createSignal<"idle" | "busy" | "done" | "failed">("idle");
  onMount(() => {
    void refreshSiteNotes("settings").then(() => {
      if (proOfferOn()) void siteNotesApi()?.pro("interest", props.from);
    });
  });
  const pro = () => siteNotesView().pro;
  async function join() {
    setJoined("busy");
    const result = await siteNotesApi()
      ?.waitlist(email().trim())
      .catch(() => null);
    setJoined(result?.ok ? "done" : "failed");
  }
  return (
    <Show when={pro()}>
      {(offer) => (
        <section class="settings-card pro-offer" aria-labelledby="pro-offer-title">
          <h2 id="pro-offer-title">{offer().title}</h2>
          <For each={offer().lines}>{(line) => <p>{line}</p>}</For>
          <Show when={offer().features.length > 0}>
            <h3>{t("proVoteTitle")}</h3>
            <div class="pro-choices">
              <For each={offer().features}>
                {(feature, index) => (
                  <button
                    type="button"
                    class="site-question-choice"
                    aria-pressed={voted() === index()}
                    onClick={() => {
                      setVoted(index());
                      void siteNotesApi()?.pro("vote", index());
                    }}
                  >
                    {feature}
                  </button>
                )}
              </For>
            </div>
          </Show>
          <Show when={offer().prices.length > 0}>
            <h3>{t("proPriceTitle")}</h3>
            <div class="pro-choices">
              <For each={offer().prices}>
                {(price, index) => (
                  <button
                    type="button"
                    class="site-question-choice"
                    aria-pressed={priced() === index()}
                    onClick={() => {
                      setPriced(index());
                      void siteNotesApi()?.pro("price", index());
                    }}
                  >
                    {price}
                  </button>
                )}
              </For>
            </div>
          </Show>
          <Show when={offer().waitlist}>
            <form
              class="pro-waitlist"
              onSubmit={(event) => {
                event.preventDefault();
                void join();
              }}
            >
              <label>
                <span>{t("waitlistEmail")}</span>
                <input
                  type="email"
                  required
                  value={email()}
                  onInput={(event) => setEmail(event.currentTarget.value)}
                  disabled={joined() === "busy" || joined() === "done"}
                />
              </label>
              <p class="settings-meta">{t("waitlistConsent")}</p>
              <Show when={joined() !== "done"} fallback={<p role="status">{t("waitlistDone")}</p>}>
                <button type="submit" disabled={joined() === "busy"}>
                  {t("waitlistJoin")}
                </button>
              </Show>
              <Show when={joined() === "failed"}>
                <p class="center-view-error" role="alert">
                  {t("waitlistFailed")}
                </p>
              </Show>
            </form>
          </Show>
          <div class="pro-buttons">
            <For each={offer().buttons}>
              {(button) => (
                <button
                  type="button"
                  onClick={() => {
                    void siteNotesApi()?.pro("button", button.id);
                    void window.sahkarmi?.openUrl?.(button.link).catch(() => undefined);
                  }}
                >
                  {button.text}
                </button>
              )}
            </For>
          </div>
        </section>
      )}
    </Show>
  );
}
