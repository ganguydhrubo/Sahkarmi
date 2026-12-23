export const SPONSOR_PLACES = ["home", "connections", "help"] as const;
export type SponsorPlace = (typeof SPONSOR_PLACES)[number];
export type SponsorNote = "shown" | "clicked" | "closed";

/** What the window draws: one line and one button; it never gets an address. */
export interface SponsorShown {
  id: string;
  text: string;
  button: string | null;
  /** A small picture that came inside the signed file itself, so drawing it asks nobody. */
  picture: string | null;
}

export interface Sponsor {
  id: string;
  /** One line per language; English is the way back. */
  text: Record<string, string>;
  button?: Record<string, string>;
  picture?: string;
  places?: SponsorPlace[];
  countries?: string[];
  languages?: string[];
  /** First and last day, "2027-01-31", both included, in the person's own time. */
  from?: string;
  to?: string;
  /** The most times one copy may see it in a day. */
  perDay?: number;
}

export interface SponsorList {
  v: 1;
  on: boolean;
  /** The file counts only between these two moments. */
  issued: string;
  expires: string;
  sponsors: Sponsor[];
}

const ID = /^[a-z0-9][a-z0-9-]{1,39}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PICTURE = /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]{1,16000}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isLines = (value: unknown, max: number): value is Record<string, string> =>
  isRecord(value) &&
  typeof value.en === "string" &&
  Object.values(value).every(
    (line) =>
      typeof line === "string" &&
      line.length > 0 &&
      line.length <= max &&
      // One line, and never an address in it: the button is the only way out.
      !/[\r\n]|https?:|www\./i.test(line),
  );
const isWords = (value: unknown, word: RegExp): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === "string" && word.test(one));

/** The only address a sponsor's button may open. */
export const sponsorAddress = (id: string) => `https://sahkarmi.site/go/${id}`;

function readSponsor(value: unknown): Sponsor | null {
  if (!isRecord(value)) return null;
  const { id, text, button, picture, places, countries, languages, from, to, perDay, link } = value;
  if (typeof id !== "string" || !ID.test(id) || !isLines(text, 90)) return null;
  // An address outside our own short links refuses the whole file.
  if (link !== undefined && link !== sponsorAddress(id)) return null;
  if (button !== undefined && !isLines(button, 24)) return null;
  if (picture !== undefined && !(typeof picture === "string" && PICTURE.test(picture))) return null;
  if (places !== undefined && !isWords(places, /^(home|connections|help)$/)) return null;
  if (countries !== undefined && !isWords(countries, /^[A-Z]{2}$/)) return null;
  if (languages !== undefined && !isWords(languages, /^[a-z]{2}$/)) return null;
  for (const day of [from, to])
    if (day !== undefined && !(typeof day === "string" && DAY.test(day))) return null;
  if (perDay !== undefined && !(Number.isInteger(perDay) && (perDay as number) > 0)) return null;
  return value as unknown as Sponsor;
}

/** The list, or null (off) when anything in it is not exactly as it must be. */
export function readSponsorList(json: string, now: Date): SponsorList | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(value) || value.v !== 1 || value.on !== true) return null;
  const issued = Date.parse(String(value.issued));
  const expires = Date.parse(String(value.expires));
  if (!(issued <= now.getTime() + 24 * 60 * 60_000 && now.getTime() < expires)) return null;
  if (!Array.isArray(value.sponsors) || value.sponsors.length > 100) return null;
  const sponsors = value.sponsors.map(readSponsor);
  if (sponsors.some((one) => one === null)) return null;
  if (new Set(sponsors.map((one) => one?.id)).size !== sponsors.length) return null;
  return { ...(value as unknown as SponsorList), sponsors: sponsors as Sponsor[] };
}

/** The person's own date as "2027-01-31". */
export function localDay(now: Date): string {
  const two = (part: number) => String(part).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/**
 * One sponsor a day, in turn: the day's number modulo the sponsors valid today, so every copy
 * shows the same one on the same date with no server. One that this person closed, or that is
 * not for this place, country or language, gives its day to the next.
 */
export function sponsorOfDay(
  list: SponsorList | null,
  ask: {
    day: string;
    place: SponsorPlace;
    country: string;
    language: string;
    /** Never again for this person. */
    skip: (sponsor: Sponsor) => boolean;
  },
): Sponsor | null {
  const valid = (list?.sponsors ?? []).filter(
    (one) => (!one.from || one.from <= ask.day) && (!one.to || ask.day <= one.to),
  );
  const first = valid.length ? dayNumber(ask.day) % valid.length : 0;
  for (let step = 0; step < valid.length; step += 1) {
    const one = valid[(first + step) % valid.length];
    if (!one || ask.skip(one)) continue;
    if (one.places && !one.places.includes(ask.place)) continue;
    if (one.countries && !one.countries.includes(ask.country)) continue;
    if (one.languages && !one.languages.includes(ask.language)) continue;
    return one;
  }
  return null;
}
