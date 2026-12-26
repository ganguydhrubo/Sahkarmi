import { BUSY_SOURCE } from "./browser-host/page-wait";

/**
 * A coworker asked the owner for help on a page (a sign-in, a code, a CAPTCHA) and the owner is
 * working there. This decides when they are done, so that nobody has to say "I did it".
 *
 * Signals: the page moved on (another address, or the password field is gone), a file was chosen,
 * a CAPTCHA was solved, a window on the page (a consent) closed, what the coworker said it waits
 * for is there, or the owner left the page after working in it. With none of them the app cannot
 * tell: once the owner is quiet the coworker takes one look itself ("look"), and the "Done, carry
 * on" button stays.
 *
 * Never done while a password or code field is on the page, while a field waits for the owner's
 * keys (unless the thing asked for is there), on an address that is still a sign-in step, while the
 * page loads, or shortly after a key was pressed.
 */
/** What the coworker waits for, said so that the app can check it. */
export interface HelpWaitFor {
  /** Words that must be gone from the page, that must be on it, or a part of its new address. */
  gone?: string;
  appears?: string;
  address?: string;
}

export interface HelpHint {
  waitFor?: HelpWaitFor;
  /** The signal that ended this kind of help on this site before. */
  known?: string | null;
  /** What kind of help it is. */
  kind?: string;
}

/** Another page is no proof here: a payment page with a QR code to scan is one too. */
const ONLY_WHEN_MET = new Set(["payment", "kept_for_owner", "owner_choice"]);

/** The coworker's own words for it, checked field by field. */
export function helpWaitFor(value: unknown): HelpWaitFor | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const given = value as Record<string, unknown>;
  const word = (key: string) => {
    const text = given[key];
    return typeof text === "string" && text.trim() ? text.trim().slice(0, 300) : undefined;
  };
  const gone = word("gone");
  const appears = word("appears");
  const address = word("address");
  if (!gone && !appears && !address) return undefined;
  return {
    ...(gone ? { gone } : {}),
    ...(appears ? { appears } : {}),
    ...(address ? { address } : {}),
  };
}

export type HelpSignal = "moved" | "secret" | "file" | "captcha" | "dialog" | "met";
export type HelpStep = "began" | "seen" | "done" | "left" | "look";

export interface HelpPage {
  url: string;
  /** A visible field for a password or a one-time code. */
  secret: boolean;
  /** A visible field has the cursor, or is empty and made for a few digits (a code by SMS). */
  waits: boolean;
  /** A file was chosen in the page since the owner began. */
  fileChosen: boolean;
  loading: boolean;
  /** An unsolved "are you human" check is on the page. */
  captcha?: boolean;
  /** A window lies on the page (a consent, a question). */
  dialog?: boolean;
  /** What the coworker waits for is there; null when it named nothing. */
  met?: boolean | null;
  /** The page shows that it is at work. */
  busy?: boolean;
  /** The owner has this page in front of them. */
  shown: boolean;
}

const QUIET_MS = 8_000;
/** The owner went on typing after the signal (a caption for the chosen file): wait longer. */
const QUIET_TYPING_MS = 20_000;
const QUIET_LEFT_MS = 2_000;
/** Another page without a waiting field, or the very thing asked for: no long wait is needed. */
const QUIET_SURE_MS = 3_000;
const SURE_AGE_MS = 2_000;
/** Nothing tells whether it is done: after this long the coworker looks itself, once. */
const QUIET_LOOK_MS = 20_000;

const SIGN_IN_STEP =
  /log-?in|sign-?in|sign_in|\bauth|oauth|challenge|checkpoint|two[_-]?(step|factor)|2fa|mfa|verif|captcha|\botp\b|password/i;

/** Origin and path: a changed "#part" or "?x=1" is not another page. */
export function pageOf(url: string): string {
  try {
    const { origin, pathname } = new URL(url);
    return origin + pathname;
  } catch {
    return url;
  }
}

export function isSignInStep(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url);
    return SIGN_IN_STEP.test(pathname) || /^(login|signin|auth|accounts|sso)\./i.test(hostname);
  } catch {
    return false;
  }
}

export class OwnerHelpWatch {
  readonly #from: string;
  #page: string;
  #lastInput: number;
  #lastKey = Number.NEGATIVE_INFINITY;
  #signalAt: number | null = null;
  #sawSecret = false;
  #sawCaptcha = false;
  #sawDialog = false;
  #sawUnmet = false;
  readonly #known: string | null;
  readonly #onlyMet: boolean;
  /** What showed that the step is over; null while nothing does. */
  signal: HelpSignal | null = null;
  /** The step is over as far as the page shows, whether or not the quiet wait has passed. */
  seen = false;

  constructor(
    url: string,
    now: number,
    before?: HelpPage | null,
    known: string | null = null,
    kind?: string,
  ) {
    this.#from = pageOf(before?.url || url);
    this.#page = pageOf(url);
    this.#lastInput = now;
    this.#known = known;
    this.#onlyMet = kind !== undefined && ONLY_WHEN_MET.has(kind);
    if (before) this.#remember(before);
  }

  #remember(page: HelpPage): void {
    if (page.secret) this.#sawSecret = true;
    if (page.captcha) this.#sawCaptcha = true;
    if (page.dialog) this.#sawDialog = true;
    if (page.met === false) this.#sawUnmet = true;
  }

  #signalOf(page: HelpPage): HelpSignal | null {
    if (this.#sawUnmet && page.met) return "met";
    if (this.#onlyMet) return null;
    if (pageOf(page.url) !== this.#from) return "moved";
    if (this.#sawSecret && !page.secret) return "secret";
    if (this.#sawCaptcha && !page.captcha) return "captcha";
    if (page.fileChosen) return "file";
    return this.#sawDialog && !page.dialog ? "dialog" : null;
  }

  input(key: boolean, now: number): void {
    this.#lastInput = now;
    if (key) this.#lastKey = now;
  }

  /**
   * "done" once the step is over, "left" when the owner only worked here and went away, "look"
   * when they are quiet and nothing on the page tells: whether the step is done is then not
   * known. Asked about once a second.
   */
  done(page: HelpPage, now: number): "done" | "left" | "look" | null {
    this.#remember(page);
    const at = pageOf(page.url);
    // Each new page is a new signal: the code typed on the page before is over.
    if (at !== this.#page) this.#signalAt = null;
    this.#page = at;
    this.signal = this.#signalOf(page);
    if (this.signal) this.#signalAt ??= now;
    else this.#signalAt = null;
    this.seen = false;
    if (page.secret || page.loading) return null;
    const quiet = now - this.#lastInput;
    // A field with the cursor may only be the next page's own: it holds back all but the thing
    // asked for, and after a while the coworker looks once.
    if (page.waits && this.signal !== "met") {
      const unsure = page.shown && !page.captcha && !isSignInStep(page.url);
      return unsure && quiet >= QUIET_LOOK_MS ? "look" : null;
    }
    // A solved check or the thing asked for ends the step on whatever address it stood.
    const own = this.signal === "met" || this.signal === "captcha";
    const blocked = Boolean(page.captcha) && this.signal !== "met";
    const over = this.signal !== null && !blocked && (own || !isSignInStep(page.url));
    this.seen = over;
    if (!page.shown) return quiet < QUIET_LEFT_MS ? null : over ? "done" : "left";
    if (!over) {
      return quiet >= QUIET_LOOK_MS && !blocked && !isSignInStep(page.url) ? "look" : null;
    }
    const since = this.#signalAt ?? now;
    if (this.#lastKey > since) return quiet >= QUIET_TYPING_MS ? "done" : null;
    const sure = this.signal === "moved" || this.signal === "met" || this.signal === this.#known;
    if (sure && quiet >= QUIET_SURE_MS && now - since >= SURE_AGE_MS) return "done";
    return quiet >= QUIET_MS ? "done" : null;
  }
}

/** Runs apart from the page's own scripts: what the watch needs to know, and no value of a field. */
export const helpLookScript = (waitFor: HelpWaitFor | null = null): string => `(() => {
  const waitFor = ${JSON.stringify(waitFor).replace(/</g, "\\u003c")};
  if (!globalThis.sahkarmiHelp) {
    globalThis.sahkarmiHelp = { file: false };
    document.addEventListener('change', (event) => {
      const field = event.target;
      if (field instanceof HTMLInputElement && field.type === 'file' && field.files.length > 0) {
        globalThis.sahkarmiHelp.file = true;
      }
    }, true);
  }
  const shown = (field) => {
    const box = field.getBoundingClientRect();
    const style = getComputedStyle(field);
    return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const secret = (field) => field.type === 'password' || field.autocomplete === 'one-time-code' ||
    (['text', 'tel', 'number'].includes(field.type) &&
      /otp|one.?time|passcode|verification|security.?code|2fa|mfa/i.test(
        [field.name, field.id, field.placeholder, field.getAttribute('aria-label') || ''].join(' ')));
  const texts = [...document.querySelectorAll('input')].filter((field) =>
    ['text', 'tel', 'number', 'email', 'password'].includes(field.type) &&
    !field.disabled && !field.readOnly && shown(field));
  // A search box that takes the cursor by itself (many start pages) waits for nobody.
  const search = (field) => /search|combobox/i.test(field.getAttribute('role') || '') ||
    /^(q|query|search.*)$/i.test(field.name) || field.closest('[role="search"]') !== null;
  const digits = (field) => field.inputMode === 'numeric' ||
    (field.maxLength > 0 && field.maxLength <= 10);
  const body = waitFor ? (document.body ? document.body.innerText : '').toLowerCase() : '';
  const has = (words) => body.includes(words.toLowerCase());
  const met = waitFor && (!waitFor.gone || !has(waitFor.gone)) &&
    (!waitFor.appears || has(waitFor.appears)) &&
    (!waitFor.address || location.href.toLowerCase().includes(waitFor.address.toLowerCase()));
  // A check that was solved leaves its answer in a hidden field; a badge in the corner asks nothing.
  const answers = [...document.querySelectorAll('[name="g-recaptcha-response"], ' +
    '[name="h-captcha-response"], [name="cf-turnstile-response"]')];
  const checks = [...document.querySelectorAll('iframe, [class*="captcha" i], [id*="captcha" i], ' +
    '.cf-turnstile')].filter((node) => shown(node) && !node.closest('.grecaptcha-badge') &&
    (node.tagName !== 'IFRAME' || (/captcha|turnstile|challenges\\.cloudflare/i.test(node.src) &&
      !/size=invisible/i.test(node.src))));
  const captcha = checks.length > 0 && !answers.some((field) => field.value);
  const dialog = [...document.querySelectorAll('dialog[open], [role="dialog"], ' +
    '[role="alertdialog"], [aria-modal="true"]')].some(shown);
  return {
    captcha, dialog, met: waitFor ? Boolean(met) : null, busy: ${BUSY_SOURCE},
    waits: texts.some((field) => !search(field) &&
      (field === document.activeElement || (field.value === '' && digits(field)))),
    secret: [...document.querySelectorAll('input')].some((field) => secret(field) && shown(field)),
    fileChosen: globalThis.sahkarmiHelp.file,
  };
})()`;
