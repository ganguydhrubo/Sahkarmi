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
      "مجاني للاستخدام الشخصي وللشركات التي يقل عدد أفرادها عن 20 شخصًا. الشركات الأكبر مرحّب بها مع ترخيص للشركات. الشيفرة المصدرية متاحة للاطلاع: ابتداءً من الإصدار 0.39 يخضع Sahkarmi لرخصة Big Time Public License 2.0.0؛ الإصدارات 0.38 وما قبلها تبقى تحت Apache License 2.0.",
    licenceContact: "ترخيص الشركات: {email}",
  },
  de: {
    licenceTitle: "Lizenz",
    licenceBody:
      "Kostenlos für private Nutzung und für Unternehmen mit weniger als 20 Personen. Größere Unternehmen sind mit einer Unternehmenslizenz willkommen. Quelltext einsehbar: Ab Version 0.39 steht Sahkarmi unter der Big Time Public License 2.0.0; Version 0.38 und älter bleiben unter der Apache License 2.0.",
    licenceContact: "Unternehmenslizenz: {email}",
  },
  es: {
    licenceTitle: "Licencia",
    licenceBody:
      "Gratis para uso personal y para empresas de menos de 20 personas. Las empresas más grandes son bienvenidas con una licencia para empresas. Código fuente disponible: desde la versión 0.39 Sahkarmi usa la Big Time Public License 2.0.0; la versión 0.38 y las anteriores siguen bajo la Apache License 2.0.",
    licenceContact: "Licencia para empresas: {email}",
  },
  fr: {
    licenceTitle: "Licence",
    licenceBody:
      "Gratuit pour un usage personnel et pour les entreprises de moins de 20 personnes. Les entreprises plus grandes sont les bienvenues avec une licence entreprise. Code source consultable : à partir de la version 0.39, Sahkarmi est sous Big Time Public License 2.0.0 ; les versions 0.38 et antérieures restent sous Apache License 2.0.",
    licenceContact: "Licence entreprise : {email}",
  },
  he: {
    licenceTitle: "רישיון",
    licenceBody:
      "חינם לשימוש אישי ולעסקים עם פחות מ-20 אנשים. חברות גדולות יותר מוזמנות עם רישיון עסקי. קוד המקור זמין לעיון: מגרסה 0.39 Sahkarmi נמצא תחת Big Time Public License 2.0.0; גרסאות 0.38 ומטה נשארות תחת Apache License 2.0.",
    licenceContact: "רישיון לעסקים: {email}",
  },
  it: {
    licenceTitle: "Licenza",
    licenceBody:
      "Gratis per uso personale e per aziende con meno di 20 persone. Le aziende più grandi sono benvenute con una licenza aziendale. Codice sorgente consultabile: dalla versione 0.39 Sahkarmi usa la Big Time Public License 2.0.0; la versione 0.38 e precedenti restano sotto Apache License 2.0.",
    licenceContact: "Licenza aziendale: {email}",
  },
  ja: {
    licenceTitle: "ライセンス",
    licenceBody:
      "個人利用と20人未満の事業者は無料です。それより大きな会社は、事業者向けライセンスでご利用いただけます。ソースコードは閲覧可能です: バージョン 0.39 から Sahkarmi は Big Time Public License 2.0.0、バージョン 0.38 以前は引き続き Apache License 2.0 です。",
    licenceContact: "法人ライセンス: {email}",
  },
  ko: {
    licenceTitle: "라이선스",
    licenceBody:
      "개인 사용과 20명 미만 사업체는 무료입니다. 더 큰 회사는 사업자 라이선스로 이용하실 수 있습니다. 소스 코드 열람 가능: 버전 0.39부터 Sahkarmi는 Big Time Public License 2.0.0을 따르며, 버전 0.38 이하는 Apache License 2.0으로 유지됩니다.",
    licenceContact: "기업 라이선스: {email}",
  },
  nl: {
    licenceTitle: "Licentie",
    licenceBody:
      "Gratis voor persoonlijk gebruik en voor bedrijven met minder dan 20 mensen. Grotere bedrijven zijn welkom met een bedrijfslicentie. Broncode in te zien: vanaf versie 0.39 valt Sahkarmi onder de Big Time Public License 2.0.0; versie 0.38 en ouder blijven onder de Apache License 2.0.",
    licenceContact: "Bedrijfslicentie: {email}",
  },
  pl: {
    licenceTitle: "Licencja",
    licenceBody:
      "Za darmo do użytku osobistego i dla firm poniżej 20 osób. Większe firmy zapraszamy z licencją firmową. Kod źródłowy dostępny do wglądu: od wersji 0.39 Sahkarmi jest objęty licencją Big Time Public License 2.0.0; wersje 0.38 i starsze pozostają na licencji Apache License 2.0.",
    licenceContact: "Licencja dla firm: {email}",
  },
  pt: {
    licenceTitle: "Licença",
    licenceBody:
      "Grátis para uso pessoal e para empresas com menos de 20 pessoas. Empresas maiores são bem-vindas com uma licença empresarial. Código-fonte disponível para consulta: a partir da versão 0.39 o Sahkarmi usa a Big Time Public License 2.0.0; a versão 0.38 e anteriores continuam sob a Apache License 2.0.",
    licenceContact: "Licença para empresas: {email}",
  },
  ru: {
    licenceTitle: "Лицензия",
    licenceBody:
      "Бесплатно для личного использования и для компаний, где меньше 20 человек. Более крупные компании могут работать с бизнес-лицензией. Исходный код доступен для просмотра: с версии 0.39 Sahkarmi распространяется по Big Time Public License 2.0.0; версии 0.38 и ранее остаются под Apache License 2.0.",
    licenceContact: "Лицензия для бизнеса: {email}",
  },
  tr: {
    licenceTitle: "Lisans",
    licenceBody:
      "Kişisel kullanım ve 20 kişiden küçük işletmeler için ücretsiz. Daha büyük şirketler işletme lisansıyla kullanabilir. Kaynak kodu incelenebilir: 0.39 sürümünden itibaren Sahkarmi, Big Time Public License 2.0.0 kapsamındadır; 0.38 ve önceki sürümler Apache License 2.0 kapsamında kalır.",
    licenceContact: "Kurumsal lisans: {email}",
  },
  zh: {
    licenceTitle: "许可",
    licenceBody:
      "个人使用和 20 人以下的企业免费。更大的公司欢迎使用企业许可。源代码可供查看：从 0.39 版起，Sahkarmi 采用 Big Time Public License 2.0.0；0.38 及更早版本仍采用 Apache License 2.0。",
    licenceContact: "商业许可：{email}",
  },
};
