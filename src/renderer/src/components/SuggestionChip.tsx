import { createSignal, onMount, Show, untrack } from "solid-js";
import type { Suggestion } from "../../../backend/suggest/matcher";
import { type LanguageCode, language } from "../preferences";
import { noteSuggestion } from "../suggestion-memory";
import "./suggestion.css";

/**
 * C0b: one small chip under the message the person just sent: the app, tool, skill pack, web API
 * or ready coworker that would help, with one button. Not a nag: "Not now" hides it for 30 days
 * (stored on this PC), and only one chip shows at a time.
 */
type Words = {
  site: string;
  allow: string;
  letUse: string;
  "new-api": string;
  "new-mcp": string;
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

export const WORDS: Record<LanguageCode, Words> = {
  en: {
    site: "{coworker} opened {name} in the browser. Connecting it is faster and more reliable.",
    allow: "This coworker cannot use your {name} yet.",
    letUse: "Let it use this",
    "new-api": "Add the {name} API: paste the link to its documentation.",
    "new-mcp": "Add {name}: paste its address or its start command.",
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
    site: "{coworker} ने {name} ब्राउज़र में खोला। इसे जोड़ना ज़्यादा तेज़ और भरोसेमंद है।",
    allow: "यह सहकर्मी अभी आपका {name} इस्तेमाल नहीं कर सकता।",
    letUse: "इस्तेमाल करने दें",
    "new-api": "{name} API जोड़ें: उसके दस्तावेज़ का लिंक पेस्ट करें।",
    "new-mcp": "{name} जोड़ें: उसका पता या शुरू करने का कमांड पेस्ट करें।",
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
    site: "{coworker} ব্রাউজারে {name} খুলেছিল। যুক্ত করলে কাজ দ্রুত আর নির্ভুল হয়।",
    allow: "এই সহকর্মী এখনো আপনার {name} ব্যবহার করতে পারে না।",
    letUse: "ব্যবহার করতে দিন",
    "new-api": "{name} API যোগ করুন: তার ডকুমেন্টেশনের লিংক দিন।",
    "new-mcp": "{name} যোগ করুন: তার ঠিকানা বা চালু করার কমান্ড দিন।",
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
    site: "فتح {coworker} {name} في المتصفح. ربطه أسرع وأوثق.",
    allow: "هذا الزميل لا يستطيع استخدام {name} الخاص بك بعد.",
    letUse: "اسمح له",
    "new-api": "أضف واجهة {name}: الصق رابط توثيقها.",
    "new-mcp": "أضف {name}: الصق عنوانه أو أمر تشغيله.",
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
    site: "{coworker} hat {name} im Browser geöffnet. Verbunden geht es schneller und sicherer.",
    allow: "Dieser Kollege darf dein {name} noch nicht nutzen.",
    letUse: "Nutzen lassen",
    "new-api": "{name}-API hinzufügen: Link zur Dokumentation einfügen.",
    "new-mcp": "{name} hinzufügen: Adresse oder Startbefehl einfügen.",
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
    site: "{coworker} abrió {name} en el navegador. Conectarlo es más rápido y fiable.",
    allow: "Este compañero aún no puede usar tu {name}.",
    letUse: "Permitirlo",
    "new-api": "Añade la API {name}: pega el enlace a su documentación.",
    "new-mcp": "Añade {name}: pega su dirección o su comando de inicio.",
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
    site: "{coworker} a ouvert {name} dans le navigateur. Le connecter est plus rapide et plus fiable.",
    allow: "Ce collègue ne peut pas encore utiliser votre {name}.",
    letUse: "L'autoriser",
    "new-api": "Ajoutez l'API {name} : collez le lien de sa documentation.",
    "new-mcp": "Ajoutez {name} : collez son adresse ou sa commande de démarrage.",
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
    site: "{coworker} פתח את {name} בדפדפן. חיבור מהיר ואמין יותר.",
    allow: "העמית הזה עדיין לא יכול להשתמש ב-{name} שלך.",
    letUse: "לאפשר",
    "new-api": "הוסף את ה-API של {name}: הדבק קישור לתיעוד.",
    "new-mcp": "הוסף את {name}: הדבק כתובת או פקודת הפעלה.",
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
    site: "{coworker} ha aperto {name} nel browser. Collegarlo è più veloce e affidabile.",
    allow: "Questo collega non può ancora usare il tuo {name}.",
    letUse: "Consenti",
    "new-api": "Aggiungi l'API {name}: incolla il link alla documentazione.",
    "new-mcp": "Aggiungi {name}: incolla l'indirizzo o il comando di avvio.",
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
    site: "{coworker} は {name} をブラウザで開きました。接続すると速くて確実です。",
    allow: "この同僚はまだ {name} を使えません。",
    letUse: "使えるようにする",
    "new-api": "{name} API を追加: ドキュメントのリンクを貼り付けてください。",
    "new-mcp": "{name} を追加: アドレスか起動コマンドを貼り付けてください。",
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
    site: "{coworker}이(가) 브라우저에서 {name}을(를) 열었습니다. 연결하면 더 빠르고 안정적입니다.",
    allow: "이 동료는 아직 {name}을(를) 사용할 수 없습니다.",
    letUse: "사용 허용",
    "new-api": "{name} API 추가: 문서 링크를 붙여 넣으세요.",
    "new-mcp": "{name} 추가: 주소나 시작 명령을 붙여 넣으세요.",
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
    site: "{coworker} opende {name} in de browser. Koppelen is sneller en betrouwbaarder.",
    allow: "Deze collega mag je {name} nog niet gebruiken.",
    letUse: "Toestaan",
    "new-api": "Voeg de {name}-API toe: plak de link naar de documentatie.",
    "new-mcp": "Voeg {name} toe: plak het adres of het startcommando.",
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
    site: "{coworker} otworzył(a) {name} w przeglądarce. Połączenie jest szybsze i pewniejsze.",
    allow: "Ten współpracownik nie może jeszcze używać {name}.",
    letUse: "Pozwól",
    "new-api": "Dodaj API {name}: wklej link do dokumentacji.",
    "new-mcp": "Dodaj {name}: wklej adres lub polecenie startowe.",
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
    site: "{coworker} abriu {name} no navegador. Conectar é mais rápido e confiável.",
    allow: "Este colega ainda não pode usar o seu {name}.",
    letUse: "Permitir",
    "new-api": "Adicione a API {name}: cole o link da documentação.",
    "new-mcp": "Adicione {name}: cole o endereço ou o comando de início.",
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
    site: "{coworker}: {name} открыт в браузере. Подключить его быстрее и надёжнее.",
    allow: "Этот коллега пока не может использовать ваш {name}.",
    letUse: "Разрешить",
    "new-api": "Добавьте API {name}: вставьте ссылку на документацию.",
    "new-mcp": "Добавьте {name}: вставьте адрес или команду запуска.",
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
    site: "{coworker}, {name} uygulamasını tarayıcıda açtı. Bağlamak daha hızlı ve güvenilir.",
    allow: "Bu iş arkadaşı {name} öğenizi henüz kullanamıyor.",
    letUse: "İzin ver",
    "new-api": "{name} API'sini ekleyin: belge bağlantısını yapıştırın.",
    "new-mcp": "{name} ekleyin: adresini veya başlatma komutunu yapıştırın.",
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
    site: "{coworker} 在浏览器中打开了 {name}。连接后更快更可靠。",
    allow: "这位同事还不能使用你的 {name}。",
    letUse: "允许使用",
    "new-api": "添加 {name} API：粘贴其文档链接。",
    "new-mcp": "添加 {name}：粘贴其地址或启动命令。",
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

export default function SuggestionChip(props: {
  suggestion: Suggestion;
  /** Opens the normal, safe flow for it (sign-in page, guided install, key card, Marketplace).
   * True when it is done and works: the task then goes on by itself. */
  onAct: (suggestion: Suggestion) => Promise<boolean | undefined>;
  /** The name of the coworker, for "Riya opened Google Sheets in the browser". */
  coworker?: string;
  /** It was connected while another chat was open: only "carry on" is left to press. */
  ready?: boolean;
  /** Tells the coworker it is connected, so the same task carries on without retyping. */
  onCarryOn: (text: string) => void;
  onClose: () => void;
}) {
  const words = () => WORDS[language()] ?? WORDS.en;
  const [acted, setActed] = createSignal(untrack(() => props.ready) === true);
  const fill = (text: string) =>
    text
      .replace("{coworker}", props.coworker ?? "")
      .replace("{name}", props.suggestion.name)
      .trim();
  onMount(() => noteSuggestion(props.suggestion, "shown"));
  return (
    <div class="suggestion-chip" role="status">
      <span>
        {fill(
          props.suggestion.why === "site" && props.coworker
            ? words().site
            : words()[props.suggestion.kind],
        )}
        <Show when={props.suggestion.needsKey}> {words().needsKey}</Show>
        {/* The page the coworker found, so the owner sees where it leads before the click. */}
        <Show when={props.suggestion.link}>
          {(link) => (
            <>
              {" "}
              <bdi title={link()}>{new URL(link()).host}</bdi>
            </>
          )}
        </Show>
      </span>
      <Show
        when={acted()}
        fallback={
          <button
            type="button"
            class="button-secondary"
            onClick={() => {
              setActed(true);
              noteSuggestion(props.suggestion, "taken");
              const text = fill(words().carryOnMessage);
              const carryOn = props.onCarryOn;
              void props.onAct(props.suggestion).then(
                (done) => done === true && carryOn(text),
                () => setActed(false),
              );
            }}
          >
            {props.suggestion.kind === "allow"
              ? words().letUse
              : props.suggestion.kind === "app" || props.suggestion.kind === "api"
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
          }}
        >
          {words().carryOn}
        </button>
      </Show>
      <button
        type="button"
        class="link-button"
        onClick={() => {
          noteSuggestion(props.suggestion, "closed");
          props.onClose();
        }}
      >
        {words().notNow}
      </button>
    </div>
  );
}
