/** Settings > About: the licence of the app and where to ask about it. */
export const licenceEn = {
  licenceTitle: "Licence",
  licenceBody:
    "Free and open source for everyone, at home and at work, in a business of any size. Sahkarmi is under the Apache License 2.0, and the source code is public on GitHub.",
  licenceContact: "Questions about the licence: {email}",
};

export type LicenceDictionary = Record<keyof typeof licenceEn, string>;
