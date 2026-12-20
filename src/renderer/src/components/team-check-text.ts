import type { OrchestratorVerificationEvidence } from "../../../shared/ipc";
import { type LanguageCode, language } from "../preferences";

/**
 * A Team project step's checks, written as words ("Files check passed", "Review failed: The plan
 * skips step 3"), not labels (reviewer, 20 Dec). Loads with the Team project page only.
 */
type CheckType = OrchestratorVerificationEvidence["type"];

interface Words {
  names: Record<CheckType, string>;
  passed: string;
  failed: string;
  unverified: string;
  /** The step's own chip when its latest result of any check failed. */
  stepFailed: string;
}

const TEXT: Record<LanguageCode, Words> = {
  en: {
    names: {
      files: "Files check",
      review: "Review",
      lint: "Lint",
      typecheck: "Type check",
      test: "Tests",
      build: "Build",
      check: "Check",
    },
    passed: "{name} passed",
    failed: "{name} failed",
    unverified: "{name} not verified",
    stepFailed: "Check failed",
  },
  hi: {
    names: {
      files: "फ़ाइल जाँच",
      review: "समीक्षा",
      lint: "लिंट",
      typecheck: "टाइप जाँच",
      test: "टेस्ट",
      build: "बिल्ड",
      check: "जाँच",
    },
    passed: "{name} सफल",
    failed: "{name} विफल",
    unverified: "{name} जाँची नहीं गई",
    stepFailed: "जाँच विफल",
  },
  bn: {
    names: {
      files: "ফাইল যাচাই",
      review: "রিভিউ",
      lint: "লিন্ট",
      typecheck: "টাইপ যাচাই",
      test: "টেস্ট",
      build: "বিল্ড",
      check: "যাচাই",
    },
    passed: "{name} সফল",
    failed: "{name} ব্যর্থ",
    unverified: "{name} যাচাই হয়নি",
    stepFailed: "যাচাই ব্যর্থ",
  },
  ar: {
    names: {
      files: "فحص الملفات",
      review: "المراجعة",
      lint: "فحص الشيفرة",
      typecheck: "فحص الأنواع",
      test: "الاختبارات",
      build: "البناء",
      check: "الفحص",
    },
    passed: "{name}: نجح",
    failed: "{name}: فشل",
    unverified: "{name}: لم يُتحقق منه",
    stepFailed: "فشل الفحص",
  },
  de: {
    names: {
      files: "Dateiprüfung",
      review: "Review",
      lint: "Lint",
      typecheck: "Typprüfung",
      test: "Tests",
      build: "Build",
      check: "Prüfung",
    },
    passed: "{name} bestanden",
    failed: "{name} fehlgeschlagen",
    unverified: "{name} nicht geprüft",
    stepFailed: "Prüfung fehlgeschlagen",
  },
  es: {
    names: {
      files: "Revisión de archivos",
      review: "Revisión",
      lint: "Lint",
      typecheck: "Revisión de tipos",
      test: "Pruebas",
      build: "Compilación",
      check: "Revisión",
    },
    passed: "{name}: correcta",
    failed: "{name}: fallida",
    unverified: "{name}: sin verificar",
    stepFailed: "Revisión fallida",
  },
  fr: {
    names: {
      files: "Vérification des fichiers",
      review: "Relecture",
      lint: "Lint",
      typecheck: "Vérification des types",
      test: "Tests",
      build: "Build",
      check: "Vérification",
    },
    passed: "{name} : réussie",
    failed: "{name} : échouée",
    unverified: "{name} : non vérifiée",
    stepFailed: "Vérification échouée",
  },
  he: {
    names: {
      files: "בדיקת קבצים",
      review: "סקירה",
      lint: "Lint",
      typecheck: "בדיקת טיפוסים",
      test: "בדיקות",
      build: "בנייה",
      check: "בדיקה",
    },
    passed: "{name}: עבר",
    failed: "{name}: נכשל",
    unverified: "{name}: לא אומת",
    stepFailed: "הבדיקה נכשלה",
  },
  it: {
    names: {
      files: "Controllo file",
      review: "Revisione",
      lint: "Lint",
      typecheck: "Controllo tipi",
      test: "Test",
      build: "Build",
      check: "Controllo",
    },
    passed: "{name}: superato",
    failed: "{name}: non superato",
    unverified: "{name}: non verificato",
    stepFailed: "Controllo non superato",
  },
  ja: {
    names: {
      files: "ファイル確認",
      review: "レビュー",
      lint: "Lint",
      typecheck: "型チェック",
      test: "テスト",
      build: "ビルド",
      check: "確認",
    },
    passed: "{name}: 合格",
    failed: "{name}: 不合格",
    unverified: "{name}: 未確認",
    stepFailed: "確認で不合格",
  },
  ko: {
    names: {
      files: "파일 확인",
      review: "검토",
      lint: "Lint",
      typecheck: "타입 확인",
      test: "테스트",
      build: "빌드",
      check: "확인",
    },
    passed: "{name}: 통과",
    failed: "{name}: 실패",
    unverified: "{name}: 확인 안 됨",
    stepFailed: "확인 실패",
  },
  nl: {
    names: {
      files: "Bestandscontrole",
      review: "Review",
      lint: "Lint",
      typecheck: "Typecontrole",
      test: "Tests",
      build: "Build",
      check: "Controle",
    },
    passed: "{name} geslaagd",
    failed: "{name} mislukt",
    unverified: "{name} niet gecontroleerd",
    stepFailed: "Controle mislukt",
  },
  pl: {
    names: {
      files: "Sprawdzenie plików",
      review: "Przegląd",
      lint: "Lint",
      typecheck: "Sprawdzenie typów",
      test: "Testy",
      build: "Budowanie",
      check: "Sprawdzenie",
    },
    passed: "{name}: zaliczone",
    failed: "{name}: niezaliczone",
    unverified: "{name}: niesprawdzone",
    stepFailed: "Sprawdzenie niezaliczone",
  },
  pt: {
    names: {
      files: "Verificação de arquivos",
      review: "Revisão",
      lint: "Lint",
      typecheck: "Verificação de tipos",
      test: "Testes",
      build: "Build",
      check: "Verificação",
    },
    passed: "{name}: aprovada",
    failed: "{name}: reprovada",
    unverified: "{name}: não verificada",
    stepFailed: "Verificação reprovada",
  },
  ru: {
    names: {
      files: "Проверка файлов",
      review: "Ревью",
      lint: "Lint",
      typecheck: "Проверка типов",
      test: "Тесты",
      build: "Сборка",
      check: "Проверка",
    },
    passed: "{name}: пройдена",
    failed: "{name}: не пройдена",
    unverified: "{name}: не проверено",
    stepFailed: "Проверка не пройдена",
  },
  tr: {
    names: {
      files: "Dosya denetimi",
      review: "İnceleme",
      lint: "Lint",
      typecheck: "Tür denetimi",
      test: "Testler",
      build: "Derleme",
      check: "Denetim",
    },
    passed: "{name}: geçti",
    failed: "{name}: başarısız",
    unverified: "{name}: doğrulanmadı",
    stepFailed: "Denetim başarısız",
  },
  zh: {
    names: {
      files: "文件检查",
      review: "审阅",
      lint: "Lint",
      typecheck: "类型检查",
      test: "测试",
      build: "构建",
      check: "检查",
    },
    passed: "{name}：通过",
    failed: "{name}：未通过",
    unverified: "{name}：未验证",
    stepFailed: "检查未通过",
  },
};

function words(): Words {
  return TEXT[language()] ?? TEXT.en;
}

/** "Files check passed", "Review failed: The plan skips step 3". */
export function checkText(
  evidence: OrchestratorVerificationEvidence,
  verdict: "passed" | "failed" | "unverified",
): string {
  const w = words();
  const line = w[verdict].replace("{name}", w.names[evidence.type] ?? w.names.check);
  return verdict === "failed" && evidence.summary ? `${line}: ${evidence.summary}` : line;
}

export function stepCheckFailedText(): string {
  return words().stepFailed;
}
