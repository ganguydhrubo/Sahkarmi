/** Settings > About: the licence of the app and where a business asks for a paid one. */
export const licenceEn = {
  licenceTitle: "Licence",
  licenceBody:
    "Source available. Free for personal use and for businesses under 20 people; larger companies need a licence. From version 0.39 Sahkarmi is under the Big Time Public License 2.0.0; versions 0.38 and earlier stay under the Apache License 2.0.",
  licenceContact: "Business licence: {email}",
};

export type LicenceDictionary = Record<keyof typeof licenceEn, string>;

export const licenceHi: LicenceDictionary = {
  licenceTitle: "लाइसेंस",
  licenceBody:
    "सोर्स कोड सबके देखने के लिए खुला है। निजी इस्तेमाल और 20 से कम लोगों वाले कारोबार के लिए मुफ़्त; बड़ी कंपनियों को लाइसेंस लेना होगा। वर्शन 0.39 से Sahkarmi पर Big Time Public License 2.0.0 लागू है; वर्शन 0.38 और उससे पुराने Apache License 2.0 के तहत ही रहेंगे।",
  licenceContact: "कारोबारी लाइसेंस: {email}",
};

export const licenceBn: LicenceDictionary = {
  licenceTitle: "লাইসেন্স",
  licenceBody:
    "সোর্স কোড সবার দেখার জন্য খোলা। ব্যক্তিগত ব্যবহার এবং ২০ জনের কম লোকের ব্যবসার জন্য বিনামূল্যে; বড় কোম্পানির লাইসেন্স লাগবে। ভার্সন 0.39 থেকে Sahkarmi-তে Big Time Public License 2.0.0 প্রযোজ্য; ভার্সন 0.38 ও তার আগেরগুলো Apache License 2.0-এর অধীনেই থাকবে।",
  licenceContact: "ব্যবসার লাইসেন্স: {email}",
};

/** The 14 world languages (merged into each world pack when it loads). */
export const licenceWorld: Record<string, LicenceDictionary> = {
  ar: {
    licenceTitle: "الترخيص",
    licenceBody:
      "الشيفرة المصدرية متاحة للاطلاع. مجاني للاستخدام الشخصي وللشركات التي يقل عدد أفرادها عن 20 شخصًا؛ الشركات الأكبر تحتاج إلى ترخيص. ابتداءً من الإصدار 0.39 يخضع Sahkarmi لرخصة Big Time Public License 2.0.0؛ الإصدارات 0.38 وما قبلها تبقى تحت Apache License 2.0.",
    licenceContact: "ترخيص الشركات: {email}",
  },
  de: {
    licenceTitle: "Lizenz",
    licenceBody:
      "Quelltext einsehbar. Kostenlos für private Nutzung und für Unternehmen mit weniger als 20 Personen; größere Unternehmen brauchen eine Lizenz. Ab Version 0.39 steht Sahkarmi unter der Big Time Public License 2.0.0; Version 0.38 und älter bleiben unter der Apache License 2.0.",
    licenceContact: "Unternehmenslizenz: {email}",
  },
  es: {
    licenceTitle: "Licencia",
    licenceBody:
      "Código fuente disponible. Gratis para uso personal y para empresas de menos de 20 personas; las empresas más grandes necesitan una licencia. Desde la versión 0.39 Sahkarmi usa la Big Time Public License 2.0.0; la versión 0.38 y las anteriores siguen bajo la Apache License 2.0.",
    licenceContact: "Licencia para empresas: {email}",
  },
  fr: {
    licenceTitle: "Licence",
    licenceBody:
      "Code source consultable. Gratuit pour un usage personnel et pour les entreprises de moins de 20 personnes ; les entreprises plus grandes ont besoin d'une licence. À partir de la version 0.39, Sahkarmi est sous Big Time Public License 2.0.0 ; les versions 0.38 et antérieures restent sous Apache License 2.0.",
    licenceContact: "Licence entreprise : {email}",
  },
  he: {
    licenceTitle: "רישיון",
    licenceBody:
      "קוד המקור זמין לעיון. חינם לשימוש אישי ולעסקים עם פחות מ-20 אנשים; חברות גדולות יותר צריכות רישיון. החל מגרסה 0.39 Sahkarmi כפופה ל-Big Time Public License 2.0.0; גרסה 0.38 וגרסאות קודמות נשארות תחת Apache License 2.0.",
    licenceContact: "רישיון לעסקים: {email}",
  },
  it: {
    licenceTitle: "Licenza",
    licenceBody:
      "Codice sorgente consultabile. Gratis per uso personale e per aziende con meno di 20 persone; le aziende più grandi hanno bisogno di una licenza. Dalla versione 0.39 Sahkarmi usa la Big Time Public License 2.0.0; la versione 0.38 e le precedenti restano sotto Apache License 2.0.",
    licenceContact: "Licenza aziendale: {email}",
  },
  ja: {
    licenceTitle: "ライセンス",
    licenceBody:
      "ソースコードは公開されています。個人利用と20人未満の事業者は無料です。それより大きな会社はライセンスが必要です。バージョン0.39からSahkarmiはBig Time Public License 2.0.0で提供されます。バージョン0.38以前はApache License 2.0のままです。",
    licenceContact: "法人ライセンス: {email}",
  },
  ko: {
    licenceTitle: "라이선스",
    licenceBody:
      "소스 코드는 공개되어 있습니다. 개인 사용과 20명 미만 사업체는 무료이며, 더 큰 회사는 라이선스가 필요합니다. 버전 0.39부터 Sahkarmi는 Big Time Public License 2.0.0을 따릅니다. 버전 0.38 및 그 이전 버전은 Apache License 2.0으로 유지됩니다.",
    licenceContact: "기업 라이선스: {email}",
  },
  nl: {
    licenceTitle: "Licentie",
    licenceBody:
      "Broncode in te zien. Gratis voor persoonlijk gebruik en voor bedrijven met minder dan 20 mensen; grotere bedrijven hebben een licentie nodig. Vanaf versie 0.39 valt Sahkarmi onder de Big Time Public License 2.0.0; versie 0.38 en ouder blijven onder de Apache License 2.0.",
    licenceContact: "Bedrijfslicentie: {email}",
  },
  pl: {
    licenceTitle: "Licencja",
    licenceBody:
      "Kod źródłowy jest dostępny do wglądu. Za darmo do użytku osobistego i dla firm poniżej 20 osób; większe firmy potrzebują licencji. Od wersji 0.39 Sahkarmi jest objęty licencją Big Time Public License 2.0.0; wersja 0.38 i starsze pozostają na licencji Apache License 2.0.",
    licenceContact: "Licencja dla firm: {email}",
  },
  pt: {
    licenceTitle: "Licença",
    licenceBody:
      "Código-fonte disponível para consulta. Grátis para uso pessoal e para empresas com menos de 20 pessoas; empresas maiores precisam de uma licença. A partir da versão 0.39 o Sahkarmi usa a Big Time Public License 2.0.0; a versão 0.38 e as anteriores continuam sob a Apache License 2.0.",
    licenceContact: "Licença para empresas: {email}",
  },
  ru: {
    licenceTitle: "Лицензия",
    licenceBody:
      "Исходный код открыт для просмотра. Бесплатно для личного использования и для компаний, где меньше 20 человек; более крупным компаниям нужна лицензия. Начиная с версии 0.39 Sahkarmi распространяется по Big Time Public License 2.0.0; версия 0.38 и более ранние остаются под Apache License 2.0.",
    licenceContact: "Лицензия для бизнеса: {email}",
  },
  tr: {
    licenceTitle: "Lisans",
    licenceBody:
      "Kaynak kodu incelenebilir. Kişisel kullanım ve 20 kişiden küçük işletmeler için ücretsiz; daha büyük şirketlerin lisans alması gerekir. 0.39 sürümünden itibaren Sahkarmi, Big Time Public License 2.0.0 ile sunulur; 0.38 ve önceki sürümler Apache License 2.0 altında kalır.",
    licenceContact: "Kurumsal lisans: {email}",
  },
  zh: {
    licenceTitle: "许可",
    licenceBody:
      "源代码公开可查看。个人使用和 20 人以下的企业免费；更大的公司需要购买许可。从 0.39 版起，Sahkarmi 采用 Big Time Public License 2.0.0；0.38 及更早版本仍为 Apache License 2.0。",
    licenceContact: "商业许可：{email}",
  },
};
