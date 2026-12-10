/** Settings > About: the licence of the app and where a business asks for a paid one. */
export const licenceEn = {
  licenceTitle: "Licence",
  licenceBody:
    "Source available. Free for personal use and for businesses under 20 people; larger companies need a licence. From version 0.39 Sahkarmi is under the Big Time Public License 2.0.0; versions 0.38 and earlier stay under the Apache License 2.0.",
  licenceContact: "Business licence: {email}",
};

export type LicenceDictionary = Record<keyof typeof licenceEn, string>;
