/**
 * licenceWorld: the 14 world languages for i18n-licence.ts, loaded only with a world language.
 * Kept apart from the English, Hindi and Bengali text so the first screen does not ship it.
 */
import type { LicenceDictionary } from "./i18n-licence";

/** The 14 world languages (merged into each world pack when it loads). */
export const licenceWorld: Record<string, LicenceDictionary> = {
  ar: {
    licenceTitle: "الترخيص",
    licenceBody:
      "مجاني ومفتوح المصدر للجميع، في البيت وفي العمل، وفي الشركات من أي حجم. يخضع Sahkarmi لرخصة Apache License 2.0، والشيفرة المصدرية منشورة على GitHub.",
    licenceContact: "أسئلة حول الترخيص: {email}",
  },
  de: {
    licenceTitle: "Lizenz",
    licenceBody:
      "Kostenlos und Open Source für alle, privat und im Unternehmen, in Firmen jeder Größe. Sahkarmi steht unter der Apache License 2.0, und der Quellcode liegt offen auf GitHub.",
    licenceContact: "Fragen zur Lizenz: {email}",
  },
  es: {
    licenceTitle: "Licencia",
    licenceBody:
      "Gratis y de código abierto para todos, en casa y en el trabajo, en empresas de cualquier tamaño. Sahkarmi usa la Apache License 2.0 y el código fuente es público en GitHub.",
    licenceContact: "Preguntas sobre la licencia: {email}",
  },
  fr: {
    licenceTitle: "Licence",
    licenceBody:
      "Gratuit et open source pour tous, à la maison comme au travail, dans une entreprise de toute taille. Sahkarmi est sous Apache License 2.0 et le code source est public sur GitHub.",
    licenceContact: "Questions sur la licence : {email}",
  },
  he: {
    licenceTitle: "רישיון",
    licenceBody:
      "חינם ובקוד פתוח לכולם, בבית ובעבודה, בעסק בכל גודל. Sahkarmi נמצא תחת Apache License 2.0, וקוד המקור פומבי ב-GitHub.",
    licenceContact: "שאלות על הרישיון: {email}",
  },
  it: {
    licenceTitle: "Licenza",
    licenceBody:
      "Gratis e open source per tutti, a casa e al lavoro, in aziende di qualsiasi dimensione. Sahkarmi usa la Apache License 2.0 e il codice sorgente è pubblico su GitHub.",
    licenceContact: "Domande sulla licenza: {email}",
  },
  ja: {
    licenceTitle: "ライセンス",
    licenceBody:
      "だれでも無料で使えるオープンソースです。個人でも、どんな規模の会社でも使えます。SahkarmiはApache License 2.0で提供され、ソースコードはGitHubで公開されています。",
    licenceContact: "ライセンスについてのお問い合わせ: {email}",
  },
  ko: {
    licenceTitle: "라이선스",
    licenceBody:
      "누구나 무료로 쓸 수 있는 오픈 소스입니다. 집에서도 회사에서도, 회사 규모와 관계없이 쓸 수 있습니다. Sahkarmi는 Apache License 2.0을 따르며, 소스 코드는 GitHub에 공개되어 있습니다.",
    licenceContact: "라이선스 문의: {email}",
  },
  nl: {
    licenceTitle: "Licentie",
    licenceBody:
      "Gratis en open source voor iedereen, thuis en op het werk, in bedrijven van elke omvang. Sahkarmi valt onder de Apache License 2.0 en de broncode staat openbaar op GitHub.",
    licenceContact: "Vragen over de licentie: {email}",
  },
  pl: {
    licenceTitle: "Licencja",
    licenceBody:
      "Za darmo i open source dla wszystkich, w domu i w pracy, w firmie dowolnej wielkości. Sahkarmi jest objęty licencją Apache License 2.0, a kod źródłowy jest publiczny na GitHub.",
    licenceContact: "Pytania o licencję: {email}",
  },
  pt: {
    licenceTitle: "Licença",
    licenceBody:
      "Grátis e de código aberto para todos, em casa e no trabalho, em empresas de qualquer tamanho. O Sahkarmi usa a Apache License 2.0 e o código-fonte é público no GitHub.",
    licenceContact: "Dúvidas sobre a licença: {email}",
  },
  ru: {
    licenceTitle: "Лицензия",
    licenceBody:
      "Бесплатно и с открытым исходным кодом для всех, дома и на работе, в компании любого размера. Sahkarmi распространяется по Apache License 2.0, исходный код открыт на GitHub.",
    licenceContact: "Вопросы о лицензии: {email}",
  },
  tr: {
    licenceTitle: "Lisans",
    licenceBody:
      "Herkes için ücretsiz ve açık kaynak; evde ve işte, her büyüklükteki işletmede. Sahkarmi, Apache License 2.0 kapsamındadır ve kaynak kodu GitHub'da herkese açıktır.",
    licenceContact: "Lisansla ilgili sorular: {email}",
  },
  zh: {
    licenceTitle: "许可",
    licenceBody:
      "免费开源，人人可用：个人和任何规模的企业都可以使用。Sahkarmi 采用 Apache License 2.0，源代码在 GitHub 上公开。",
    licenceContact: "许可相关问题：{email}",
  },
};
