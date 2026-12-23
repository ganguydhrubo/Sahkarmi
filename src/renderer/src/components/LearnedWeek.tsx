import { createSignal, onMount, Show } from "solid-js";
import type { IntelligenceWeek } from "../../../shared/intelligence";
import { t } from "../i18n";
import { type LanguageCode, language } from "../preferences";

const KEY = "sahkarmi:learned-week-shown";
const DAY_MS = 86_400_000;

interface Words {
  week: string;
  ways: string;
  clean: string;
  minutes: string;
}

/** Plain lines with a number, so no language needs a rule for one and many. */
export const WORDS: Record<LanguageCode, Words> = {
  en: {
    week: "Learned this week",
    ways: "new ways of working: {n}",
    clean: "tasks without an old error: {n}",
    minutes: "minutes saved: {n}",
  },
  hi: {
    week: "इस हफ़्ते सीखा",
    ways: "काम के नए तरीके: {n}",
    clean: "पुरानी गलती के बिना हुए काम: {n}",
    minutes: "बचे मिनट: {n}",
  },
  bn: {
    week: "এই সপ্তাহে শেখা",
    ways: "কাজের নতুন উপায়: {n}",
    clean: "পুরোনো ভুল ছাড়া হওয়া কাজ: {n}",
    minutes: "বাঁচানো মিনিট: {n}",
  },
  ar: {
    week: "ما تعلمه هذا الأسبوع",
    ways: "طرق عمل جديدة: {n}",
    clean: "مهام بلا خطأ قديم: {n}",
    minutes: "دقائق تم توفيرها: {n}",
  },
  de: {
    week: "Diese Woche gelernt",
    ways: "neue Arbeitswege: {n}",
    clean: "Aufgaben ohne alten Fehler: {n}",
    minutes: "gesparte Minuten: {n}",
  },
  es: {
    week: "Aprendido esta semana",
    ways: "nuevas formas de trabajar: {n}",
    clean: "tareas sin un error antiguo: {n}",
    minutes: "minutos ahorrados: {n}",
  },
  fr: {
    week: "Appris cette semaine",
    ways: "nouvelles façons de travailler : {n}",
    clean: "tâches sans ancienne erreur : {n}",
    minutes: "minutes gagnées : {n}",
  },
  he: {
    week: "נלמד השבוע",
    ways: "דרכי עבודה חדשות: {n}",
    clean: "משימות בלי שגיאה ישנה: {n}",
    minutes: "דקות שנחסכו: {n}",
  },
  it: {
    week: "Imparato questa settimana",
    ways: "nuovi modi di lavorare: {n}",
    clean: "attività senza un vecchio errore: {n}",
    minutes: "minuti risparmiati: {n}",
  },
  ja: {
    week: "今週学んだこと",
    ways: "新しい進め方: {n}",
    clean: "以前のエラーなしで終えたタスク: {n}",
    minutes: "節約した分数: {n}",
  },
  ko: {
    week: "이번 주에 배운 것",
    ways: "새 작업 방법: {n}",
    clean: "예전 오류 없이 끝난 작업: {n}",
    minutes: "아낀 시간(분): {n}",
  },
  nl: {
    week: "Deze week geleerd",
    ways: "nieuwe werkwijzen: {n}",
    clean: "taken zonder oude fout: {n}",
    minutes: "bespaarde minuten: {n}",
  },
  pl: {
    week: "Czego nauczył się w tym tygodniu",
    ways: "nowe sposoby pracy: {n}",
    clean: "zadania bez dawnego błędu: {n}",
    minutes: "zaoszczędzone minuty: {n}",
  },
  pt: {
    week: "Aprendido nesta semana",
    ways: "novas formas de trabalhar: {n}",
    clean: "tarefas sem um erro antigo: {n}",
    minutes: "minutos economizados: {n}",
  },
  ru: {
    week: "Чему научился за неделю",
    ways: "новые способы работы: {n}",
    clean: "задачи без старой ошибки: {n}",
    minutes: "сэкономлено минут: {n}",
  },
  tr: {
    week: "Bu hafta öğrenilenler",
    ways: "yeni çalışma yolları: {n}",
    clean: "eski hata olmadan biten görevler: {n}",
    minutes: "kazanılan dakika: {n}",
  },
  zh: {
    week: "本周学到的",
    ways: "新的工作方法：{n}",
    clean: "没有再出旧错误的任务：{n}",
    minutes: "节省的分钟数：{n}",
  },
};

export function weekLine(week: IntelligenceWeek, lang: LanguageCode): string | null {
  const words = WORDS[lang];
  const parts = (["ways", "clean", "minutes"] as const)
    .filter((kind) => week[kind] > 0)
    .map((kind) => words[kind].replace("{n}", String(week[kind])));
  return parts.length > 0 ? `${words.week} · ${parts.join(" · ")}` : null;
}

/** Once a week, for one day: it is due on a day it was shown first, or seven days after. */
function due(now: number): boolean {
  try {
    const shown = Number(window.localStorage.getItem(KEY));
    if (shown > 0 && now - shown < 7 * DAY_MS) {
      return new Date(shown).toDateString() === new Date(now).toDateString();
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * What the app learned this week (C0d): one quiet line on Home once a week, and always at the
 * top of "What Sahkarmi has learned". Counted numbers only; nothing to say, no line.
 */
export default function LearnedWeek(props: { always?: boolean }) {
  const [week, setWeek] = createSignal<IntelligenceWeek | null>(null);
  onMount(() => {
    const now = Date.now();
    if (!props.always && !due(now)) return;
    void window.sahkarmi?.intelligence
      ?.learnedWeek?.()
      .then((found) => {
        setWeek(found);
        if (props.always || !weekLine(found, "en")) return;
        const before = Number(window.localStorage.getItem(KEY));
        if (now - before >= 7 * DAY_MS) window.localStorage.setItem(KEY, String(now));
      })
      .catch(() => undefined);
  });
  const line = () => {
    const found = week();
    return found && weekLine(found, language());
  };
  return (
    <Show when={line()}>
      {(text) => (
        <p class="milestone-line" role="status">
          <span>{text()}</span>
          <Show when={!props.always}>
            <button
              type="button"
              class="heads-up-hide"
              aria-label={t("milestoneClose")}
              onClick={() => {
                setWeek(null);
                // Closed: the day before today, so it is not due again for a week.
                window.localStorage.setItem(KEY, String(Date.now() - DAY_MS));
              }}
            >
              ×
            </button>
          </Show>
        </p>
      )}
    </Show>
  );
}
