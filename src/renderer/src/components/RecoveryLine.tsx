import { createSignal, onMount, Show } from "solid-js";
import type { Recovery } from "../../../shared/proof";
import { t } from "../i18n";
import { type LanguageCode, language } from "../preferences";

/** Went on by itself, waits for the owner. {names} are coworkers. */
export const RECOVERY_WORDS: Record<LanguageCode, readonly [string, string]> = {
  en: ["Cut-off work went on: {names}.", "Needs you: {names}."],
  hi: ["रुका हुआ काम आगे बढ़ा: {names}।", "आपकी ज़रूरत है: {names}।"],
  bn: ["থেমে যাওয়া কাজ আবার চলেছে: {names}।", "আপনাকে দরকার: {names}।"],
  ar: ["استؤنف العمل المتوقف: {names}.", "بحاجة إليك: {names}."],
  de: ["Unterbrochene Arbeit lief weiter: {names}.", "Wartet auf Sie: {names}."],
  es: ["El trabajo cortado siguió: {names}.", "Le necesita: {names}."],
  fr: ["Le travail interrompu a repris : {names}.", "A besoin de vous : {names}."],
  he: ["העבודה שנקטעה המשיכה: {names}.", "צריכים אותך: {names}."],
  it: ["Il lavoro interrotto è ripreso: {names}.", "Serve il suo intervento: {names}."],
  ja: ["中断した仕事を再開しました：{names}。", "あなたの返事が必要です：{names}。"],
  ko: ["중단된 작업이 이어졌습니다: {names}.", "확인이 필요합니다: {names}."],
  nl: ["Onderbroken werk ging verder: {names}.", "Heeft u nodig: {names}."],
  pl: ["Przerwana praca ruszyła dalej: {names}.", "Czeka na Ciebie: {names}."],
  pt: ["O trabalho interrompido continuou: {names}.", "Precisa de você: {names}."],
  ru: ["Прерванная работа продолжилась: {names}.", "Ждёт вас: {names}."],
  tr: ["Yarım kalan iş devam etti: {names}.", "Sizi bekliyor: {names}."],
  zh: ["中断的工作已继续：{names}。", "需要您处理：{names}。"],
};

/** Closed once, it stays away until the next start of the app. */
let closed = false;

/** One small line after a start: what went on by itself, and who waits for the owner (F13). */
export default function RecoveryLine(props: {
  nameOf: (botId: string) => string | undefined;
  onOpen?: (botId: string) => void;
}) {
  const [found, setFound] = createSignal<Recovery | null>(null);
  const [hidden, setHidden] = createSignal(closed);
  onMount(() => {
    if (closed) return;
    void window.sahkarmi?.proof
      ?.recovery?.()
      .then(setFound)
      .catch(() => undefined);
  });
  const line = (which: 0 | 1, ids: string[] | undefined) => {
    const names = (ids ?? []).map(props.nameOf).filter((name) => name !== undefined);
    if (names.length === 0) return "";
    const shown = names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : "");
    return (RECOVERY_WORDS[language()] ?? RECOVERY_WORDS.en)[which].replace("{names}", () => shown);
  };
  const wentOn = () => line(0, found()?.carriedOn);
  const waits = () => line(1, found()?.needsYou);
  const first = () => found()?.needsYou.find((id) => props.nameOf(id) !== undefined);
  return (
    <Show when={!hidden() && (wentOn() || waits())}>
      <p class="milestone-line" role="status">
        <span>
          {wentOn()}{" "}
          <Show when={waits()}>
            <button
              type="button"
              class="link-button"
              onClick={() => {
                const id = first();
                if (id) props.onOpen?.(id);
              }}
            >
              {waits()}
            </button>
          </Show>
        </span>
        <button
          type="button"
          class="heads-up-hide"
          aria-label={t("milestoneClose")}
          onClick={() => {
            closed = true;
            setHidden(true);
          }}
        >
          ×
        </button>
      </p>
    </Show>
  );
}
