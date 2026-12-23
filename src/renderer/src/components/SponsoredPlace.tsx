import { createSignal, onCleanup, onMount, Show } from "solid-js";
import type { SponsorPlace, SponsorShown } from "../../../shared/sponsor";
import { type LanguageCode, language } from "../preferences";
import "./sponsored-place.css";

/** "Sponsored", the close button's name and the button when the sponsor names none. */
export const SPONSOR_WORDS: Record<LanguageCode, readonly [string, string, string]> = {
  en: ["Sponsored", "Close Sponsored", "See more"],
  hi: ["प्रायोजित", "प्रायोजित बंद करें", "और देखें"],
  bn: ["স্পনসর করা", "স্পনসর করা অংশ বন্ধ করুন", "আরও দেখুন"],
  ar: ["إعلان مموَّل", "إغلاق الإعلان المموَّل", "عرض المزيد"],
  de: ["Gesponsert", "Gesponsertes schließen", "Mehr ansehen"],
  es: ["Patrocinado", "Cerrar patrocinado", "Ver más"],
  fr: ["Sponsorisé", "Fermer le contenu sponsorisé", "En voir plus"],
  he: ["ממומן", "סגירת התוכן הממומן", "לפרטים נוספים"],
  it: ["Sponsorizzato", "Chiudi il contenuto sponsorizzato", "Scopri di più"],
  ja: ["スポンサー", "スポンサー表示を閉じる", "詳しく見る"],
  ko: ["스폰서", "스폰서 표시 닫기", "더 보기"],
  nl: ["Gesponsord", "Gesponsorde regel sluiten", "Meer zien"],
  pl: ["Sponsorowane", "Zamknij treść sponsorowaną", "Zobacz więcej"],
  pt: ["Patrocinado", "Fechar patrocinado", "Ver mais"],
  ru: ["Реклама", "Закрыть рекламу", "Подробнее"],
  tr: ["Sponsorlu", "Sponsorlu içeriği kapat", "Daha fazla"],
  zh: ["赞助内容", "关闭赞助内容", "查看更多"],
};

/** Never more than one on the screen, whatever opens over what. */
const [taken, setTaken] = createSignal<symbol | null>(null);

/** One quiet sponsored line. Without a signed list from our own site it is not there at all. */
export function SponsoredPlace(props: { place: SponsorPlace }) {
  const me = Symbol(props.place);
  const [shown, setShown] = createSignal<SponsorShown | null>(null);
  const words = () => SPONSOR_WORDS[language()] ?? SPONSOR_WORDS.en;
  let midnight: ReturnType<typeof setTimeout> | undefined;
  let gone = false;
  const note = (what: "shown" | "clicked" | "closed") => {
    const one = shown();
    if (one) void window.sahkarmi.sponsor?.note(what, props.place, one.id).catch(() => undefined);
  };
  const ask = async () => {
    const one = await window.sahkarmi?.sponsor?.show(props.place).catch(() => null);
    if (gone) return;
    if (one && (taken() === null || taken() === me)) {
      setTaken(me);
      setShown(one);
    } else setShown(null);
    // The next sponsor's turn starts at the person's own midnight.
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
    midnight = setTimeout(() => void ask(), next.getTime() - now.getTime());
  };
  onMount(() => void ask());
  onCleanup(() => {
    gone = true;
    clearTimeout(midnight);
    if (taken() === me) setTaken(null);
  });

  /** Seen: at least half of it on screen for one second. */
  function watch(element: HTMLElement) {
    if (typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if ((entry?.intersectionRatio ?? 0) < 0.5) return;
        timer = setTimeout(() => {
          if (document.visibilityState !== "visible") return;
          observer.disconnect();
          note("shown");
        }, 1_000);
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(element);
    onCleanup(() => {
      clearTimeout(timer);
      observer.disconnect();
    });
  }

  return (
    <Show when={shown()} keyed>
      {(one) => (
        <aside class="sponsored-place" aria-label={words()[0]} ref={watch}>
          <Show when={one.picture}>
            {(picture) => <img src={picture()} alt="" width="32" height="32" />}
          </Show>
          <p>
            <small>{words()[0]}</small>
            <span title={one.text}>{one.text}</span>
          </p>
          <button type="button" class="sponsored-open" onClick={() => note("clicked")}>
            {one.button ?? words()[2]}
          </button>
          <button
            type="button"
            class="sponsored-close"
            aria-label={words()[1]}
            onClick={() => {
              note("closed");
              setShown(null);
              if (taken() === me) setTaken(null);
            }}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M1 1l10 10M11 1L1 11" />
            </svg>
          </button>
        </aside>
      )}
    </Show>
  );
}
