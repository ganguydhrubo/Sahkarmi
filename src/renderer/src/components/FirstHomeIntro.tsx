import { createSignal, onCleanup, onMount, Show } from "solid-js";
import { t } from "../i18n";
import { type LanguageCode, language } from "../preferences";
import "./first-home.css";

const WORDS: Record<LanguageCode, { welcome: string; tour: string }> = {
  en: { welcome: "Welcome to {name}. Your team is ready.", tour: "Show me around" },
  hi: { welcome: "{name} में स्वागत है। आपकी टीम तैयार है।", tour: "मुझे घुमाकर दिखाएँ" },
  bn: { welcome: "{name}-এ স্বাগতম। আপনার দল প্রস্তুত।", tour: "আমাকে ঘুরিয়ে দেখান" },
  ar: { welcome: "مرحبًا بك في {name}. فريقك جاهز.", tour: "أرني المكان" },
  de: { welcome: "Willkommen bei {name}. Dein Team ist bereit.", tour: "Zeig mir alles" },
  es: { welcome: "Bienvenido a {name}. Tu equipo está listo.", tour: "Muéstrame cómo funciona" },
  fr: { welcome: "Bienvenue dans {name}. Votre équipe est prête.", tour: "Faites-moi visiter" },
  he: { welcome: "ברוכים הבאים אל {name}. הצוות שלך מוכן.", tour: "הראה לי מסביב" },
  it: { welcome: "Benvenuto in {name}. La tua squadra è pronta.", tour: "Fammi fare un giro" },
  ja: { welcome: "{name}へようこそ。チームの準備ができました。", tour: "使い方を見る" },
  ko: { welcome: "{name}에 오신 것을 환영합니다. 팀이 준비됐습니다.", tour: "둘러보기" },
  nl: { welcome: "Welkom bij {name}. Je team staat klaar.", tour: "Laat me rondkijken" },
  pl: { welcome: "Witaj w {name}. Twój zespół jest gotowy.", tour: "Oprowadź mnie" },
  pt: { welcome: "Boas-vindas ao {name}. Sua equipe está pronta.", tour: "Mostre-me tudo" },
  ru: { welcome: "Добро пожаловать в {name}. Команда готова.", tour: "Показать мне всё" },
  tr: { welcome: "{name} alanına hoş geldin. Ekibin hazır.", tour: "Bana etrafı göster" },
  zh: { welcome: "欢迎来到{name}。你的团队已准备就绪。", tour: "带我看看" },
};

const TOUR_DISMISSED = "sahkarmi:first-tour-dismissed";
export default function FirstHomeIntro(props: { workspaceName: string; onStartTour: () => void }) {
  const [dismissed, setDismissed] = createSignal(false);
  onMount(() => {
    setDismissed(window.localStorage.getItem(TOUR_DISMISSED) === "1");
    const frame = document.querySelector(".app-frame");
    frame?.classList.add("first-run-home-active");
    if (Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4)
      frame?.classList.add("first-run-home-still");
    onCleanup(() => {
      frame?.classList.remove("first-run-home-active", "first-run-home-still");
    });
  });
  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(TOUR_DISMISSED, "1");
    } catch {
      /* Optional offer. */
    }
  };
  return (
    <div class="first-home-intro" dir={language() === "ar" || language() === "he" ? "rtl" : "ltr"}>
      <p>{WORDS[language()].welcome.replace("{name}", props.workspaceName)}</p>
      <Show when={!dismissed()}>
        <div class="first-home-tour">
          <button type="button" onClick={props.onStartTour}>
            {WORDS[language()].tour}
          </button>
          <button type="button" onClick={dismiss}>
            {t("welcomeNotNow")}
          </button>
        </div>
      </Show>
    </div>
  );
}
