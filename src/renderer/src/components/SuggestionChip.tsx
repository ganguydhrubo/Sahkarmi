import { createSignal, Show } from "solid-js";
import type { Suggestion } from "../../../backend/suggest/matcher";
import { type LanguageCode, language } from "../preferences";

/**
 * C0b: one small chip under the message the person just sent: the app, tool, skill pack, web API
 * or ready coworker that would help, with one button. Not a nag: "Not now" hides it for 30 days
 * (stored on this PC), and only one chip shows at a time.
 */
type Words = {
  app: string;
  coworker: string;
  mcp: string;
  pack: string;
  api: string;
  needsKey: string;
  connect: string;
  add: string;
  notNow: string;
  carryOn: string;
  carryOnMessage: string;
};

const WORDS: Record<LanguageCode, Words> = {
  en: {
    app: "Connect {name} so this coworker can do this directly.",
    coworker: "{name} is a ready coworker for this kind of work.",
    mcp: "The {name} tool can do this.",
    pack: "The {name} skill pack helps with this.",
    api: "{name} can answer this.",
    needsKey: "Needs your own key.",
    connect: "Connect",
    add: "Add",
    notNow: "Not now",
    carryOn: "Done, carry on",
    carryOnMessage: "{name} is connected now. Please carry on with the same task.",
  },
  hi: {
    app: "{name} जोड़ें ताकि यह सहकर्मी सीधे यह काम कर सके।",
    coworker: "{name} इस तरह के काम के लिए तैयार सहकर्मी है।",
    mcp: "{name} टूल यह कर सकता है।",
    pack: "{name} स्किल पैक इसमें मदद करता है।",
    api: "{name} इसका जवाब दे सकता है।",
    needsKey: "आपकी अपनी key चाहिए।",
    connect: "जोड़ें",
    add: "जोड़ें",
    notNow: "अभी नहीं",
    carryOn: "हो गया, आगे बढ़ें",
    carryOnMessage: "{name} अब जुड़ गया है। कृपया वही काम आगे बढ़ाएँ।",
  },
  bn: {
    app: "{name} যুক্ত করুন, তাহলে এই সহকর্মী কাজটা সরাসরি করতে পারবে।",
    coworker: "{name} এই ধরনের কাজের জন্য তৈরি সহকর্মী।",
    mcp: "{name} টুল এটা করতে পারে।",
    pack: "{name} স্কিল প্যাক এতে সাহায্য করে।",
    api: "{name} এর উত্তর দিতে পারে।",
    needsKey: "আপনার নিজের key লাগবে।",
    connect: "যুক্ত করুন",
    add: "যোগ করুন",
    notNow: "এখন নয়",
    carryOn: "হয়ে গেছে, চালিয়ে যান",
    carryOnMessage: "{name} এখন যুক্ত হয়েছে। একই কাজ চালিয়ে যান।",
  },
  ar: {
    app: "اربط {name} ليقوم هذا الزميل بالعمل مباشرة.",
    coworker: "{name} زميل جاهز لهذا النوع من العمل.",
    mcp: "أداة {name} يمكنها فعل ذلك.",
    pack: "حزمة المهارات {name} تساعد في هذا.",
    api: "{name} يمكنه الإجابة عن هذا.",
    needsKey: "يحتاج إلى مفتاحك الخاص.",
    connect: "اربط",
    add: "أضف",
    notNow: "ليس الآن",
    carryOn: "تم، تابع",
    carryOnMessage: "تم ربط {name}. تابع المهمة نفسها من فضلك.",
  },
  de: {
    app: "Verbinde {name}, damit dieser Kollege das direkt erledigen kann.",
    coworker: "{name} ist ein fertiger Kollege für diese Art von Arbeit.",
    mcp: "Das Werkzeug {name} kann das.",
    pack: "Das Skill-Paket {name} hilft dabei.",
    api: "{name} kann das beantworten.",
    needsKey: "Braucht deinen eigenen Schlüssel.",
    connect: "Verbinden",
    add: "Hinzufügen",
    notNow: "Nicht jetzt",
    carryOn: "Fertig, weiter",
    carryOnMessage: "{name} ist jetzt verbunden. Bitte mach mit derselben Aufgabe weiter.",
  },
  es: {
    app: "Conecta {name} para que este compañero lo haga directamente.",
    coworker: "{name} es un compañero listo para este tipo de trabajo.",
    mcp: "La herramienta {name} puede hacerlo.",
    pack: "El paquete de habilidades {name} ayuda con esto.",
    api: "{name} puede responder esto.",
    needsKey: "Necesita tu propia clave.",
    connect: "Conectar",
    add: "Añadir",
    notNow: "Ahora no",
    carryOn: "Listo, sigue",
    carryOnMessage: "{name} ya está conectado. Sigue con la misma tarea, por favor.",
  },
  fr: {
    app: "Connectez {name} pour que ce collègue le fasse directement.",
    coworker: "{name} est un collègue prêt pour ce genre de travail.",
    mcp: "L'outil {name} peut le faire.",
    pack: "Le pack de compétences {name} aide pour cela.",
    api: "{name} peut répondre à cela.",
    needsKey: "Demande votre propre clé.",
    connect: "Connecter",
    add: "Ajouter",
    notNow: "Pas maintenant",
    carryOn: "C'est fait, continuer",
    carryOnMessage: "{name} est connecté. Continuez la même tâche, s'il vous plaît.",
  },
  he: {
    app: "חבר את {name} כדי שהעמית יוכל לעשות זאת ישירות.",
    coworker: "{name} הוא עמית מוכן לסוג העבודה הזה.",
    mcp: "הכלי {name} יכול לעשות זאת.",
    pack: "חבילת הכישורים {name} עוזרת בזה.",
    api: "{name} יכול לענות על זה.",
    needsKey: "דורש מפתח משלך.",
    connect: "חבר",
    add: "הוסף",
    notNow: "לא עכשיו",
    carryOn: "בוצע, המשך",
    carryOnMessage: "{name} מחובר עכשיו. המשך באותה משימה בבקשה.",
  },
  it: {
    app: "Collega {name} così questo collega può farlo direttamente.",
    coworker: "{name} è un collega pronto per questo tipo di lavoro.",
    mcp: "Lo strumento {name} può farlo.",
    pack: "Il pacchetto di competenze {name} aiuta in questo.",
    api: "{name} può rispondere a questo.",
    needsKey: "Serve una tua chiave.",
    connect: "Collega",
    add: "Aggiungi",
    notNow: "Non ora",
    carryOn: "Fatto, continua",
    carryOnMessage: "{name} ora è collegato. Continua con lo stesso compito, per favore.",
  },
  ja: {
    app: "{name} を接続すると、この同僚が直接できます。",
    coworker: "{name} はこの種の仕事向けの同僚です。",
    mcp: "{name} ツールでできます。",
    pack: "{name} スキルパックが役立ちます。",
    api: "{name} で答えられます。",
    needsKey: "ご自分のキーが必要です。",
    connect: "接続",
    add: "追加",
    notNow: "今はしない",
    carryOn: "完了、続ける",
    carryOnMessage: "{name} を接続しました。同じ作業を続けてください。",
  },
  ko: {
    app: "{name}을(를) 연결하면 이 동료가 직접 할 수 있습니다.",
    coworker: "{name}은(는) 이런 일에 맞는 동료입니다.",
    mcp: "{name} 도구로 할 수 있습니다.",
    pack: "{name} 스킬 팩이 도움이 됩니다.",
    api: "{name}이(가) 답할 수 있습니다.",
    needsKey: "본인의 키가 필요합니다.",
    connect: "연결",
    add: "추가",
    notNow: "나중에",
    carryOn: "완료, 계속",
    carryOnMessage: "{name}이(가) 연결되었습니다. 같은 작업을 계속해 주세요.",
  },
  nl: {
    app: "Koppel {name} zodat deze collega dit direct kan doen.",
    coworker: "{name} is een kant-en-klare collega voor dit soort werk.",
    mcp: "De tool {name} kan dit.",
    pack: "Het skillpakket {name} helpt hierbij.",
    api: "{name} kan hierop antwoorden.",
    needsKey: "Heeft je eigen sleutel nodig.",
    connect: "Koppelen",
    add: "Toevoegen",
    notNow: "Niet nu",
    carryOn: "Klaar, ga door",
    carryOnMessage: "{name} is nu gekoppeld. Ga verder met dezelfde taak.",
  },
  pl: {
    app: "Połącz {name}, aby ten współpracownik zrobił to bezpośrednio.",
    coworker: "{name} to gotowy współpracownik do takiej pracy.",
    mcp: "Narzędzie {name} może to zrobić.",
    pack: "Pakiet umiejętności {name} w tym pomaga.",
    api: "{name} może na to odpowiedzieć.",
    needsKey: "Wymaga Twojego klucza.",
    connect: "Połącz",
    add: "Dodaj",
    notNow: "Nie teraz",
    carryOn: "Gotowe, dalej",
    carryOnMessage: "{name} jest już połączony. Kontynuuj to samo zadanie.",
  },
  pt: {
    app: "Conecte {name} para que este colega faça isso diretamente.",
    coworker: "{name} é um colega pronto para esse tipo de trabalho.",
    mcp: "A ferramenta {name} pode fazer isso.",
    pack: "O pacote de habilidades {name} ajuda nisso.",
    api: "{name} pode responder isso.",
    needsKey: "Precisa da sua própria chave.",
    connect: "Conectar",
    add: "Adicionar",
    notNow: "Agora não",
    carryOn: "Pronto, continue",
    carryOnMessage: "{name} está conectado. Continue a mesma tarefa, por favor.",
  },
  ru: {
    app: "Подключите {name}, чтобы этот коллега сделал это напрямую.",
    coworker: "{name} — готовый коллега для такой работы.",
    mcp: "Инструмент {name} может это сделать.",
    pack: "Пакет навыков {name} помогает в этом.",
    api: "{name} может на это ответить.",
    needsKey: "Нужен ваш собственный ключ.",
    connect: "Подключить",
    add: "Добавить",
    notNow: "Не сейчас",
    carryOn: "Готово, дальше",
    carryOnMessage: "{name} подключён. Продолжайте ту же задачу.",
  },
  tr: {
    app: "{name} bağlayın, bu iş arkadaşı bunu doğrudan yapabilsin.",
    coworker: "{name} bu tür işler için hazır bir iş arkadaşı.",
    mcp: "{name} aracı bunu yapabilir.",
    pack: "{name} beceri paketi bunda yardımcı olur.",
    api: "{name} bunu yanıtlayabilir.",
    needsKey: "Kendi anahtarınız gerekir.",
    connect: "Bağla",
    add: "Ekle",
    notNow: "Şimdi değil",
    carryOn: "Tamam, devam et",
    carryOnMessage: "{name} artık bağlı. Lütfen aynı göreve devam et.",
  },
  zh: {
    app: "连接 {name}，这位同事就能直接完成。",
    coworker: "{name} 是适合这类工作的现成同事。",
    mcp: "{name} 工具可以做到。",
    pack: "{name} 技能包对此有帮助。",
    api: "{name} 可以回答这个。",
    needsKey: "需要你自己的密钥。",
    connect: "连接",
    add: "添加",
    notNow: "以后再说",
    carryOn: "完成，继续",
    carryOnMessage: "{name} 已连接。请继续同一任务。",
  },
};

const MUTE_KEY = "sahkarmi:suggest-muted";
const MUTE_MS = 30 * 24 * 60 * 60 * 1000;

/** Ids put off with "Not now" in the last 30 days. */
export function mutedSuggestions(now = Date.now()): string[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(MUTE_KEY) ?? "{}") as Record<
      string,
      number
    >;
    return Object.entries(stored)
      .filter(([, at]) => typeof at === "number" && now - at < MUTE_MS)
      .map(([id]) => id);
  } catch {
    return [];
  }
}

function mute(id: string): void {
  try {
    const stored = JSON.parse(window.localStorage.getItem(MUTE_KEY) ?? "{}") as Record<
      string,
      number
    >;
    stored[id] = Date.now();
    window.localStorage.setItem(MUTE_KEY, JSON.stringify(stored));
  } catch {
    // Without storage it may show again next time.
  }
}

export default function SuggestionChip(props: {
  suggestion: Suggestion;
  /** Opens the normal, safe flow for it (sign-in page, guided install, key card, Marketplace). */
  onAct: (suggestion: Suggestion) => Promise<void>;
  /** Tells the coworker it is connected, so the same task carries on without retyping. */
  onCarryOn: (text: string) => void;
  onClose: () => void;
}) {
  const words = () => WORDS[language()] ?? WORDS.en;
  const [acted, setActed] = createSignal(false);
  const fill = (text: string) => text.replace("{name}", props.suggestion.name);
  return (
    <div class="suggestion-chip" role="status">
      <span>
        {fill(words()[props.suggestion.kind])}
        <Show when={props.suggestion.needsKey}> {words().needsKey}</Show>
      </span>
      <Show
        when={acted()}
        fallback={
          <button
            type="button"
            class="button-secondary"
            onClick={() => {
              setActed(true);
              void props.onAct(props.suggestion);
            }}
          >
            {props.suggestion.kind === "app" || props.suggestion.kind === "api"
              ? words().connect
              : words().add}
          </button>
        }
      >
        <button
          type="button"
          class="button-secondary"
          onClick={() => {
            props.onCarryOn(fill(words().carryOnMessage));
            props.onClose();
          }}
        >
          {words().carryOn}
        </button>
      </Show>
      <button
        type="button"
        class="link-button"
        onClick={() => {
          mute(props.suggestion.id);
          props.onClose();
        }}
      >
        {words().notNow}
      </button>
    </div>
  );
}
