import { createMemo, createSignal, lazy, Show, Suspense } from "solid-js";
import type { QueueSnapshot } from "../../../shared/ipc";
import { t } from "../i18n";

const ProofText = lazy(() => import("./ProofText"));

/**
 * Tasks interrupted when Sahkarmi closed (or the AI stopped) are offered again, one card each:
 * "Run again" sends the same message anew, "Dismiss" hides the offer. Nothing reruns by itself.
 */
export function InterruptedTaskCard(props: {
  botId: string;
  botName: string;
  queue: QueueSnapshot | undefined;
}) {
  const [busy, setBusy] = createSignal<string | null>(null);
  const offers = createMemo(() =>
    (props.queue?.deliveries ?? []).filter((delivery) => delivery.offerRerun),
  );
  const act = async (deliveryId: string, rerun: boolean) => {
    if (busy()) return;
    setBusy(deliveryId);
    try {
      const api = window.sahkarmi.agent;
      const input = { botId: props.botId, deliveryId };
      await (rerun ? api.rerunInterrupted(input) : api.dismissInterrupted(input));
    } catch (error) {
      console.error("Unable to act on the interrupted task:", error);
    } finally {
      setBusy(null);
    }
  };
  // Several interrupted tasks are one card: the latest, with how many more and one way to clear
  // them all, so the chat never fills up with the same card.
  const latest = () => offers().at(-1);
  /** The step nobody knows about, in the tool's own words. */
  const maybe = () => {
    const actions = latest()?.maybeDone ?? [];
    return actions.map((one) => (one.target ? `${one.name}: ${one.target}` : one.name)).join(", ");
  };
  const more = () => Math.max(0, offers().length - 1);
  const dismissAll = async () => {
    if (busy()) return;
    setBusy("all");
    try {
      for (const delivery of offers()) {
        await window.sahkarmi.agent.dismissInterrupted({
          botId: props.botId,
          deliveryId: delivery.id,
        });
      }
    } catch (error) {
      console.error("Unable to dismiss the interrupted tasks:", error);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Show when={latest()}>
      {(delivery) => (
        <section class="interrupted-card" role="status">
          <div class="interrupted-card-text">
            <Show
              when={maybe()}
              fallback={
                <>
                  <strong>{t("engineInterruptedTitle")}</strong>
                  <span>{t("engineInterruptedBody", { name: props.botName })}</span>
                </>
              }
            >
              {(what) => (
                <Suspense>
                  <strong>
                    <ProofText word="maybeTitle" />
                  </strong>
                  <span>
                    <ProofText word="maybeBody" what={what()} />
                  </span>
                </Suspense>
              )}
            </Show>
            <Show when={delivery().text.trim()}>
              <q class="interrupted-card-quote">
                {delivery().text.length > 160
                  ? `${delivery().text.slice(0, 159)}…`
                  : delivery().text}
              </q>
            </Show>
            <Show when={more() > 0}>
              <small class="interrupted-card-more">
                {t("engineInterruptedMore", { count: String(more()) })}
              </small>
            </Show>
          </div>
          <div class="interrupted-card-actions">
            <button
              type="button"
              class="button-primary"
              disabled={busy() !== null}
              onClick={() => void act(delivery().id, true)}
            >
              <Show when={maybe()} fallback={t("engineRunAgain")}>
                <Suspense>
                  <ProofText word="runAgain" />
                </Suspense>
              </Show>
            </button>
            <button
              type="button"
              disabled={busy() !== null}
              onClick={() =>
                void (more() > 0 && !maybe() ? dismissAll() : act(delivery().id, false))
              }
            >
              <Show
                when={maybe()}
                fallback={more() > 0 ? t("engineDismissAll") : t("engineDismiss")}
              >
                <Suspense>
                  <ProofText word="itWent" />
                </Suspense>
              </Show>
            </button>
          </div>
        </section>
      )}
    </Show>
  );
}
