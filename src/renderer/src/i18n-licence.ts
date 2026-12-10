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
