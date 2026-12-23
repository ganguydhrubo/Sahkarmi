import { createEffect, createSignal, For, on, onCleanup, Show } from "solid-js";
import type { Suggestion } from "../../../backend/suggest/matcher";
import type { WorkStep } from "../../../shared/ipc";
import { featureOn } from "../features";
import { type LanguageCode, language } from "../preferences";
import { actOnSuggestion } from "../suggestion-actions";
import { WORDS } from "./SuggestionChip";
import "./suggestion.css";

const MISSING: Record<LanguageCode, string> = {
  en: "Still missing:",
  hi: "अभी बाकी है:",
  bn: "এখনো বাকি:",
  ar: "لا يزال ناقصًا:",
  de: "Es fehlt noch:",
  es: "Aún falta:",
  fr: "Il manque encore :",
  he: "עדיין חסר:",
  it: "Manca ancora:",
  ja: "まだ足りないもの:",
  ko: "아직 필요한 것:",
  nl: "Ontbreekt nog:",
  pl: "Jeszcze brakuje:",
  pt: "Ainda falta:",
  ru: "Ещё не хватает:",
  tr: "Hâlâ eksik:",
  zh: "还缺少：",
};

/** Typing in a step asks again only when the typing has stopped. */
const ASK_AFTER_MS = 500;

/**
 * C0b point 9: where work is set up, one line names what its steps need and do not have ("Slack"),
 * each with its button. Nothing missing, no line. Shown before a save, so a run does not fail at
 * night for an app nobody connected.
 */
export default function WorkNeeds(props: {
  steps: WorkStep[];
  /** The last missing thing was connected: a failed run can be offered again. */
  onReady?: () => void;
}) {
  const [needs, setNeeds] = createSignal<Array<{ id: string; found: Suggestion }>>([]);
  const [busy, setBusy] = createSignal<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let turn = 0;
  const steps = () => props.steps.filter((step) => step.text.trim());
  async function ask(): Promise<number> {
    const mine = ++turn;
    const list = steps();
    const found =
      list.length === 0
        ? []
        : await window.sahkarmi.suggest
            ?.forSteps?.({ steps: list, language: language() })
            .catch(() => []);
    if (mine === turn) setNeeds(found ?? []);
    return found?.length ?? 0;
  }
  createEffect(
    on(
      () => JSON.stringify(steps()),
      () => {
        clearTimeout(timer);
        if (featureOn("app-suggestions")) timer = setTimeout(() => void ask(), ASK_AFTER_MS);
      },
    ),
  );
  onCleanup(() => {
    turn += 1;
    clearTimeout(timer);
  });
  /** One entry for each thing, even when several steps need it. */
  const things = () => [
    ...new Map(needs().map((need) => [`${need.found.kind}:${need.found.id}`, need])).values(),
  ];
  const words = () => WORDS[language()] ?? WORDS.en;
  async function act(need: { id: string; found: Suggestion }) {
    const botId = steps().find((step) => step.id === need.id)?.botId ?? "";
    setBusy(need.found.id);
    const done = await actOnSuggestion(need.found, botId).catch(() => undefined);
    setBusy(null);
    if (done && (await ask()) === 0) props.onReady?.();
  }
  return (
    <Show when={things().length > 0}>
      <div class="suggestion-chip work-needs" role="status">
        <span>{MISSING[language()] ?? MISSING.en}</span>
        <For each={things()}>
          {(need) => (
            <span class="work-need">
              <strong>{need.found.name}</strong>
              <button
                type="button"
                class="link-button"
                disabled={busy() === need.found.id}
                aria-label={`${need.found.name}: ${label(need.found, words())}`}
                onClick={() => void act(need)}
              >
                {label(need.found, words())}
              </button>
            </span>
          )}
        </For>
      </div>
    </Show>
  );
}

function label(found: Suggestion, words: (typeof WORDS)["en"]): string {
  if (found.kind === "allow") return words.letUse;
  return found.kind === "app" || found.kind === "api" ? words.connect : words.add;
}
