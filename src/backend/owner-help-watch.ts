/**
 * A coworker asked the owner for help on a page (a sign-in, a code, a CAPTCHA) and the owner is
 * working there. This decides when they are done, so that nobody has to say "I did it".
 *
 * Signals: the page moved on (another address, or the password field is gone), a file was chosen,
 * or the owner left the page after working in it. Left out on purpose: time alone, a click alone
 * and a CAPTCHA solved without the page changing: for those there is the "Done, carry on" button.
 *
 * Never done while a password or code field is on the page, while a field waits for the owner's
 * keys, on an address that is still a sign-in step, while the page loads, or shortly after a key
 * was pressed.
 */
export interface HelpPage {
  url: string;
  /** A visible field for a password or a one-time code. */
  secret: boolean;
  /** A visible field has the cursor, or is empty and made for a few digits (a code by SMS). */
  waits: boolean;
  /** A file was chosen in the page since the owner began. */
  fileChosen: boolean;
  loading: boolean;
  /** The owner has this page in front of them. */
  shown: boolean;
}

const QUIET_MS = 8_000;
/** The owner went on typing after the signal (a caption for the chosen file): wait longer. */
const QUIET_TYPING_MS = 20_000;
const QUIET_LEFT_MS = 2_000;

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

  constructor(url: string, now: number) {
    this.#from = pageOf(url);
    this.#page = this.#from;
    this.#lastInput = now;
  }

  input(key: boolean, now: number): void {
    this.#lastInput = now;
    if (key) this.#lastKey = now;
  }

  /**
   * "done" once the step is over, "left" when the owner only worked here and went away: whether
   * the step is done is then not known. Asked about once a second.
   */
  done(page: HelpPage, now: number): "done" | "left" | null {
    if (page.secret) this.#sawSecret = true;
    const at = pageOf(page.url);
    const moved = at !== this.#from;
    // Each new page is a new signal: the code typed on the page before is over.
    if (at !== this.#page) this.#signalAt = null;
    this.#page = at;
    const secretGone = this.#sawSecret && !page.secret;
    if (moved || secretGone || page.fileChosen) this.#signalAt ??= now;
    if (page.secret || page.waits || page.loading) return null;
    const quiet = now - this.#lastInput;
    const over = this.#signalAt !== null && !isSignInStep(page.url);
    if (!page.shown) return quiet < QUIET_LEFT_MS ? null : over ? "done" : "left";
    if (!over) return null;
    return quiet >= (this.#lastKey > (this.#signalAt ?? 0) ? QUIET_TYPING_MS : QUIET_MS)
      ? "done"
      : null;
  }
}

/** Runs apart from the page's own scripts: what the watch needs to know, and no value of a field. */
export const HELP_LOOK_SCRIPT = `(() => {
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
  return {
    waits: texts.some((field) => !search(field) &&
      (field === document.activeElement || (field.value === '' && digits(field)))),
    secret: [...document.querySelectorAll('input')].some((field) => secret(field) && shown(field)),
    fileChosen: globalThis.sahkarmiHelp.file,
  };
})()`;
