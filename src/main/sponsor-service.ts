import { createPublicKey, randomUUID, verify } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  localDay,
  readSponsorList,
  SPONSOR_PLACES,
  type Sponsor,
  type SponsorList,
  type SponsorNote,
  type SponsorPlace,
  type SponsorShown,
  sponsorAddress,
  sponsorOfDay,
} from "../shared/sponsor";

/** One static file on our own site; until it is there, nothing is shown anywhere. */
export const SPONSOR_FILE_URL = "https://sahkarmi.site/app/sponsors.json";
/** Checks the file's signature. The private key is on the owner's laptop only. */
export const SPONSOR_PUBLIC_KEY = "MCowBQYDK2VwAyEALYqsyyi8ZseifyBYPvMfV2RQcMwHbfiUFh4SCKRn2w8=";

const DAY_MS = 24 * 60 * 60_000;
const CLOSED_DAYS = 7;
const MAX_BYTES = 400_000;

interface State {
  askedAt?: number;
  /** Place -> until when it stays hidden. */
  closedUntil: Partial<Record<SponsorPlace, number>>;
  closedSponsors: string[];
  /** Today's counts only. */
  day: string;
  /** "id place" counted as shown today. */
  told: string[];
  views: Record<string, number>;
}

/** The list in a signed envelope {"payload": base64, "signature": base64}, or null. */
export function openSignedList(raw: string, publicKey: string, now: Date): SponsorList | null {
  try {
    const { payload, signature } = JSON.parse(raw) as Record<string, unknown>;
    if (typeof payload !== "string" || typeof signature !== "string") return null;
    const bytes = Buffer.from(payload, "base64");
    const key = createPublicKey({
      key: Buffer.from(publicKey, "base64"),
      format: "der",
      type: "spki",
    });
    if (!verify(null, bytes, key, Buffer.from(signature, "base64"))) return null;
    return readSponsorList(bytes.toString("utf8"), now);
  } catch {
    return null;
  }
}

export interface SponsorOptions {
  /** Off means: no request, nothing read, nothing drawn. */
  enabled: boolean;
  country: () => string;
  language: () => string;
  note: (what: SponsorNote, fields: { sponsor: string; place: SponsorPlace }) => void;
  open: (url: string) => Promise<unknown>;
  fetch?: typeof fetch;
  publicKey?: string;
  now?: () => Date;
}

/** The sponsored places (A14 row 18): switched on only by a signed file on our own site. */
export class SponsorService {
  readonly #file: string;
  readonly #stateFile: string;
  readonly #dir: string;
  readonly #options: SponsorOptions;
  #raw: string | null = null;
  #state: State;
  #lastClick = Number.NEGATIVE_INFINITY;

  constructor(dir: string, options: SponsorOptions) {
    this.#dir = dir;
    this.#file = join(dir, "sponsors-signed.json");
    this.#stateFile = join(dir, "sponsors-state.json");
    this.#options = options;
    this.#state = { closedUntil: {}, closedSponsors: [], day: "", told: [], views: {} };
    if (!options.enabled) return;
    try {
      this.#raw = readFileSync(this.#file, "utf8");
    } catch {}
    try {
      this.#state = { ...this.#state, ...JSON.parse(readFileSync(this.#stateFile, "utf8")) };
    } catch {}
  }

  #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  #list(): SponsorList | null {
    if (!this.#options.enabled || !this.#raw) return null;
    return openSignedList(this.#raw, this.#options.publicKey ?? SPONSOR_PUBLIC_KEY, this.#now());
  }

  /** Reads the file at most once a day. It sends nothing about the person: a plain request. */
  async refresh(): Promise<void> {
    if (!this.#options.enabled) return;
    const now = this.#now().getTime();
    const last = this.#state.askedAt ?? 0;
    if (now >= last && now - last < DAY_MS) return;
    this.#state.askedAt = now;
    this.#save();
    let raw: string;
    try {
      const answer = await (this.#options.fetch ?? fetch)(SPONSOR_FILE_URL, {
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(15_000),
      });
      raw = answer.ok ? await answer.text() : "";
    } catch {
      // No internet: the last good file holds until its own last day.
      return;
    }
    const key = this.#options.publicKey ?? SPONSOR_PUBLIC_KEY;
    if (raw.length > MAX_BYTES || !openSignedList(raw, key, this.#now())) {
      this.#raw = null;
      rmSync(this.#file, { force: true });
      return;
    }
    this.#raw = raw;
    try {
      mkdirSync(this.#dir, { recursive: true });
      writeFileSync(this.#file, raw);
    } catch {}
  }

  #today(): State {
    const day = localDay(this.#now());
    if (this.#state.day !== day) this.#state = { ...this.#state, day, told: [], views: {} };
    return this.#state;
  }

  #pick(place: SponsorPlace): Sponsor | null {
    const state = this.#today();
    if ((state.closedUntil[place] ?? 0) > this.#now().getTime()) return null;
    return sponsorOfDay(this.#list(), {
      day: state.day,
      place,
      country: this.#options.country(),
      language: this.#options.language(),
      skip: (one) => state.closedSponsors.includes(one.id),
    });
  }

  /** What this place shows now; null when it stays empty. */
  show(place: unknown): SponsorShown | null {
    if (!SPONSOR_PLACES.includes(place as SponsorPlace)) return null;
    const one = this.#pick(place as SponsorPlace);
    if (!one || (one.perDay && (this.#state.views[one.id] ?? 0) >= one.perDay)) return null;
    const language = this.#options.language();
    return {
      id: one.id,
      text: one.text[language] ?? one.text.en ?? "",
      button: one.button?.[language] ?? one.button?.en ?? null,
      picture: one.picture ?? null,
    };
  }

  async note(what: unknown, place: unknown, id: unknown): Promise<void> {
    if (!SPONSOR_PLACES.includes(place as SponsorPlace) || typeof id !== "string") return;
    const at = place as SponsorPlace;
    // Only a sponsor of the signed list, so nothing else can be counted or opened.
    const one = this.#list()?.sponsors.find((sponsor) => sponsor.id === id);
    if (!one) return;
    const state = this.#today();
    const fields = { sponsor: one.id, place: at };
    if (what === "shown") {
      state.views[one.id] = (state.views[one.id] ?? 0) + 1;
      const mark = `${one.id} ${at}`;
      if (!state.told.includes(mark)) {
        state.told.push(mark);
        this.#options.note("shown", fields);
      }
    } else if (what === "closed") {
      state.closedUntil[at] = this.#now().getTime() + CLOSED_DAYS * DAY_MS;
      if (!state.closedSponsors.includes(one.id)) state.closedSponsors.push(one.id);
      this.#options.note("closed", fields);
    } else if (what === "clicked") {
      const now = this.#now().getTime();
      if (now - this.#lastClick < 2_000) return;
      this.#lastClick = now;
      this.#options.note("clicked", fields);
      const url = new URL(sponsorAddress(one.id));
      url.searchParams.set("utm_source", "sahkarmi");
      url.searchParams.set("utm_medium", "sponsored");
      url.searchParams.set("utm_campaign", one.id);
      // Made for this one click and kept nowhere.
      url.searchParams.set("click_id", randomUUID());
      await this.#options.open(url.href);
      return;
    } else return;
    this.#save();
  }

  #save(): void {
    try {
      mkdirSync(this.#dir, { recursive: true });
      writeFileSync(this.#stateFile, JSON.stringify(this.#state));
    } catch {}
  }
}
