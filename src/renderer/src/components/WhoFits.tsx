import { createEffect, createSignal, on, onCleanup, Show } from "solid-js";
import type { BotProfile } from "../data";
import { featureOn } from "../features";
import { t } from "../i18n";
import WorkNeeds from "./WorkNeeds";

const ASK_AFTER_MS = 500;

/**
 * C0b point 9: a task is being given (Board, schedule). The coworker with the best record on this
 * kind of work is filled in, with the reason under the picker, and what that coworker still
 * lacks. A coworker the person picked stays picked.
 */
export default function WhoFits(props: {
  text: string;
  bots: BotProfile[];
  botId: string;
  /** The person chose by hand. */
  chosen: boolean;
  onPick: (botId: string) => void;
}) {
  const [why, setWhy] = createSignal<{ botId: string; line: string } | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(
    on(
      () => props.text.trim(),
      (text) => {
        clearTimeout(timer);
        setWhy(null);
        if (text.length < 12 || !featureOn("intelligence-core")) return;
        timer = setTimeout(() => {
          void window.sahkarmi?.intelligence
            ?.recommend?.({ text, defaultBotId: props.botId || null })
            .then((found) => {
              const bot = props.bots.find((item) => item.id === found.chosenBotId);
              if (props.text.trim() !== text || !bot || !found.record) return;
              if (found.confidence !== "high" && found.confidence !== "medium") return;
              setWhy({
                botId: bot.id,
                line: t("homeWhyRecord", {
                  name: bot.name,
                  good: String(found.record.good),
                  total: String(found.record.total),
                }),
              });
              if (found.wouldApply && !props.chosen) props.onPick(bot.id);
            })
            .catch(() => undefined);
        }, ASK_AFTER_MS);
      },
    ),
  );
  onCleanup(() => clearTimeout(timer));
  return (
    <>
      <Show when={why()?.botId === props.botId && why()}>
        {(shown) => (
          <p class="settings-meta" role="status">
            {shown().line}
          </p>
        )}
      </Show>
      <WorkNeeds steps={[{ id: "task", text: props.text, botId: props.botId }]} />
    </>
  );
}
