import { createSignal, For, Show } from "solid-js";
import type { AgentTemplate } from "../../../shared/agent-catalog/types";
import { type LanguageCode, language } from "../preferences";
import "./first-home.css";

/**
 * C1, a team in 60 seconds, on a new person's Home: one line about their work, three coworkers
 * suggested on this PC (no sign-in, no AI), created with one click; the first one then starts a
 * small real job on the free AI. Loaded only for a new person, so its words live here.
 */
const WORDS: Record<
  LanguageCode,
  {
    ask: string;
    example: string;
    suggest: string;
    create: string;
    notNow: string;
    firstJob: string;
  }
> = {
  en: {
    ask: "Tell me your work in one line",
    example: "For example: I run a clothes shop and sell on Instagram",
    suggest: "Suggest my team",
    create: "Create these 3 coworkers",
    notNow: "Not now",
    firstJob: "Here is my work: {line}. In five short points, what can you do for me today?",
  },
  hi: {
    ask: "अपना काम एक लाइन में बताइए",
    example: "जैसे: मेरी कपड़ों की दुकान है और मैं Instagram पर बेचता हूँ",
    suggest: "मेरी टीम सुझाएँ",
    create: "ये 3 सहकर्मी बनाएँ",
    notNow: "अभी नहीं",
    firstJob: "मेरा काम: {line}। पाँच छोटे बिंदुओं में बताइए, आज आप मेरे लिए क्या कर सकते हैं?",
  },
  bn: {
    ask: "আপনার কাজ এক লাইনে বলুন",
    example: "যেমন: আমার জামাকাপড়ের দোকান আছে, Instagram-এ বিক্রি করি",
    suggest: "আমার টিম সাজিয়ে দিন",
    create: "এই ৩ জন সহকর্মী বানান",
    notNow: "এখন নয়",
    firstJob: "আমার কাজ: {line}। পাঁচটা ছোট পয়েন্টে বলুন, আজ আপনি আমার জন্য কী করতে পারেন?",
  },
  ar: {
    ask: "أخبرني بعملك في سطر واحد",
    example: "مثال: لدي متجر ملابس وأبيع على Instagram",
    suggest: "اقترح فريقي",
    create: "أنشئ هؤلاء الزملاء الثلاثة",
    notNow: "ليس الآن",
    firstJob: "هذا عملي: {line}. في خمس نقاط قصيرة، ماذا يمكنك أن تفعل لي اليوم؟",
  },
  de: {
    ask: "Beschreib deine Arbeit in einem Satz",
    example: "Zum Beispiel: Ich habe einen Kleiderladen und verkaufe auf Instagram",
    suggest: "Mein Team vorschlagen",
    create: "Diese 3 Kollegen anlegen",
    notNow: "Nicht jetzt",
    firstJob:
      "Das ist meine Arbeit: {line}. Was kannst du heute für mich tun? In fünf kurzen Punkten.",
  },
  es: {
    ask: "Cuéntame tu trabajo en una línea",
    example: "Por ejemplo: tengo una tienda de ropa y vendo en Instagram",
    suggest: "Sugerir mi equipo",
    create: "Crear estos 3 compañeros",
    notNow: "Ahora no",
    firstJob: "Este es mi trabajo: {line}. En cinco puntos breves, ¿qué puedes hacer hoy por mí?",
  },
  fr: {
    ask: "Décrivez votre travail en une ligne",
    example: "Par exemple : j'ai une boutique de vêtements et je vends sur Instagram",
    suggest: "Proposer mon équipe",
    create: "Créer ces 3 collègues",
    notNow: "Pas maintenant",
    firstJob:
      "Voici mon travail : {line}. En cinq points courts, que pouvez-vous faire pour moi aujourd'hui ?",
  },
  he: {
    ask: "ספר לי על העבודה שלך בשורה אחת",
    example: "לדוגמה: יש לי חנות בגדים ואני מוכר ב-Instagram",
    suggest: "הצע לי צוות",
    create: "צור את 3 העמיתים האלה",
    notNow: "לא עכשיו",
    firstJob: "זו העבודה שלי: {line}. בחמש נקודות קצרות, מה תוכל לעשות בשבילי היום?",
  },
  it: {
    ask: "Descrivi il tuo lavoro in una riga",
    example: "Per esempio: ho un negozio di vestiti e vendo su Instagram",
    suggest: "Suggerisci la mia squadra",
    create: "Crea questi 3 colleghi",
    notNow: "Non ora",
    firstJob: "Questo è il mio lavoro: {line}. In cinque punti brevi, cosa puoi fare per me oggi?",
  },
  ja: {
    ask: "あなたの仕事を一行で教えてください",
    example: "例：服のお店をしていて、Instagram で売っています",
    suggest: "チームを提案して",
    create: "この 3 人の同僚を作る",
    notNow: "今はしない",
    firstJob: "私の仕事：{line}。今日あなたが私のためにできることを、短く5つ教えてください。",
  },
  ko: {
    ask: "하는 일을 한 줄로 알려 주세요",
    example: "예: 옷가게를 하고 Instagram에서 팔아요",
    suggest: "내 팀 추천받기",
    create: "이 동료 3명 만들기",
    notNow: "나중에",
    firstJob:
      "제 일은 이렇습니다: {line}. 오늘 저를 위해 할 수 있는 일을 짧게 다섯 가지로 알려 주세요.",
  },
  nl: {
    ask: "Vertel je werk in één zin",
    example: "Bijvoorbeeld: ik heb een kledingwinkel en verkoop via Instagram",
    suggest: "Stel mijn team voor",
    create: "Maak deze 3 collega's",
    notNow: "Niet nu",
    firstJob: "Dit is mijn werk: {line}. Wat kun je vandaag voor me doen? In vijf korte punten.",
  },
  pl: {
    ask: "Opisz swoją pracę w jednym zdaniu",
    example: "Na przykład: mam sklep z ubraniami i sprzedaję na Instagramie",
    suggest: "Zaproponuj mój zespół",
    create: "Utwórz tych 3 współpracowników",
    notNow: "Nie teraz",
    firstJob: "Moja praca: {line}. W pięciu krótkich punktach: co możesz dziś dla mnie zrobić?",
  },
  pt: {
    ask: "Conte seu trabalho em uma linha",
    example: "Por exemplo: tenho uma loja de roupas e vendo no Instagram",
    suggest: "Sugerir minha equipe",
    create: "Criar estes 3 colegas",
    notNow: "Agora não",
    firstJob:
      "Este é o meu trabalho: {line}. Em cinco pontos curtos, o que você pode fazer por mim hoje?",
  },
  ru: {
    ask: "Опишите свою работу одной строкой",
    example: "Например: у меня магазин одежды, продаю в Instagram",
    suggest: "Предложить команду",
    create: "Создать этих 3 коллег",
    notNow: "Не сейчас",
    firstJob:
      "Моя работа: {line}. В пяти коротких пунктах: что вы можете сделать для меня сегодня?",
  },
  tr: {
    ask: "İşinizi tek satırda anlatın",
    example: "Örneğin: bir giyim mağazam var ve Instagram'da satıyorum",
    suggest: "Ekibimi öner",
    create: "Bu 3 iş arkadaşını oluştur",
    notNow: "Şimdi değil",
    firstJob: "İşim şu: {line}. Bugün benim için neler yapabilirsin? Beş kısa maddeyle.",
  },
  zh: {
    ask: "用一句话说说你的工作",
    example: "例如：我开了一家服装店，在 Instagram 上卖货",
    suggest: "推荐我的团队",
    create: "创建这 3 位同事",
    notNow: "以后再说",
    firstJob: "我的工作是：{line}。请用五个简短要点说说，你今天能为我做什么？",
  },
};

export const TEAM_LINE_DONE = "sahkarmi:team-from-line-done";

/** The first small job, in the person's language, built on their own line. */
export function firstJobText(line: string): string {
  return (WORDS[language()] ?? WORDS.en).firstJob.replace("{line}", line);
}

export default function TeamFromLine(props: {
  /** Creates the coworkers and starts the first small job; resolves when they exist. */
  onCreate: (team: AgentTemplate[], line: string) => Promise<void>;
  onDismiss: () => void;
}) {
  const words = () => WORDS[language()] ?? WORDS.en;
  const [line, setLine] = createSignal("");
  const [team, setTeam] = createSignal<AgentTemplate[]>([]);
  const [busy, setBusy] = createSignal(false);

  async function suggest(event: SubmitEvent) {
    event.preventDefault();
    if (!line().trim()) return;
    // The catalog and the matcher load only now, when a team is asked for.
    const [{ AGENT_CATALOG }, { suggestTeam }] = await Promise.all([
      import("../../../shared/agent-catalog"),
      import("../../../shared/team-suggest"),
    ]);
    setTeam(suggestTeam(line(), AGENT_CATALOG));
  }

  async function create() {
    setBusy(true);
    try {
      await props.onCreate(team(), line().trim());
    } finally {
      setBusy(false);
    }
  }

  return (
    <section class="team-from-line" aria-labelledby="team-from-line-title">
      <form onSubmit={(event) => void suggest(event)}>
        <label id="team-from-line-title" for="team-from-line-input">
          {words().ask}
        </label>
        <input
          id="team-from-line-input"
          value={line()}
          placeholder={words().example}
          onInput={(event) => setLine(event.currentTarget.value)}
        />
        <button type="submit" class="button-secondary" disabled={!line().trim()}>
          {words().suggest}
        </button>
      </form>
      <Show when={team().length > 0}>
        <ul class="team-from-line-list">
          <For each={team()}>
            {(agent) => (
              <li>
                <strong>{agent.name}</strong> · {agent.role}
              </li>
            )}
          </For>
        </ul>
        <div class="team-from-line-actions">
          <button
            type="button"
            class="button-primary"
            disabled={busy()}
            aria-busy={busy()}
            onClick={() => void create()}
          >
            {words().create}
          </button>
          <button type="button" class="link-button" onClick={() => props.onDismiss()}>
            {words().notNow}
          </button>
        </div>
      </Show>
    </section>
  );
}
