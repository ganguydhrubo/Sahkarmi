import { join } from "node:path";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/** Why a step is the owner's: the fixed list of 3q. "Not sure" and "the page is hard" are not on it. */
export const HELP_KINDS = [
  "sign_in",
  "code",
  "captcha",
  "payment",
  "consent",
  "file",
  "kept_for_owner",
  "owner_choice",
] as const;
export type HelpKind = (typeof HELP_KINDS)[number];

export const TAKEOVER_DESCRIPTION =
  "Ask the owner to do one step in the browser that only a human can or may do. kind says why: " +
  "sign_in, code (an OTP or 2FA code), captcha, payment, consent (an account or legal yes only " +
  "they may give), file (a file only they have), kept_for_owner (a step the rules keep for them), " +
  "owner_choice (a choice only they can make). Do everything else yourself: close banners, find " +
  "the button, pick a file you made, try another way when a page is slow or a click missed. In " +
  "waitFor say what the page shows when the step is done, so that the app sees it: gone (words " +
  "that disappear), appears (words that appear) or address (a part of the new address). It " +
  "returns at once; you get a message when the step is done.";

export const isHelpKind = (value: unknown): value is HelpKind =>
  (HELP_KINDS as readonly unknown[]).includes(value);

/** These are the owner's every time, so an old needless one never turns a new one away. */
const ALWAYS_THE_OWNERS: ReadonlySet<string> = new Set([
  "sign_in",
  "code",
  "captcha",
  "payment",
  "kept_for_owner",
]);

interface SiteHelp {
  asked: number;
  needless: number;
  /** The last one was needless: the next one is asked to try the step first. */
  lastNeedless: boolean;
  signals: Record<string, number>;
}

const MAX_SITES = 300;
const siteOf = (url: string): string | null => {
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
};

/** Per site and kind of help: how often it was asked and which signal ended it. Counts only. */
export class HelpMemory {
  readonly #file: JsonFile<Record<string, SiteHelp>>;
  #sites: Record<string, SiteHelp> | null = null;
  #loading: Promise<Record<string, SiteHelp>> | null = null;

  constructor(userData: string) {
    this.#file = new JsonFile(join(userData, "browser-help.json"), { recoverCorrupt: true });
  }

  #load(): Promise<Record<string, SiteHelp>> {
    this.#loading ??= this.#file
      .read(
        () => ({}),
        (value): value is Record<string, SiteHelp> =>
          isRecord(value) &&
          Object.values(value).every((one) => isRecord(one) && isRecord(one.signals)),
      )
      .catch(() => ({}))
      .then((sites) => {
        this.#sites = sites;
        return sites;
      });
    return this.#loading;
  }

  async #change(url: string, kind: string, change: (one: SiteHelp) => void): Promise<void> {
    const site = siteOf(url);
    if (!site) return;
    const sites = await this.#load();
    const key = `${site} ${kind}`;
    const one = sites[key] ?? { asked: 0, needless: 0, lastNeedless: false, signals: {} };
    change(one);
    delete sites[key];
    sites[key] = one;
    for (const oldest of Object.keys(sites).slice(0, -MAX_SITES)) delete sites[oldest];
    await this.#file.write(sites).catch(() => undefined);
  }

  asked(url: string, kind: string): Promise<void> {
    return this.#change(url, kind, (one) => {
      one.asked += 1;
    });
  }

  ended(url: string, kind: string, signal: string): Promise<void> {
    return this.#change(url, kind, (one) => {
      one.lastNeedless = false;
      one.signals[signal] = (one.signals[signal] ?? 0) + 1;
    });
  }

  /** The owner had nothing to do there, or the coworker did the step itself after all. */
  needless(url: string, kind: string): Promise<void> {
    return this.#change(url, kind, (one) => {
      one.needless += 1;
      one.lastNeedless = true;
    });
  }

  async tryFirst(url: string, kind: string): Promise<boolean> {
    const site = siteOf(url);
    if (!site || ALWAYS_THE_OWNERS.has(kind)) return false;
    return (await this.#load())[`${site} ${kind}`]?.lastNeedless === true;
  }

  /** The signal that ended this kind of help here at least twice; it needs no long wait again. */
  knownSignal(url: string, kind: string): string | null {
    const signals = this.#sites?.[`${siteOf(url)} ${kind}`]?.signals ?? {};
    return Object.entries(signals).find(([, count]) => count >= 2)?.[0] ?? null;
  }
}
